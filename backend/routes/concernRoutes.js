// Student Concerns & Project Reassignment routes.
// Mounted at /api/concerns in server.js.

import express from "express";

import {
    handleSubmitConcern,
    handleListConcerns,
    handleGetConcernStats,
    handleGetConcernById,
    handleReviewConcern,
    handleReassignProject,
} from "../controllers/concernController.js";

import {
    authenticateUser,
    authorizeRoles,
} from "../middleware/authMiddleware.js";

import { doubleCsrfProtection } from "../middleware/csrfMiddleware.js";

const router = express.Router();

// Student submits a new concern about their active allocation
router.post(
    "/",
    authenticateUser,
    authorizeRoles("STUDENT"),
    doubleCsrfProtection,
    handleSubmitConcern
);

// List concerns — Admin (all), Faculty (supervised), Student (own)
router.get(
    "/",
    authenticateUser,
    authorizeRoles("ADMIN", "FACULTY", "STUDENT"),
    handleListConcerns
);

// Concern statistics for dashboard KPI cards
router.get(
    "/stats",
    authenticateUser,
    authorizeRoles("ADMIN", "FACULTY", "STUDENT"),
    handleGetConcernStats
);

// Single concern detail
router.get(
    "/:id",
    authenticateUser,
    authorizeRoles("ADMIN", "FACULTY", "STUDENT"),
    handleGetConcernById
);

// Faculty/Admin review decision: approve / reject / under discussion
router.patch(
    "/:id/review",
    authenticateUser,
    authorizeRoles("ADMIN", "FACULTY"),
    doubleCsrfProtection,
    handleReviewConcern
);

// Faculty/Admin reassign student to a different project
router.patch(
    "/:id/reassign",
    authenticateUser,
    authorizeRoles("ADMIN", "FACULTY"),
    doubleCsrfProtection,
    handleReassignProject
);

// SRS alias for project reassignment
router.post(
    "/:id/change-project",
    authenticateUser,
    authorizeRoles("ADMIN", "FACULTY"),
    doubleCsrfProtection,
    handleReassignProject
);

export default router;