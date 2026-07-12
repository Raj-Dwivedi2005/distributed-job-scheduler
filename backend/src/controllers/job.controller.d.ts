import { Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware";
export declare const createJob: (req: AuthRequest, res: Response) => Promise<Response<any, Record<string, any>>>;
export declare const createBatch: (req: AuthRequest, res: Response) => Promise<Response<any, Record<string, any>>>;
export declare const getJobs: (req: AuthRequest, res: Response) => Promise<Response<any, Record<string, any>>>;
export declare const getJobDetails: (req: AuthRequest, res: Response) => Promise<Response<any, Record<string, any>>>;
export declare const retryJob: (req: AuthRequest, res: Response) => Promise<Response<any, Record<string, any>>>;
export declare const cancelJob: (req: AuthRequest, res: Response) => Promise<Response<any, Record<string, any>>>;
//# sourceMappingURL=job.controller.d.ts.map