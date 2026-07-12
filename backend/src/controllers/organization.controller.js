"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteOrganization = exports.updateOrganization = exports.getOrganizations = exports.createOrganization = void 0;
const prisma_1 = __importDefault(require("../config/prisma"));
const createOrganization = async (req, res) => {
    try {
        const { name } = req.body;
        if (!name) {
            return res.status(400).json({
                message: "Organization name is required",
            });
        }
        const organization = await prisma_1.default.organization.create({
            data: {
                name,
                ownerId: req.user.id,
            },
        });
        return res.status(201).json({
            message: "Organization created successfully",
            organization,
        });
    }
    catch (error) {
        return res.status(500).json({
            message: "Internal server error",
        });
    }
};
exports.createOrganization = createOrganization;
// 👇 Add this function below createOrganization
const getOrganizations = async (req, res) => {
    try {
        const organizations = await prisma_1.default.organization.findMany({
            where: {
                ownerId: req.user.id,
            },
            orderBy: {
                createdAt: "desc",
            },
        });
        return res.status(200).json({
            organizations,
        });
    }
    catch (error) {
        return res.status(500).json({
            message: "Internal server error",
        });
    }
};
exports.getOrganizations = getOrganizations;
const updateOrganization = async (req, res) => {
    try {
        const id = req.params.id;
        const name = req.body.name;
        const organization = await prisma_1.default.organization.findFirst({
            where: {
                id,
                ownerId: req.user.id,
            },
        });
        if (!organization) {
            return res.status(404).json({
                message: "Organization not found",
            });
        }
        const updatedOrganization = await prisma_1.default.organization.update({
            where: {
                id,
            },
            data: {
                name,
            },
        });
        return res.status(200).json({
            message: "Organization updated successfully",
            organization: updatedOrganization,
        });
    }
    catch (error) {
        return res.status(500).json({
            message: "Internal server error",
        });
    }
};
exports.updateOrganization = updateOrganization;
const deleteOrganization = async (req, res) => {
    try {
        const id = req.params.id;
        const organization = await prisma_1.default.organization.findFirst({
            where: {
                id,
                ownerId: req.user.id,
            },
        });
        if (!organization) {
            return res.status(404).json({
                message: "Organization not found",
            });
        }
        await prisma_1.default.organization.delete({
            where: {
                id,
            },
        });
        return res.status(200).json({
            message: "Organization deleted successfully",
        });
    }
    catch (error) {
        return res.status(500).json({
            message: "Internal server error",
        });
    }
};
exports.deleteOrganization = deleteOrganization;
//# sourceMappingURL=organization.controller.js.map