export declare class JobRunner {
    private workerId;
    private runningJobIds;
    constructor(workerId: string);
    getActiveJobsCount(): number;
    claimJobs(maxJobsToClaim: number): Promise<any[]>;
    executeJob(job: any): Promise<void>;
}
//# sourceMappingURL=jobRunner.d.ts.map