"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteProject = exports.updateProject = exports.getProjects = exports.createProject = void 0;
const prisma_1 = __importDefault(require("../config/prisma"));
// Create Project
const createProject = async (req, res) => {
    try {
        const { name, organizationId } = req.body;
        if (!name || !organizationId) {
            return res.status(400).json({
                message: "Project name and organizationId are required",
            });
        }
        const organization = await prisma_1.default.organization.findFirst({
            where: {
                id: organizationId,
                ownerId: req.user.id,
            },
        });
        if (!organization) {
            return res.status(404).json({
                message: "Organization not found",
            });
        }
        const project = await prisma_1.default.project.create({
            data: {
                name,
                organizationId,
            },
        });
        return res.status(201).json({
            message: "Project created successfully",
            project,
        });
    }
    catch (error) {
        return res.status(500).json({
            message: "Internal server error",
        });
    }
};
exports.createProject = createProject;
// Get Projects of an Organization
const getProjects = async (req, res) => {
    try {
        const organizationId = req.params.organizationId;
        const organization = await prisma_1.default.organization.findFirst({
            where: {
                id: organizationId,
                ownerId: req.user.id,
            },
        });
        if (!organization) {
            return res.status(404).json({
                message: "Organization not found",
            });
        }
        const projects = await prisma_1.default.project.findMany({
            where: {
                organizationId,
            },
            orderBy: {
                createdAt: "desc",
            },
        });
        return res.status(200).json({
            projects,
        });
    }
    catch (error) {
        return res.status(500).json({
            message: "Internal server error",
        });
    }
};
exports.getProjects = getProjects;
// Update Project
const updateProject = async (req, res) => {
    try {
        const id = req.params.id;
        const name = req.body.name;
        const project = await prisma_1.default.project.findUnique({
            where: { id },
            include: {
                organization: true,
            },
        });
        if (!project || project.organization.ownerId !== req.user.id) {
            return res.status(404).json({
                message: "Project not found",
            });
        }
        const updatedProject = await prisma_1.default.project.update({
            where: { id },
            data: {
                name,
            },
        });
        return res.status(200).json({
            message: "Project updated successfully",
            project: updatedProject,
        });
    }
    catch (error) {
        return res.status(500).json({
            message: "Internal server error",
        });
    }
};
exports.updateProject = updateProject;
// Delete Project
const deleteProject = async (req, res) => {
    try {
        const id = req.params.id;
        const project = await prisma_1.default.project.findUnique({
            where: { id },
            include: {
                organization: true,
            },
        });
        if (!project || project.organization.ownerId !== req.user.id) {
            return res.status(404).json({
                message: "Project not found",
            });
        }
        await prisma_1.default.project.delete({
            where: { id },
        });
        return res.status(200).json({
            message: "Project deleted successfully",
        });
    }
    catch (error) {
        return res.status(500).json({
            message: "Internal server error",
        });
    }
};
exports.deleteProject = deleteProject;
//# sourceMappingURL=project.controller.js.map