import {
    TeamServiceError,
    cancelTeamInvitation,
    createStudentTeam,
    getStudentTeamState,
    removeStudentTeamMember,
    respondToTeamInvitation,
    searchCandidateStudents,
    sendTeamInvitation
} from "../services/studentTeamService.js";
import { recordActivityLog } from "../services/auditLogService.js";

const handleTeamError = (res, error, fallback) => {
    if (error instanceof TeamServiceError) {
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

export const fetchMyTeamState = async (req, res) => {
    try {
        const state = await getStudentTeamState(req.user.id, req.query.courseId || null);
        return res.status(200).json({
            success: true,
            ...state
        });
    } catch (error) {
        return handleTeamError(res, error, "Unable to load your team dashboard.");
    }
};

export const findCandidateStudents = async (req, res) => {
    try {
        const students = await searchCandidateStudents({
            studentUserId: req.user.id,
            query: req.query.q || "",
            courseId: req.query.courseId || null
        });
        return res.status(200).json({
            success: true,
            students
        });
    } catch (error) {
        return handleTeamError(res, error, "Unable to search students.");
    }
};

export const createMyTeam = async (req, res) => {
    try {
        const { teamName, teamCode, courseId } = req.body || {};
        const state = await createStudentTeam({
            studentUserId: req.user.id,
            teamName,
            teamCode,
            courseId: courseId ?? null
        });
        await recordActivityLog({
            actor: req.user,
            action: "TEAM_CREATED",
            module: "TEAMS",
            entityType: "TEAM",
            entityId: state.team?.id,
            entityLabel: `${state.team?.teamCode || ""} — ${state.team?.teamName || teamName}`,
            description: `${req.user?.name || "Student"} created team "${state.team?.teamName || teamName}" (${state.team?.teamCode || ""}).`
        });
        return res.status(201).json({
            success: true,
            message: `Team "${state.team?.teamName}" created. You are now the Team Leader.`,
            ...state
        });
    } catch (error) {
        return handleTeamError(res, error, "Unable to create team.");
    }
};

export const inviteStudentToTeam = async (req, res) => {
    try {
        const { identifier, expiryHours, teamId, courseId } = req.body || {};
        const result = await sendTeamInvitation({
            leaderUserId: req.user.id,
            teamId: teamId ?? null,
            courseId: courseId ?? null,
            identifier,
            expiryHours
        });
        await recordActivityLog({
            actor: req.user,
            action: "TEAM_INVITATION_SENT",
            module: "TEAMS",
            entityType: "TEAM",
            entityId: result.state?.team?.id || teamId,
            entityLabel: result.state?.team?.teamName || identifier,
            description: `${req.user?.name || "Team Leader"} invited ${result.invitedName} (${result.invitedEmail}) to team "${result.state?.team?.teamName || ""}".`
        });
        const baseMessage = result.emailDelivered
            ? `Invitation emailed and notified to ${result.invitedName} (${result.invitedEmail}).`
            : `Invitation sent to ${result.invitedName} via in-app notification.`;
        return res.status(201).json({
            success: true,
            message: baseMessage,
            warning: result.warning,
            emailDelivered: result.emailDelivered,
            ...result.state
        });
    } catch (error) {
        return handleTeamError(res, error, "Unable to send team invitation.");
    }
};

export const respondMyTeamInvitation = async (req, res) => {
    try {
        const invitationId = Number(req.params.id);
        if (!Number.isInteger(invitationId) || invitationId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid invitation ID."
            });
        }
        const { action } = req.body || {};
        const result = await respondToTeamInvitation({
            studentUserId: req.user.id,
            invitationId,
            action
        });
        await recordActivityLog({
            actor: req.user,
            action: result.action === "ACCEPTED" ? "TEAM_INVITATION_ACCEPTED" : "TEAM_INVITATION_REJECTED",
            module: "TEAMS",
            entityType: "TEAM_INVITATION",
            entityId: invitationId,
            entityLabel: result.state?.team?.teamName || `Invitation #${invitationId}`,
            description: `${req.user?.name || "Student"} ${result.action === "ACCEPTED" ? "accepted" : "declined"} team invitation #${invitationId}.`
        });
        return res.status(200).json({
            success: true,
            message:
                result.action === "ACCEPTED"
                    ? "Invitation accepted! You have joined the team."
                    : "Invitation declined.",
            ...result.state
        });
    } catch (error) {
        return handleTeamError(res, error, "Unable to respond to team invitation.");
    }
};

export const cancelSentTeamInvitation = async (req, res) => {
    try {
        const invitationId = Number(req.params.id);
        if (!Number.isInteger(invitationId) || invitationId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid invitation ID."
            });
        }
        const state = await cancelTeamInvitation({
            leaderUserId: req.user.id,
            invitationId
        });
        await recordActivityLog({
            actor: req.user,
            action: "TEAM_INVITATION_CANCELLED",
            module: "TEAMS",
            entityType: "TEAM_INVITATION",
            entityId: invitationId,
            entityLabel: state?.team?.teamName || `Invitation #${invitationId}`,
            description: `${req.user?.name || "Team Leader"} cancelled team invitation #${invitationId}.`
        });
        return res.status(200).json({
            success: true,
            message: "Pending invitation cancelled.",
            ...state
        });
    } catch (error) {
        return handleTeamError(res, error, "Unable to cancel invitation.");
    }
};

export const removeMemberFromMyTeam = async (req, res) => {
    try {
        const state = await removeStudentTeamMember({
            leaderUserId: req.user.id,
            teamId: req.query.teamId ?? req.body?.teamId ?? null,
            courseId: req.query.courseId ?? req.body?.courseId ?? null,
            memberStudentId: req.params.studentId
        });
        await recordActivityLog({
            actor: req.user,
            action: "TEAM_MEMBER_REMOVED",
            module: "TEAMS",
            entityType: "TEAM",
            entityId: state?.team?.id || teamId,
            entityLabel: state?.team?.teamName || `Student #${req.params.studentId}`,
            description: `${req.user?.name || "Team Leader"} removed student #${req.params.studentId} from team "${state?.team?.teamName || ""}".`
        });
        return res.status(200).json({
            success: true,
            message: "Team member removed.",
            ...state
        });
    } catch (error) {
        return handleTeamError(res, error, "Unable to remove team member.");
    }
};
