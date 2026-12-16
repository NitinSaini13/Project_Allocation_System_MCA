import {
    SectionServiceError,
    assignFacultyToSection,
    createCourse,
    createSection,
    deleteCourse,
    deleteSection,
    getAdminSectionsOverview,
    getCoursesForUser,
    getFacultyClassWorkspace,
    getPortalRulesForUser,
    listKnownSectionNames,
    manageSectionTeamMember,
    unassignFacultyFromSection,
    updateCourse,
    updateFacultyEvaluationSettings,
    updateTeamSizeOverride,
    upsertSectionRules
} from "../services/sectionService.js";
import { recordActivityLog } from "../services/auditLogService.js";

const handleError = (res, error, fallbackMessage) => {
    if (error instanceof SectionServiceError) {
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message
        });
    }
    console.error(`${fallbackMessage}:`, error);
    return res.status(500).json({
        success: false,
        message: fallbackMessage
    });
};

export const fetchMyPortalRules = async (req, res) => {
    try {
        const [rules, courses] = await Promise.all([
            getPortalRulesForUser(req.user),
            getCoursesForUser({ actorUser: req.user })
        ]);
        return res.status(200).json({ success: true, rules: { ...rules, courses } });
    } catch (error) {
        return handleError(res, error, "Unable to fetch portal rules.");
    }
};

export const fetchKnownSectionsList = async (req, res) => {
    try {
        const sections = await listKnownSectionNames();
        return res.status(200).json({ success: true, sections });
    } catch (error) {
        return handleError(res, error, "Unable to fetch sections list.");
    }
};

export const fetchMyCourses = async (req, res) => {
    try {
        const courses = await getCoursesForUser({ actorUser: req.user });
        return res.status(200).json({ success: true, courses });
    } catch (error) {
        return handleError(res, error, "Unable to fetch courses.");
    }
};

export const fetchAdminSectionsOverview = async (req, res) => {
    try {
        const data = await getAdminSectionsOverview();
        return res.status(200).json({ success: true, ...data });
    } catch (error) {
        return handleError(res, error, "Unable to fetch section assignments.");
    }
};

export const createAdminSection = async (req, res) => {
    try {
        const { section } = req.body || {};
        const data = await createSection({ section, actorUserId: req.user.id });
        const cleanSection = String(section || "").trim();
        await recordActivityLog({
            actor: req.user,
            action: "SECTION_CREATED",
            module: "SECTIONS",
            entityType: "SECTION",
            entityId: cleanSection,
            entityLabel: `Section ${cleanSection}`,
            description: `${req.user?.name || "Admin"} created section "${cleanSection}".`
        });
        return res.status(201).json({
            success: true,
            message: `Section "${cleanSection}" created.`,
            ...data
        });
    } catch (error) {
        return handleError(res, error, "Unable to create section.");
    }
};

export const removeAdminSection = async (req, res) => {
    try {
        const sectionName = decodeURIComponent(req.params.section || "");
        const data = await deleteSection({ section: sectionName });
        await recordActivityLog({
            actor: req.user,
            action: "SECTION_DELETED",
            module: "SECTIONS",
            entityType: "SECTION",
            entityId: sectionName,
            entityLabel: `Section ${sectionName}`,
            description: `${req.user?.name || "Admin"} deleted section "${sectionName}".`
        });
        return res.status(200).json({
            success: true,
            message: `Section "${sectionName}" deleted.`,
            ...data
        });
    } catch (error) {
        return handleError(res, error, "Unable to delete section.");
    }
};

export const createAdminCourse = async (req, res) => {
    try {
        const data = await createCourse(req.body || {}, req.user.id);
        await recordActivityLog({
            actor: req.user,
            action: "COURSE_CREATED",
            module: "COURSES",
            entityType: "COURSE",
            entityLabel: `${req.body?.courseCode || ""} — ${req.body?.title || ""}`.trim(),
            description: `${req.user?.name || "Admin"} created course "${req.body?.courseCode || ""}" (${req.body?.title || ""}).`
        });
        return res.status(201).json({
            success: true,
            message: `Course "${req.body?.courseCode || ""}" created successfully.`,
            ...data
        });
    } catch (error) {
        return handleError(res, error, "Unable to create course.");
    }
};

export const updateAdminCourse = async (req, res) => {
    try {
        const data = await updateCourse(req.params.courseId, req.body || {}, req.user.id);
        await recordActivityLog({
            actor: req.user,
            action: "COURSE_UPDATED",
            module: "COURSES",
            entityType: "COURSE",
            entityId: req.params.courseId,
            entityLabel: `${req.body?.courseCode || ""} — ${req.body?.title || ""}`.trim(),
            description: `${req.user?.name || "Admin"} updated course "${req.body?.courseCode || req.params.courseId}".`
        });
        return res.status(200).json({
            success: true,
            message: "Course updated successfully.",
            ...data
        });
    } catch (error) {
        return handleError(res, error, "Unable to update course.");
    }
};

export const removeAdminCourse = async (req, res) => {
    try {
        const data = await deleteCourse(req.params.courseId);
        await recordActivityLog({
            actor: req.user,
            action: "COURSE_DELETED",
            module: "COURSES",
            entityType: "COURSE",
            entityId: req.params.courseId,
            entityLabel: `Course #${req.params.courseId}`,
            description: `${req.user?.name || "Admin"} deleted course #${req.params.courseId}.`
        });
        return res.status(200).json({
            success: true,
            message: "Course deleted.",
            ...data
        });
    } catch (error) {
        return handleError(res, error, "Unable to delete course.");
    }
};

