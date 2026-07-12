"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const project_controller_1 = require("../controllers/project.controller");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = (0, express_1.Router)();
router.post("/", auth_middleware_1.authenticate, project_controller_1.createProject);
router.get("/:organizationId", auth_middleware_1.authenticate, project_controller_1.getProjects);
router.put("/:id", auth_middleware_1.authenticate, project_controller_1.updateProject);
router.delete("/:id", auth_middleware_1.authenticate, project_controller_1.deleteProject);
exports.default = router;
//# sourceMappingURL=project.routes.js.map