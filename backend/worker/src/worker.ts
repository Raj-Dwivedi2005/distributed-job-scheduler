import { PrismaClient } from "@prisma/client";
import os from "os";
import { JobRunner } from "./jobRunner";

const prisma = new PrismaClient();

export class WorkerService {
  private workerName: string;
  private concurrency: number;
  private heartbeatIntervalMs: number;
  private pollIntervalMs: number;
  private active: boolean = false;
  private heartbeatTimer?: NodeJS.Timeout;
  private pollTimer?: NodeJS.Timeout;
  private runner: JobRunner;
  private shuttingDown: boolean = false;

  constructor(
    workerName: string,
    concurrency: number = 10,
    pollIntervalMs: number = 1000,
    heartbeatIntervalMs: number = 5000
  ) {
    this.workerName = workerName;
    this.concurrency = concurrency;
    this.pollIntervalMs = pollIntervalMs;
    this.heartbeatIntervalMs = heartbeatIntervalMs;
    this.runner = new JobRunner(workerName);
  }

  // Register worker in the database and start loops
  public async start(): Promise<void> {
    if (this.active) return;
    this.active = true;
    this.shuttingDown = false;

    console.log(`[WORKER START] Registering worker ${this.workerName} with concurrency ${this.concurrency}`);

    try {
      // Upsert worker record in database
      await prisma.worker.upsert({
        where: { name: this.workerName },
        update: { status: "ACTIVE", concurrency: this.concurrency, updatedAt: new Date() },
        create: { name: this.workerName, status: "ACTIVE", concurrency: this.concurrency },
      });

      // Write startup log
      console.log(`[WORKER START] Worker ${this.workerName} registered successfully. Starting loops.`);

      // Start loops
      this.startHeartbeatLoop();
      this.startPollingLoop();

      // Hook process termination signals for graceful shutdown
      process.on("SIGINT", () => this.shutdown());
      process.on("SIGTERM", () => this.shutdown());
    } catch (error) {
      console.error("[WORKER START ERROR] Failed to start worker:", error);
      this.active = false;
    }
  }

  // Periodic heartbeat reporting
  private startHeartbeatLoop(): void {
    const sendHeartbeat = async () => {
      if (this.shuttingDown) return;

      try {
        const totalMem = os.totalmem();
        const freeMem = os.freemem();
        const memoryUsage = ((totalMem - freeMem) / totalMem) * 100;

        // Mock CPU usage based on loadavg or random activity
        const load = os.loadavg()[0] || 0;
        const cpusCount = os.cpus().length || 1;
        const cpuUsage = Math.min(100, (load / cpusCount) * 100 + Math.random() * 5);

        const activeJobsCount = this.runner.getActiveJobsCount();

        // 1. Fetch worker record
        const workerRecord = await prisma.worker.findUnique({
          where: { name: this.workerName },
        });

        if (workerRecord) {
          // 2. Create Heartbeat log
          await prisma.workerHeartbeat.create({
            data: {
              workerId: workerRecord.id,
              cpuUsage,
              memoryUsage,
              activeJobsCount,
            },
          });

          // 3. Update worker active timestamp
          await prisma.worker.update({
            where: { id: workerRecord.id },
            data: {
              updatedAt: new Date(),
              status: "ACTIVE",
            },
          });
        }
      } catch (error) {
        console.error("[HEARTBEAT ERROR] Failed to report heartbeat:", error);
      }

      this.heartbeatTimer = setTimeout(sendHeartbeat, this.heartbeatIntervalMs);
    };

    sendHeartbeat();
  }

  // Periodic job polling loop
  private startPollingLoop(): void {
    const poll = async () => {
      if (this.shuttingDown) return;

      const activeJobs = this.runner.getActiveJobsCount();
      const slotsLeft = this.concurrency - activeJobs;

      if (slotsLeft > 0) {
        try {
          const claimed = await this.runner.claimJobs(slotsLeft);

          if (claimed.length > 0) {
            console.log(`[POLL] Claimed ${claimed.length} jobs to process.`);
            claimed.forEach((job) => {
              // Execute job asynchronously so we don't block the poll loop
              this.runner.executeJob(job).catch((err) => {
                console.error(`[EXECUTION FATAL] Job ${job.id} crashed:`, err);
              });
            });
          }
        } catch (error) {
          console.error("[POLL ERROR] Error claiming or starting jobs:", error);
        }
      }

      this.pollTimer = setTimeout(poll, this.pollIntervalMs);
    };

    poll();
  }

  // Graceful shutdown handling
  public async shutdown(): Promise<void> {
    if (this.shuttingDown) return;
    this.shuttingDown = true;
    this.active = false;

    console.log(`[SHUTDOWN] Initiating graceful shutdown for worker ${this.workerName}...`);

    if (this.heartbeatTimer) clearTimeout(this.heartbeatTimer);
    if (this.pollTimer) clearTimeout(this.pollTimer);

    // Stop process listener defaults to prevent double-hooks
    process.removeAllListeners("SIGINT");
    process.removeAllListeners("SIGTERM");

    try {
      // Update worker status to TERMINATED
      await prisma.worker.update({
        where: { name: this.workerName },
        data: {
          status: "TERMINATED",
          updatedAt: new Date(),
        },
      });

      // Wait for running jobs to finish
      let waitTime = 0;
      const timeout = 15000; // max wait 15 seconds
      const checkInterval = 500;

      while (this.runner.getActiveJobsCount() > 0 && waitTime < timeout) {
        console.log(
          `[SHUTDOWN] Waiting for ${this.runner.getActiveJobsCount()} running jobs to finish... (${waitTime}ms/${timeout}ms)`
        );
        await new Promise((resolve) => setTimeout(resolve, checkInterval));
        waitTime += checkInterval;
      }

      const activeJobsLeft = this.runner.getActiveJobsCount();
      if (activeJobsLeft > 0) {
        console.warn(`[SHUTDOWN] Timeout reached. Terminating worker. ${activeJobsLeft} jobs forced to abort.`);
        // Mark aborted jobs back to QUEUED or failed
        // For simplicity, let them time out or reset them to QUEUED
      } else {
        console.log("[SHUTDOWN] All running jobs finished successfully. Exiting clean.");
      }
    } catch (err) {
      console.error("[SHUTDOWN ERROR] Failed during worker shutdown cleanup:", err);
    } finally {
      // Close database connection and exit
      await prisma.$disconnect();
      console.log(`[SHUTDOWN] Worker ${this.workerName} offline.`);
      process.exit(0);
    }
  }
}
