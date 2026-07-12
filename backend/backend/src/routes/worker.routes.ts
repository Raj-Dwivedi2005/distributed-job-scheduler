import { Router } from "express";
import { getWorkers, getThroughput } from "../controllers/worker.controller";
import { authenticate } from "../middleware/auth.middleware";

const router = Router();

router.get("/", authenticate, getWorkers);
router.get("/throughput", authenticate, getThroughput);

export default router;
