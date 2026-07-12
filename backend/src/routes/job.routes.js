"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const job_controller_1 = require("../controllers/job.controller");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = (0, express_1.Router)();
router.post("/", auth_middleware_1.authenticate, job_controller_1.createJob);
router.post("/batch", auth_middleware_1.authenticate, job_controller_1.createBatch);
router.get("/", auth_middleware_1.authenticate, job_controller_1.getJobs);
router.get("/:id", auth_middleware_1.authenticate, job_controller_1.getJobDetails);
router.post("/:id/retry", auth_middleware_1.authenticate, job_controller_1.retryJob);
router.post("/:id/cancel", auth_middleware_1.authenticate, job_controller_1.cancelJob);
exports.default = router;
//# sourceMappingURL=job.routes.js.map