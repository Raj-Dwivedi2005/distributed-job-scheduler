"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.cancelJob = exports.retryJob = exports.getJobDetails = exports.getJobs = exports.createBatch = exports.createJob = void 0;
const prisma_1 = __importDefault(require("../config/prisma"));
const cron_parser_1 = __importDefault(require("cron-parser"));
const parser = cron_parser_1.default;
// Helper: Verify if queue belongs to user
const verifyQueueOwner = async (queueId, userId) => {
    const queue = await prisma_1.default.queue.findFirst({
        where: {
            id: queueId,
            project: {
                organization: {
                    ownerId: userId,
                },
            },
        },
    });
    return !!queue;
};
// Create Single Job
const createJob = async (req, res) => {
    try {
        const { queueId, name, payload, priority, runAt, delayMs, cron, retryPolicy } = req.body;
        if (!queueId || !name) {
            return res.status(400).json({
                message: "queueId and job name are required",
            });
        }
        // Check ownership
        const isOwner = await verifyQueueOwner(queueId, req.user.id);
        if (!isOwner) {
            return res.status(403).json({
                message: "Forbidden: You do not own the project associated with this queue",
            });
        }
        // Determine initial runAt and status
        let initialRunAt = new Date();
        let initialStatus = "QUEUED";
        if (cron) {
            try {
                const interval = parser.parseExpression(cron);
                initialRunAt = interval.next().toDate();
                initialStatus = "SCHEDULED";
            }
            catch (err) {
                return res.status(400).json({
                    message: "Invalid cron expression format",
                });
            }
        }
        else if (delayMs !== undefined) {
            initialRunAt = new Date(Date.now() + Number(delayMs));
            initialStatus = "SCHEDULED";
        }
        else if (runAt) {
            initialRunAt = new Date(runAt);
            if (isNaN(initialRunAt.getTime())) {
                return res.status(400).json({
                    message: "Invalid runAt date format",
                });
            }
            if (initialRunAt.getTime() > Date.now()) {
                initialStatus = "SCHEDULED";
            }
        }
        // Create job-specific retry policy override if provided
        let retryPolicyId = null;
        if (retryPolicy) {
            const { strategy, maxRetries, delayMs: rpDelayMs, backoffFactor } = retryPolicy;
            const rp = await prisma_1.default.retryPolicy.create({
                data: {
                    strategy: strategy || "FIXED",
                    maxRetries: maxRetries !== undefined ? Number(maxRetries) : 3,
                    delayMs: rpDelayMs !== undefined ? Number(rpDelayMs) : 1000,
                    backoffFactor: backoffFactor !== undefined ? Number(backoffFactor) : 2.0,
                },
            });
            retryPolicyId = rp.id;
        }
        const job = await prisma_1.default.job.create({
            data: {
                queueId,
                name,
                payload: payload || {},
                priority: priority !== undefined ? Number(priority) : null,
                runAt: initialRunAt,
                status: initialStatus,
                cron: cron || null,
                retryPolicyId,
            },
            include: {
                queue: true,
                retryPolicy: true,
            },
        });
        // Create initial job log
        await prisma_1.default.jobLog.create({
            data: {
                jobId: job.id,
                level: "INFO",
                message: `Job initialized. Status: ${initialStatus}, scheduled to run at ${initialRunAt.toISOString()}`,
            },
        });
        return res.status(201).json({
            message: "Job created successfully",
            job,
        });
    }
    catch (error) {
        return res.status(500).json({
            message: "Internal server error",
            error: error.message,
        });
    }
};
exports.createJob = createJob;
// Create Batch of Jobs
const createBatch = async (req, res) => {
    try {
        const { name, jobs } = req.body; // jobs: Array of job inputs
        if (!name || !jobs || !Array.isArray(jobs) || jobs.length === 0) {
            return res.status(400).json({
                message: "Batch name and non-empty jobs array are required",
            });
        }
        // Validate that user owns all target queues
        const queueIds = Array.from(new Set(jobs.map((j) => j.queueId)));
        for (const qId of queueIds) {
            if (!qId) {
                return res.status(400).json({
                    message: "All jobs must specify a queueId",
                });
            }
            const isOwner = await verifyQueueOwner(qId, req.user.id);
            if (!isOwner) {
                return res.status(403).json({
                    message: `Forbidden: You do not own the project associated with queue ID ${qId}`,
                });
            }
        }
        // Create batch in a transaction
        const result = await prisma_1.default.$transaction(async (tx) => {
            const batch = await tx.jobBatch.create({
                data: {
                    name,
                    totalJobs: jobs.length,
                    status: "PENDING",
                },
            });
            const createdJobs = [];
            for (const jobData of jobs) {
                const { queueId, name: jobName, payload, priority, delayMs, runAt, cron } = jobData;
                let initialRunAt = new Date();
                let initialStatus = "QUEUED";
                if (cron) {
                    try {
                        const interval = parser.parseExpression(cron);
                        initialRunAt = interval.next().toDate();
                        initialStatus = "SCHEDULED";
                    }
                    catch (err) {
                        throw new Error(`Invalid cron expression format in job ${jobName}`);
                    }
                }
                else if (delayMs !== undefined) {
                    initialRunAt = new Date(Date.now() + Number(delayMs));
                    initialStatus = "SCHEDULED";
                }
                else if (runAt) {
                    initialRunAt = new Date(runAt);
                    if (initialRunAt.getTime() > Date.now()) {
                        initialStatus = "SCHEDULED";
                    }
                }
                const job = await tx.job.create({
                    data: {
                        queueId,
                        name: jobName,
                        payload: payload || {},
                        priority: priority !== undefined ? Number(priority) : null,
                        runAt: initialRunAt,
                        status: initialStatus,
                        cron: cron || null,
                        batchId: batch.id,
                    },
                });
                // Add log
                await tx.jobLog.create({
                    data: {
                        jobId: job.id,
                        level: "INFO",
                        message: `Job initialized in batch '${name}'. Status: ${initialStatus}`,
                    },
                });
                createdJobs.push(job);
            }
            // Update batch status to PROCESSING
            const updatedBatch = await tx.jobBatch.update({
                where: { id: batch.id },
                data: {
                    status: "PROCESSING",
                },
            });
            return { batch: updatedBatch, jobs: createdJobs };
        });
        return res.status(201).json({
            message: "Job batch created successfully",
            ...result,
        });
    }
    catch (error) {
        return res.status(500).json({
            message: "Internal server error",
            error: error.message,
        });
    }
};
exports.createBatch = createBatch;
// Get and Filter Jobs with Pagination
const getJobs = async (req, res) => {
    try {
        const queueId = req.query.queueId;
        const status = req.query.status;
        const page = req.query.page || 1;
        const limit = req.query.limit || 20;
        const search = req.query.search;
        if (!queueId) {
            return res.status(400).json({
                message: "queueId query parameter is required",
            });
        }
        const isOwner = await verifyQueueOwner(String(queueId), req.user.id);
        if (!isOwner) {
            return res.status(403).json({
                message: "Forbidden: You do not own the project associated with this queue",
            });
        }
        const pageNum = Math.max(1, Number(page));
        const limitNum = Math.max(1, Math.min(100, Number(limit)));
        const skip = (pageNum - 1) * limitNum;
        // Filter build
        const where = {
            queueId: String(queueId),
        };
        if (status) {
            where.status = String(status);
        }
        if (search) {
            where.OR = [
                { name: { contains: String(search), mode: "insensitive" } },
                { error: { contains: String(search), mode: "insensitive" } },
            ];
        }
        const [jobs, total] = await Promise.all([
            prisma_1.default.job.findMany({
                where,
                orderBy: [
                    { runAt: "desc" },
                    { createdAt: "desc" },
                ],
                skip,
                take: limitNum,
                include: {
                    worker: { select: { name: true } },
                    batch: true,
                },
            }),
            prisma_1.default.job.count({ where }),
        ]);
        return res.status(200).json({
            jobs,
            pagination: {
                total,
                page: pageNum,
                limit: limitNum,
                totalPages: Math.ceil(total / limitNum),
            },
        });
    }
    catch (error) {
        return res.status(500).json({
            message: "Internal server error",
            error: error.message,
        });
    }
};
exports.getJobs = getJobs;
// Get Single Job details, executions, logs
const getJobDetails = async (req, res) => {
    try {
        const id = req.params.id;
        const job = await prisma_1.default.job.findUnique({
            where: { id },
            include: {
                queue: {
                    include: {
                        project: {
                            include: {
                                organization: true,
                            },
                        },
                    },
                },
                retryPolicy: true,
                executions: {
                    orderBy: { startedAt: "desc" },
                    include: { worker: { select: { name: true } } },
                },
                logs: {
                    orderBy: { timestamp: "desc" },
                },
                dlqEntry: true,
            },
        });
        if (!job) {
            return res.status(404).json({
                message: "Job not found",
            });
        }
        // Owner check
        if (job.queue.project.organization.ownerId !== req.user.id) {
            return res.status(403).json({
                message: "Forbidden: You do not own the project associated with this job",
            });
        }
        return res.status(200).json({
            job,
        });
    }
    catch (error) {
        return res.status(500).json({
            message: "Internal server error",
            error: error.message,
        });
    }
};
exports.getJobDetails = getJobDetails;
// Manually Retry Failed or DLQ Job
const retryJob = async (req, res) => {
    try {
        const id = req.params.id;
        const job = await prisma_1.default.job.findUnique({
            where: { id },
            include: {
                queue: {
                    include: {
                        project: {
                            include: {
                                organization: true,
                            },
                        },
                    },
                },
                dlqEntry: true,
            },
        });
        if (!job) {
            return res.status(404).json({
                message: "Job not found",
            });
        }
        // Check ownership
        if (job.queue.project.organization.ownerId !== req.user.id) {
            return res.status(403).json({
                message: "Forbidden: You do not own this job",
            });
        }
        // A job can only be retried if it is FAILED or CANCELLED
        if (job.status !== "FAILED" && job.status !== "CANCELLED") {
            return res.status(400).json({
                message: `Only FAILED or CANCELLED jobs can be retried. Current status is ${job.status}`,
            });
        }
        // Execute in a transaction: delete DLQ entry, reset job attempts and error, queue it
        const updatedJob = await prisma_1.default.$transaction(async (tx) => {
            if (job.dlqEntry) {
                await tx.deadLetterQueueEntry.delete({
                    where: { jobId: id },
                });
            }
            // If job belongs to a batch, we might update the batch failed count later,
            // but let's reset the job attempts so it behaves like a fresh execution attempt
            const newJob = await tx.job.update({
                where: { id },
                data: {
                    status: "QUEUED",
                    attempts: 0,
                    error: null,
                    runAt: new Date(), // run immediately
                    failedAt: null,
                },
            });
            await tx.jobLog.create({
                data: {
                    jobId: id,
                    level: "INFO",
                    message: "Job manual retry triggered. Reset attempts and queued immediately.",
                },
            });
            // If part of a batch, adjust batch counts
            if (job.batchId) {
                const batch = await tx.jobBatch.findUnique({ where: { id: job.batchId } });
                if (batch) {
                    await tx.jobBatch.update({
                        where: { id: job.batchId },
                        data: {
                            failedJobs: Math.max(0, batch.failedJobs - 1),
                            status: "PROCESSING",
                        },
                    });
                }
            }
            return newJob;
        });
        return res.status(200).json({
            message: "Job scheduled for retry successfully",
            job: updatedJob,
        });
    }
    catch (error) {
        return res.status(500).json({
            message: "Internal server error",
            error: error.message,
        });
    }
};
exports.retryJob = retryJob;
// Cancel Queued, Scheduled, or Claimed Job
const cancelJob = async (req, res) => {
    try {
        const id = req.params.id;
        const job = await prisma_1.default.job.findUnique({
            where: { id },
            include: {
                queue: {
                    include: {
                        project: {
                            include: {
                                organization: true,
                            },
                        },
                    },
                },
            },
        });
        if (!job) {
            return res.status(404).json({
                message: "Job not found",
            });
        }
        // Check ownership
        if (job.queue.project.organization.ownerId !== req.user.id) {
            return res.status(403).json({
                message: "Forbidden: You do not own this job",
            });
        }
        if (job.status === "COMPLETED" || job.status === "FAILED" || job.status === "CANCELLED") {
            return res.status(400).json({
                message: `Cannot cancel a job with status ${job.status}`,
            });
        }
        const updatedJob = await prisma_1.default.$transaction(async (tx) => {
            const newJob = await tx.job.update({
                where: { id },
                data: {
                    status: "CANCELLED",
                },
            });
            await tx.jobLog.create({
                data: {
                    jobId: id,
                    level: "WARN",
                    message: "Job execution cancelled by user request.",
                },
            });
            // If batch exists, reflect completion
            if (job.batchId) {
                const batch = await tx.jobBatch.findUnique({ where: { id: job.batchId } });
                if (batch) {
                    const completed = batch.completedJobs;
                    const failed = batch.failedJobs + 1; // Count cancelled as failed for batch calculations
                    const status = (completed + failed >= batch.totalJobs) ? "COMPLETED" : "PROCESSING";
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
            return newJob;
        });
        return res.status(200).json({
            message: "Job cancelled successfully",
            job: updatedJob,
        });
    }
    catch (error) {
        return res.status(500).json({
            message: "Internal server error",
            error: error.message,
        });
    }
};
exports.cancelJob = cancelJob;
//# sourceMappingURL=job.controller.js.map