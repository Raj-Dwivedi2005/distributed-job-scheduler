import { Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware";
export declare const createProject: (req: AuthRequest, res: Response) => Promise<Response<any, Record<string, any>>>;
export declare const getProjects: (req: AuthRequest, res: Response) => Promise<Response<any, Record<string, any>>>;
export declare const updateProject: (req: AuthRequest, res: Response) => Promise<Response<any, Record<string, any>>>;
export declare const deleteProject: (req: AuthRequest, res: Response) => Promise<Response<any, Record<string, any>>>;
//# sourceMappingURL=project.controller.d.ts.map