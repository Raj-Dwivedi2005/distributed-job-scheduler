"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const dotenv_1 = __importDefault(require("dotenv"));
const os_1 = __importDefault(require("os"));
const worker_1 = require("./worker");
dotenv_1.default.config();
// Generate a unique worker name using the hostname and process pid
const hostname = os_1.default.hostname();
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
const service = new worker_1.WorkerService(workerName, concurrency, pollInterval, heartbeatInterval);
service.start().then(() => {
    console.log(`[BOOT] Worker online and polling for background jobs. press CTRL+C to exit.`);
}).catch((err) => {
    console.error(`[BOOT ERROR] Worker failed to initialize:`, err);
    process.exit(1);
});
//# sourceMappingURL=index.js.map