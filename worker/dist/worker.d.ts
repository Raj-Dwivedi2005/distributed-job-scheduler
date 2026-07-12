export declare class WorkerService {
    private workerName;
    private concurrency;
    private heartbeatIntervalMs;
    private pollIntervalMs;
    private active;
    private heartbeatTimer?;
    private pollTimer?;
    private runner;
    private shuttingDown;
    constructor(workerName: string, concurrency?: number, pollIntervalMs?: number, heartbeatIntervalMs?: number);
    start(): Promise<void>;
    private startHeartbeatLoop;
    private startPollingLoop;
    shutdown(): Promise<void>;
}
//# sourceMappingURL=worker.d.ts.map