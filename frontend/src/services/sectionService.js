import api from "./authService";

export const getMyPortalRules = async () => (await api.get("/sections/my-rules")).data;

export const getKnownSections = async () => (await api.get("/sections/list")).data;

export const getMyCourses = async () => (await api.get("/sections/courses/my")).data;

export const getAdminSections = async () => (await api.get("/sections/admin")).data;

export const createAdminSection = async (section) =>
    (await api.post("/sections/admin/sections", { section })).data;

export const deleteAdminSection = async (section) =>
    (await api.delete(`/sections/admin/sections/${encodeURIComponent(section)}`)).data;

export const assignSectionFaculty = async ({ section, facultyId }) =>
    (await api.post("/sections/admin/assign", { section, facultyId: Number(facultyId) })).data;

export const unassignSectionFaculty = async ({ section, facultyId }) =>
    (await api.delete("/sections/admin/assign", { data: { section, facultyId: Number(facultyId) } })).data;

export const saveAdminSectionRules = async (section, payload) =>
    (await api.put(`/sections/admin/${encodeURIComponent(section)}/rules`, payload)).data;

export const createAdminCourse = async (payload) =>
    (await api.post("/sections/admin/courses", payload)).data;

export const updateAdminCourse = async (courseId, payload) =>
    (await api.put(`/sections/admin/courses/${courseId}`, payload)).data;

export const deleteAdminCourse = async (courseId) =>
    (await api.delete(`/sections/admin/courses/${courseId}`)).data;

export const getFacultyClassWorkspace = async (section = "", courseId = "") =>
    (
        await api.get("/sections/faculty", {
            params: {
                ...(section ? { section } : {}),
                ...(courseId ? { courseId } : {})
            }
        })
    ).data;

export const saveFacultyEvaluationSettings = async (payload) =>
    (await api.put("/sections/faculty/evaluation-settings", payload)).data;

export const saveFacultySectionRules = async (section, payload) =>
    (await api.put(`/sections/faculty/${encodeURIComponent(section)}/rules`, payload)).data;

export const updateTeamSizeLimit = async (teamId, maxMembersOverride) =>
    (
        await api.patch(`/sections/faculty/teams/${teamId}/size`, {
            maxMembersOverride:
                maxMembersOverride === null || maxMembersOverride === ""
                    ? null
                    : Number(maxMembersOverride)
        })
    ).data;

export const manageSectionTeamMember = async (teamId, { action, studentId }) =>
    (
        await api.post(`/sections/faculty/teams/${teamId}/members`, {
            action,
            studentId: Number(studentId)
        })
    ).data;
