import dotenv from "dotenv";
import os from "os";
import { WorkerService } from "./worker";

dotenv.config();

// Generate a unique worker name using the hostname and process pid
const hostname = os.hostname();
const pid = process.pid;
const defaultWorkerName = `worker-${hostname}-${pid}`;

const workerName = process.env.WORKER_NAME || defaultWorkerName;
const concurrency = process.env.CONCURRENCY ? parseInt(process.env.CONCURRENCY) : 5;
const pollInterval = process.env.POLL_INTERVAL_MS ? parseInt(process.env.POLL_INTERVAL_MS) : 1000;
const heartbeatInterval = process.env.HEARTBEAT_INTERVAL_MS ? parseInt(process.env.HEARTBEAT_INTERVAL_MS) : 5000;

console.log(`[BOOT] Initializing distributed job scheduler worker node...`);
console.log(`[BOOT] Name: ${workerName}`);
console.log(`[BOOT] Concurrency Capacity: ${concurrency}`);
console.log(`[BOOT] Polling Interval: ${pollInterval}ms`);
console.log(`[BOOT] Heartbeat Interval: ${heartbeatInterval}ms`);

const service = new WorkerService(
  workerName,
  concurrency,
  pollInterval,
  heartbeatInterval
);

service.start().then(() => {
  console.log(`[BOOT] Worker online and polling for background jobs. press CTRL+C to exit.`);
}).catch((err) => {
  console.error(`[BOOT ERROR] Worker failed to initialize:`, err);
  process.exit(1);
});
