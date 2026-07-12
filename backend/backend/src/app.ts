import express from "express";
import cors from "cors";
import morgan from "morgan";
import authRoutes from "./routes/auth.routes";
import organizationRoutes from "./routes/organization.routes";
import projectRoutes from "./routes/project.routes";
import queueRoutes from "./routes/queue.routes";
import jobRoutes from "./routes/job.routes";
import workerRoutes from "./routes/worker.routes";

const app = express();

app.use(cors());
app.use(express.json());
app.use(morgan("dev"));

app.use("/api/auth", authRoutes);
app.use("/api/organizations", organizationRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/queues", queueRoutes);
app.use("/api/jobs", jobRoutes);
app.use("/api/workers", workerRoutes);

app.get("/", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Distributed Job Scheduler API is running 🚀",
  });
});

export default app;