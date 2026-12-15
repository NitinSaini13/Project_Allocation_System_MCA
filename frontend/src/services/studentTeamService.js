import api from "./authService";

export const emitNotificationsUpdated = () => {
    window.dispatchEvent(new Event("projecthub:notifications-updated"));
};

export const getMyTeamState = async (courseId = null) => {
    const response = await api.get("/student-teams/me", {
        params: courseId ? { courseId } : {}
    });
    return response.data;
};

export const searchStudentCandidates = async (query, courseId = null) => {
    const response = await api.get("/student-teams/candidates", {
        params: {
            q: query,
            ...(courseId ? { courseId } : {})
        }
    });
    return response.data;
};

export const createStudentTeam = async (payload) => {
    const response = await api.post("/student-teams", payload);
    emitNotificationsUpdated();
    return response.data;
};

export const sendTeamInvitation = async (payload) => {
    const response = await api.post("/student-teams/invitations", payload);
    return response.data;
};

export const respondToTeamInvitation = async (invitationId, action) => {
    const response = await api.post(`/student-teams/invitations/${invitationId}/respond`, {
        action
    });
    emitNotificationsUpdated();
    return response.data;
};

export const cancelSentInvitation = async (invitationId) => {
    const response = await api.delete(`/student-teams/invitations/${invitationId}`);
    return response.data;
};

export const removeTeamMember = async (studentId, params = {}) => {
    const response = await api.delete(`/student-teams/members/${studentId}`, {
        params: {
            ...(params.teamId ? { teamId: params.teamId } : {}),
            ...(params.courseId ? { courseId: params.courseId } : {})
        }
    });
    emitNotificationsUpdated();
    return response.data;
};
