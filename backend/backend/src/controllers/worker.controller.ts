import { Response, Request } from "express";
import prisma from "../config/prisma";
import { AuthRequest } from "../middleware/auth.middleware";

// List all workers with their latest heartbeats
export const getWorkers = async (_req: Request, res: Response) => {
  try {
    const workers = await prisma.worker.findMany({
      orderBy: {
        updatedAt: "desc",
      },
      include: {
        heartbeats: {
          orderBy: {
            timestamp: "desc",
          },
          take: 10,
        },
      },
    });

    return res.status(200).json({
      workers,
    });
  } catch (error: any) {
    return res.status(500).json({
      message: "Internal server error",
      error: error.message,
    });
  }
};

// Get throughput metrics over the last 24 hours (completed and failed executions by hour)
export const getThroughput = async (_req: Request, res: Response) => {
  try {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const executions = await prisma.jobExecution.findMany({
      where: {
        startedAt: {
          gte: twentyFourHoursAgo,
        },
        status: {
          in: ["COMPLETED", "FAILED"],
        },
      },
      select: {
        status: true,
        startedAt: true,
      },
    });

    // Bucket by hour
    const hourlyData: Record<string, { hour: string; completed: number; failed: number }> = {};

    // Initialize all 24 hours
    for (let i = 23; i >= 0; i--) {
      const d = new Date(Date.now() - i * 60 * 60 * 1000);
      d.setMinutes(0, 0, 0);
      const key = d.toISOString();
      // Human-readable hour e.g. "14:00"
      const hourStr = `${String(d.getHours()).padStart(2, "0")}:00`;
      hourlyData[key] = {
        hour: hourStr,
        completed: 0,
        failed: 0,
      };
    }

    executions.forEach((exec) => {
      const d = new Date(exec.startedAt);
      d.setMinutes(0, 0, 0);
      const key = d.toISOString();

      if (hourlyData[key]) {
        if (exec.status === "COMPLETED") {
          hourlyData[key].completed += 1;
        } else if (exec.status === "FAILED") {
          hourlyData[key].failed += 1;
        }
      }
    });

    const throughput = Object.keys(hourlyData)
      .sort()
      .map((key) => ({
        timestamp: key,
        ...hourlyData[key],
      }));

    return res.status(200).json({
      throughput,
    });
  } catch (error: any) {
    return res.status(500).json({
      message: "Internal server error",
      error: error.message,
    });
  }
};
