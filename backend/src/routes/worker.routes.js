"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const worker_controller_1 = require("../controllers/worker.controller");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = (0, express_1.Router)();
router.get("/", auth_middleware_1.authenticate, worker_controller_1.getWorkers);
router.get("/throughput", auth_middleware_1.authenticate, worker_controller_1.getThroughput);
exports.default = router;
//# sourceMappingURL=worker.routes.js.map