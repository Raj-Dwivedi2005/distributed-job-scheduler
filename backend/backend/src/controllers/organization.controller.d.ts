import { Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware";
export declare const createOrganization: (req: AuthRequest, res: Response) => Promise<Response<any, Record<string, any>>>;
export declare const getOrganizations: (req: AuthRequest, res: Response) => Promise<Response<any, Record<string, any>>>;
export declare const updateOrganization: (req: AuthRequest, res: Response) => Promise<Response<any, Record<string, any>>>;
export declare const deleteOrganization: (req: AuthRequest, res: Response) => Promise<Response<any, Record<string, any>>>;
//# sourceMappingURL=organization.controller.d.ts.map