export const assignSectionFaculty = async (req, res) => {
    try {
        const { section, facultyId } = req.body || {};
        const data = await assignFacultyToSection({
            section,
            facultyId,
            actorUserId: req.user.id
        });
        await recordActivityLog({
            actor: req.user,
            action: "SECTION_FACULTY_ASSIGNED",
            module: "SECTIONS",
            entityType: "SECTION",
            entityId: section,
            entityLabel: `Section ${section}`,
            description: `${req.user?.name || "Admin"} assigned faculty #${facultyId} to Section "${section}".`
        });
        return res.status(200).json({
            success: true,
            message: `Faculty assigned to Section "${section}" successfully.`,
            ...data
        });
    } catch (error) {
        return handleError(res, error, "Unable to assign faculty to section.");
    }
};

export const unassignSectionFaculty = async (req, res) => {
    try {
        const { section, facultyId } = req.body || {};
        const data = await unassignFacultyFromSection({ section, facultyId });
        await recordActivityLog({
            actor: req.user,
            action: "SECTION_FACULTY_UNASSIGNED",
            module: "SECTIONS",
            entityType: "SECTION",
            entityId: section,
            entityLabel: `Section ${section}`,
            description: `${req.user?.name || "Admin"} removed faculty #${facultyId} from Section "${section}".`
        });
        return res.status(200).json({
            success: true,
            message: `Faculty removed from Section "${section}".`,
            ...data
        });
    } catch (error) {
        return handleError(res, error, "Unable to remove faculty from section.");
    }
};

export const saveSectionRules = async (req, res) => {
    try {
        const { allocationMode, maxTeamSize, evaluationMode, defaultMaxMarks } = req.body || {};
        const rules = await upsertSectionRules({
            section: req.params.section,
            allocationMode,
            maxTeamSize,
            evaluationMode,
            defaultMaxMarks,
            actorUser: req.user
        });
        await recordActivityLog({
            actor: req.user,
            action: "SECTION_RULES_UPDATED",
            module: "SECTIONS",
            entityType: "SECTION",
            entityId: rules.section,
            entityLabel: `Section ${rules.section}`,
            description: `${req.user?.name || req.user?.role} updated rules for Section "${rules.section}" (${rules.allocationMode}, max team ${rules.maxTeamSize}, ${rules.evaluationMode}).`
        });
        return res.status(200).json({
            success: true,
            message: `Rules updated for Section "${rules.section}".`,
            rules
        });
    } catch (error) {
        return handleError(res, error, "Unable to save section rules.");
    }
};

export const fetchFacultyWorkspace = async (req, res) => {
    try {
        const data = await getFacultyClassWorkspace({
            actorUser: req.user,
            requestedSection: req.query.section || "",
            requestedCourseId: req.query.courseId || ""
        });
        return res.status(200).json({ success: true, ...data });
    } catch (error) {
        return handleError(res, error, "Unable to load class workspace.");
    }
};

export const saveFacultyEvaluationPreferences = async (req, res) => {
    try {
        const { evaluationMode, defaultMaxMarks, syncAssignedSections } = req.body || {};
        const settings = await updateFacultyEvaluationSettings({
            facultyUserId: req.user.id,
            evaluationMode,
            defaultMaxMarks,
            syncAssignedSections: syncAssignedSections !== false
        });
        return res.status(200).json({
            success: true,
            message: "Milestone evaluation preferences saved.",
            settings
        });
    } catch (error) {
        return handleError(res, error, "Unable to save evaluation preferences.");
    }
};

export const saveTeamSizeLimit = async (req, res) => {
    try {
        const { maxMembersOverride } = req.body || {};
        const result = await updateTeamSizeOverride({
            teamId: req.params.teamId,
            maxMembersOverride,
            actorUser: req.user
        });
        await recordActivityLog({
            actor: req.user,
            action: "TEAM_LIMIT_UPDATED",
            module: "TEAMS",
            entityType: "TEAM",
            entityId: req.params.teamId,
            entityLabel: `Team #${req.params.teamId}`,
            description: `${req.user?.name || req.user?.role} updated team #${req.params.teamId} capacity limit to ${result.effectiveMaxSize} member(s).`
        });
        return res.status(200).json({
            success: true,
            message: `Team size limit updated to ${result.effectiveMaxSize} member(s).`,
            ...result
        });
    } catch (error) {
        return handleError(res, error, "Unable to update team size limit.");
    }
};

export const modifySectionTeamMember = async (req, res) => {
    try {
        const { action, studentId } = req.body || {};
        await manageSectionTeamMember({
            teamId: req.params.teamId,
            action,
            studentId,
            actorUser: req.user
        });
        const cleanAction = String(action || "").toUpperCase();
        await recordActivityLog({
            actor: req.user,
            action: cleanAction === "REMOVE" ? "TEAM_MEMBER_REMOVED" : "TEAM_MEMBER_ADDED",
            module: "TEAMS",
            entityType: "TEAM",
            entityId: req.params.teamId,
            entityLabel: `Team #${req.params.teamId}`,
            description: `${req.user?.name || req.user?.role} ${cleanAction === "REMOVE" ? "removed" : "added"} student #${studentId} ${cleanAction === "REMOVE" ? "from" : "to"} team #${req.params.teamId}.`
        });
        return res.status(200).json({
            success: true,
            message:
                cleanAction === "REMOVE"
                    ? "Student removed from team."
                    : "Student added to team."
        });
    } catch (error) {
        return handleError(res, error, "Unable to update team membership.");
    }
};
