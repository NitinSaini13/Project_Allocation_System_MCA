// Project Ideas & Marketplace — HTTP controllers.
// Response convention: { success, message, ... } with proper status codes.

import {
    createProject,
    listProjects,
    getProjectById,
    updateProject,
    updateProjectStatus,
    updateAvailability,
    updateMultiTeamEligibility,
    getLookupTags,
} from "../services/projectService.js";

const sendError = (res, status, message) => {
    return res.status(status).json({ success: false, message });
};

// Maps service errors to HTTP status without leaking internal/DB details on 500.
const sendServiceError = (res, error, fallback) => {
    const isClientError =
        Boolean(error.statusCode) ||
        /required|Invalid|not found|not allowed|only|must be|cannot|exceed/i.test(error.message || "");

    const status = error.statusCode || (isClientError ? 400 : 500);
    const message = status >= 500 ? fallback : (error.message || fallback);

    return sendError(res, status, message);
};

// GET /api/projects — list with search/filters/pagination.
// STUDENT role is forced to APPROVED inside the service.
export const getProjects = async (req, res) => {
    try {
        const {
            search,
            category_id,
            sdg_id,
            domain_id,
            difficulty,
            contributor_type,
            approval_status,
            availability_status,
            page,
            limit,
        } = req.query;

        const result = await listProjects({
            search,
            category_id,
            sdg_id,
            domain_id,
            difficulty,
            contributor_type,
            approval_status,
            availability_status,
            role: req.user.role,
            page,
            limit,
        });

        return res.status(200).json({
            success: true,
            message: "Projects fetched successfully.",
            data: result.data,
            pagination: result.pagination,
        });
    } catch (error) {
        console.error("getProjects error:", error.message);
        return sendError(res, 500, "Unable to fetch projects.");
    }
};

// GET /api/projects/lookups — Category / SDG / Domain options.
export const getProjectLookups = async (req, res) => {
    try {
        const lookups = await getLookupTags();

        return res.status(200).json({
            success: true,
            message: "Lookup tags fetched successfully.",
            data: lookups,
        });
    } catch (error) {
        console.error("getProjectLookups error:", error.message);
        return sendError(res, 500, "Unable to fetch lookup tags.");
    }
};

// GET /api/projects/:id — full details incl. tags.
export const getProject = async (req, res) => {
    try {
        const project = await getProjectById(req.params.id);

        if (!project) {
            return sendError(res, 404, "Project not found.");
        }

        // Students cannot view unapproved project details.
        if (req.user.role === "STUDENT" && project.approval_status !== "APPROVED") {
            return sendError(res, 404, "Project not found.");
        }

        return res.status(200).json({
            success: true,
            message: "Project fetched successfully.",
            data: project,
        });
    } catch (error) {
        console.error("getProject error:", error.message);
        return sendError(res, 500, "Unable to fetch project.");
    }
};

// POST /api/projects — create project + tech tags (ADMIN / FACULTY).
export const createProjectIdea = async (req, res) => {
    try {
        const {
            title,
            description,
            category_id,
            sdg_id,
            domain_id,
            custom_domain,
            difficulty,
            tags,
            allow_multiple_teams,
            multi_team_eligible,
        } = req.body || {};

        // Manual validation of required fields before hitting the service.
        if (!title || !String(title).trim()) {
            return sendError(res, 400, "Title is required.");
        }
        if (!description || !String(description).trim()) {
            return sendError(res, 400, "Description is required.");
        }
        const hasValidDomain =
            (domain_id && domain_id !== "OTHER") ||
            (custom_domain && String(custom_domain).trim());
        if (!category_id || !sdg_id || !hasValidDomain) {
            return sendError(res, 400, "Category, SDG and Domain are required.");
        }

        const project = await createProject(
            {
                title,
                description,
                category_id,
                sdg_id,
                domain_id,
                custom_domain,
                difficulty,
                tags,
                allow_multiple_teams,
                multi_team_eligible,
            },
            req.user
        );

        return res.status(201).json({
            success: true,
            message: "Project created successfully and is pending approval.",
            data: project,
        });
    } catch (error) {
        console.error("createProjectIdea error:", error.message);
        return sendServiceError(res, error, "Unable to create project.");
    }
};

// PATCH /api/projects/:id — edit project fields + tags (ADMIN any,
// FACULTY own only — enforced in the service).
export const updateProjectIdea = async (req, res) => {
    try {
        const {
            title,
            description,
            category_id,
            sdg_id,
            domain_id,
            custom_domain,
            difficulty,
            tags,
            allow_multiple_teams,
            multi_team_eligible,
        } = req.body || {};

        const project = await updateProject(
            req.params.id,
            {
                title,
                description,
                category_id,
                sdg_id,
                domain_id,
                custom_domain,
                difficulty,
                tags,
                allow_multiple_teams,
                multi_team_eligible,
            },
            req.user
        );

        return res.status(200).json({
            success: true,
            message: "Project updated successfully.",
            data: project,
        });
    } catch (error) {
        console.error("updateProjectIdea error:", error.message);
        return sendServiceError(res, error, "Unable to update project.");
    }
};

// PATCH /api/projects/:id/availability — ADMIN only (route-enforced).
// Canonical values: AVAILABLE / FACULTY_ASSIGNED / SELECTED.
// NOTE: manual availability management is pending business confirmation;
// Person 4's allocationService currently writes availability_status directly.
export const updateProjectAvailability = async (req, res) => {
    try {
        const { availability_status } = req.body || {};

        const project = await updateAvailability(req.params.id, availability_status);

        return res.status(200).json({
            success: true,
            message: "Project availability updated successfully.",
            data: project,
        });
    } catch (error) {
        console.error("updateProjectAvailability error:", error.message);
        return sendServiceError(res, error, "Unable to update availability.");
    }
};

// PATCH /api/projects/:id/status — approve / reject (ADMIN / FACULTY).
// Canonical values: PENDING_REVIEW / APPROVED / REJECTED.
// Transition rules and actor audit are pending business confirmation.
export const changeProjectStatus = async (req, res) => {
    try {
        const { approval_status } = req.body || {};

        if (!["PENDING_REVIEW", "APPROVED", "REJECTED"].includes(approval_status)) {
            return sendError(res, 400, "approval_status must be PENDING_REVIEW, APPROVED or REJECTED.");
        }

        const project = await updateProjectStatus(req.params.id, approval_status, req.user);

        return res.status(200).json({
            success: true,
            message: `Project ${approval_status === "APPROVED" ? "approved" : approval_status === "REJECTED" ? "rejected" : "status updated"} successfully.`,
            data: project,
        });
    } catch (error) {
        console.error("changeProjectStatus error:", error.message);
        return sendServiceError(res, error, "Unable to update project status.");
    }
};

// PATCH /api/projects/:id/multi-team — toggle multi-team eligibility (ADMIN / FACULTY).
export const updateProjectMultiTeam = async (req, res) => {
    try {
        const { allow_multiple_teams } = req.body || {};
        if (typeof allow_multiple_teams !== "boolean") {
            return sendError(res, 400, "allow_multiple_teams must be true or false.");
        }

        const project = await updateMultiTeamEligibility(req.params.id, allow_multiple_teams);

        return res.status(200).json({
            success: true,
            message: allow_multiple_teams
                ? "Multi-team assignment enabled for this project."
                : "Project restricted to a single team.",
            data: project,
        });
    } catch (error) {
        console.error("updateProjectMultiTeam error:", error.message);
        return sendServiceError(res, error, "Unable to update multi-team setting.");
    }
};
