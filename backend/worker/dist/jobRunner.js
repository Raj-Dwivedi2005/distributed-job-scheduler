"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.JobRunner = void 0;
const client_1 = require("@prisma/client");
const cron_parser_1 = __importDefault(require("cron-parser"));
const prisma = new client_1.PrismaClient();
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// Simulated job executors
const EXECUTORS = {
    email: async (payload, log) => {
        const to = payload.to || "user@example.com";
        await log(`Sending email to ${to}...`);
        await sleep(1000);
        await log(`Email sent successfully to ${to}`);
        return { sent: true, recipient: to, timestamp: new Date() };
    },
    report: async (payload, log) => {
        const userId = payload.userId || "unknown";
        await log(`Starting report generation for user ${userId}...`);
        await sleep(2500);
        const reportId = `rep_${Math.random().toString(36).substring(2, 11)}`;
        await log(`Report ${reportId} generated successfully`);
        return { reportId, userId, generatedAt: new Date() };
    },
    sync: async (payload, log) => {
        const table = payload.table || "all";
        await log(`Syncing data for database table '${table}'...`);
        await sleep(1500);
        const synced = Math.floor(Math.random() * 200) + 10;
        await log(`Sync complete. Synced ${synced} records for table '${table}'`);
        return { table, syncedRows: synced };
    },
    fail: async (payload, log) => {
        await log("Starting execution of a failing job...");
        await sleep(800);
        const errorMsg = payload.error || "Simulated execution error";
        await log(`[ERROR] Job execution failed: ${errorMsg}`);
        throw new Error(errorMsg);
    },
    delay: async (payload, log) => {
        const duration = payload.durationMs || 5000;
        await log(`Delay job started. Sleeping for ${duration}ms...`);
        await sleep(duration);
        await log("Delay job complete.");
        return { durationSleptMs: duration };
    },
};
class JobRunner {
    workerId;
    runningJobIds = new Set();
    constructor(workerId) {
        this.workerId = workerId;
    }
    // Get current active jobs count
    getActiveJobsCount() {
        return this.runningJobIds.size;
    }
    // Atomically claim eligible jobs for the worker
    async claimJobs(maxJobsToClaim) {
        if (maxJobsToClaim <= 0)
            return [];
        try {
            // Step 1: Fetch active (unpaused) queues
            const queues = await prisma.queue.findMany({
                where: { paused: false },
                include: { retryPolicy: true },
            });
            if (queues.length === 0)
                return [];
            // Step 2: Fetch current active running jobs grouped by queue
            const activeJobCounts = await prisma.job.groupBy({
                by: ["queueId"],
                where: {
                    status: { in: ["CLAIMED", "RUNNING"] },
                },
                _count: {
                    id: true,
                },
            });
            const activeCountMap = new Map();
            activeJobCounts.forEach((group) => {
                activeCountMap.set(group.queueId, group._count.id);
            });
            // Step 3: Determine how many slots are available per queue
            const eligibleQueues = queues
                .map((q) => {
                const running = activeCountMap.get(q.id) || 0;
                const available = q.concurrencyLimit - running;
                return { id: q.id, available, priority: q.priority };
            })
                .filter((q) => q.available > 0)
                .sort((a, b) => b.priority - a.priority); // prioritize queues with higher priority weight
            if (eligibleQueues.length === 0)
                return [];
            // Step 4: Claim jobs from eligible queues up to the worker's limits
            let workerSlotsLeft = maxJobsToClaim;
            const allClaimedJobs = [];
            for (const eq of eligibleQueues) {
                if (workerSlotsLeft <= 0)
                    break;
                const claimLimit = Math.min(eq.available, workerSlotsLeft);
                if (claimLimit <= 0)
                    continue;
                // Perform SELECT FOR UPDATE SKIP LOCKED update atomically in PostgreSQL
                const claimed = await prisma.$queryRaw `
          UPDATE "Job"
          SET status = 'CLAIMED', "workerId" = ${this.workerId}, "startedAt" = NOW(), "updatedAt" = NOW()
          WHERE id IN (
            SELECT id FROM "Job"
            WHERE status = 'QUEUED' AND "runAt" <= NOW() AND "queueId" = ${eq.id}
            ORDER BY priority DESC, "runAt" ASC
            LIMIT ${claimLimit}
            FOR UPDATE SKIP LOCKED
          )
          RETURNING *;
        `;
                if (claimed && claimed.length > 0) {
                    allClaimedJobs.push(...claimed);
                    workerSlotsLeft -= claimed.length;
                }
            }
            return allClaimedJobs;
        }
        catch (error) {
            console.error("[CLAIM ERROR] Failed to atomically claim jobs:", error);
            return [];
        }
    }
    // Execute a claimed job
    async executeJob(job) {
        this.runningJobIds.add(job.id);
        const executionId = `exec_${Math.random().toString(36).substring(2, 11)}`;
        const attempt = job.attempts + 1;
        console.log(`[EXECUTE] Worker ${this.workerId} starting Job ${job.id} (${job.name}) - Attempt ${attempt}`);
        // Helper function for logging execution outputs
        const writeLog = async (message, level = "INFO") => {
            try {
                await prisma.jobLog.create({
                    data: {
                        jobId: job.id,
                        executionId,
                        level,
                        message,
                    },
                });
            }
            catch (err) {
                console.error("Failed to write job log:", err);
            }
        };
        // Initialize execution record
        const execution = await prisma.jobExecution.create({
            data: {
                id: executionId,
                jobId: job.id,
                workerId: this.workerId,
                attempt,
                status: "RUNNING",
            },
        });
        await prisma.job.update({
            where: { id: job.id },
            data: {
                status: "RUNNING",
                attempts: attempt,
                updatedAt: new Date(),
            },
        });
        await writeLog(`Worker ${this.workerId} started job execution. Attempt ${attempt}.`);
        const startTime = Date.now();
        let success = false;
        let result = null;
        let errorMsg = null;
        try {
            const executor = EXECUTORS[job.name];
            if (!executor) {
                throw new Error(`No executor found for job type: ${job.name}`);
            }
            // Execute executor
            result = await executor(job.payload, writeLog);
            success = true;
            await writeLog(`Job completed successfully with output: ${JSON.stringify(result)}`);
        }
        catch (error) {
            success = false;
            errorMsg = error.message || "Unknown execution error";
            await writeLog(`Job execution failed: ${errorMsg}`, "ERROR");
        }
        const durationMs = Date.now() - startTime;
        // Complete/Fail job and execution in a transaction
        try {
            await prisma.$transaction(async (tx) => {
                // Update execution history
                await tx.jobExecution.update({
                    where: { id: executionId },
                    data: {
                        status: success ? "COMPLETED" : "FAILED",
                        endedAt: new Date(),
                        durationMs,
                        error: errorMsg,
                    },
                });
                if (success) {
                    // Check if recurring job (cron)
                    if (job.cron) {
                        try {
                            const interval = cron_parser_1.default.parseExpression(job.cron);
                            const nextRunAt = interval.next().toDate();
                            await tx.job.update({
                                where: { id: job.id },
                                data: {
                                    status: "SCHEDULED",
                                    runAt: nextRunAt,
                                    completedAt: new Date(),
                                    error: null,
                                    attempts: 0, // Reset attempt counts for next run cycle
                                    updatedAt: new Date(),
                                    workerId: null, // Release worker
                                },
                            });
                            await tx.jobLog.create({
                                data: {
                                    jobId: job.id,
                                    level: "INFO",
                                    message: `Recurring job completed. Next run scheduled for ${nextRunAt.toISOString()}`,
                                },
                            });
                        }
                        catch (cronErr) {
                            // If cron parsing fails during reschedule, mark job as FAILED
                            await tx.job.update({
                                where: { id: job.id },
                                data: {
                                    status: "FAILED",
                                    failedAt: new Date(),
                                    error: `Rescheduling failed: ${cronErr.message}`,
                                    updatedAt: new Date(),
                                    workerId: null,
                                },
                            });
                        }
                    }
                    else {
                        // Standard single-run job complete
                        await tx.job.update({
                            where: { id: job.id },
                            data: {
                                status: "COMPLETED",
                                completedAt: new Date(),
                                error: null,
                                updatedAt: new Date(),
                                workerId: null,
                            },
                        });
                    }
                    // Update batch counts if part of a batch
                    if (job.batchId) {
                        const batch = await tx.jobBatch.findUnique({ where: { id: job.batchId } });
                        if (batch) {
                            const completed = batch.completedJobs + 1;
                            const status = completed + batch.failedJobs >= batch.totalJobs ? "COMPLETED" : "PROCESSING";
                            await tx.jobBatch.update({
                                where: { id: job.batchId },
                                data: {
                                    completedJobs: completed,
                                    status,
                                    completedAt: status === "COMPLETED" ? new Date() : null,
                                },
                            });
                        }
                    }
                }
                else {
                    // Handle Failure and Retries
                    // 1. Fetch policy
                    let policy = null;
                    if (job.retryPolicyId) {
                        policy = await tx.retryPolicy.findUnique({ where: { id: job.retryPolicyId } });
                    }
                    else {
                        // Find queue's retry policy
                        const queue = await tx.queue.findUnique({
                            where: { id: job.queueId },
                            include: { retryPolicy: true },
                        });
                        policy = queue?.retryPolicy;
                    }
                    const maxRetries = policy?.maxRetries ?? 3;
                    const delayMs = policy?.delayMs ?? 1000;
                    const strategy = policy?.strategy ?? "FIXED";
                    const factor = policy?.backoffFactor ?? 2.0;
                    if (attempt < maxRetries) {
                        // Calculate delay
                        let backoffDelay = delayMs;
                        if (strategy === "LINEAR") {
                            backoffDelay = delayMs * attempt;
                        }
                        else if (strategy === "EXPONENTIAL") {
                            backoffDelay = delayMs * Math.pow(factor, attempt - 1);
                        }
                        const nextRunAt = new Date(Date.now() + backoffDelay);
                        await tx.job.update({
                            where: { id: job.id },
                            data: {
                                status: "SCHEDULED",
                                runAt: nextRunAt,
                                error: errorMsg,
                                updatedAt: new Date(),
                                workerId: null,
                            },
                        });
                        await tx.jobLog.create({
                            data: {
                                jobId: job.id,
                                level: "WARN",
                                message: `Job failed. Scheduling attempt ${attempt + 1} in ${backoffDelay}ms at ${nextRunAt.toISOString()}`,
                            },
                        });
                    }
                    else {
                        // Exceeded max retries: Promote to FAILED and Dead Letter Queue (DLQ)
                        await tx.job.update({
                            where: { id: job.id },
                            data: {
                                status: "FAILED",
                                failedAt: new Date(),
                                error: errorMsg,
                                updatedAt: new Date(),
                                workerId: null,
                            },
                        });
                        // Create DLQ Entry
                        await tx.deadLetterQueueEntry.create({
                            data: {
                                jobId: job.id,
                                queueId: job.queueId,
                                reason: errorMsg || "Exceeded max execution retries",
                                payload: job.payload,
                                attempts: attempt,
                            },
                        });
                        await tx.jobLog.create({
                            data: {
                                jobId: job.id,
                                level: "ERROR",
                                message: `Job permanently failed after ${attempt} attempts. Promoted to Dead Letter Queue.`,
                            },
                        });
                        // Update batch counts
                        if (job.batchId) {
                            const batch = await tx.jobBatch.findUnique({ where: { id: job.batchId } });
                            if (batch) {
                                const failed = batch.failedJobs + 1;
                                const status = batch.completedJobs + failed >= batch.totalJobs ? "COMPLETED" : "PROCESSING";
                                await tx.jobBatch.update({
                                    where: { id: job.batchId },
                                    data: {
                                        failedJobs: failed,
                                        status,
                                        completedAt: status === "COMPLETED" ? new Date() : null,
                                    },
                                });
                            }
                        }
                    }
                }
            });
        }
        catch (dbErr) {
            console.error("[DB TRANSACTION ERROR] Failed to save execution results:", dbErr);
        }
        finally {
            this.runningJobIds.delete(job.id);
        }
    }
}
exports.JobRunner = JobRunner;
//# sourceMappingURL=jobRunner.js.map