"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getQueueStats = exports.deleteQueue = exports.updateQueue = exports.getQueues = exports.createQueue = void 0;
const prisma_1 = __importDefault(require("../config/prisma"));
// Helper: Verify if project belongs to user
const verifyProjectOwner = async (projectId, userId) => {
    const project = await prisma_1.default.project.findUnique({
        where: { id: projectId },
        include: {
            organization: true,
        },
    });
    return !!(project && project.organization.ownerId === userId);
};
// Helper: Verify if queue belongs to user
const verifyQueueOwner = async (queueId, userId) => {
    const queue = await prisma_1.default.queue.findUnique({
        where: { id: queueId },
        include: {
            project: {
                include: {
                    organization: true,
                },
            },
        },
    });
    return !!(queue && queue.project.organization.ownerId === userId);
};
// Create Queue
const createQueue = async (req, res) => {
    try {
        const { name, projectId, priority, concurrencyLimit, retryPolicy } = req.body;
        if (!name || !projectId) {
            return res.status(400).json({
                message: "Queue name and projectId are required",
            });
        }
        // Auth check
        const isOwner = await verifyProjectOwner(projectId, req.user.id);
        if (!isOwner) {
            return res.status(403).json({
                message: "Forbidden: You do not own this project",
            });
        }
        // Check if duplicate queue in project
        const existingQueue = await prisma_1.default.queue.findFirst({
            where: {
                projectId,
                name,
            },
        });
        if (existingQueue) {
            return res.status(409).json({
                message: `Queue with name '${name}' already exists in this project`,
            });
        }
        // Process retry policy
        let retryPolicyId = null;
        if (retryPolicy) {
            const { strategy, maxRetries, delayMs, backoffFactor } = retryPolicy;
            const createdPolicy = await prisma_1.default.retryPolicy.create({
                data: {
                    strategy: strategy || "FIXED",
                    maxRetries: maxRetries !== undefined ? Number(maxRetries) : 3,
                    delayMs: delayMs !== undefined ? Number(delayMs) : 1000,
                    backoffFactor: backoffFactor !== undefined ? Number(backoffFactor) : 2.0,
                },
            });
            retryPolicyId = createdPolicy.id;
        }
        const queue = await prisma_1.default.queue.create({
            data: {
                name,
                projectId,
                priority: priority !== undefined ? Number(priority) : 1,
                concurrencyLimit: concurrencyLimit !== undefined ? Number(concurrencyLimit) : 5,
                retryPolicyId,
            },
            include: {
                retryPolicy: true,
            },
        });
        return res.status(201).json({
            message: "Queue created successfully",
            queue,
        });
    }
    catch (error) {
        return res.status(500).json({
            message: "Internal server error",
            error: error.message,
        });
    }
};
exports.createQueue = createQueue;
// Get Queues for a Project
const getQueues = async (req, res) => {
    try {
        const projectId = req.params.projectId;
        const isOwner = await verifyProjectOwner(projectId, req.user.id);
        if (!isOwner) {
            return res.status(403).json({
                message: "Forbidden: You do not own this project",
            });
        }
        const queues = await prisma_1.default.queue.findMany({
            where: {
                projectId,
            },
            include: {
                retryPolicy: true,
            },
            orderBy: {
                createdAt: "desc",
            },
        });
        return res.status(200).json({
            queues,
        });
    }
    catch (error) {
        return res.status(500).json({
            message: "Internal server error",
            error: error.message,
        });
    }
};
exports.getQueues = getQueues;
// Update Queue
const updateQueue = async (req, res) => {
    try {
        const id = req.params.id;
        const { priority, concurrencyLimit, paused, retryPolicy } = req.body;
        const isOwner = await verifyQueueOwner(id, req.user.id);
        if (!isOwner) {
            return res.status(403).json({
                message: "Forbidden: You do not own this queue",
            });
        }
        const currentQueue = await prisma_1.default.queue.findUnique({
            where: { id },
            include: { retryPolicy: true },
        });
        if (!currentQueue) {
            return res.status(404).json({
                message: "Queue not found",
            });
        }
        // Update retry policy if provided
        let retryPolicyId = currentQueue.retryPolicyId;
        if (retryPolicy) {
            const { strategy, maxRetries, delayMs, backoffFactor } = retryPolicy;
            if (currentQueue.retryPolicyId) {
                await prisma_1.default.retryPolicy.update({
                    where: { id: currentQueue.retryPolicyId },
                    data: {
                        strategy: strategy || undefined,
                        maxRetries: maxRetries !== undefined ? Number(maxRetries) : undefined,
                        delayMs: delayMs !== undefined ? Number(delayMs) : undefined,
                        backoffFactor: backoffFactor !== undefined ? Number(backoffFactor) : undefined,
                    },
                });
            }
            else {
                const newPolicy = await prisma_1.default.retryPolicy.create({
                    data: {
                        strategy: strategy || "FIXED",
                        maxRetries: maxRetries !== undefined ? Number(maxRetries) : 3,
                        delayMs: delayMs !== undefined ? Number(delayMs) : 1000,
                        backoffFactor: backoffFactor !== undefined ? Number(backoffFactor) : 2.0,
                    },
                });
                retryPolicyId = newPolicy.id;
            }
        }
        const updatedQueue = await prisma_1.default.queue.update({
            where: { id },
            data: {
                priority: priority !== undefined ? Number(priority) : undefined,
                concurrencyLimit: concurrencyLimit !== undefined ? Number(concurrencyLimit) : undefined,
                paused: paused !== undefined ? Boolean(paused) : undefined,
                retryPolicyId,
            },
            include: {
                retryPolicy: true,
            },
        });
        return res.status(200).json({
            message: "Queue updated successfully",
            queue: updatedQueue,
        });
    }
    catch (error) {
        return res.status(500).json({
            message: "Internal server error",
            error: error.message,
        });
    }
};
exports.updateQueue = updateQueue;
// Delete Queue
const deleteQueue = async (req, res) => {
    try {
        const id = req.params.id;
        const isOwner = await verifyQueueOwner(id, req.user.id);
        if (!isOwner) {
            return res.status(403).json({
                message: "Forbidden: You do not own this queue",
            });
        }
        // Delete queue. Prisma cascade will delete associated jobs/DLQ entries.
        const queue = await prisma_1.default.queue.findUnique({
            where: { id },
        });
        if (!queue) {
            return res.status(404).json({
                message: "Queue not found",
            });
        }
        await prisma_1.default.queue.delete({
            where: { id },
        });
        // Also delete orphan retry policy if applicable
        if (queue.retryPolicyId) {
            await prisma_1.default.retryPolicy.delete({
                where: { id: queue.retryPolicyId },
            }).catch(() => { }); // ignore error if shared or constraint prevents
        }
        return res.status(200).json({
            message: "Queue deleted successfully",
        });
    }
    catch (error) {
        return res.status(500).json({
            message: "Internal server error",
            error: error.message,
        });
    }
};
exports.deleteQueue = deleteQueue;
// Get Queue Statistics
const getQueueStats = async (req, res) => {
    try {
        const id = req.params.id;
        const isOwner = await verifyQueueOwner(id, req.user.id);
        if (!isOwner) {
            return res.status(403).json({
                message: "Forbidden: You do not own this queue",
            });
        }
        // Get count of jobs by status
        const statusCounts = await prisma_1.default.job.groupBy({
            by: ["status"],
            where: {
                queueId: id,
            },
            _count: {
                id: true,
            },
        });
        // Get DLQ entries count
        const dlqCount = await prisma_1.default.deadLetterQueueEntry.count({
            where: {
                queueId: id,
            },
        });
        // Format counts
        const stats = {
            QUEUED: 0,
            SCHEDULED: 0,
            CLAIMED: 0,
            RUNNING: 0,
            COMPLETED: 0,
            FAILED: 0,
            CANCELLED: 0,
            DLQ: dlqCount,
        };
        statusCounts.forEach((group) => {
            stats[group.status] = group._count.id;
        });
        // Calculate throughput: number of completed jobs in the last 1 hour
        const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
        const completedLastHour = await prisma_1.default.job.count({
            where: {
                queueId: id,
                status: "COMPLETED",
                completedAt: {
                    gte: oneHourAgo,
                },
            },
        });
        // Calculate average execution duration for completed jobs
        const durationAggregate = await prisma_1.default.jobExecution.aggregate({
            where: {
                job: {
                    queueId: id,
                },
                status: "COMPLETED",
            },
            _avg: {
                durationMs: true,
            },
        });
        return res.status(200).json({
            queueId: id,
            stats: {
                ...stats,
                throughputLastHour: completedLastHour,
                avgDurationMs: durationAggregate._avg.durationMs || 0,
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
exports.getQueueStats = getQueueStats;
//# sourceMappingURL=queue.controller.js.map