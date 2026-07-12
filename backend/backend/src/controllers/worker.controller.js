"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getThroughput = exports.getWorkers = void 0;
const prisma_1 = __importDefault(require("../config/prisma"));
// List all workers with their latest heartbeats
const getWorkers = async (_req, res) => {
    try {
        const workers = await prisma_1.default.worker.findMany({
            orderBy: {
                updatedAt: "desc",
            },
            include: {
                heartbeats: {
                    orderBy: {
                        timestamp: "desc",
                    },
                    take: 10,
                },
            },
        });
        return res.status(200).json({
            workers,
        });
    }
    catch (error) {
        return res.status(500).json({
            message: "Internal server error",
            error: error.message,
        });
    }
};
exports.getWorkers = getWorkers;
// Get throughput metrics over the last 24 hours (completed and failed executions by hour)
const getThroughput = async (_req, res) => {
    try {
        const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const executions = await prisma_1.default.jobExecution.findMany({
            where: {
                startedAt: {
                    gte: twentyFourHoursAgo,
                },
                status: {
                    in: ["COMPLETED", "FAILED"],
                },
            },
            select: {
                status: true,
                startedAt: true,
            },
        });
        // Bucket by hour
        const hourlyData = {};
        // Initialize all 24 hours
        for (let i = 23; i >= 0; i--) {
            const d = new Date(Date.now() - i * 60 * 60 * 1000);
            d.setMinutes(0, 0, 0);
            const key = d.toISOString();
            // Human-readable hour e.g. "14:00"
            const hourStr = `${String(d.getHours()).padStart(2, "0")}:00`;
            hourlyData[key] = {
                hour: hourStr,
                completed: 0,
                failed: 0,
            };
        }
        executions.forEach((exec) => {
            const d = new Date(exec.startedAt);
            d.setMinutes(0, 0, 0);
            const key = d.toISOString();
            if (hourlyData[key]) {
                if (exec.status === "COMPLETED") {
                    hourlyData[key].completed += 1;
                }
                else if (exec.status === "FAILED") {
                    hourlyData[key].failed += 1;
                }
            }
        });
        const throughput = Object.keys(hourlyData)
            .sort()
            .map((key) => ({
            timestamp: key,
            ...hourlyData[key],
        }));
        return res.status(200).json({
            throughput,
        });
    }
    catch (error) {
        return res.status(500).json({
            message: "Internal server error",
            error: error.message,
        });
    }
};
exports.getThroughput = getThroughput;
//# sourceMappingURL=worker.controller.js.map