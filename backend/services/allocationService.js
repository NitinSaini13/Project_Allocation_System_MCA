import crypto from "crypto";
import ExcelJS from "exceljs";
import { db } from "../config/db.js";
import {
    getCoursesForUser,
    getFacultyEvaluationSettings,
    resolveEffectiveClassRules
} from "./sectionService.js";
import {
    buildMilestoneSeedRows,
    computeAllocationProgress,
    formatAllocationCode,
    MILESTONE_STAGES,
    toSqlDate,
    VALID_ALLOCATION_STATUSES,
    VALID_ALLOCATION_TYPES,
    VALID_MILESTONE_STATUSES
} from "../utils/allocationHelper.js";

/**
 * Custom error carrying an HTTP status code for clean controller responses.
 */
export class AppError extends Error {
    constructor(message, statusCode = 400) {
        super(message);
        this.name = "AppError";
        this.statusCode = statusCode;
    }
}

const ACTIVE_ALLOCATION_STATUSES = ["PENDING_APPROVAL", "ASSIGNED", "IN_PROGRESS"];

const canFacultyManageAllocation = async (connection, actorUser, allocation) => {
    if (!actorUser) return false;
    if (actorUser.role === "ADMIN") return true;
    if (actorUser.role !== "FACULTY") return false;

    const assignedFacultyId = allocation.faculty_id ?? allocation.facultyId;
    if (assignedFacultyId !== null && Number(assignedFacultyId) === Number(actorUser.id)) {
        return true;
    }

    const targetType = allocation.target_type ?? allocation.targetType;
    const teamId = allocation.team_id ?? allocation.teamId;
    const studentId = allocation.student_id ?? allocation.studentId;

    if (targetType === "TEAM" && teamId) {
        const [secRows] = await connection.execute(
            `SELECT 1
             FROM section_faculty_assignments sfa
             INNER JOIN users su ON LOWER(sfa.section) = LOWER(COALESCE(su.section, ''))
             WHERE sfa.faculty_id = ?
               AND (
                   su.id = (SELECT leader_student_id FROM teams WHERE id = ?)
                   OR EXISTS (
                       SELECT 1 FROM team_members tm WHERE tm.team_id = ? AND tm.student_id = su.id
                   )
               )
             LIMIT 1`,
            [actorUser.id, teamId, teamId]
        );
        return secRows.length > 0;
    }

    if (studentId) {
        const [secRows] = await connection.execute(
            `SELECT 1
             FROM section_faculty_assignments sfa
             INNER JOIN users su ON LOWER(sfa.section) = LOWER(COALESCE(su.section, ''))
             WHERE sfa.faculty_id = ? AND su.id = ?
             LIMIT 1`,
            [actorUser.id, studentId]
        );
        return secRows.length > 0;
    }

    return false;
};

const normalizeEvaluationFields = ({
    marksObtained,
    maxMarks,
    grade,
    evaluationRemarks,
    fallbackMaxMarks = null
}) => {
    const hasMarks =
        marksObtained !== undefined && marksObtained !== null && String(marksObtained).trim() !== "";
    const hasMax = maxMarks !== undefined && maxMarks !== null && String(maxMarks).trim() !== "";

    const parsedMarks = hasMarks ? Number(marksObtained) : null;
    if (parsedMarks !== null && (!Number.isFinite(parsedMarks) || parsedMarks < 0 || parsedMarks > 1000)) {
        throw new AppError("Marks obtained must be a number between 0 and 1000.", 400);
    }

    const rawMax = hasMax ? Number(maxMarks) : fallbackMaxMarks !== null ? Number(fallbackMaxMarks) : null;
    const parsedMax = parsedMarks !== null && rawMax === null ? 100 : rawMax;
    if (parsedMax !== null && (!Number.isFinite(parsedMax) || parsedMax < 1 || parsedMax > 1000)) {
        throw new AppError("Maximum marks must be between 1 and 1000.", 400);
    }
    if (parsedMarks !== null && parsedMax !== null && parsedMarks > parsedMax) {
        throw new AppError(`Marks obtained (${parsedMarks}) cannot exceed maximum marks (${parsedMax}).`, 400);
    }

    const cleanGrade =
        grade !== undefined && grade !== null && String(grade).trim() !== ""
            ? String(grade).trim().toUpperCase().slice(0, 16)
            : null;
    const cleanRemarks =
        evaluationRemarks !== undefined && evaluationRemarks !== null && String(evaluationRemarks).trim() !== ""
            ? String(evaluationRemarks).trim().slice(0, 500)
            : null;

    return {
        marksObtained: parsedMarks,
        maxMarks: parsedMax,
        grade: cleanGrade,
        evaluationRemarks: cleanRemarks
    };
};

/**
 * Safely inserts notifications without breaking the outer transaction if optional recipients are empty.
 */
export const insertNotifications = async (connection, recipientUserIds, title, message) => {
    const uniqueIds = [...new Set(recipientUserIds.filter(Boolean))];
    if (uniqueIds.length === 0) return;

    const placeholders = uniqueIds.map(() => "(?, ?, ?)").join(", ");
    const params = uniqueIds.flatMap((uid) => [uid, title, message]);

    await connection.execute(
        `INSERT INTO notifications (recipient_user_id, title, message) VALUES ${placeholders}`,
        params
    );
};

const resolveCourseRecord = async (connection, courseId) => {
    if (courseId === null || courseId === undefined || String(courseId).trim() === "") {
        return null;
    }
    const numericId = Number(courseId);
    if (!Number.isInteger(numericId) || numericId <= 0) {
        throw new AppError("Invalid course ID.", 400);
    }
    const [rows] = await connection.execute(
        `SELECT id, course_code, title, applies_to_all_sections, allow_cross_course_repick, is_active
         FROM courses
         WHERE id = ?
         LIMIT 1 FOR UPDATE`,
        [numericId]
    );
    if (!rows.length || !rows[0].is_active) {
        throw new AppError("Selected course was not found or is inactive.", 404);
    }
    return rows[0];
};

/**
 * Checks whether a team or student already holds an active project allocation in the target course scope (locked for concurrency).
 */
const assertTargetHasNoActiveAllocation = async (connection, targetType, targetId, courseId = null) => {
    const courseScopeId = courseId ? Number(courseId) : 0;

    if (targetType === "TEAM") {
        const [teamRows] = await connection.execute(
            `SELECT id, team_name, batch, course_id FROM teams WHERE id = ? LIMIT 1 FOR UPDATE`,
            [targetId]
        );
        if (teamRows.length === 0) {
            throw new AppError(`Team with ID ${targetId} was not found.`, 404);
        }
        if (courseId && teamRows[0].course_id && Number(teamRows[0].course_id) !== Number(courseId)) {
            throw new AppError(
                `Team "${teamRows[0].team_name}" belongs to a different course and cannot be allocated under this course.`,
                400
            );
        }

        const [teamAllocations] = await connection.execute(
            `SELECT id, allocation_code
             FROM project_allocations
             WHERE target_type = 'TEAM'
               AND team_id = ?
               AND COALESCE(course_id, 0) = ?
               AND status IN ('PENDING_APPROVAL', 'ASSIGNED', 'IN_PROGRESS')
             LIMIT 1 FOR UPDATE`,
            [targetId, courseScopeId]
        );
        if (teamAllocations.length > 0) {
            throw new AppError(
                `Team "${teamRows[0].team_name}" already has an active allocation (${teamAllocations[0].allocation_code}) in this course.`,
                409
            );
        }

        const [memberConflicts] = await connection.execute(
            `SELECT u.name, pa.allocation_code
             FROM team_members tm
             INNER JOIN users u ON u.id = tm.student_id
             LEFT JOIN team_members tm2 ON tm2.student_id = tm.student_id
             INNER JOIN project_allocations pa
               ON (
                   (pa.target_type = 'STUDENT' AND pa.student_id = tm.student_id)
                   OR (pa.target_type = 'TEAM' AND pa.team_id = tm2.team_id)
               )
             WHERE tm.team_id = ?
               AND COALESCE(pa.course_id, 0) = ?
               AND pa.status IN ('PENDING_APPROVAL', 'ASSIGNED', 'IN_PROGRESS')
             LIMIT 1`,
            [targetId, courseScopeId]
        );
        if (memberConflicts.length > 0) {
            throw new AppError(
                `Team member "${memberConflicts[0].name}" already has an active allocation (${memberConflicts[0].allocation_code}) in this course.`,
                409
            );
        }

        const [members] = await connection.execute(
            `SELECT student_id FROM team_members WHERE team_id = ?`,
            [targetId]
        );
        return {
            targetName: teamRows[0].team_name,
            defaultBatch: teamRows[0].batch,
            studentIds: members.map((m) => m.student_id)
        };
    }

    const [studentRows] = await connection.execute(
        `SELECT u.id, u.name, sp.batch
         FROM users u
         LEFT JOIN student_profiles sp ON sp.user_id = u.id
         WHERE u.id = ? AND u.role = 'STUDENT'
         LIMIT 1 FOR UPDATE`,
        [targetId]
    );
    if (studentRows.length === 0) {
        throw new AppError(`Student with ID ${targetId} was not found.`, 404);
    }

    const [studentAllocations] = await connection.execute(
        `SELECT pa.id, pa.allocation_code
         FROM project_allocations pa
         WHERE COALESCE(pa.course_id, 0) = ?
           AND pa.status IN ('PENDING_APPROVAL', 'ASSIGNED', 'IN_PROGRESS')
           AND (
               (pa.target_type = 'STUDENT' AND pa.student_id = ?)
               OR (pa.target_type = 'TEAM' AND pa.team_id IN (
                   SELECT tm.team_id
                   FROM team_members tm
                   INNER JOIN teams tt ON tt.id = tm.team_id
                   WHERE tm.student_id = ? AND COALESCE(tt.course_id, 0) = ?
               ))
           )
         LIMIT 1 FOR UPDATE`,
        [courseScopeId, targetId, targetId, courseScopeId]
    );
    if (studentAllocations.length > 0) {
        throw new AppError(
            `Student "${studentRows[0].name}" already has an active allocation (${studentAllocations[0].allocation_code}) in this course.`,
            409
        );
    }

    return {
        targetName: studentRows[0].name,
        defaultBatch: studentRows[0].batch || "2025-27",
        studentIds: [Number(targetId)]
    };
};

/**
 * Shared guard enforcing cross-course project rules:
 * 1. Same student(s) cannot hold or reuse the same project twice across courses.
 * 2. When course has allow_cross_course_repick = FALSE, project cannot be picked if already used in another course.
 * 3. Within the same course, !allow_multiple_teams allows only one active target.
 */
