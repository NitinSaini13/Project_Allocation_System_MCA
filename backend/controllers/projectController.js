// Project Ideas & Marketplace — HTTP controllers.
// Response convention: { success, message, ... } with proper status codes.

import {
    createProject,
    listProjects,
    getProjectById,
    updateProject,
    updateAvailability,
    updateMultiTeamEligibility,
    deleteProject,
    getLookupTags,
} from "../services/projectService.js";
import { recordActivityLog } from "../services/auditLogService.js";

const sendError = (res, status, message) => {
    return res.status(status).json({ success: false, message });
};

const isPositiveIntLike = (value) => {
    const n = Number(value);
    return Number.isInteger(n) && n > 0;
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
export const getProjects = async (req, res) => {
    try {
        const {
            search,
            category_id,
            sdg_id,
            domain_id,
            difficulty,
            contributor_type,
            availability_status,
            courseId,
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
            availability_status,
            courseId,
            actorUser: req.user,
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
        const project = await getProjectById(req.params.id, {
            courseId: req.query.courseId || null,
            actorUser: req.user,
        });

        if (!project) {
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
            sdg_ids,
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
        const hasSdg =
            (Array.isArray(sdg_ids) && sdg_ids.length > 0) || isPositiveIntLike(sdg_id);
        if (!category_id || !hasSdg || !hasValidDomain) {
            return sendError(res, 400, "Category, SDG and Domain are required.");
        }

        const project = await createProject(
            {
                title,
                description,
                category_id,
                sdg_id,
                sdg_ids,
                domain_id,
                custom_domain,
                difficulty,
                tags,
                allow_multiple_teams,
                multi_team_eligible,
            },
            req.user
        );

        await recordActivityLog({
            actor: req.user,
            action: "PROJECT_SUBMITTED",
            module: "PROJECTS",
            entityType: "PROJECT_IDEA",
            entityId: project?.id,
            entityLabel: `${project?.project_code || "PRJ"} — ${project?.title || title}`,
            description: `${req.user?.name || req.user?.role} submitted project idea "${project?.title || title}" (${project?.project_code || ""}).`,
        });

        return res.status(201).json({
            success: true,
            message: "Project saved to project idea directory successfully.",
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
            sdg_ids,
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
                sdg_ids,
                domain_id,
                custom_domain,
                difficulty,
                tags,
                allow_multiple_teams,
                multi_team_eligible,
            },
            req.user
        );

        await recordActivityLog({
            actor: req.user,
            action: "PROJECT_UPDATED",
            module: "PROJECTS",
            entityType: "PROJECT_IDEA",
            entityId: project?.id || req.params.id,
            entityLabel: `${project?.project_code || "PRJ"} — ${project?.title || title || ""}`,
            description: `${req.user?.name || req.user?.role} updated project idea "${project?.title || ""}" (${project?.project_code || ""}).`,
        });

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

        await recordActivityLog({
            actor: req.user,
            action: "PROJECT_AVAILABILITY_UPDATED",
            module: "PROJECTS",
            entityType: "PROJECT_IDEA",
            entityId: project?.id || req.params.id,
            entityLabel: `${project?.project_code || "PRJ"} — ${project?.title || ""}`,
            description: `${req.user?.name || req.user?.role} set "${project?.title || ""}" availability to ${availability_status}.`,
        });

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

// PATCH /api/projects/:id/multi-team — toggle multi-team eligibility (ADMIN / FACULTY).
export const updateProjectMultiTeam = async (req, res) => {
    try {
        const { allow_multiple_teams } = req.body || {};
        if (typeof allow_multiple_teams !== "boolean") {
            return sendError(res, 400, "allow_multiple_teams must be true or false.");
        }

        const project = await updateMultiTeamEligibility(
            req.params.id,
            allow_multiple_teams,
            req.user
        );

        await recordActivityLog({
            actor: req.user,
            action: "PROJECT_MULTI_TEAM_UPDATED",
            module: "PROJECTS",
            entityType: "PROJECT_IDEA",
            entityId: project?.id || req.params.id,
            entityLabel: `${project?.project_code || "PRJ"} — ${project?.title || ""}`,
            description: `${req.user?.name || req.user?.role} ${allow_multiple_teams ? "enabled 2+ teams" : "restricted to single team"} for "${project?.title || ""}" (${project?.project_code || ""}).`,
        });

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

// DELETE /api/projects/:id — soft-delete unassigned project idea (ADMIN / FACULTY).
export const deleteProjectIdea = async (req, res) => {
    try {
        const deleted = await deleteProject(req.params.id, req.user);

        await recordActivityLog({
            actor: req.user,
            action: "PROJECT_DELETED",
            module: "PROJECTS",
            entityType: "PROJECT_IDEA",
            entityId: deleted.id,
            entityLabel: `${deleted.project_code} — ${deleted.title}`,
            description: `${req.user?.name || req.user?.role} deleted project idea "${deleted.title}" (${deleted.project_code}).`,
        });

        return res.status(200).json({
            success: true,
            message: `Project idea "${deleted.title}" deleted.`,
            data: deleted,
        });
    } catch (error) {
        console.error("deleteProjectIdea error:", error.message);
        return sendServiceError(res, error, "Unable to delete project.");
    }
};
