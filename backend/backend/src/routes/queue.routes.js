"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const queue_controller_1 = require("../controllers/queue.controller");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = (0, express_1.Router)();
router.post("/", auth_middleware_1.authenticate, queue_controller_1.createQueue);
router.get("/project/:projectId", auth_middleware_1.authenticate, queue_controller_1.getQueues);
router.patch("/:id", auth_middleware_1.authenticate, queue_controller_1.updateQueue);
router.delete("/:id", auth_middleware_1.authenticate, queue_controller_1.deleteQueue);
router.get("/:id/stats", auth_middleware_1.authenticate, queue_controller_1.getQueueStats);
exports.default = router;
//# sourceMappingURL=queue.routes.js.map