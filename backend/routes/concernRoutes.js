// Student Concerns & Project Reassignment routes.
// Mounted at /api/concerns in server.js.

import express from "express";

import {
    handleSubmitConcern,
    handleListConcerns,
    handleGetConcernStats,
    handleGetConcernById,
    handleExportConcerns,
    handleDownloadConcernAttachment,
    handleReviewConcern,
    handleReassignProject,
} from "../controllers/concernController.js";
import { uploadConcernAttachment } from "../middleware/uploadMiddleware.js";

import {
    authenticateUser,
    authorizeRoles,
} from "../middleware/authMiddleware.js";

import { doubleCsrfProtection } from "../middleware/csrfMiddleware.js";

const router = express.Router();

const handleConcernUpload = (req, res, next) => {
    const contentType = String(req.headers["content-type"] || "").toLowerCase();
    if (!contentType.includes("multipart/form-data")) {
        return next();
    }
    return uploadConcernAttachment.single("attachment")(req, res, (err) => {
        if (err) {
            return res.status(400).json({
                success: false,
                message: err.message || "Invalid concern attachment upload.",
            });
        }
        return next();
    });
};

// Student submits a new concern about their active allocation
router.post(
    "/",
    authenticateUser,
    authorizeRoles("STUDENT"),
    doubleCsrfProtection,
    handleConcernUpload,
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

// Export concerns to Excel
router.get(
    "/export",
    authenticateUser,
    authorizeRoles("ADMIN", "FACULTY"),
    handleExportConcerns
);

// Download concern supporting document
router.get(
    "/:id/attachment",
    authenticateUser,
    authorizeRoles("ADMIN", "FACULTY", "STUDENT"),
    handleDownloadConcernAttachment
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