import { Router } from "express";
import {
  createQueue,
  getQueues,
  updateQueue,
  deleteQueue,
  getQueueStats,
} from "../controllers/queue.controller";
import { authenticate } from "../middleware/auth.middleware";

const router = Router();

router.post("/", authenticate, createQueue);
router.get("/project/:projectId", authenticate, getQueues);
router.patch("/:id", authenticate, updateQueue);
router.delete("/:id", authenticate, deleteQueue);
router.get("/:id/stats", authenticate, getQueueStats);

export default router;
