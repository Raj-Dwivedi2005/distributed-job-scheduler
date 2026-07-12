import { Router } from "express";
import {
  createOrganization,
  getOrganizations,
  updateOrganization,
  deleteOrganization,
} from "../controllers/organization.controller";
import { authenticate } from "../middleware/auth.middleware";

const router = Router();

router.post("/", authenticate, createOrganization);
router.get("/", authenticate, getOrganizations);
router.put("/:id", authenticate, updateOrganization);
router.delete("/:id", authenticate, deleteOrganization);

export default router;