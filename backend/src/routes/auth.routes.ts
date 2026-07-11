import { Router, Response } from "express";
import { register, login } from "../controllers/auth.controller";
import {
  authenticate,
  AuthRequest,
} from "../middleware/auth.middleware";

const router = Router();

router.post("/register", register);

router.post("/login", login);

router.get(
  "/profile",
  authenticate,
  (req: AuthRequest, res: Response) => {
    res.json({
      message: "Protected route accessed successfully",
      user: req.user,
    });
  }
);

export default router;