const assertProjectEligibleForStudentsAndCourse = async (
    connection,
    { project, course, targetStudentIds }
) => {
    const cleanIds = [...new Set((targetStudentIds || []).map(Number).filter((id) => id > 0))];
    if (cleanIds.length > 0) {
        const placeholders = cleanIds.map(() => "?").join(", ");
        const [dupStudentRows] = await connection.execute(
            `SELECT COALESCE(stu.name, mstu.name) AS studentName,
                    pa.allocation_code AS allocationCode,
                    c.course_code AS courseCode
             FROM project_allocations pa
             LEFT JOIN users stu ON pa.target_type = 'STUDENT' AND stu.id = pa.student_id
             LEFT JOIN team_members tm ON pa.target_type = 'TEAM' AND tm.team_id = pa.team_id
             LEFT JOIN users mstu ON mstu.id = tm.student_id
             LEFT JOIN courses c ON c.id = pa.course_id
             WHERE pa.project_id = ?
               AND pa.status IN ('PENDING_APPROVAL', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED')
               AND (
                   (pa.target_type = 'STUDENT' AND pa.student_id IN (${placeholders}))
                   OR (pa.target_type = 'TEAM' AND tm.student_id IN (${placeholders}))
               )
             LIMIT 1 FOR UPDATE`,
            [project.id, ...cleanIds, ...cleanIds]
        );
        if (dupStudentRows.length > 0) {
            const hit = dupStudentRows[0];
            throw new AppError(
                `Student "${hit.studentName}" already selected or worked on project "${project.project_code}" (${hit.allocationCode}${hit.courseCode ? ` in ${hit.courseCode}` : ""}). The same student cannot pick the same project twice across courses.`,
                409
            );
        }
    }

    if (course) {
        if (!course.allow_cross_course_repick) {
            const [otherCourseAlloc] = await connection.execute(
                `SELECT pa.allocation_code AS allocationCode, c.course_code AS courseCode
                 FROM project_allocations pa
                 LEFT JOIN courses c ON c.id = pa.course_id
                 WHERE pa.project_id = ?
                   AND (pa.course_id IS NULL OR pa.course_id <> ?)
                   AND pa.status IN ('PENDING_APPROVAL', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED')
                 LIMIT 1 FOR UPDATE`,
                [project.id, course.id]
            );
            if (otherCourseAlloc.length > 0) {
                throw new AppError(
                    `Course "${course.course_code}" allows unique unassigned projects only, and "${project.project_code}" is already assigned${otherCourseAlloc[0].courseCode ? ` in ${otherCourseAlloc[0].courseCode}` : ""} (${otherCourseAlloc[0].allocationCode}).`,
                    409
                );
            }
        }

        if (!project.allow_multiple_teams) {
            const [sameCourseAlloc] = await connection.execute(
                `SELECT allocation_code
                 FROM project_allocations
                 WHERE project_id = ?
                   AND course_id = ?
                   AND status IN ('PENDING_APPROVAL', 'ASSIGNED', 'IN_PROGRESS')
                 LIMIT 1 FOR UPDATE`,
                [project.id, course.id]
            );
            if (sameCourseAlloc.length > 0) {
                throw new AppError(
                    `Project "${project.project_code}" is already allocated (${sameCourseAlloc[0].allocation_code}) in course "${course.course_code}" and does not allow multiple teams.`,
                    409
                );
            }
        }
    } else if (!project.allow_multiple_teams) {
        const [legacyAlloc] = await connection.execute(
            `SELECT allocation_code
             FROM project_allocations
             WHERE project_id = ?
               AND status IN ('PENDING_APPROVAL', 'ASSIGNED', 'IN_PROGRESS')
             LIMIT 1 FOR UPDATE`,
            [project.id]
        );
        if (legacyAlloc.length > 0) {
            throw new AppError(
                `Project "${project.project_code}" is already assigned (${legacyAlloc[0].allocation_code}) and does not allow multiple teams.`,
                409
            );
        }
    }
};

/**
 * Core reusable transactional helper (also usable by Person 5 during concern reassignment).
 * Expects caller to manage connection transaction (beginTransaction / commit / rollback).
 */
