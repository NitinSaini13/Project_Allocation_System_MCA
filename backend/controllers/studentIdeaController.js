import {
    StudentIdeaError,
    createStudentIdea,
    deleteStudentIdea,
    getStudentIdeaById,
    listStudentIdeas,
    updateStudentIdea
} from "../services/studentIdeaService.js";
import { recordActivityLog } from "../services/auditLogService.js";

const handleIdeaError = (res, error, fallback) => {
    if (error instanceof StudentIdeaError) {
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message
        });
    }
    console.error(`${fallback}:`, error);
    return res.status(500).json({
        success: false,
        message: fallback
    });
};

export const fetchStudentIdeas = async (req, res) => {
    try {
        const ideas = await listStudentIdeas({
            actorUser: req.user,
            search: req.query.search || "",
            batch: req.query.batch || ""
        });
        return res.status(200).json({
            success: true,
            ideas
        });
    } catch (error) {
        return handleIdeaError(res, error, "Unable to fetch submitted project ideas.");
    }
};

export const fetchStudentIdeaDetail = async (req, res) => {
    try {
        const ideaId = Number(req.params.id);
        if (!Number.isInteger(ideaId) || ideaId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid idea ID."
            });
        }
        const idea = await getStudentIdeaById({ ideaId, actorUser: req.user });
        return res.status(200).json({
            success: true,
            idea
        });
    } catch (error) {
        return handleIdeaError(res, error, "Unable to fetch project idea details.");
    }
};

export const submitStudentIdea = async (req, res) => {
    try {
        const idea = await createStudentIdea({
            studentUserId: req.user.id,
            payload: req.body || {}
        });
        await recordActivityLog({
            actor: req.user,
            action: "PROJECT_SUBMITTED",
            module: "PROJECTS",
            entityType: "PROJECT_IDEA",
            entityId: idea?.projectId || idea?.id,
            entityLabel: `${idea?.ideaCode || "PRJ"} — ${idea?.title || ""}`,
            description: `${req.user?.name || "Student"} submitted project idea "${idea?.title || ""}" (${idea?.ideaCode || ""}).`
        });
        return res.status(201).json({
            success: true,
            message: "Project idea submitted successfully.",
            idea
        });
    } catch (error) {
        return handleIdeaError(res, error, "Unable to submit project idea.");
    }
};

export const editStudentIdea = async (req, res) => {
    try {
        const ideaId = Number(req.params.id);
        if (!Number.isInteger(ideaId) || ideaId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid idea ID."
            });
        }
        const idea = await updateStudentIdea({
            ideaId,
            studentUserId: req.user.id,
            payload: req.body || {}
        });
        await recordActivityLog({
            actor: req.user,
            action: "PROJECT_UPDATED",
            module: "PROJECTS",
            entityType: "PROJECT_IDEA",
            entityId: idea?.projectId || idea?.id,
            entityLabel: `${idea?.ideaCode || "PRJ"} — ${idea?.title || ""}`,
            description: `${req.user?.name || "Student"} updated project idea "${idea?.title || ""}" (${idea?.ideaCode || ""}).`
        });
        return res.status(200).json({
            success: true,
            message: "Project idea updated successfully.",
            idea
        });
    } catch (error) {
        return handleIdeaError(res, error, "Unable to update project idea.");
    }
};

export const removeStudentIdea = async (req, res) => {
    try {
        const ideaId = Number(req.params.id);
        if (!Number.isInteger(ideaId) || ideaId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid idea ID."
            });
        }
        const removed = await deleteStudentIdea({
            ideaId,
            actorUser: req.user
        });
        await recordActivityLog({
            actor: req.user,
            action: "PROJECT_DELETED",
            module: "PROJECTS",
            entityType: "PROJECT_IDEA",
            entityId: removed.id,
            entityLabel: `${removed.ideaCode} — ${removed.title}`,
            description: `${req.user?.name || req.user?.role} deleted project idea "${removed.title}" (${removed.ideaCode}).`
        });
        return res.status(200).json({
            success: true,
            message: `Student project idea "${removed.title}" (${removed.ideaCode}) deleted.`,
            removed
        });
    } catch (error) {
        return handleIdeaError(res, error, "Unable to delete project idea.");
    }
};
