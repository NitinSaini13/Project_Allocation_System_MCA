// Student Concerns & Project Reassignment — HTTP controllers.
// Response convention: { success, message, ... } with proper status codes.

import {
    submitConcern,
    listConcerns,
    getConcernById,
    reviewConcern,
    reassignProject,
    getConcernStats,
} from "../services/concernService.js";

export class AppError extends Error {
    constructor(message, statusCode = 400) {
        super(message);
        this.name = "AppError";
        this.statusCode = statusCode;
    }
}

const handleError = (res, error, fallbackMessage) => {
    if (error.name === "AppError") {
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message,
        });
    }

    console.error(`${fallbackMessage}:`, error);
    return res.status(500).json({
        success: false,
        message: fallbackMessage,
    });
};

// POST /api/concerns — Student submits a concern
export const handleSubmitConcern = async (req, res) => {
    try {
        const {
            allocationId,
            category,
            reasonSummary,
            detailedExplanation,
            attachmentUrl,
        } = req.body || {};

        if (!allocationId || !category || !reasonSummary || !detailedExplanation) {
            return res.status(400).json({
                success: false,
                message:
                    "Allocation ID, category, reason summary, and detailed explanation are required.",
            });
        }

        const validCategories = [
            "INTEREST_MISMATCH",
            "TECHNOLOGY_ISSUE",
            "TEAM_ISSUE",
            "PROJECT_DIFFICULTY",
        ];
        if (!validCategories.includes(category)) {
            return res.status(400).json({
                success: false,
                message:
                    "Invalid category. Must be INTEREST_MISMATCH, TECHNOLOGY_ISSUE, TEAM_ISSUE, or PROJECT_DIFFICULTY.",
            });
        }

        const concern = await submitConcern({
            studentUserId: req.user.id,
            allocationId: Number(allocationId),
            category,
            reasonSummary: String(reasonSummary).trim(),
            detailedExplanation: String(detailedExplanation).trim(),
            attachmentUrl: attachmentUrl ? String(attachmentUrl).trim() : null,
        });

        return res.status(201).json({
            success: true,
            message: "Concern submitted successfully.",
            concern,
        });
    } catch (error) {
        return handleError(res, error, "Unable to submit concern.");
    }
};

// GET /api/concerns — List concerns (role-scoped)
export const handleListConcerns = async (req, res) => {
    try {
        const result = await listConcerns(
            {
                page: req.query.page,
                limit: req.query.limit,
                search: req.query.search,
                status: req.query.status,
                category: req.query.category,
            },
            req.user
        );

        return res.status(200).json({
            success: true,
            message: "Concerns fetched successfully.",
            ...result,
        });
    } catch (error) {
        return handleError(res, error, "Unable to fetch concerns.");
    }
};

// GET /api/concerns/stats — Concern statistics
export const handleGetConcernStats = async (req, res) => {
    try {
        const stats = await getConcernStats(req.user);
        return res.status(200).json({
            success: true,
            message: "Concern statistics fetched successfully.",
            stats,
        });
    } catch (error) {
        return handleError(res, error, "Unable to fetch concern statistics.");
    }
};

// GET /api/concerns/:id — Single concern detail
export const handleGetConcernById = async (req, res) => {
    try {
        const concern = await getConcernById(Number(req.params.id), req.user);
        return res.status(200).json({
            success: true,
            message: "Concern fetched successfully.",
            concern,
        });
    } catch (error) {
        return handleError(res, error, "Unable to fetch concern details.");
    }
};

// PATCH /api/concerns/:id/review — Faculty/Admin review decision
export const handleReviewConcern = async (req, res) => {
    try {
        const { decision, reviewNotes } = req.body || {};

        if (!decision) {
            return res.status(400).json({
                success: false,
                message: "Review decision is required.",
            });
        }

        const validDecisions = ["APPROVED", "REJECTED", "UNDER_DISCUSSION"];
        const upperDecision = String(decision).toUpperCase();
        if (!validDecisions.includes(upperDecision)) {
            return res.status(400).json({
                success: false,
                message:
                    "Invalid decision. Must be APPROVED, REJECTED, or UNDER_DISCUSSION.",
            });
        }

        const concern = await reviewConcern({
            concernId: Number(req.params.id),
            decision: upperDecision,
            actorUser: req.user,
            reviewNotes: reviewNotes ? String(reviewNotes).trim() : null,
        });

        return res.status(200).json({
            success: true,
            message: `Concern ${upperDecision.toLowerCase().replace("_", " ")} successfully.`,
            concern,
        });
    } catch (error) {
        return handleError(res, error, "Unable to review concern.");
    }
};

// PATCH /api/concerns/:id/reassign — Faculty/Admin reassign project
export const handleReassignProject = async (req, res) => {
    try {
        const { newProjectId, newFacultyId, reassignmentReason } = req.body || {};

        if (!newProjectId) {
            return res.status(400).json({
                success: false,
                message: "New project ID is required for reassignment.",
            });
        }

        const result = await reassignProject({
            concernId: Number(req.params.id),
            newProjectId: Number(newProjectId),
            newFacultyId: newFacultyId ? Number(newFacultyId) : null,
            reassignmentReason: reassignmentReason
                ? String(reassignmentReason).trim()
                : null,
            actorUser: req.user,
        });

        return res.status(200).json({
            success: true,
            message: "Student reassigned to new project successfully.",
            ...result,
        });
    } catch (error) {
        return handleError(res, error, "Unable to reassign project.");
    }
};