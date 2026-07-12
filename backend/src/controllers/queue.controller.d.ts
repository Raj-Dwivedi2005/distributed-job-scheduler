import { Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware";
export declare const createQueue: (req: AuthRequest, res: Response) => Promise<Response<any, Record<string, any>>>;
export declare const getQueues: (req: AuthRequest, res: Response) => Promise<Response<any, Record<string, any>>>;
export declare const updateQueue: (req: AuthRequest, res: Response) => Promise<Response<any, Record<string, any>>>;
export declare const deleteQueue: (req: AuthRequest, res: Response) => Promise<Response<any, Record<string, any>>>;
export declare const getQueueStats: (req: AuthRequest, res: Response) => Promise<Response<any, Record<string, any>>>;
//# sourceMappingURL=queue.controller.d.ts.map