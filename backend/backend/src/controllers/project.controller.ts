import { Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware";
import prisma from "../config/prisma";

// Create Project
export const createProject = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const { name, organizationId } = req.body;

    if (!name || !organizationId) {
      return res.status(400).json({
        message: "Project name and organizationId are required",
      });
    }

    const organization = await prisma.organization.findFirst({
      where: {
        id: organizationId,
        ownerId: req.user!.id,
      },
    });

    if (!organization) {
      return res.status(404).json({
        message: "Organization not found",
      });
    }

    const project = await prisma.project.create({
      data: {
        name,
        organizationId,
      },
    });

    return res.status(201).json({
      message: "Project created successfully",
      project,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

// Get Projects of an Organization
export const getProjects = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const organizationId = req.params.organizationId as string;

    const organization = await prisma.organization.findFirst({
      where: {
        id: organizationId,
        ownerId: req.user!.id,
      },
    });

    if (!organization) {
      return res.status(404).json({
        message: "Organization not found",
      });
    }

    const projects = await prisma.project.findMany({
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
  } catch (error) {
    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

// Update Project
export const updateProject = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const id = req.params.id as string;
    const name = req.body.name as string;

    const project = await prisma.project.findUnique({
      where: { id },
      include: {
        organization: true,
      },
    });

    if (!project || project.organization.ownerId !== req.user!.id) {
      return res.status(404).json({
        message: "Project not found",
      });
    }

    const updatedProject = await prisma.project.update({
      where: { id },
      data: {
        name,
      },
    });

    return res.status(200).json({
      message: "Project updated successfully",
      project: updatedProject,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

// Delete Project
export const deleteProject = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const id = req.params.id as string;

    const project = await prisma.project.findUnique({
      where: { id },
      include: {
        organization: true,
      },
    });

    if (!project || project.organization.ownerId !== req.user!.id) {
      return res.status(404).json({
        message: "Project not found",
      });
    }

    await prisma.project.delete({
      where: { id },
    });

    return res.status(200).json({
      message: "Project deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      message: "Internal server error",
    });
  }
};