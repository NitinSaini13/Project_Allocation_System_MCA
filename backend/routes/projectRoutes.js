// Project Ideas & Marketplace routes.
// Mounted at /api/projects in server.js.

import express from "express";

import {
    getProjects,
    getProjectLookups,
    getProject,
    createProjectIdea,
    updateProjectIdea,
    updateProjectAvailability,
    updateProjectMultiTeam,
    deleteProjectIdea,
} from "../controllers/projectController.js";

import {
    authenticateUser,
    authorizeRoles,
} from "../middleware/authMiddleware.js";

import { doubleCsrfProtection } from "../middleware/csrfMiddleware.js";

const router = express.Router();

// Lookup tags (Category / SDG / Domain) — must be BEFORE /:id.
router.get("/lookups", authenticateUser, getProjectLookups);

// List projects — all authenticated roles.
router.get("/", authenticateUser, getProjects);

// Create project — Admin & Faculty only.
router.post(
    "/",
    authenticateUser,
    authorizeRoles("ADMIN", "FACULTY"),
    doubleCsrfProtection,
    createProjectIdea
);

// Single project details.
router.get("/:id", authenticateUser, getProject);

// Edit project — Admin (any) & Faculty (own only, enforced in service).
router.patch(
    "/:id",
    authenticateUser,
    authorizeRoles("ADMIN", "FACULTY"),
    doubleCsrfProtection,
    updateProjectIdea
);

// Manage availability — Admin only.
router.patch(
    "/:id/availability",
    authenticateUser,
    authorizeRoles("ADMIN"),
    doubleCsrfProtection,
    updateProjectAvailability
);

// Toggle multi-team eligibility — Admin & Faculty (via Project Ideas page).
router.patch(
    "/:id/multi-team",
    authenticateUser,
    authorizeRoles("ADMIN", "FACULTY"),
    doubleCsrfProtection,
    updateProjectMultiTeam
);

// Soft-delete unassigned project idea — Admin & Faculty.
router.delete(
    "/:id",
    authenticateUser,
    authorizeRoles("ADMIN", "FACULTY"),
    doubleCsrfProtection,
    deleteProjectIdea
);

export default router;
