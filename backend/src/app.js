"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const morgan_1 = __importDefault(require("morgan"));
const auth_routes_1 = __importDefault(require("./routes/auth.routes"));
const organization_routes_1 = __importDefault(require("./routes/organization.routes"));
const project_routes_1 = __importDefault(require("./routes/project.routes"));
const queue_routes_1 = __importDefault(require("./routes/queue.routes"));
const job_routes_1 = __importDefault(require("./routes/job.routes"));
const worker_routes_1 = __importDefault(require("./routes/worker.routes"));
const app = (0, express_1.default)();
app.use((0, cors_1.default)());
app.use(express_1.default.json());
app.use((0, morgan_1.default)("dev"));
app.use("/api/auth", auth_routes_1.default);
app.use("/api/organizations", organization_routes_1.default);
app.use("/api/projects", project_routes_1.default);
app.use("/api/queues", queue_routes_1.default);
app.use("/api/jobs", job_routes_1.default);
app.use("/api/workers", worker_routes_1.default);
app.get("/", (_req, res) => {
    res.status(200).json({
        success: true,
        message: "Distributed Job Scheduler API is running 🚀",
    });
});
exports.default = app;
//# sourceMappingURL=app.js.map