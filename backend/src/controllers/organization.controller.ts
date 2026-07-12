import { Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware";
import prisma from "../config/prisma";

export const createOrganization = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const { name } = req.body;

    if (!name) {
      return res.status(400).json({
        message: "Organization name is required",
      });
    }

    const organization = await prisma.organization.create({
      data: {
        name,
        ownerId: req.user!.id,
      },
    });

    return res.status(201).json({
      message: "Organization created successfully",
      organization,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

// 👇 Add this function below createOrganization

export const getOrganizations = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const organizations = await prisma.organization.findMany({
      where: {
        ownerId: req.user!.id,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return res.status(200).json({
      organizations,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

export const updateOrganization = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const id = req.params.id as string;
    const name = req.body.name as string;

    const organization = await prisma.organization.findFirst({
      where: {
        id,
        ownerId: req.user!.id,
      },
    });

    if (!organization) {
      return res.status(404).json({
        message: "Organization not found",
      });
    }

    const updatedOrganization = await prisma.organization.update({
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
  } catch (error) {
    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

export const deleteOrganization = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const id = req.params.id as string;

    const organization = await prisma.organization.findFirst({
      where: {
        id,
        ownerId: req.user!.id,
      },
    });

    if (!organization) {
      return res.status(404).json({
        message: "Organization not found",
      });
    }

    await prisma.organization.delete({
      where: {
        id,
      },
    });

    return res.status(200).json({
      message: "Organization deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      message: "Internal server error",
    });
  }
};