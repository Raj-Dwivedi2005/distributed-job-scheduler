import { Router } from "express";
import {
  createJob,
  createBatch,
  getJobs,
  getJobDetails,
  retryJob,
  cancelJob,
} from "../controllers/job.controller";
import { authenticate } from "../middleware/auth.middleware";

const router = Router();

router.post("/", authenticate, createJob);
router.post("/batch", authenticate, createBatch);
router.get("/", authenticate, getJobs);
router.get("/:id", authenticate, getJobDetails);
router.post("/:id/retry", authenticate, retryJob);
router.post("/:id/cancel", authenticate, cancelJob);

export default router;
