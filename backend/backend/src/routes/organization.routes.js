"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const organization_controller_1 = require("../controllers/organization.controller");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = (0, express_1.Router)();
router.post("/", auth_middleware_1.authenticate, organization_controller_1.createOrganization);
router.get("/", auth_middleware_1.authenticate, organization_controller_1.getOrganizations);
router.put("/:id", auth_middleware_1.authenticate, organization_controller_1.updateOrganization);
router.delete("/:id", auth_middleware_1.authenticate, organization_controller_1.deleteOrganization);
exports.default = router;
//# sourceMappingURL=organization.routes.js.map