import { Request, Response, NextFunction } from "express";
interface JwtPayload {
    id: string;
    email: string;
}
export interface AuthRequest extends Request {
    user?: JwtPayload;
}
export declare const authenticate: (req: AuthRequest, res: Response, next: NextFunction) => void;
export {};
//# sourceMappingURL=auth.middleware.d.ts.map