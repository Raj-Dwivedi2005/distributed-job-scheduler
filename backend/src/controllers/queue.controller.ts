import { Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware";
import prisma from "../config/prisma";

// Helper: Verify if project belongs to user
const verifyProjectOwner = async (projectId: string, userId: string): Promise<boolean> => {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      organization: true,
    },
  });
  return !!(project && project.organization.ownerId === userId);
};

// Helper: Verify if queue belongs to user
const verifyQueueOwner = async (queueId: string, userId: string): Promise<boolean> => {
  const queue = await prisma.queue.findUnique({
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
export const createQueue = async (req: AuthRequest, res: Response) => {
  try {
    const { name, projectId, priority, concurrencyLimit, retryPolicy } = req.body;

    if (!name || !projectId) {
      return res.status(400).json({
        message: "Queue name and projectId are required",
      });
    }

    // Auth check
    const isOwner = await verifyProjectOwner(projectId, req.user!.id);
    if (!isOwner) {
      return res.status(403).json({
        message: "Forbidden: You do not own this project",
      });
    }

    // Check if duplicate queue in project
    const existingQueue = await prisma.queue.findFirst({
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
    let retryPolicyId: string | null = null;
    if (retryPolicy) {
      const { strategy, maxRetries, delayMs, backoffFactor } = retryPolicy;
      const createdPolicy = await prisma.retryPolicy.create({
        data: {
          strategy: strategy || "FIXED",
          maxRetries: maxRetries !== undefined ? Number(maxRetries) : 3,
          delayMs: delayMs !== undefined ? Number(delayMs) : 1000,
          backoffFactor: backoffFactor !== undefined ? Number(backoffFactor) : 2.0,
        },
      });
      retryPolicyId = createdPolicy.id;
    }

    const queue = await prisma.queue.create({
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
  } catch (error: any) {
    return res.status(500).json({
      message: "Internal server error",
      error: error.message,
    });
  }
};

// Get Queues for a Project
export const getQueues = async (req: AuthRequest, res: Response) => {
  try {
    const projectId = req.params.projectId as string;

    const isOwner = await verifyProjectOwner(projectId, req.user!.id);
    if (!isOwner) {
      return res.status(403).json({
        message: "Forbidden: You do not own this project",
      });
    }

    const queues = await prisma.queue.findMany({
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
  } catch (error: any) {
    return res.status(500).json({
      message: "Internal server error",
      error: error.message,
    });
  }
};

// Update Queue
export const updateQueue = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    const { priority, concurrencyLimit, paused, retryPolicy } = req.body;

    const isOwner = await verifyQueueOwner(id, req.user!.id);
    if (!isOwner) {
      return res.status(403).json({
        message: "Forbidden: You do not own this queue",
      });
    }

    const currentQueue = await prisma.queue.findUnique({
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
        await prisma.retryPolicy.update({
          where: { id: currentQueue.retryPolicyId },
          data: {
            strategy: strategy || undefined,
            maxRetries: maxRetries !== undefined ? Number(maxRetries) : undefined,
            delayMs: delayMs !== undefined ? Number(delayMs) : undefined,
            backoffFactor: backoffFactor !== undefined ? Number(backoffFactor) : undefined,
          },
        });
      } else {
        const newPolicy = await prisma.retryPolicy.create({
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

    const updatedQueue = await prisma.queue.update({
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
  } catch (error: any) {
    return res.status(500).json({
      message: "Internal server error",
      error: error.message,
    });
  }
};

// Delete Queue
export const deleteQueue = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;

    const isOwner = await verifyQueueOwner(id, req.user!.id);
    if (!isOwner) {
      return res.status(403).json({
        message: "Forbidden: You do not own this queue",
      });
    }

    // Delete queue. Prisma cascade will delete associated jobs/DLQ entries.
    const queue = await prisma.queue.findUnique({
      where: { id },
    });

    if (!queue) {
      return res.status(404).json({
        message: "Queue not found",
      });
    }

    await prisma.queue.delete({
      where: { id },
    });

    // Also delete orphan retry policy if applicable
    if (queue.retryPolicyId) {
      await prisma.retryPolicy.delete({
        where: { id: queue.retryPolicyId },
      }).catch(() => {}); // ignore error if shared or constraint prevents
    }

    return res.status(200).json({
      message: "Queue deleted successfully",
    });
  } catch (error: any) {
    return res.status(500).json({
      message: "Internal server error",
      error: error.message,
    });
  }
};

// Get Queue Statistics
export const getQueueStats = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;

    const isOwner = await verifyQueueOwner(id, req.user!.id);
    if (!isOwner) {
      return res.status(403).json({
        message: "Forbidden: You do not own this queue",
      });
    }

    // Get count of jobs by status
    const statusCounts = await prisma.job.groupBy({
      by: ["status"],
      where: {
        queueId: id,
      },
      _count: {
        id: true,
      },
    });

    // Get DLQ entries count
    const dlqCount = await prisma.deadLetterQueueEntry.count({
      where: {
        queueId: id,
      },
    });

    // Format counts
    const stats: Record<string, number> = {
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
      stats[group.status] = (group as any)._count.id;
    });

    // Calculate throughput: number of completed jobs in the last 1 hour
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const completedLastHour = await prisma.job.count({
      where: {
        queueId: id,
        status: "COMPLETED",
        completedAt: {
          gte: oneHourAgo,
        },
      },
    });

    // Calculate average execution duration for completed jobs
    const durationAggregate = await prisma.jobExecution.aggregate({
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
        avgDurationMs: (durationAggregate._avg as any).durationMs || 0,
      },
    });
  } catch (error: any) {
    return res.status(500).json({
      message: "Internal server error",
      error: error.message,
    });
  }
};