export const createAllocationWithMilestones = async (
    connection,
    {
        projectId,
        courseId = null,
        targetType,
        targetId,
        facultyId,
        allocationType,
        batch,
        assignedDate,
        deadlineDate = null,
        remarks = null,
        pendingApproval = false,
        nextAvailabilityStatus = "FACULTY_ASSIGNED"
    }
) => {
    if (!["TEAM", "STUDENT"].includes(targetType)) {
        throw new AppError("Target type must be TEAM or STUDENT.", 400);
    }
    if (!VALID_ALLOCATION_TYPES.includes(allocationType)) {
        throw new AppError("Invalid allocation type.", 400);
    }

    const targetMeta = await assertTargetHasNoActiveAllocation(connection, targetType, targetId, courseId);

    const assignedDateSql = toSqlDate(assignedDate) || toSqlDate(new Date());
    const deadlineDateSql = toSqlDate(deadlineDate);
    if (deadlineDate && !deadlineDateSql) {
        throw new AppError("Invalid deadline date format.", 400);
    }
    if (deadlineDateSql && deadlineDateSql < assignedDateSql) {
        throw new AppError("Project deadline cannot be earlier than the assignment date.", 400);
    }

    const initialStatus = pendingApproval ? "PENDING_APPROVAL" : "ASSIGNED";
    const milestoneSeeds = buildMilestoneSeedRows({
        assignedDate: assignedDateSql,
        deadlineDate: deadlineDateSql,
        pendingApproval
    });
    const { progressPercent } = computeAllocationProgress(
        milestoneSeeds.map((m) => ({ status: m.status })),
        initialStatus
    );

    const tempCode = `TMP-${crypto.randomUUID().slice(0, 12)}`;
    const resolvedBatch = (batch || targetMeta.defaultBatch || "2025-27").trim();

    const [insertResult] = await connection.execute(
        `INSERT INTO project_allocations (
            allocation_code, project_id, course_id, target_type, team_id, student_id,
            faculty_id, allocation_type, status, progress_percent,
            batch, assigned_date, deadline_date, remarks
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            tempCode,
            projectId,
            courseId || null,
            targetType,
            targetType === "TEAM" ? targetId : null,
            targetType === "STUDENT" ? targetId : null,
            facultyId,
            allocationType,
            initialStatus,
            progressPercent,
            resolvedBatch,
            assignedDateSql,
            deadlineDateSql,
            remarks ? String(remarks).trim() : null
        ]
    );

    const allocationId = insertResult.insertId;
    const allocationCode = formatAllocationCode(allocationId);

    await connection.execute(
        `UPDATE project_allocations SET allocation_code = ? WHERE id = ?`,
        [allocationCode, allocationId]
    );

    const milestonePlaceholders = milestoneSeeds
        .map(() => "(?, ?, ?, ?, ?, ?)")
        .join(", ");
    const milestoneParams = milestoneSeeds.flatMap((m) => [
        allocationId,
        m.stageOrder,
        m.title,
        m.dueDate,
        m.completedAt,
        m.status
    ]);

    await connection.execute(
        `INSERT INTO allocation_milestones
            (allocation_id, stage_order, title, due_date, completed_at, status)
         VALUES ${milestonePlaceholders}`,
        milestoneParams
    );

    let effectiveNextAvailability = nextAvailabilityStatus;
    if (courseId && nextAvailabilityStatus !== "AVAILABLE") {
        const [[repickCourse]] = await connection.execute(
            `SELECT COUNT(*) AS cnt FROM courses WHERE is_active = TRUE AND allow_cross_course_repick = TRUE`
        );
        if (Number(repickCourse?.cnt || 0) > 0) {
            effectiveNextAvailability = "AVAILABLE";
        }
    }

    await connection.execute(
        `UPDATE project_ideas SET availability_status = ? WHERE id = ?`,
        [effectiveNextAvailability, projectId]
    );

    if (facultyId) {
        if (targetType === "TEAM") {
            await connection.execute(
                `UPDATE teams SET assigned_faculty_id = ? WHERE id = ?`,
                [facultyId, targetId]
            );
        }
        if (targetMeta.studentIds.length > 0) {
            const studentPlaceholders = targetMeta.studentIds.map(() => "?").join(", ");
            await connection.execute(
                `UPDATE student_profiles
                 SET assigned_faculty_id = ?
                 WHERE user_id IN (${studentPlaceholders})`,
                [facultyId, ...targetMeta.studentIds]
            );
        }
    }

    return {
        id: allocationId,
        allocationCode,
        targetType,
        targetId,
        targetName: targetMeta.targetName,
        studentIds: targetMeta.studentIds,
        status: initialStatus,
        progressPercent,
        batch: resolvedBatch,
        assignedDate: assignedDateSql,
        deadlineDate: deadlineDateSql
    };
};

/**
 * Fetches project ideas, teams, students, and active courses for the Faculty 2-Step Assignment wizard.
 */
export const getAssignmentOptions = async ({ courseId = null } = {}) => {
    const [courseRows] = await db.execute(
        `SELECT c.id, c.course_code AS courseCode, c.title,
                c.applies_to_all_sections AS appliesToAllSections,
                c.allow_cross_course_repick AS allowCrossCourseRepick
         FROM courses c
         WHERE c.is_active = TRUE
         ORDER BY c.created_at DESC, c.id DESC`
    );
    const [csRows] = await db.execute(`SELECT course_id AS courseId, section FROM course_sections`);
    const csMap = new Map();
    for (const r of csRows) {
        if (!csMap.has(r.courseId)) csMap.set(r.courseId, []);
        csMap.get(r.courseId).push(r.section);
    }
    const courses = courseRows.map((c) => ({
        ...c,
        appliesToAllSections: Boolean(c.appliesToAllSections),
        allowCrossCourseRepick: Boolean(c.allowCrossCourseRepick),
        sections: c.appliesToAllSections ? [] : csMap.get(c.id) || []
    }));

    const parsedCourseId = courseId ? Number(courseId) : null;
    const activeCourse =
        parsedCourseId && courses.find((c) => c.id === parsedCourseId)
            ? courses.find((c) => c.id === parsedCourseId)
            : courses[0] || null;
    const courseScopeId = activeCourse ? activeCourse.id : 0;

    // Execute all independent queries in parallel to minimize remote DB RTTs
    const [
        [projects],
        [techRows],
        [teams],
        [students],
        [facultyRows],
        [batchRows],
        [activeAllocationRows]
    ] = await Promise.all([
        db.execute(
            `SELECT
                pi.id,
                pi.project_code AS projectCode,
                pi.title,
                pi.description,
                pi.contributor_type AS contributorType,
                pi.faculty_id AS contributorFacultyId,
                pi.difficulty,
                pi.approval_status AS approvalStatus,
                pi.availability_status AS availabilityStatus,
                pi.allow_multiple_teams AS allowMultipleTeams,
                MAX(cat.label) AS category,
                MAX(sdg.code) AS sdgCode,
                MAX(sdg.label) AS sdgLabel,
                MAX(dom.label) AS domain,
                COUNT(DISTINCT CASE WHEN pa.status IN ('PENDING_APPROVAL','ASSIGNED','IN_PROGRESS') THEN pa.id END) AS activeAllocationsCount
             FROM project_ideas pi
             LEFT JOIN lookup_tags cat ON cat.id = pi.category_id
             LEFT JOIN lookup_tags sdg ON sdg.id = pi.sdg_id
             LEFT JOIN lookup_tags dom ON dom.id = pi.domain_id
             LEFT JOIN project_allocations pa ON pa.project_id = pi.id
             WHERE pi.deleted_at IS NULL
             GROUP BY
                pi.id, pi.project_code, pi.title, pi.description,
                pi.contributor_type, pi.faculty_id, pi.difficulty,
                pi.approval_status, pi.availability_status, pi.allow_multiple_teams, pi.created_at
             ORDER BY pi.created_at DESC, pi.id DESC`
        ),
        db.execute(
            `SELECT project_id AS projectId, tech_name AS techName FROM project_tech_tags`
        ),
        db.execute(
            `SELECT
                t.id,
                t.team_code AS teamCode,
                t.team_name AS teamName,
                t.batch,
                t.course_id AS courseId,
                leader.name AS leaderName,
                COUNT(DISTINCT tm.student_id) AS memberCount,
                MAX(CASE WHEN pa.status IN ('PENDING_APPROVAL','ASSIGNED','IN_PROGRESS') AND COALESCE(pa.course_id, 0) = ? THEN pa.allocation_code END) AS activeAllocationCode
             FROM teams t
             INNER JOIN users leader ON leader.id = t.leader_student_id
             LEFT JOIN team_members tm ON tm.team_id = t.id
             LEFT JOIN project_allocations pa
               ON pa.target_type = 'TEAM' AND pa.team_id = t.id AND pa.status IN ('PENDING_APPROVAL','ASSIGNED','IN_PROGRESS')
             ${activeCourse ? "WHERE t.course_id = ? OR t.course_id IS NULL" : ""}
             GROUP BY t.id, t.team_code, t.team_name, t.batch, t.course_id, leader.name
             ORDER BY t.team_code ASC`,
            activeCourse ? [courseScopeId, activeCourse.id] : [courseScopeId]
        ),
        db.execute(
            `SELECT
                u.id,
                u.name,
                u.email,
                u.college_id AS collegeId,
                u.section,
                COALESCE(MAX(sp.batch), '2025-27') AS batch,
                MAX(sp.semester) AS semester,
                MAX(CASE WHEN tm.course_scope_id = ? THEN tm.team_id END) AS teamId,
                MAX(CASE WHEN pa.status IN ('PENDING_APPROVAL','ASSIGNED','IN_PROGRESS') AND COALESCE(pa.course_id, 0) = ? THEN pa.allocation_code END) AS activeAllocationCode
             FROM users u
             LEFT JOIN student_profiles sp ON sp.user_id = u.id
             LEFT JOIN team_members tm ON tm.student_id = u.id
             LEFT JOIN project_allocations pa
               ON (
                   (pa.target_type = 'STUDENT' AND pa.student_id = u.id)
                   OR (pa.target_type = 'TEAM' AND pa.team_id = tm.team_id)
               )
               AND COALESCE(pa.course_id, 0) = ?
               AND pa.status IN ('PENDING_APPROVAL','ASSIGNED','IN_PROGRESS')
             WHERE u.role = 'STUDENT' AND u.account_status IN ('ACTIVE', 'PENDING_ACTIVATION')
             GROUP BY u.id, u.name, u.email, u.college_id, u.section
             ORDER BY u.name ASC`,
            [courseScopeId, courseScopeId, courseScopeId]
        ),
        db.execute(
            `SELECT
                u.id,
                u.name,
                u.email,
                u.college_id AS collegeId,
                MAX(fp.department) AS department,
                COALESCE(MAX(fp.designation), 'Faculty') AS designation,
                COALESCE(MAX(fp.max_supervision_limit), 10) AS maxSupervisionLimit,
                COUNT(DISTINCT CASE WHEN pa.status IN ('PENDING_APPROVAL','ASSIGNED','IN_PROGRESS') THEN pa.id END) AS activeSupervisions
             FROM users u
             LEFT JOIN faculty_profiles fp ON fp.user_id = u.id
             LEFT JOIN project_allocations pa ON pa.faculty_id = u.id
             WHERE u.role = 'FACULTY' AND u.account_status = 'ACTIVE'
             GROUP BY u.id, u.name, u.email, u.college_id
             ORDER BY u.name ASC`
        ),
        db.execute(
            `SELECT DISTINCT batch
             FROM (
                 SELECT batch FROM student_profiles WHERE batch IS NOT NULL AND TRIM(batch) <> ''
                 UNION
                 SELECT batch FROM teams WHERE batch IS NOT NULL AND TRIM(batch) <> ''
                 UNION
                 SELECT batch FROM project_allocations WHERE batch IS NOT NULL AND TRIM(batch) <> ''
             ) AS all_batches
             ORDER BY batch DESC`
        ),
        db.execute(
            `SELECT
                pa.id,
                pa.allocation_code AS allocationCode,
                pa.project_id AS projectId,
                pa.course_id AS courseId,
                c.course_code AS courseCode,
                pa.target_type AS targetType,
                pa.team_id AS teamId,
                pa.student_id AS studentId,
                COALESCE(t.team_name, stu.name) AS targetName,
                COALESCE(t.team_code, stu.college_id) AS targetCode,
                pa.faculty_id AS facultyId,
                fac.name AS facultyName,
                pa.allocation_type AS allocationType,
                pa.status,
                pa.batch,
                DATE_FORMAT(pa.assigned_date, '%Y-%m-%d') AS assignedDate,
                DATE_FORMAT(pa.deadline_date, '%Y-%m-%d') AS deadlineDate
             FROM project_allocations pa
             LEFT JOIN courses c ON c.id = pa.course_id
             LEFT JOIN teams t ON t.id = pa.team_id
             LEFT JOIN users stu ON stu.id = pa.student_id
             LEFT JOIN users fac ON fac.id = pa.faculty_id
             WHERE pa.status IN ('PENDING_APPROVAL', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED')
             ORDER BY pa.created_at DESC, pa.id DESC`
        )
    ]);

    const techMap = new Map();
    for (const row of techRows) {
        if (!techMap.has(row.projectId)) techMap.set(row.projectId, []);
        techMap.get(row.projectId).push(row.techName);
    }

    const activeAllocMap = new Map();
    for (const alloc of activeAllocationRows) {
        if (!activeAllocMap.has(alloc.projectId)) activeAllocMap.set(alloc.projectId, []);
        activeAllocMap.get(alloc.projectId).push(alloc);
    }

    const formattedProjects = projects.map((p) => {
        const allAllocs = activeAllocMap.get(p.id) || [];
        const courseAllocs = activeCourse
            ? allAllocs.filter(
                  (a) =>
                      Number(a.courseId || 0) === activeCourse.id &&
                      ["PENDING_APPROVAL", "ASSIGNED", "IN_PROGRESS"].includes(a.status)
              )
            : allAllocs.filter((a) => ["PENDING_APPROVAL", "ASSIGNED", "IN_PROGRESS"].includes(a.status));
        const otherCourseAllocs = activeCourse
            ? allAllocs.filter((a) => Number(a.courseId || 0) !== activeCourse.id)
            : [];

        const blockedUniqueCourse =
            Boolean(activeCourse && !activeCourse.allowCrossCourseRepick && otherCourseAllocs.length > 0);
        const blockedIntraCourse =
            !p.allowMultipleTeams && courseAllocs.length > 0;

        let courseUnavailableReason = "";
        if (blockedUniqueCourse) {
            courseUnavailableReason = `Unique unassigned projects only: already assigned in ${otherCourseAllocs[0].courseCode || "another course"}.`;
        } else if (blockedIntraCourse) {
            courseUnavailableReason = `Already assigned (${courseAllocs[0].allocationCode}) in ${activeCourse ? activeCourse.courseCode : "this course"}.`;
        }

        return {
            ...p,
            allowMultipleTeams: Boolean(p.allowMultipleTeams),
            activeAllocationsCount: courseAllocs.length,
            totalAllocationsCount: allAllocs.length,
            activeAllocations: courseAllocs,
            allAllocations: allAllocs,
            courseUnavailableReason,
            techStack: techMap.get(p.id) || []
        };
    });

    const batches = batchRows.map((row) => row.batch).filter(Boolean);
    return {
        courses,
        activeCourseId: activeCourse ? activeCourse.id : null,
        projects: formattedProjects,
        teams: teams.map((t) => ({
            ...t,
            memberCount: Number(t.memberCount || 0),
            hasActiveAllocation: Boolean(t.activeAllocationCode)
        })),
        students: students.map((s) => ({
            ...s,
            hasActiveAllocation: Boolean(s.activeAllocationCode)
        })),
        faculty: facultyRows.map((f) => ({
            ...f,
            maxSupervisionLimit: Number(f.maxSupervisionLimit || 10),
            activeSupervisions: Number(f.activeSupervisions || 0)
        })),
        batches: batches.length > 0 ? batches : ["2025-27"]
    };
};

/**
 * Faculty multi-target project assignment inside a single ACID transaction.
 */
export const facultyAssignProject = async ({
    projectId,
    courseId = null,
    targets,
    facultyId,
    actorUser,
    batch,
    assignedDate,
    deadlineDate,
    remarks
}) => {
    if (!projectId) {
        throw new AppError("Please select a project idea.", 400);
    }
    if (!Array.isArray(targets) || targets.length === 0) {
        throw new AppError("Please select at least one team or individual student.", 400);
    }

    const deduplicatedTargets = [];
    const seenKeys = new Set();
    for (const t of targets) {
        const key = `${t.targetType}:${Number(t.targetId)}`;
        if (!["TEAM", "STUDENT"].includes(t.targetType) || !Number.isInteger(Number(t.targetId))) {
            throw new AppError("Invalid assignment target payload.", 400);
        }
        if (!seenKeys.has(key)) {
            seenKeys.add(key);
            deduplicatedTargets.push({ targetType: t.targetType, targetId: Number(t.targetId) });
        }
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const course = await resolveCourseRecord(connection, courseId);

        let resolvedFacultyId = null;
        if (actorUser?.role === "FACULTY") {
            resolvedFacultyId = actorUser.id;
        } else if (facultyId !== null && facultyId !== undefined && String(facultyId).trim() !== "") {
            const candidateId = Number(facultyId);
            if (!Number.isInteger(candidateId) || candidateId <= 0) {
                throw new AppError("Invalid faculty mentor selection.", 400);
            }
            const [facultyRows] = await connection.execute(
                `SELECT id FROM users WHERE id = ? AND role = 'FACULTY' AND account_status = 'ACTIVE' LIMIT 1`,
                [candidateId]
            );
            if (facultyRows.length === 0) {
                throw new AppError("Selected faculty mentor was not found or is inactive.", 400);
            }
            resolvedFacultyId = candidateId;
        }

        const [projectRows] = await connection.execute(
            `SELECT id, project_code, title, approval_status, availability_status, allow_multiple_teams
             FROM project_ideas
             WHERE id = ? AND deleted_at IS NULL
             LIMIT 1 FOR UPDATE`,
            [projectId]
        );
        if (projectRows.length === 0) {
            throw new AppError("Selected project idea was not found.", 404);
        }

        const project = projectRows[0];

        if (!project.allow_multiple_teams && deduplicatedTargets.length > 1) {
            throw new AppError(
                `Project "${project.project_code}" does not allow multiple teams/targets.`,
                409
            );
        }

        const targetStudentIds = [];
        for (const t of deduplicatedTargets) {
            if (t.targetType === "TEAM") {
                const [members] = await connection.execute(
                    `SELECT student_id FROM team_members WHERE team_id = ?`,
                    [t.targetId]
                );
                targetStudentIds.push(...members.map((m) => m.student_id));
            } else {
                targetStudentIds.push(t.targetId);
            }
        }

        await assertProjectEligibleForStudentsAndCourse(connection, {
            project,
            course,
            targetStudentIds
        });

        const createdAllocations = [];
        const allNotifiedStudents = [];

        for (const target of deduplicatedTargets) {
            const created = await createAllocationWithMilestones(connection, {
                projectId: project.id,
                courseId: course ? course.id : null,
                targetType: target.targetType,
                targetId: target.targetId,
                facultyId: resolvedFacultyId,
                allocationType: "FACULTY_ASSIGNED",
                batch,
                assignedDate,
                deadlineDate,
                remarks,
                pendingApproval: false,
                nextAvailabilityStatus: project.allow_multiple_teams ? "AVAILABLE" : "FACULTY_ASSIGNED"
            });
            createdAllocations.push(created);
            allNotifiedStudents.push(...created.studentIds);
        }

        const courseTag = course ? ` (${course.course_code})` : "";
        await insertNotifications(
            connection,
            allNotifiedStudents,
            "Project Assigned",
            `You have been assigned project "${project.title}" (${project.project_code})${courseTag}.`
        );

        if (resolvedFacultyId && Number(resolvedFacultyId) !== Number(actorUser?.id)) {
            await insertNotifications(
                connection,
                [resolvedFacultyId],
                "Assigned as Faculty Mentor",
                `You have been assigned to supervise "${project.title}" (${project.project_code})${courseTag} for ${createdAllocations.length} target(s).`
            );
        }

        await connection.commit();

        return {
            project: {
                id: project.id,
                projectCode: project.project_code,
                title: project.title
            },
            allocations: createdAllocations
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

/**
 * Student self-selection with SELECT ... FOR UPDATE concurrency protection (NFR-02).
 */
export const studentSelectProject = async ({ studentUserId, projectId, courseId = null, remarks = null }) => {
    if (!projectId) {
        throw new AppError("Project ID is required.", 400);
    }

    const availableStudentCourses = await getCoursesForUser({
        actorUser: { id: studentUserId, role: "STUDENT" }
    });
    let chosenCourseId =
        courseId !== null && courseId !== undefined && String(courseId).trim() !== ""
            ? Number(courseId)
            : null;
    if (!chosenCourseId && availableStudentCourses.length > 0) {
        if (availableStudentCourses.length === 1) {
            chosenCourseId = availableStudentCourses[0].id;
        } else {
            throw new AppError("Please choose the course you are selecting this project for.", 400);
        }
    }
    if (chosenCourseId && !availableStudentCourses.some((c) => c.id === chosenCourseId)) {
        throw new AppError("Selected course is not active or not assigned to your class section.", 403);
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const course = await resolveCourseRecord(connection, chosenCourseId);

        // Enforce configurable business rules (BR-01, BR-02, BR-03)
        const [settingsRows] = await connection.execute(
            `SELECT selection_deadline, allow_student_self_selection, require_faculty_approval
             FROM system_settings
             WHERE id = 1
             LIMIT 1`
        );
        const settings = settingsRows[0] || {
            selection_deadline: null,
            allow_student_self_selection: 1,
            require_faculty_approval: 0
        };

        if (!settings.allow_student_self_selection) {
            throw new AppError("Student self-selection is currently disabled by department settings.", 403);
        }

        if (settings.selection_deadline) {
            const todaySql = toSqlDate(new Date());
            const deadlineSql = toSqlDate(settings.selection_deadline);
            if (deadlineSql && todaySql > deadlineSql) {
                throw new AppError(
                    `The project self-selection deadline (${deadlineSql}) has passed.`,
                    403
                );
            }
        }

        // Row-level lock on project_ideas to prevent concurrent conflicting selections
        const [projectRows] = await connection.execute(
            `SELECT id, project_code, title, faculty_id, approval_status, availability_status, allow_multiple_teams
             FROM project_ideas
             WHERE id = ? AND deleted_at IS NULL
             LIMIT 1 FOR UPDATE`,
            [projectId]
        );
        if (projectRows.length === 0) {
            throw new AppError("Project idea not found.", 404);
        }

        const project = projectRows[0];

        if (!course) {
            const isAvailableForSelection =
                project.availability_status === "AVAILABLE" ||
                (Boolean(project.allow_multiple_teams) && project.availability_status === "SELECTED");

            if (!isAvailableForSelection) {
                throw new AppError(
                    `Project "${project.project_code}" is no longer available for selection.`,
                    409
                );
            }
        }

        const studentRules = await resolveEffectiveClassRules({ studentUserId, connection });
        const courseScopeId = course ? course.id : 0;

        // Determine if student belongs to a team for this course (only applicable in TEAM allocation mode)
        const [teamMemberships] = studentRules.canFormTeams
            ? await connection.execute(
                  `SELECT t.id AS team_id, t.team_name, t.leader_student_id, t.assigned_faculty_id, t.batch,
                          leader.name AS leader_name
                   FROM team_members tm
                   INNER JOIN teams t ON t.id = tm.team_id
                   INNER JOIN users leader ON leader.id = t.leader_student_id
                   WHERE tm.student_id = ? AND tm.course_scope_id = ?
                   LIMIT 1`,
                  [studentUserId, courseScopeId]
              )
            : [[]];

        let targetType = "STUDENT";
        let targetId = studentUserId;
        let resolvedBatch = null;
        let supervisorId = project.faculty_id || null;
        let teamLeaderName = "";
        let targetStudentIds = [studentUserId];

        if (teamMemberships.length > 0) {
            const team = teamMemberships[0];
            if (Number(team.leader_student_id) !== Number(studentUserId)) {
                throw new AppError(
                    `Only your team leader can select a project for "${team.team_name}".`,
                    403
                );
            }
            targetType = "TEAM";
            targetId = team.team_id;
            resolvedBatch = team.batch;
            supervisorId = supervisorId || team.assigned_faculty_id || null;
            teamLeaderName = team.leader_name || "Your Team Leader";
            const [mRows] = await connection.execute(
                `SELECT student_id FROM team_members WHERE team_id = ?`,
                [team.team_id]
            );
            targetStudentIds = mRows.map((m) => m.student_id);
        } else {
            const [profileRows] = await connection.execute(
                `SELECT batch, assigned_faculty_id FROM student_profiles WHERE user_id = ? LIMIT 1`,
                [studentUserId]
            );
            resolvedBatch = profileRows[0]?.batch || "2025-27";
            supervisorId = supervisorId || profileRows[0]?.assigned_faculty_id || null;
        }

        await assertProjectEligibleForStudentsAndCourse(connection, {
            project,
            course,
            targetStudentIds
        });

        const pendingApproval = Boolean(settings.require_faculty_approval);
        const created = await createAllocationWithMilestones(connection, {
            projectId: project.id,
            courseId: course ? course.id : null,
            targetType,
            targetId,
            facultyId: supervisorId,
            allocationType: "STUDENT_SELECTED",
            batch: resolvedBatch,
            assignedDate: toSqlDate(new Date()),
            deadlineDate: settings.selection_deadline ? toSqlDate(settings.selection_deadline) : null,
            remarks,
            pendingApproval,
            nextAvailabilityStatus: project.allow_multiple_teams ? "AVAILABLE" : "SELECTED"
        });

        if (targetType === "TEAM" && created.studentIds.length > 0) {
            await insertNotifications(
                connection,
                created.studentIds,
                "Project Selected by Team Leader",
                `${teamLeaderName} selected project "${project.title}" (${project.project_code}) for team "${created.targetName}".`
            );
        }

        if (supervisorId) {
            await insertNotifications(
                connection,
                [supervisorId],
                pendingApproval ? "Project Selection Pending Approval" : "New Student Project Selection",
                `${created.targetName} selected "${project.title}" (${project.project_code}).`
            );
        } else {
            const [adminUsers] = await connection.execute(
                `SELECT id FROM users WHERE role = 'ADMIN' AND account_status = 'ACTIVE'`
            );
            await insertNotifications(
                connection,
                adminUsers.map((u) => u.id),
                "Project Selected — Mentor Needed",
                `${created.targetName} selected "${project.title}" (${project.project_code}). No faculty mentor is assigned yet.`
            );
        }

        await connection.commit();
        return created;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

/**
 * Faculty/Admin approves or rejects a PENDING_APPROVAL student self-selection.
 */
const getAllocationStudentRecipients = async (connection, allocation) => {
    if (allocation.target_type === "TEAM" && allocation.team_id) {
        const [members] = await connection.execute(
            `SELECT student_id FROM team_members WHERE team_id = ?`,
            [allocation.team_id]
        );
        return members.map((m) => m.student_id);
    }
    return allocation.student_id ? [allocation.student_id] : [];
};

const applyAllocationDecisionInTx = async (connection, allocation, { decision, remarks }) => {
    const studentRecipients = await getAllocationStudentRecipients(connection, allocation);

    if (decision === "APPROVE") {
        const today = toSqlDate(new Date());
        await connection.execute(
            `UPDATE allocation_milestones
             SET status = 'COMPLETED', completed_at = COALESCE(completed_at, ?)
             WHERE allocation_id = ? AND stage_order = 1`,
            [today, allocation.id]
        );
        await connection.execute(
            `UPDATE allocation_milestones
             SET status = CASE WHEN status = 'UPCOMING' THEN 'CURRENT' ELSE status END
             WHERE allocation_id = ? AND stage_order = 2`,
            [allocation.id]
        );
        const [milestoneRows] = await connection.execute(
            `SELECT status FROM allocation_milestones WHERE allocation_id = ?`,
            [allocation.id]
        );
        const completedCount = milestoneRows.filter((m) => m.status === "COMPLETED").length;
        const nextProgress = Math.max(
            Math.round((1 / MILESTONE_STAGES.length) * 100),
            Math.round((completedCount / MILESTONE_STAGES.length) * 100)
        );
        await connection.execute(
            `UPDATE project_allocations
             SET status = 'IN_PROGRESS',
                 progress_percent = ?,
                 remarks = COALESCE(?, remarks)
             WHERE id = ?`,
            [nextProgress, remarks ? String(remarks).trim() : null, allocation.id]
        );

        await insertNotifications(
            connection,
            studentRecipients,
            "Project Selection Approved",
            `Your selection of "${allocation.project_title}" (${allocation.allocation_code}) was approved.`
        );
        return;
    }

    await connection.execute(
        `UPDATE project_allocations
         SET status = 'CHANGED',
             progress_percent = 0,
             remarks = COALESCE(?, remarks)
         WHERE id = ?`,
        [remarks ? String(remarks).trim() : "Selection rejected by faculty", allocation.id]
    );

    const [remaining] = await connection.execute(
        `SELECT id FROM project_allocations
         WHERE project_id = ? AND status IN ('PENDING_APPROVAL', 'ASSIGNED', 'IN_PROGRESS')
         LIMIT 1`,
        [allocation.project_id]
    );
    if (remaining.length === 0) {
        await connection.execute(
            `UPDATE project_ideas SET availability_status = 'AVAILABLE' WHERE id = ?`,
            [allocation.project_id]
        );
    }

    await insertNotifications(
        connection,
        studentRecipients,
        "Project Selection Rejected",
        `Your selection request for "${allocation.project_title}" (${allocation.allocation_code}) was declined.`
    );
};

const deleteAllocationInTx = async (connection, allocation) => {
    const studentRecipients = await getAllocationStudentRecipients(connection, allocation);

    await connection.execute(`DELETE FROM student_concerns WHERE allocation_id = ?`, [allocation.id]);
    await connection.execute(`DELETE FROM project_allocations WHERE id = ?`, [allocation.id]);

    const [remaining] = await connection.execute(
        `SELECT id FROM project_allocations
         WHERE project_id = ? AND status IN ('PENDING_APPROVAL', 'ASSIGNED', 'IN_PROGRESS')
         LIMIT 1`,
        [allocation.project_id]
    );
    if (remaining.length === 0) {
        await connection.execute(
            `UPDATE project_ideas SET availability_status = 'AVAILABLE' WHERE id = ?`,
            [allocation.project_id]
        );
    }

    await insertNotifications(
        connection,
        studentRecipients,
        "Project Allocation Removed",
        `Your allocation for "${allocation.project_title}" (${allocation.allocation_code}) was removed by faculty.`
    );

    return {
        id: Number(allocation.id),
        allocationCode: allocation.allocation_code,
        projectId: allocation.project_id,
        projectCode: allocation.project_code,
        projectTitle: allocation.project_title
    };
};

/**
 * Faculty/Admin approves or rejects a student-selected project allocation.
 */
export const decidePendingAllocation = async ({ allocationId, decision, actorUser, remarks }) => {
    if (!["APPROVE", "REJECT"].includes(decision)) {
        throw new AppError("Decision must be APPROVE or REJECT.", 400);
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [rows] = await connection.execute(
            `SELECT pa.*, pi.title AS project_title, pi.project_code
             FROM project_allocations pa
             INNER JOIN project_ideas pi ON pi.id = pa.project_id
             WHERE pa.id = ?
             LIMIT 1 FOR UPDATE`,
            [allocationId]
        );
        if (rows.length === 0) {
            throw new AppError("Allocation record not found.", 404);
        }

        const allocation = rows[0];
        const canManage = await canFacultyManageAllocation(connection, actorUser, allocation);
        if (actorUser.role === "FACULTY" && !canManage) {
            throw new AppError("You can only review allocations assigned to you or your section.", 403);
        }
        if (!["PENDING_APPROVAL", "ASSIGNED"].includes(allocation.status)) {
            throw new AppError("Only pending or newly assigned allocations can be reviewed.", 400);
        }

        await applyAllocationDecisionInTx(connection, allocation, { decision, remarks });

        await connection.commit();
        return getAllocationById(allocationId, actorUser);
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

/**
 * Faculty/Admin permanently removes an allocation record and reverts project availability if unused.
 */
export const deleteAllocationByFaculty = async ({ allocationId, actorUser }) => {
    const numericId = Number(allocationId);
    if (!Number.isInteger(numericId) || numericId <= 0) {
        throw new AppError("Invalid allocation ID.", 400);
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [rows] = await connection.execute(
            `SELECT pa.*, pi.title AS project_title, pi.project_code
             FROM project_allocations pa
             INNER JOIN project_ideas pi ON pi.id = pa.project_id
             WHERE pa.id = ?
             LIMIT 1 FOR UPDATE`,
            [numericId]
        );
        if (rows.length === 0) {
            throw new AppError("Allocation record not found.", 404);
        }

        const allocation = rows[0];
        const canManage = await canFacultyManageAllocation(connection, actorUser, allocation);
        if (actorUser.role === "FACULTY" && !canManage) {
            throw new AppError("You can only delete allocations belonging to you or your section.", 403);
        }

        const deleted = await deleteAllocationInTx(connection, allocation);
        await connection.commit();
        return deleted;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

/**
 * Bulk approve or delete multiple student/team allocations from Faculty/Admin selection tables.
 */
export const bulkManageAllocations = async ({ allocationIds, action, actorUser, remarks }) => {
    const normalizedAction = String(action || "").trim().toUpperCase();
    if (!["APPROVE", "DELETE"].includes(normalizedAction)) {
        throw new AppError("Bulk action must be APPROVE or DELETE.", 400);
    }

    const uniqueIds = [
        ...new Set(
            (Array.isArray(allocationIds) ? allocationIds : [])
                .map((id) => Number(id))
                .filter((id) => Number.isInteger(id) && id > 0)
        )
    ];

    if (uniqueIds.length === 0) {
        throw new AppError("Select at least one allocation record first.", 400);
    }
    if (uniqueIds.length > 200) {
        throw new AppError("Bulk action supports up to 200 allocations at a time.", 400);
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const placeholders = uniqueIds.map(() => "?").join(",");
        const [rows] = await connection.execute(
            `SELECT pa.*, pi.title AS project_title, pi.project_code
             FROM project_allocations pa
             INNER JOIN project_ideas pi ON pi.id = pa.project_id
             WHERE pa.id IN (${placeholders})
             ORDER BY pa.id ASC
             FOR UPDATE`,
            uniqueIds
        );

        if (rows.length === 0) {
            throw new AppError("No matching allocation records were found.", 404);
        }

        for (const allocation of rows) {
            const canManage = await canFacultyManageAllocation(connection, actorUser, allocation);
            if (actorUser.role === "FACULTY" && !canManage) {
                throw new AppError(
                    `You do not have permission to manage allocation ${allocation.allocation_code}.`,
                    403
                );
            }
        }

        const processedItems = [];
        const skipped = [];

        for (const allocation of rows) {
            if (normalizedAction === "APPROVE") {
                if (!["PENDING_APPROVAL", "ASSIGNED"].includes(allocation.status)) {
                    skipped.push({
                        id: allocation.id,
                        allocationCode: allocation.allocation_code,
                        reason: `Status is ${allocation.status}`
                    });
                    continue;
                }
                await applyAllocationDecisionInTx(connection, allocation, {
                    decision: "APPROVE",
                    remarks
                });
                processedItems.push({
                    id: Number(allocation.id),
                    allocationCode: allocation.allocation_code,
                    projectCode: allocation.project_code,
                    projectTitle: allocation.project_title
                });
            } else {
                const deleted = await deleteAllocationInTx(connection, allocation);
                processedItems.push(deleted);
            }
        }

        await connection.commit();
        return {
            action: normalizedAction,
            totalRequested: uniqueIds.length,
            processedCount: processedItems.length,
            processedIds: processedItems.map((item) => item.id),
            processedItems,
            skipped
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

/**
 * Shared filter builder for both ledger listing and Excel export.
 */
const buildLedgerWhereClause = (filters, actorUser) => {
    const conditions = [];
    const params = [];

    if (actorUser.role === "FACULTY" && filters.scope !== "all") {
        conditions.push("pa.faculty_id = ?");
        params.push(actorUser.id);
    }

    if (filters.batch) {
        conditions.push("pa.batch = ?");
        params.push(filters.batch);
    }

    if (filters.courseId !== undefined && filters.courseId !== null && String(filters.courseId).trim() !== "") {
        const numericCourseId = Number(filters.courseId);
        if (Number.isInteger(numericCourseId) && numericCourseId > 0) {
            conditions.push("pa.course_id = ?");
            params.push(numericCourseId);
        }
    }

    if (filters.allocationType && VALID_ALLOCATION_TYPES.includes(filters.allocationType)) {
        conditions.push("pa.allocation_type = ?");
        params.push(filters.allocationType);
    }

    if (filters.status && VALID_ALLOCATION_STATUSES.includes(filters.status)) {
        conditions.push("pa.status = ?");
        params.push(filters.status);
    }

    if (filters.search && filters.search.trim()) {
        const term = `%${filters.search.trim()}%`;
        conditions.push(
            `(pa.allocation_code LIKE ?
              OR pi.title LIKE ?
              OR pi.project_code LIKE ?
              OR t.team_name LIKE ?
              OR t.team_code LIKE ?
              OR stu.name LIKE ?
              OR stu.college_id LIKE ?
              OR fac.name LIKE ?)`
        );
        params.push(term, term, term, term, term, term, term, term);
    }

    return {
        whereSql: conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "",
        params
    };
};

/**
 * Queries the auditable allocation ledger with 4 KPI counters, filters, and pagination.
 */
export const getAllocationLedger = async (filters, actorUser) => {
    const page = Math.max(1, Number(filters.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(filters.limit) || 10));
    const offset = (page - 1) * limit;

    // Summary counters scoped to the user role (Admin = department-wide, Faculty = supervised)
    const scopeWhere = actorUser.role === "FACULTY" && filters.scope !== "all"
        ? "WHERE faculty_id = ?"
        : "";
    const scopeParams = scopeWhere ? [actorUser.id] : [];

    const { whereSql, params } = buildLedgerWhereClause(filters, actorUser);

    const baseFrom = `
        FROM project_allocations pa
        INNER JOIN project_ideas pi ON pi.id = pa.project_id
        LEFT JOIN courses c ON c.id = pa.course_id
        LEFT JOIN users fac ON fac.id = pa.faculty_id
        LEFT JOIN teams t ON t.id = pa.team_id
        LEFT JOIN users stu ON stu.id = pa.student_id
    `;

    const [
        [summaryRows],
        [batchRows],
        [courseRows],
        [countRows],
        [rows]
    ] = await Promise.all([
        db.execute(
            `SELECT
                COUNT(*) AS total,
                SUM(CASE WHEN allocation_type = 'STUDENT_SELECTED' THEN 1 ELSE 0 END) AS studentSelected,
                SUM(CASE WHEN allocation_type = 'FACULTY_ASSIGNED' THEN 1 ELSE 0 END) AS facultyAssigned,
                SUM(CASE WHEN allocation_type = 'FACULTY_REASSIGNED' THEN 1 ELSE 0 END) AS reassigned
             FROM project_allocations
             ${scopeWhere}`,
            scopeParams
        ),
        db.execute(
            `SELECT DISTINCT batch FROM project_allocations ${scopeWhere} ORDER BY batch DESC`,
            scopeParams
        ),
        db.execute(
            `SELECT id, course_code AS courseCode, title FROM courses ORDER BY is_active DESC, title ASC`
        ),
        db.execute(
            `SELECT COUNT(*) AS totalCount ${baseFrom} ${whereSql}`,
            params
        ),
        db.query(
            `SELECT
                pa.id,
                pa.allocation_code AS allocationCode,
                pa.project_id AS projectId,
                pa.course_id AS courseId,
                c.course_code AS courseCode,
                c.title AS courseTitle,
                pi.project_code AS projectCode,
                pi.title AS projectTitle,
                pa.target_type AS targetType,
                pa.team_id AS teamId,
                pa.student_id AS studentId,
                COALESCE(t.team_name, stu.name) AS targetName,
                COALESCE(t.team_code, stu.college_id) AS targetCode,
                pa.faculty_id AS facultyId,
                fac.name AS facultyName,
                pa.allocation_type AS allocationType,
                pa.status,
                pa.progress_percent AS progressPercent,
                pa.batch,
                DATE_FORMAT(pa.assigned_date, '%Y-%m-%d') AS assignedDate,
                DATE_FORMAT(pa.deadline_date, '%Y-%m-%d') AS deadlineDate,
                pa.remarks,
                pa.created_at AS createdAt
             ${baseFrom}
             ${whereSql}
             ORDER BY pa.created_at DESC, pa.id DESC
             LIMIT ? OFFSET ?`,
            [...params, limit, offset]
        )
    ]);
    const filteredTotal = Number(countRows[0]?.totalCount || 0);

    const s = summaryRows[0] || {};
    return {
        summary: {
            total: Number(s.total || 0),
            studentSelected: Number(s.studentSelected || 0),
            facultyAssigned: Number(s.facultyAssigned || 0),
            reassigned: Number(s.reassigned || 0)
        },
        batches: batchRows.map((b) => b.batch),
        courses: courseRows,
        allocations: rows,
        pagination: {
            page,
            limit,
            total: filteredTotal,
            totalPages: Math.max(1, Math.ceil(filteredTotal / limit))
        }
    };
};

/**
 * Fetches full details (including milestones and team members) for a single allocation.
 */
export const getAllocationById = async (allocationId, actorUser) => {
    const [rows] = await db.execute(
        `SELECT
            pa.id,
            pa.allocation_code AS allocationCode,
            pa.project_id AS projectId,
            pa.course_id AS courseId,
            c.course_code AS courseCode,
            c.title AS courseTitle,
            pi.project_code AS projectCode,
            pi.title AS projectTitle,
            pi.description AS projectDescription,
            pi.difficulty,
            dom.label AS domain,
            sdg.code AS sdgCode,
            sdg.label AS sdgLabel,
            cat.label AS category,
            pa.target_type AS targetType,
            pa.team_id AS teamId,
            pa.student_id AS studentId,
            COALESCE(t.team_name, stu.name) AS targetName,
            COALESCE(t.team_code, stu.college_id) AS targetCode,
            pa.faculty_id AS facultyId,
            fac.name AS facultyName,
            fac.email AS facultyEmail,
            fp.designation AS facultyDesignation,
            fp.department AS facultyDepartment,
            fp.room_no AS facultyRoomNo,
            fp.extension_no AS facultyExtensionNo,
            pa.allocation_type AS allocationType,
            pa.status,
            pa.progress_percent AS progressPercent,
            pa.batch,
            DATE_FORMAT(pa.assigned_date, '%Y-%m-%d') AS assignedDate,
            DATE_FORMAT(pa.deadline_date, '%Y-%m-%d') AS deadlineDate,
            pa.remarks,
            pa.created_at AS createdAt
         FROM project_allocations pa
         INNER JOIN project_ideas pi ON pi.id = pa.project_id
         LEFT JOIN courses c ON c.id = pa.course_id
         LEFT JOIN users fac ON fac.id = pa.faculty_id
         LEFT JOIN faculty_profiles fp ON fp.user_id = fac.id
         LEFT JOIN lookup_tags dom ON dom.id = pi.domain_id
         LEFT JOIN lookup_tags sdg ON sdg.id = pi.sdg_id
         LEFT JOIN lookup_tags cat ON cat.id = pi.category_id
         LEFT JOIN teams t ON t.id = pa.team_id
         LEFT JOIN users stu ON stu.id = pa.student_id
         WHERE pa.id = ?
         LIMIT 1`,
        [allocationId]
    );

    if (rows.length === 0) {
        throw new AppError("Allocation record not found.", 404);
    }

    const allocation = rows[0];

    const membersPromise =
        allocation.targetType === "TEAM" && allocation.teamId
            ? db.execute(
                  `SELECT u.id, u.name, u.email, u.college_id AS collegeId,
                          (t.leader_student_id = u.id) AS isLeader
                   FROM team_members tm
                   INNER JOIN users u ON u.id = tm.student_id
                   INNER JOIN teams t ON t.id = tm.team_id
                   WHERE tm.team_id = ?
                   ORDER BY isLeader DESC, u.name ASC`,
                  [allocation.teamId]
              )
            : allocation.studentId
              ? db.execute(
                    `SELECT id, name, email, college_id AS collegeId FROM users WHERE id = ? LIMIT 1`,
                    [allocation.studentId]
                )
              : Promise.resolve([[]]);

    const [[memberRows], [milestones], [scoreRows], [techRows]] = await Promise.all([
        membersPromise,
        db.execute(
            `SELECT
                id,
                stage_order AS stageOrder,
                title,
                DATE_FORMAT(due_date, '%Y-%m-%d') AS dueDate,
                DATE_FORMAT(completed_at, '%Y-%m-%d') AS completedAt,
                status,
                marks_obtained AS marksObtained,
                max_marks AS maxMarks,
                grade,
                evaluation_remarks AS evaluationRemarks,
                DATE_FORMAT(evaluated_at, '%Y-%m-%d %H:%i') AS evaluatedAt
             FROM allocation_milestones
             WHERE allocation_id = ?
             ORDER BY stage_order ASC`,
            [allocationId]
        ),
        db.execute(
            `SELECT
                ams.milestone_id AS milestoneId,
                ams.student_id AS studentId,
                u.name AS studentName,
                u.college_id AS collegeId,
                ams.marks_obtained AS marksObtained,
                ams.max_marks AS maxMarks,
                ams.grade,
                ams.remarks
             FROM allocation_milestone_scores ams
             INNER JOIN users u ON u.id = ams.student_id
             WHERE ams.allocation_id = ?
             ORDER BY u.name ASC`,
            [allocationId]
        ),
        db.execute(
            `SELECT tech_name AS techName FROM project_tech_tags WHERE project_id = ?`,
            [allocation.projectId]
        )
    ]);

    const members =
        allocation.targetType === "TEAM" && allocation.teamId
            ? memberRows.map((m) => ({ ...m, isLeader: Boolean(m.isLeader) }))
            : memberRows.map((s) => ({ ...s, isLeader: false }));

    if (actorUser.role === "STUDENT") {
        const isMember = members.some((m) => Number(m.id) === Number(actorUser.id));
        if (!isMember) {
            throw new AppError("Access denied to this allocation record.", 403);
        }
    } else if (actorUser.role === "FACULTY") {
        const canAccess = await canFacultyManageAllocation(db, actorUser, allocation);
        if (!canAccess) {
            throw new AppError("Access denied to this allocation record.", 403);
        }
    }

    const scoresByMilestone = new Map();
    for (const row of scoreRows) {
        if (!scoresByMilestone.has(row.milestoneId)) scoresByMilestone.set(row.milestoneId, []);
        scoresByMilestone.get(row.milestoneId).push({
            ...row,
            marksObtained: row.marksObtained !== null ? Number(row.marksObtained) : null,
            maxMarks: row.maxMarks !== null ? Number(row.maxMarks) : null
        });
    }

    const enrichedMilestones = milestones.map((m) => ({
        ...m,
        marksObtained: m.marksObtained !== null ? Number(m.marksObtained) : null,
        maxMarks: m.maxMarks !== null ? Number(m.maxMarks) : null,
        memberScores: scoresByMilestone.get(m.id) || []
    }));

    let evaluationConfig = { evaluationMode: "MARKS", defaultMaxMarks: 100 };
    if (actorUser.role === "FACULTY") {
        evaluationConfig = await getFacultyEvaluationSettings(actorUser.id);
    } else if (allocation.facultyId) {
        evaluationConfig = await getFacultyEvaluationSettings(allocation.facultyId);
    } else if (members[0]?.id) {
        const rules = await resolveEffectiveClassRules({ studentUserId: members[0].id });
        evaluationConfig = {
            evaluationMode: rules.evaluationMode,
            defaultMaxMarks: rules.defaultMaxMarks
        };
    }

    const canManage =
        actorUser.role === "ADMIN"
            ? true
            : actorUser.role === "FACULTY"
              ? await canFacultyManageAllocation(db, actorUser, allocation)
              : false;

    return {
        ...allocation,
        canManage,
        evaluationConfig,
        techStack: techRows.map((r) => r.techName),
        members,
        milestones: enrichedMilestones
    };
};

/**
 * Generates an ExcelJS workbook buffer for the filtered allocation ledger.
 */
export const buildAllocationsExcelWorkbook = async (filters, actorUser) => {
    const { whereSql, params } = buildLedgerWhereClause(filters, actorUser);

    const [rows] = await db.query(
        `SELECT
            pa.allocation_code AS allocationCode,
            c.course_code AS courseCode,
            COALESCE(t.team_name, stu.name) AS targetName,
            COALESCE(t.team_code, stu.college_id) AS targetCode,
            pa.target_type AS targetType,
            pi.title AS projectTitle,
            pi.project_code AS projectCode,
            fac.name AS facultyName,
            pa.allocation_type AS allocationType,
            pa.batch,
            DATE_FORMAT(pa.assigned_date, '%Y-%m-%d') AS assignedDate,
            DATE_FORMAT(pa.deadline_date, '%Y-%m-%d') AS deadlineDate,
            pa.status,
            pa.progress_percent AS progressPercent
         FROM project_allocations pa
         INNER JOIN project_ideas pi ON pi.id = pa.project_id
         LEFT JOIN courses c ON c.id = pa.course_id
         LEFT JOIN users fac ON fac.id = pa.faculty_id
         LEFT JOIN teams t ON t.id = pa.team_id
         LEFT JOIN users stu ON stu.id = pa.student_id
         ${whereSql}
         ORDER BY pa.created_at DESC, pa.id DESC`,
        params
    );

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Project Allocation System";
    const sheet = workbook.addWorksheet("Project Allocations");

    sheet.columns = [
        { header: "Allocation ID", key: "allocationCode", width: 16 },
        { header: "Course", key: "courseCode", width: 16 },
        { header: "Student / Team", key: "targetName", width: 26 },
        { header: "College ID / Team Code", key: "targetCode", width: 22 },
        { header: "Target Type", key: "targetType", width: 14 },
        { header: "Project Title", key: "projectTitle", width: 34 },
        { header: "Project ID", key: "projectCode", width: 16 },
        { header: "Faculty", key: "facultyName", width: 24 },
        { header: "Type", key: "allocationType", width: 20 },
        { header: "Batch", key: "batch", width: 12 },
        { header: "Assigned Date", key: "assignedDate", width: 14 },
        { header: "Deadline", key: "deadlineDate", width: 14 },
        { header: "Status", key: "status", width: 18 },
        { header: "Progress (%)", key: "progressPercent", width: 14 }
    ];

    sheet.getRow(1).font = { bold: true };
    rows.forEach((row) =>
        sheet.addRow({
            ...row,
            courseCode: row.courseCode || "General",
            facultyName: row.facultyName || "No faculty assigned"
        })
    );

    return workbook;
};

/**
 * Retrieves the currently authenticated student's active project allocation & milestones (scoped optionally by courseId).
 */
export const getStudentActiveProject = async (studentUserId, requestedCourseId = null) => {
    const courses = await getCoursesForUser({ actorUser: { id: studentUserId, role: "STUDENT" } });
    const parsedCourseId =
        requestedCourseId !== null && requestedCourseId !== undefined && String(requestedCourseId).trim() !== ""
            ? Number(requestedCourseId)
            : null;
    const matchedCourse = parsedCourseId ? courses.find((c) => c.id === parsedCourseId) || null : courses[0] || null;
    const activeCourseId = matchedCourse ? matchedCourse.id : null;

    const courseFilterSql = activeCourseId ? "AND COALESCE(pa.course_id, 0) = ?" : "";

    const [rows] = await db.execute(
        `SELECT pa.id
         FROM project_allocations pa
         WHERE pa.status IN ('PENDING_APPROVAL', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED')
           ${courseFilterSql}
           AND (
               (pa.target_type = 'STUDENT' AND pa.student_id = ?)
               OR (pa.target_type = 'TEAM' AND pa.team_id IN (
                   SELECT tm.team_id FROM team_members tm WHERE tm.student_id = ?
               ))
           )
         ORDER BY CASE pa.status
                    WHEN 'IN_PROGRESS' THEN 1
                    WHEN 'ASSIGNED' THEN 2
                    WHEN 'PENDING_APPROVAL' THEN 3
                    ELSE 4
                  END,
                  pa.created_at DESC
         LIMIT 1`,
        activeCourseId ? [activeCourseId, studentUserId, studentUserId] : [studentUserId, studentUserId]
    );

    const allocation =
        rows.length > 0
            ? await getAllocationById(rows[0].id, { id: studentUserId, role: "STUDENT" })
            : null;

    return {
        allocation,
        courses,
        activeCourseId
    };
};

const applySingleMilestoneUpdate = async (
    connection,
    {
        allocation,
        allocationId,
        milestoneRows,
        teamMemberIds,
        stageInput,
        actorUser
    }
) => {
    const stageNum = Number(stageInput.stageOrder);
    if (!Number.isInteger(stageNum) || stageNum < 1 || stageNum > MILESTONE_STAGES.length) {
        throw new AppError(
            `Milestone stage must be an integer between 1 and ${MILESTONE_STAGES.length}.`,
            400
        );
    }
    if (stageInput.status && !VALID_MILESTONE_STATUSES.includes(stageInput.status)) {
        throw new AppError("Invalid milestone status.", 400);
    }

    const targetMilestone = milestoneRows.find((m) => m.stage_order === stageNum);
    if (!targetMilestone) {
        throw new AppError(`Milestone stage ${stageNum} not found.`, 404);
    }

    const nextStatus = stageInput.status || targetMilestone.status;
    const nextDueDate =
        stageInput.dueDate !== undefined
            ? toSqlDate(stageInput.dueDate)
            : toSqlDate(targetMilestone.due_date);
    let nextCompletedAt = toSqlDate(targetMilestone.completed_at);

    if (nextStatus === "COMPLETED") {
        nextCompletedAt =
            toSqlDate(stageInput.completedAt) || nextCompletedAt || toSqlDate(new Date());
    } else {
        nextCompletedAt = null;
    }

    const hasEvalUpdate =
        stageInput.marksObtained !== undefined ||
        stageInput.maxMarks !== undefined ||
        stageInput.grade !== undefined ||
        stageInput.evaluationRemarks !== undefined;

    const evalFields = hasEvalUpdate
        ? normalizeEvaluationFields({
              marksObtained:
                  stageInput.marksObtained !== undefined
                      ? stageInput.marksObtained
                      : targetMilestone.marks_obtained,
              maxMarks:
                  stageInput.maxMarks !== undefined
                      ? stageInput.maxMarks
                      : targetMilestone.max_marks,
              grade: stageInput.grade !== undefined ? stageInput.grade : targetMilestone.grade,
              evaluationRemarks:
                  stageInput.evaluationRemarks !== undefined
                      ? stageInput.evaluationRemarks
                      : targetMilestone.evaluation_remarks
          })
        : {
              marksObtained: targetMilestone.marks_obtained,
              maxMarks: targetMilestone.max_marks,
              grade: targetMilestone.grade,
              evaluationRemarks: targetMilestone.evaluation_remarks
          };

    const hasScoredValue =
        evalFields.marksObtained !== null ||
        evalFields.grade !== null ||
        evalFields.evaluationRemarks !== null;

    await connection.execute(
        `UPDATE allocation_milestones
         SET status = ?,
             due_date = ?,
             completed_at = ?,
             marks_obtained = ?,
             max_marks = ?,
             grade = ?,
             evaluation_remarks = ?,
             evaluated_by = ?,
             evaluated_at = ?
         WHERE id = ?`,
        [
            nextStatus,
            nextDueDate,
            nextCompletedAt,
            evalFields.marksObtained,
            evalFields.maxMarks,
            evalFields.grade,
            evalFields.evaluationRemarks,
            hasEvalUpdate && hasScoredValue ? actorUser.id : targetMilestone.evaluated_by,
            hasEvalUpdate && hasScoredValue ? new Date() : targetMilestone.evaluated_at,
            targetMilestone.id
        ]
    );

    if (Array.isArray(stageInput.memberScores) && stageInput.memberScores.length > 0) {
        const validMemberSet = new Set(teamMemberIds.map(Number));
        for (const entry of stageInput.memberScores) {
            const sid = Number(entry.studentId);
            if (!validMemberSet.has(sid)) continue;
            const memberEval = normalizeEvaluationFields({
                marksObtained: entry.marksObtained,
                maxMarks: entry.maxMarks ?? evalFields.maxMarks,
                grade: entry.grade,
                evaluationRemarks: entry.remarks,
                fallbackMaxMarks: evalFields.maxMarks
            });
            await connection.execute(
                `INSERT INTO allocation_milestone_scores
                    (milestone_id, allocation_id, student_id, marks_obtained, max_marks, grade, remarks, updated_by)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE
                    marks_obtained = VALUES(marks_obtained),
                    max_marks = VALUES(max_marks),
                    grade = VALUES(grade),
                    remarks = VALUES(remarks),
                    updated_by = VALUES(updated_by)`,
                [
                    targetMilestone.id,
                    allocationId,
                    sid,
                    memberEval.marksObtained,
                    memberEval.maxMarks,
                    memberEval.grade,
                    memberEval.evaluationRemarks ? memberEval.evaluationRemarks.slice(0, 300) : null,
                    actorUser.id
                ]
            );
        }
    } else if (stageInput.applyToMembers && teamMemberIds.length > 0 && hasEvalUpdate) {
        for (const sid of teamMemberIds) {
            await connection.execute(
                `INSERT INTO allocation_milestone_scores
                    (milestone_id, allocation_id, student_id, marks_obtained, max_marks, grade, remarks, updated_by)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE
                    marks_obtained = VALUES(marks_obtained),
                    max_marks = VALUES(max_marks),
                    grade = VALUES(grade),
                    remarks = VALUES(remarks),
                    updated_by = VALUES(updated_by)`,
                [
                    targetMilestone.id,
                    allocationId,
                    sid,
                    evalFields.marksObtained,
                    evalFields.maxMarks,
                    evalFields.grade,
                    evalFields.evaluationRemarks ? evalFields.evaluationRemarks.slice(0, 300) : null,
                    actorUser.id
                ]
            );
        }
    }

    if (nextStatus === "COMPLETED" && stageNum < milestoneRows.length) {
        const nextStage = milestoneRows.find((m) => m.stage_order === stageNum + 1);
        if (nextStage && nextStage.status === "UPCOMING") {
            await connection.execute(
                `UPDATE allocation_milestones SET status = 'CURRENT' WHERE id = ?`,
                [nextStage.id]
            );
            nextStage.status = "CURRENT";
        }
    }

    targetMilestone.status = nextStatus;
    return targetMilestone;
};

const getAllocationRecipientStudentIds = async (connection, allocation) => {
    const recipientIds = [];
    if (allocation.target_type === "TEAM" && allocation.team_id) {
        const [members] = await connection.execute(
            `SELECT student_id FROM team_members WHERE team_id = ?`,
            [allocation.team_id]
        );
        recipientIds.push(...members.map((m) => m.student_id));
    } else if (allocation.student_id) {
        recipientIds.push(allocation.student_id);
    }
    return recipientIds;
};

/**
 * Updates a milestone stage (1..7) including optional marks/grade/team scores, and recalculates progress.
 */
export const updateMilestoneStage = async ({
    allocationId,
    stageOrder,
    status,
    dueDate,
    completedAt,
    marksObtained,
    maxMarks,
    grade,
    evaluationRemarks,
    memberScores,
    applyToMembers = false,
    actorUser
}) => {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [allocRows] = await connection.execute(
            `SELECT pa.*, pi.title AS project_title
             FROM project_allocations pa
             INNER JOIN project_ideas pi ON pi.id = pa.project_id
             WHERE pa.id = ?
             LIMIT 1 FOR UPDATE`,
            [allocationId]
        );
        if (allocRows.length === 0) {
            throw new AppError("Allocation record not found.", 404);
        }

        const allocation = allocRows[0];
        const allowed = await canFacultyManageAllocation(connection, actorUser, allocation);
        if (actorUser.role === "FACULTY" && !allowed) {
            throw new AppError(
                "Only the assigned faculty supervisor or section coordinator can update milestones.",
                403
            );
        }
        if (allocation.status === "CHANGED" || allocation.status === "PENDING_APPROVAL") {
            throw new AppError(
                `Milestones cannot be modified while allocation status is ${allocation.status}.`,
                400
            );
        }

        const [milestoneRows] = await connection.execute(
            `SELECT id, stage_order, title, due_date, completed_at, status,
                    marks_obtained, max_marks, grade, evaluation_remarks, evaluated_by, evaluated_at
             FROM allocation_milestones
             WHERE allocation_id = ?
             ORDER BY stage_order ASC
             FOR UPDATE`,
            [allocationId]
        );
        const recipientIds = await getAllocationRecipientStudentIds(connection, allocation);

        const targetMilestone = await applySingleMilestoneUpdate(connection, {
            allocation,
            allocationId,
            milestoneRows,
            teamMemberIds: recipientIds,
            stageInput: {
                stageOrder,
                status,
                dueDate,
                completedAt,
                marksObtained,
                maxMarks,
                grade,
                evaluationRemarks,
                memberScores,
                applyToMembers
            },
            actorUser
        });

        const { progressPercent, nextStatus: nextAllocationStatus } = computeAllocationProgress(
            milestoneRows,
            allocation.status
        );

        await connection.execute(
            `UPDATE project_allocations
             SET progress_percent = ?, status = ?
             WHERE id = ?`,
            [progressPercent, nextAllocationStatus, allocationId]
        );

        await insertNotifications(
            connection,
            recipientIds,
            "Milestone Updated",
            `Stage ${targetMilestone.stage_order} ("${targetMilestone.title}") for "${allocation.project_title}" is now ${targetMilestone.status}.`
        );

        await connection.commit();
        return getAllocationById(allocationId, actorUser);
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

/**
 * Bulk-updates multiple milestone stages and full-team marks/grades inside a single ACID transaction.
 */
export const bulkUpdateAllocationMilestones = async ({
    allocationId,
    stages = [],
    actorUser
}) => {
    if (!Array.isArray(stages) || stages.length === 0) {
        throw new AppError("Provide at least one milestone stage to update.", 400);
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [allocRows] = await connection.execute(
            `SELECT pa.*, pi.title AS project_title
             FROM project_allocations pa
             INNER JOIN project_ideas pi ON pi.id = pa.project_id
             WHERE pa.id = ?
             LIMIT 1 FOR UPDATE`,
            [allocationId]
        );
        if (allocRows.length === 0) {
            throw new AppError("Allocation record not found.", 404);
        }

        const allocation = allocRows[0];
        const allowed = await canFacultyManageAllocation(connection, actorUser, allocation);
        if (actorUser.role === "FACULTY" && !allowed) {
            throw new AppError(
                "Only the assigned faculty supervisor or section coordinator can update milestones.",
                403
            );
        }
        if (allocation.status === "CHANGED" || allocation.status === "PENDING_APPROVAL") {
            throw new AppError(
                `Milestones cannot be modified while allocation status is ${allocation.status}.`,
                400
            );
        }

        const [milestoneRows] = await connection.execute(
            `SELECT id, stage_order, title, due_date, completed_at, status,
                    marks_obtained, max_marks, grade, evaluation_remarks, evaluated_by, evaluated_at
             FROM allocation_milestones
             WHERE allocation_id = ?
             ORDER BY stage_order ASC
             FOR UPDATE`,
            [allocationId]
        );
        const recipientIds = await getAllocationRecipientStudentIds(connection, allocation);

        for (const stageInput of stages) {
            await applySingleMilestoneUpdate(connection, {
                allocation,
                allocationId,
                milestoneRows,
                teamMemberIds: recipientIds,
                stageInput,
                actorUser
            });
        }

        const { progressPercent, nextStatus: nextAllocationStatus } = computeAllocationProgress(
            milestoneRows,
            allocation.status
        );

        await connection.execute(
            `UPDATE project_allocations
             SET progress_percent = ?, status = ?
             WHERE id = ?`,
            [progressPercent, nextAllocationStatus, allocationId]
        );

        await insertNotifications(
            connection,
            recipientIds,
            "Milestones & Evaluation Updated",
            `Milestone progress (${progressPercent}%) and evaluation marks/grades were updated for "${allocation.project_title}".`
        );

        await connection.commit();
        return getAllocationById(allocationId, actorUser);
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

/**
 * Assigns or updates the faculty mentor for an existing allocation and syncs team/student profiles.
 */
export const updateAllocationFaculty = async ({ allocationId, facultyId, actorUser }) => {
    const isAdmin = actorUser?.role === "ADMIN";
    const isFaculty = actorUser?.role === "FACULTY";
    if (!isAdmin && !isFaculty) {
        throw new AppError("Only administrators or faculty can assign faculty mentors.", 403);
    }

    const normalizedFacultyId = isFaculty
        ? Number(actorUser.id)
        : facultyId === null || facultyId === undefined || String(facultyId).trim() === ""
          ? null
          : Number(facultyId);

    if (
        normalizedFacultyId !== null &&
        (!Number.isInteger(normalizedFacultyId) || normalizedFacultyId <= 0)
    ) {
        throw new AppError("Invalid faculty mentor selection.", 400);
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [allocRows] = await connection.execute(
            `SELECT pa.*, pi.title AS project_title, pi.project_code
             FROM project_allocations pa
             INNER JOIN project_ideas pi ON pi.id = pa.project_id
             WHERE pa.id = ?
             LIMIT 1 FOR UPDATE`,
            [allocationId]
        );
        if (allocRows.length === 0) {
            throw new AppError("Allocation record not found.", 404);
        }

        const allocation = allocRows[0];
        if (isFaculty && allocation.faculty_id !== null) {
            throw new AppError(
                "This allocation already has a faculty mentor. Only an administrator can reassign it.",
                403
            );
        }
        if (allocation.status === "CHANGED") {
            throw new AppError("Cannot modify the faculty mentor on a reassigned allocation.", 400);
        }

        let facultyUser = null;
        if (normalizedFacultyId !== null) {
            const [facultyRows] = await connection.execute(
                `SELECT id, name FROM users WHERE id = ? AND role = 'FACULTY' AND account_status = 'ACTIVE' LIMIT 1`,
                [normalizedFacultyId]
            );
            if (facultyRows.length === 0) {
                throw new AppError("Selected faculty mentor was not found or is inactive.", 400);
            }
            facultyUser = facultyRows[0];
        }

        await connection.execute(
            `UPDATE project_allocations SET faculty_id = ? WHERE id = ?`,
            [normalizedFacultyId, allocationId]
        );

        await connection.execute(
            `UPDATE student_concerns
             SET faculty_id = ?
             WHERE allocation_id = ? AND status IN ('PENDING_REVIEW', 'UNDER_DISCUSSION')`,
            [normalizedFacultyId, allocationId]
        );

        const studentIds = [];
        if (allocation.target_type === "TEAM" && allocation.team_id) {
            await connection.execute(
                `UPDATE teams SET assigned_faculty_id = ? WHERE id = ?`,
                [normalizedFacultyId, allocation.team_id]
            );
            const [members] = await connection.execute(
                `SELECT student_id FROM team_members WHERE team_id = ?`,
                [allocation.team_id]
            );
            studentIds.push(...members.map((m) => m.student_id));
        } else if (allocation.student_id) {
            studentIds.push(allocation.student_id);
        }

        if (studentIds.length > 0) {
            const placeholders = studentIds.map(() => "?").join(", ");
            await connection.execute(
                `UPDATE student_profiles SET assigned_faculty_id = ? WHERE user_id IN (${placeholders})`,
                [normalizedFacultyId, ...studentIds]
            );
        }

        if (facultyUser) {
            await insertNotifications(
                connection,
                [facultyUser.id],
                "Assigned as Faculty Mentor",
                `You have been assigned to mentor "${allocation.project_title}" (${allocation.allocation_code}).`
            );
            await insertNotifications(
                connection,
                studentIds,
                "Faculty Mentor Assigned",
                `${facultyUser.name} has been assigned as your faculty mentor for "${allocation.project_title}".`
            );
        }

        await connection.commit();
        return getAllocationById(allocationId, actorUser);
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};
