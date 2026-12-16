import { db } from "../config/db.js";
import { getSystemSettings } from "./adminService.js";
import { createBulkNotifications } from "./notificationService.js";

export class SectionServiceError extends Error {
    constructor(message, statusCode = 400) {
        super(message);
        this.name = "SectionServiceError";
        this.statusCode = statusCode;
    }
}

const VALID_ALLOCATION_MODES = ["TEAM", "INDIVIDUAL"];
const VALID_EVALUATION_MODES = ["MARKS", "GRADES"];

export const normalizeSectionName = (value) => {
    const cleaned = String(value || "").trim().replace(/\s+/g, " ");
    if (!cleaned) return "";
    return /^[a-z]$/i.test(cleaned) ? cleaned.toUpperCase() : cleaned;
};

/**
 * Resolves effective class/system rules (allocationMode, maxTeamSize, evaluationMode, defaultMaxMarks).
 */
export const resolveEffectiveClassRules = async ({ section = null, studentUserId = null, connection = db } = {}) => {
    let resolvedSection = normalizeSectionName(section);

    if (!resolvedSection && studentUserId) {
        const [uRows] = await connection.execute(
            `SELECT section FROM users WHERE id = ? LIMIT 1`,
            [studentUserId]
        );
        resolvedSection = normalizeSectionName(uRows[0]?.section);
    }

    const systemSettings = await getSystemSettings();
    let rule = null;

    if (resolvedSection) {
        const [ruleRows] = await connection.execute(
            `SELECT section, allocation_mode, max_team_size, evaluation_mode, default_max_marks
             FROM section_rules
             WHERE LOWER(section) = LOWER(?)
             LIMIT 1`,
            [resolvedSection]
        );
        rule = ruleRows[0] || null;
    }

    const allocationMode = VALID_ALLOCATION_MODES.includes(rule?.allocation_mode)
        ? rule.allocation_mode
        : VALID_ALLOCATION_MODES.includes(systemSettings?.allocation_mode)
          ? systemSettings.allocation_mode
          : "TEAM";

    const rawTeamSize = Number(rule?.max_team_size || systemSettings?.max_team_size || 4);
    const boundedTeamSize = Math.min(Math.max(Number.isInteger(rawTeamSize) ? rawTeamSize : 4, 1), 10);
    const maxTeamSize = allocationMode === "INDIVIDUAL" ? 1 : Math.max(boundedTeamSize, 2);

    return {
        section: resolvedSection || null,
        allocationMode,
        maxTeamSize,
        evaluationMode: VALID_EVALUATION_MODES.includes(rule?.evaluation_mode) ? rule.evaluation_mode : "MARKS",
        defaultMaxMarks: Number(rule?.default_max_marks || 100),
        canFormTeams: allocationMode === "TEAM",
        hasSectionRule: Boolean(rule)
    };
};

/**
 * Resolves the effective max member capacity for a specific team (per-team override > section rule > global default).
 */
export const resolveTeamCapacityLimit = async (teamId, connection = db) => {
    const [rows] = await connection.execute(
        `SELECT t.id, t.max_members_override, l.section AS leader_section
         FROM teams t
         INNER JOIN users l ON l.id = t.leader_student_id
         WHERE t.id = ?
         LIMIT 1`,
        [teamId]
    );
    if (!rows.length) {
        throw new SectionServiceError("Team not found.", 404);
    }

    const row = rows[0];
    const rules = await resolveEffectiveClassRules({ section: row.leader_section, connection });
    const override =
        row.max_members_override !== null && row.max_members_override !== undefined
            ? Number(row.max_members_override)
            : null;

    const effectiveMaxSize =
        override !== null && Number.isInteger(override) && override > 0
            ? override
            : rules.maxTeamSize;

    return {
        teamId: row.id,
        section: rules.section,
        allocationMode: rules.allocationMode,
        classMaxTeamSize: rules.maxTeamSize,
        maxMembersOverride: override,
        effectiveMaxSize
    };
};

export const getFacultyEvaluationSettings = async (facultyUserId, connection = db) => {
    const [rows] = await connection.execute(
        `SELECT evaluation_mode AS evaluationMode, default_max_marks AS defaultMaxMarks
         FROM faculty_profiles
         WHERE user_id = ?
         LIMIT 1`,
        [facultyUserId]
    );
    const row = rows[0];
    return {
        evaluationMode: VALID_EVALUATION_MODES.includes(row?.evaluationMode) ? row.evaluationMode : "MARKS",
        defaultMaxMarks: Number(row?.defaultMaxMarks || 100)
    };
};

export const getAssignedSectionsForFaculty = async (facultyUserId, connection = db) => {
    const [rows] = await connection.execute(
        `SELECT section FROM section_faculty_assignments WHERE faculty_id = ? ORDER BY section ASC`,
        [facultyUserId]
    );
    return rows.map((r) => normalizeSectionName(r.section)).filter(Boolean);
};

const assertSectionAccess = async (actorUser, section, connection = db) => {
    const cleanSection = normalizeSectionName(section);
    if (!cleanSection || cleanSection.length > 50) {
        throw new SectionServiceError("Please provide a valid class section (1-50 characters).", 400);
    }

    if (actorUser?.role === "ADMIN") {
        return cleanSection;
    }

    if (actorUser?.role !== "FACULTY") {
        throw new SectionServiceError("Only administrators or assigned faculty can manage section rules.", 403);
    }

    const [rows] = await connection.execute(
        `SELECT id FROM section_faculty_assignments WHERE faculty_id = ? AND LOWER(section) = LOWER(?) LIMIT 1`,
        [actorUser.id, cleanSection]
    );
    if (!rows.length) {
        throw new SectionServiceError(
            `You are not assigned to Section "${cleanSection}". Ask an administrator to assign this section to you.`,
            403
        );
    }
    return cleanSection;
};

export const listKnownSectionNames = async (connection = db) => {
    const [rows] = await connection.execute(
        `SELECT DISTINCT section FROM (
            SELECT TRIM(name) AS section FROM sections WHERE name IS NOT NULL AND TRIM(name) <> ''
            UNION
            SELECT TRIM(section) AS section FROM users WHERE role = 'STUDENT' AND section IS NOT NULL AND TRIM(section) <> ''
            UNION
            SELECT TRIM(section) AS section FROM section_faculty_assignments WHERE section IS NOT NULL AND TRIM(section) <> ''
            UNION
            SELECT TRIM(section) AS section FROM section_rules WHERE section IS NOT NULL AND TRIM(section) <> ''
            UNION
            SELECT TRIM(section) AS section FROM course_sections WHERE section IS NOT NULL AND TRIM(section) <> ''
         ) s ORDER BY section ASC`
    );
    return [...new Set(rows.map((r) => normalizeSectionName(r.section)).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b)
    );
};

/**
 * Admin: Lists all discovered sections, assigned faculty coordinators, rules, courses, and counts.
 */
export const getAdminSectionsOverview = async () => {
    const systemSettings = await getSystemSettings();
    const [
        [definedSectionRows],
        [studentSectionRows],
        [assignmentRows],
        [ruleRows],
        [facultyRows],
        [teamCountRows],
        [allocCountRows],
        [courseRows],
        [courseSectionRows]
    ] = await Promise.all([
        db.execute(`SELECT name AS section, created_at AS createdAt FROM sections`),
        db.execute(
            `SELECT TRIM(section) AS section,
                    COUNT(*) AS studentCount,
                    SUM(CASE WHEN account_status = 'ACTIVE' THEN 1 ELSE 0 END) AS activeStudentCount
             FROM users
             WHERE role = 'STUDENT' AND section IS NOT NULL AND TRIM(section) <> ''
             GROUP BY TRIM(section)`
        ),
        db.execute(
            `SELECT sfa.id, sfa.section, sfa.faculty_id AS facultyId,
                    u.name AS facultyName, u.email AS facultyEmail, u.college_id AS facultyCollegeId,
                    COALESCE(fp.designation, 'Faculty') AS designation
             FROM section_faculty_assignments sfa
             INNER JOIN users u ON u.id = sfa.faculty_id
             LEFT JOIN faculty_profiles fp ON fp.user_id = u.id
             ORDER BY sfa.section ASC, u.name ASC`
        ),
        db.execute(
            `SELECT section, allocation_mode AS allocationMode, max_team_size AS maxTeamSize,
                    evaluation_mode AS evaluationMode, default_max_marks AS defaultMaxMarks,
                    updated_at AS updatedAt
             FROM section_rules`
        ),
        db.execute(
            `SELECT u.id, u.name, u.email, u.college_id AS collegeId,
                    COALESCE(fp.designation, 'Faculty') AS designation,
                    COALESCE(fp.department, 'MCA Department') AS department
             FROM users u
             LEFT JOIN faculty_profiles fp ON fp.user_id = u.id
             WHERE u.role = 'FACULTY' AND u.account_status = 'ACTIVE'
             ORDER BY u.name ASC`
        ),
        db.execute(
            `SELECT TRIM(l.section) AS section, COUNT(DISTINCT t.id) AS teamCount
             FROM teams t
             INNER JOIN users l ON l.id = t.leader_student_id
             WHERE l.section IS NOT NULL AND TRIM(l.section) <> ''
             GROUP BY TRIM(l.section)`
        ),
        db.execute(
            `SELECT TRIM(COALESCE(stu.section, l.section)) AS section,
                    COUNT(DISTINCT pa.id) AS activeAllocationCount
             FROM project_allocations pa
             LEFT JOIN users stu ON pa.target_type = 'STUDENT' AND stu.id = pa.student_id
             LEFT JOIN teams t ON pa.target_type = 'TEAM' AND t.id = pa.team_id
             LEFT JOIN users l ON l.id = t.leader_student_id
             WHERE pa.status IN ('PENDING_APPROVAL', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED')
               AND COALESCE(stu.section, l.section) IS NOT NULL
             GROUP BY TRIM(COALESCE(stu.section, l.section))`
        ),
        db.execute(
            `SELECT c.id, c.course_code AS courseCode, c.title, c.description,
                    c.academic_year AS academicYear, c.semester,
                    c.applies_to_all_sections AS appliesToAllSections,
                    c.allow_cross_course_repick AS allowCrossCourseRepick,
                    c.is_active AS isActive, c.created_at AS createdAt,
                    COUNT(DISTINCT pa.id) AS allocationCount,
                    COUNT(DISTINCT CASE WHEN pa.status IN ('PENDING_APPROVAL', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED') THEN pa.id END) AS activeAllocationCount,
                    COUNT(DISTINCT t.id) AS teamCount
             FROM courses c
             LEFT JOIN project_allocations pa ON pa.course_id = c.id
             LEFT JOIN teams t ON t.course_id = c.id
             GROUP BY c.id, c.course_code, c.title, c.description, c.academic_year,
                      c.semester, c.applies_to_all_sections, c.allow_cross_course_repick,
                      c.is_active, c.created_at
             ORDER BY c.is_active DESC, c.created_at DESC, c.id DESC`
        ),
        db.execute(
            `SELECT course_id AS courseId, section FROM course_sections ORDER BY section ASC`
        )
    ]);

    const sectionNames = new Set();
    definedSectionRows.forEach((r) => sectionNames.add(normalizeSectionName(r.section)));
    studentSectionRows.forEach((r) => sectionNames.add(normalizeSectionName(r.section)));
    assignmentRows.forEach((r) => sectionNames.add(normalizeSectionName(r.section)));
    ruleRows.forEach((r) => sectionNames.add(normalizeSectionName(r.section)));

    const studentMap = new Map(studentSectionRows.map((r) => [normalizeSectionName(r.section).toLowerCase(), r]));
    const ruleMap = new Map(ruleRows.map((r) => [normalizeSectionName(r.section).toLowerCase(), r]));
    const teamMap = new Map(teamCountRows.map((r) => [normalizeSectionName(r.section).toLowerCase(), Number(r.teamCount || 0)]));
    const allocMap = new Map(allocCountRows.map((r) => [normalizeSectionName(r.section).toLowerCase(), Number(r.activeAllocationCount || 0)]));

    const assignedMap = new Map();
    for (const row of assignmentRows) {
        const key = normalizeSectionName(row.section).toLowerCase();
        if (!assignedMap.has(key)) assignedMap.set(key, []);
        assignedMap.get(key).push({
            id: row.id,
            facultyId: row.facultyId,
            facultyName: row.facultyName,
            facultyEmail: row.facultyEmail,
            facultyCollegeId: row.facultyCollegeId,
            designation: row.designation
        });
    }

    const courseSectionsByCourse = new Map();
    for (const cs of courseSectionRows) {
        if (!courseSectionsByCourse.has(cs.courseId)) courseSectionsByCourse.set(cs.courseId, []);
        courseSectionsByCourse.get(cs.courseId).push(normalizeSectionName(cs.section));
    }

    const courses = courseRows.map((c) => ({
        ...c,
        appliesToAllSections: Boolean(c.appliesToAllSections),
        allowCrossCourseRepick: Boolean(c.allowCrossCourseRepick),
        isActive: Boolean(c.isActive),
        allocationCount: Number(c.allocationCount || 0),
        activeAllocationCount: Number(c.activeAllocationCount || 0),
        teamCount: Number(c.teamCount || 0),
        sections: c.appliesToAllSections ? [] : courseSectionsByCourse.get(c.id) || []
    }));

    const sections = [...sectionNames]
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b))
        .map((sec) => {
            const key = sec.toLowerCase();
            const stu = studentMap.get(key);
            const rule = ruleMap.get(key);
            const allocationMode = rule?.allocationMode || systemSettings.allocation_mode || "TEAM";
            const maxTeamSize =
                allocationMode === "INDIVIDUAL"
                    ? 1
                    : Number(rule?.maxTeamSize || systemSettings.max_team_size || 4);
            const assignedCourseCount = courses.filter(
                (c) =>
                    c.isActive &&
                    (c.appliesToAllSections ||
                        c.sections.some((cs) => cs.toLowerCase() === key))
            ).length;

            return {
                section: sec,
                studentCount: Number(stu?.studentCount || 0),
                activeStudentCount: Number(stu?.activeStudentCount || 0),
                teamCount: teamMap.get(key) || 0,
                activeAllocationCount: allocMap.get(key) || 0,
                assignedCourseCount,
                assignedFaculty: assignedMap.get(key) || [],
                canDelete:
                    Number(stu?.studentCount || 0) === 0 &&
                    (teamMap.get(key) || 0) === 0 &&
                    (allocMap.get(key) || 0) === 0,
                rules: {
                    allocationMode,
                    maxTeamSize,
                    evaluationMode: rule?.evaluationMode || "MARKS",
                    defaultMaxMarks: Number(rule?.defaultMaxMarks || 100),
                    hasExplicitRule: Boolean(rule),
                    updatedAt: rule?.updatedAt || null
                }
            };
        });

    return {
        sections,
        faculty: facultyRows,
        courses,
        systemDefaults: {
            allocationMode: systemSettings.allocation_mode || "TEAM",
            maxTeamSize: Number(systemSettings.max_team_size || 4)
        }
    };
};

export const createSection = async ({ section, actorUserId }) => {
    const cleanSection = normalizeSectionName(section);
    if (!cleanSection || cleanSection.length > 50) {
        throw new SectionServiceError("Section name must be between 1 and 50 characters.", 400);
    }

    const existing = await listKnownSectionNames();
    const conflict = existing.find((s) => s.toLowerCase() === cleanSection.toLowerCase());
    if (conflict) {
        throw new SectionServiceError(`Section "${conflict}" already exists.`, 409);
    }

    await db.execute(
        `INSERT INTO sections (name, created_by) VALUES (?, ?)`,
        [cleanSection, actorUserId || null]
    );

    return getAdminSectionsOverview();
};

export const deleteSection = async ({ section }) => {
    const cleanSection = normalizeSectionName(section);
    if (!cleanSection) {
        throw new SectionServiceError("Section name is required.", 400);
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [[studentCheck]] = await connection.execute(
            `SELECT COUNT(*) AS cnt FROM users WHERE role = 'STUDENT' AND LOWER(TRIM(section)) = LOWER(?)`,
            [cleanSection]
        );
        if (Number(studentCheck?.cnt || 0) > 0) {
            throw new SectionServiceError(
                `Cannot delete Section "${cleanSection}" while ${studentCheck.cnt} student(s) are assigned to it. Reassign students first.`,
                409
            );
        }

        const [[teamCheck]] = await connection.execute(
            `SELECT COUNT(DISTINCT t.id) AS cnt
             FROM teams t
             INNER JOIN users l ON l.id = t.leader_student_id
             WHERE LOWER(TRIM(l.section)) = LOWER(?)
                OR EXISTS (
                    SELECT 1 FROM team_members tm
                    INNER JOIN users su ON su.id = tm.student_id
                    WHERE tm.team_id = t.id AND LOWER(TRIM(su.section)) = LOWER(?)
                )`,
            [cleanSection, cleanSection]
        );
        if (Number(teamCheck?.cnt || 0) > 0) {
            throw new SectionServiceError(
                `Cannot delete Section "${cleanSection}" while ${teamCheck.cnt} team(s) belong to it.`,
                409
            );
        }

        const [known] = await connection.execute(
            `SELECT name FROM sections WHERE LOWER(name) = LOWER(?) LIMIT 1`,
            [cleanSection]
        );
        const [assigned] = await connection.execute(
            `SELECT id FROM section_faculty_assignments WHERE LOWER(section) = LOWER(?) LIMIT 1`,
            [cleanSection]
        );
        const [rules] = await connection.execute(
            `SELECT section FROM section_rules WHERE LOWER(section) = LOWER(?) LIMIT 1`,
            [cleanSection]
        );
        const [courseLinks] = await connection.execute(
            `SELECT section FROM course_sections WHERE LOWER(section) = LOWER(?) LIMIT 1`,
            [cleanSection]
        );

        if (!known.length && !assigned.length && !rules.length && !courseLinks.length) {
            throw new SectionServiceError(`Section "${cleanSection}" was not found.`, 404);
        }

        await connection.execute(`DELETE FROM section_faculty_assignments WHERE LOWER(section) = LOWER(?)`, [cleanSection]);
        await connection.execute(`DELETE FROM section_rules WHERE LOWER(section) = LOWER(?)`, [cleanSection]);
        await connection.execute(`DELETE FROM course_sections WHERE LOWER(section) = LOWER(?)`, [cleanSection]);
        await connection.execute(`DELETE FROM sections WHERE LOWER(name) = LOWER(?)`, [cleanSection]);

        await connection.commit();
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }

    return getAdminSectionsOverview();
};

const validateCoursePayload = ({
    courseCode,
    title,
    description,
    academicYear,
    semester,
    appliesToAllSections,
    sections,
    allowCrossCourseRepick,
    isActive
}) => {
    const cleanCode = String(courseCode || "").trim().toUpperCase().replace(/\s+/g, "-");
    const cleanTitle = String(title || "").trim().replace(/\s+/g, " ");
    if (cleanCode.length < 2 || cleanCode.length > 32) {
        throw new SectionServiceError("Course code must be between 2 and 32 characters.", 400);
    }
    if (cleanTitle.length < 2 || cleanTitle.length > 150) {
        throw new SectionServiceError("Course title must be between 2 and 150 characters.", 400);
    }

    const cleanYear = academicYear ? String(academicYear).trim().slice(0, 16) : null;
    const cleanSemester = semester ? String(semester).trim().slice(0, 24) : null;
    const cleanDescription = description ? String(description).trim() : null;
    const allSections = Boolean(appliesToAllSections);
    const normalizedSections = allSections
        ? []
        : [...new Set((Array.isArray(sections) ? sections : []).map(normalizeSectionName).filter(Boolean))];

    if (!allSections && normalizedSections.length === 0) {
        throw new SectionServiceError(
            "Select at least one section or choose 'All Sections' for this course.",
            400
        );
    }

    return {
        cleanCode,
        cleanTitle,
        cleanDescription,
        cleanYear,
        cleanSemester,
        allSections,
        normalizedSections,
        allowCrossCourseRepick: allowCrossCourseRepick !== false,
        isActive: isActive !== false
    };
};

export const createCourse = async (payload, actorUserId) => {
    const valid = validateCoursePayload(payload);
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [dup] = await connection.execute(
            `SELECT id FROM courses WHERE UPPER(course_code) = ? LIMIT 1`,
            [valid.cleanCode]
        );
        if (dup.length) {
            throw new SectionServiceError(`Course code "${valid.cleanCode}" already exists.`, 409);
        }

        const [ins] = await connection.execute(
            `INSERT INTO courses (
                course_code, title, description, academic_year, semester,
                applies_to_all_sections, allow_cross_course_repick, is_active, created_by
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                valid.cleanCode,
                valid.cleanTitle,
                valid.cleanDescription,
                valid.cleanYear,
                valid.cleanSemester,
                valid.allSections ? 1 : 0,
                valid.allowCrossCourseRepick ? 1 : 0,
                valid.isActive ? 1 : 0,
                actorUserId || null
            ]
        );

        const courseId = ins.insertId;
        for (const sec of valid.normalizedSections) {
            await connection.execute(
                `INSERT IGNORE INTO sections (name, created_by) VALUES (?, ?)`,
                [sec, actorUserId || null]
            );
            await connection.execute(
                `INSERT IGNORE INTO course_sections (course_id, section) VALUES (?, ?)`,
                [courseId, sec]
            );
        }

        await connection.commit();
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }

    return getAdminSectionsOverview();
};

export const updateCourse = async (courseId, payload, actorUserId) => {
    const numericCourseId = Number(courseId);
    if (!Number.isInteger(numericCourseId) || numericCourseId <= 0) {
        throw new SectionServiceError("Invalid course ID.", 400);
    }

    const valid = validateCoursePayload(payload);
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [existingRows] = await connection.execute(
            `SELECT id FROM courses WHERE id = ? LIMIT 1 FOR UPDATE`,
            [numericCourseId]
        );
        if (!existingRows.length) {
            throw new SectionServiceError("Course not found.", 404);
        }

        const [dup] = await connection.execute(
            `SELECT id FROM courses WHERE UPPER(course_code) = ? AND id <> ? LIMIT 1`,
            [valid.cleanCode, numericCourseId]
        );
        if (dup.length) {
            throw new SectionServiceError(`Course code "${valid.cleanCode}" is already used by another course.`, 409);
        }

        await connection.execute(
            `UPDATE courses
             SET course_code = ?,
                 title = ?,
                 description = ?,
                 academic_year = ?,
                 semester = ?,
                 applies_to_all_sections = ?,
                 allow_cross_course_repick = ?,
                 is_active = ?
             WHERE id = ?`,
            [
                valid.cleanCode,
                valid.cleanTitle,
                valid.cleanDescription,
                valid.cleanYear,
                valid.cleanSemester,
                valid.allSections ? 1 : 0,
                valid.allowCrossCourseRepick ? 1 : 0,
                valid.isActive ? 1 : 0,
                numericCourseId
            ]
        );

        await connection.execute(`DELETE FROM course_sections WHERE course_id = ?`, [numericCourseId]);
        for (const sec of valid.normalizedSections) {
            await connection.execute(
                `INSERT IGNORE INTO sections (name, created_by) VALUES (?, ?)`,
                [sec, actorUserId || null]
            );
            await connection.execute(
                `INSERT IGNORE INTO course_sections (course_id, section) VALUES (?, ?)`,
                [numericCourseId, sec]
            );
        }

        await connection.commit();
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }

    return getAdminSectionsOverview();
};

export const deleteCourse = async (courseId) => {
    const numericCourseId = Number(courseId);
    if (!Number.isInteger(numericCourseId) || numericCourseId <= 0) {
        throw new SectionServiceError("Invalid course ID.", 400);
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [rows] = await connection.execute(
            `SELECT id, course_code, title FROM courses WHERE id = ? LIMIT 1 FOR UPDATE`,
            [numericCourseId]
        );
        if (!rows.length) {
            throw new SectionServiceError("Course not found.", 404);
        }

        const [[allocCount]] = await connection.execute(
            `SELECT COUNT(*) AS cnt FROM project_allocations WHERE course_id = ?`,
            [numericCourseId]
        );
        if (Number(allocCount?.cnt || 0) > 0) {
            throw new SectionServiceError(
                `Cannot delete course "${rows[0].course_code}" because ${allocCount.cnt} project allocation(s) reference it. Set the course Inactive instead.`,
                409
            );
        }

        const [[teamCount]] = await connection.execute(
            `SELECT COUNT(*) AS cnt FROM teams WHERE course_id = ?`,
            [numericCourseId]
        );
        if (Number(teamCount?.cnt || 0) > 0) {
            throw new SectionServiceError(
                `Cannot delete course "${rows[0].course_code}" because ${teamCount.cnt} team(s) belong to it. Set the course Inactive instead.`,
                409
            );
        }

        await connection.execute(`DELETE FROM course_sections WHERE course_id = ?`, [numericCourseId]);
        await connection.execute(`DELETE FROM courses WHERE id = ?`, [numericCourseId]);
        await connection.commit();
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }

    return getAdminSectionsOverview();
};

export const getCoursesForUser = async ({ actorUser, sectionOverride = "" } = {}) => {
    const [courseRows] = await db.execute(
        `SELECT c.id, c.course_code AS courseCode, c.title, c.description,
                c.academic_year AS academicYear, c.semester,
                c.applies_to_all_sections AS appliesToAllSections,
                c.allow_cross_course_repick AS allowCrossCourseRepick,
                c.is_active AS isActive
         FROM courses c
         WHERE c.is_active = TRUE
         ORDER BY c.created_at DESC, c.id DESC`
    );
    if (courseRows.length === 0) return [];

    const [csRows] = await db.execute(
        `SELECT course_id AS courseId, section FROM course_sections ORDER BY section ASC`
    );
    const sectionsByCourse = new Map();
    for (const r of csRows) {
        if (!sectionsByCourse.has(r.courseId)) sectionsByCourse.set(r.courseId, []);
        sectionsByCourse.get(r.courseId).push(normalizeSectionName(r.section));
    }

    let formatted = courseRows.map((c) => ({
        ...c,
        appliesToAllSections: Boolean(c.appliesToAllSections),
        allowCrossCourseRepick: Boolean(c.allowCrossCourseRepick),
        isActive: Boolean(c.isActive),
        sections: c.appliesToAllSections ? [] : sectionsByCourse.get(c.id) || []
    }));

    if (actorUser?.role === "STUDENT") {
        const [uRows] = await db.execute(`SELECT section FROM users WHERE id = ? LIMIT 1`, [actorUser.id]);
        const stuSection = normalizeSectionName(sectionOverride || uRows[0]?.section).toLowerCase();
        formatted = formatted.filter(
            (c) =>
                c.appliesToAllSections ||
                (stuSection && c.sections.some((sec) => sec.toLowerCase() === stuSection))
        );

        const [teamRows, allocRows] = await Promise.all([
            db.execute(
                `SELECT t.id AS teamId, t.team_code AS teamCode, t.team_name AS teamName,
                        t.course_id AS courseId, (t.leader_student_id = ?) AS isLeader
                 FROM team_members tm
                 INNER JOIN teams t ON t.id = tm.team_id
                 WHERE tm.student_id = ?`,
                [actorUser.id, actorUser.id]
            ),
            db.execute(
                `SELECT pa.id AS allocationId, pa.allocation_code AS allocationCode,
                        pa.course_id AS courseId, pa.status, pa.progress_percent AS progressPercent,
                        pi.project_code AS projectCode, pi.title AS projectTitle
                 FROM project_allocations pa
                 INNER JOIN project_ideas pi ON pi.id = pa.project_id
                 WHERE pa.status IN ('PENDING_APPROVAL', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED')
                   AND (
                       (pa.target_type = 'STUDENT' AND pa.student_id = ?)
                       OR (pa.target_type = 'TEAM' AND pa.team_id IN (
                           SELECT tm2.team_id FROM team_members tm2 WHERE tm2.student_id = ?
                       ))
                   )
                 ORDER BY pa.created_at DESC`,
                [actorUser.id, actorUser.id]
            )
        ]);

        const teamByCourse = new Map();
        for (const t of teamRows[0]) {
            const key = Number(t.courseId || 0);
            if (!teamByCourse.has(key)) {
                teamByCourse.set(key, {
                    teamId: t.teamId,
                    teamCode: t.teamCode,
                    teamName: t.teamName,
                    isLeader: Boolean(t.isLeader)
                });
            }
        }
        const allocByCourse = new Map();
        for (const a of allocRows[0]) {
            const key = Number(a.courseId || 0);
            if (!allocByCourse.has(key)) {
                allocByCourse.set(key, {
                    id: a.allocationId,
                    allocationCode: a.allocationCode,
                    status: a.status,
                    progressPercent: Number(a.progressPercent || 0),
                    projectCode: a.projectCode,
                    projectTitle: a.projectTitle
                });
            }
        }

        return formatted.map((c) => ({
            ...c,
            myTeam: teamByCourse.get(c.id) || null,
            myAllocation: allocByCourse.get(c.id) || null
        }));
    }

    if (actorUser?.role === "FACULTY") {
        const assignedSections = await getAssignedSectionsForFaculty(actorUser.id);
        const targetSecSet = new Set(
            (sectionOverride ? [normalizeSectionName(sectionOverride)] : assignedSections).map((s) => s.toLowerCase())
        );

        const [facultyAllocCourses] = await db.execute(
            `SELECT DISTINCT course_id FROM project_allocations
             WHERE faculty_id = ? AND course_id IS NOT NULL`,
            [actorUser.id]
        );
        const supervisedCourseIds = new Set(facultyAllocCourses.map((r) => Number(r.course_id)));

        if (targetSecSet.size > 0) {
            formatted = formatted.filter(
                (c) =>
                    c.appliesToAllSections ||
                    c.sections.some((sec) => targetSecSet.has(sec.toLowerCase())) ||
                    supervisedCourseIds.has(c.id)
            );
        }
    }

    return formatted;
};

export const assignFacultyToSection = async ({ section, facultyId, actorUserId }) => {
    const cleanSection = normalizeSectionName(section);
    const targetFacultyId = Number(facultyId);

    if (!cleanSection || cleanSection.length > 50) {
        throw new SectionServiceError("Section name must be between 1 and 50 characters.", 400);
    }
    if (!Number.isInteger(targetFacultyId) || targetFacultyId <= 0) {
        throw new SectionServiceError("Please choose a valid faculty member.", 400);
    }

    const [facultyRows] = await db.execute(
        `SELECT id, name FROM users WHERE id = ? AND role = 'FACULTY' AND account_status = 'ACTIVE' LIMIT 1`,
        [targetFacultyId]
    );
    if (!facultyRows.length) {
        throw new SectionServiceError("Selected faculty member was not found or is inactive.", 404);
    }

    const systemSettings = await getSystemSettings();
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        await connection.execute(
            `INSERT IGNORE INTO sections (name, created_by) VALUES (?, ?)`,
            [cleanSection, actorUserId || null]
        );

        await connection.execute(
            `INSERT IGNORE INTO section_faculty_assignments (section, faculty_id, assigned_by)
             VALUES (?, ?, ?)`,
            [cleanSection, targetFacultyId, actorUserId || null]
        );

        await connection.execute(
            `INSERT IGNORE INTO section_rules (section, allocation_mode, max_team_size, updated_by)
             VALUES (?, ?, ?, ?)`,
            [
                cleanSection,
                systemSettings.allocation_mode || "TEAM",
                Number(systemSettings.max_team_size || 4),
                actorUserId || null
            ]
        );

        await createBulkNotifications(
            [targetFacultyId],
            "Class Section Assigned",
            `Administrator assigned Section "${cleanSection}" to you. Open Class & Teams to review students, team rules, and project selections.`,
            connection
        );

        await connection.commit();
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }

    return getAdminSectionsOverview();
};

export const unassignFacultyFromSection = async ({ section, facultyId }) => {
    const cleanSection = normalizeSectionName(section);
    const targetFacultyId = Number(facultyId);
    if (!cleanSection || !Number.isInteger(targetFacultyId) || targetFacultyId <= 0) {
        throw new SectionServiceError("Valid section and faculty member are required.", 400);
    }

    await db.execute(
        `DELETE FROM section_faculty_assignments WHERE LOWER(section) = LOWER(?) AND faculty_id = ?`,
        [cleanSection, targetFacultyId]
    );

    return getAdminSectionsOverview();
};

export const upsertSectionRules = async ({
    section,
    allocationMode,
    maxTeamSize,
    evaluationMode,
    defaultMaxMarks,
    actorUser
}) => {
    const cleanSection = await assertSectionAccess(actorUser, section);
    const current = await resolveEffectiveClassRules({ section: cleanSection });

    const nextAllocationMode = allocationMode !== undefined
        ? String(allocationMode).trim().toUpperCase()
        : current.allocationMode;
    if (!VALID_ALLOCATION_MODES.includes(nextAllocationMode)) {
        throw new SectionServiceError("Allocation mode must be TEAM or INDIVIDUAL.", 400);
    }

    let nextTeamSize = current.maxTeamSize;
    if (nextAllocationMode === "INDIVIDUAL") {
        nextTeamSize = 1;
    } else if (maxTeamSize !== undefined) {
        nextTeamSize = Number(maxTeamSize);
        if (!Number.isInteger(nextTeamSize) || nextTeamSize < 2 || nextTeamSize > 10) {
            throw new SectionServiceError("Team size for TEAM mode must be between 2 and 10.", 400);
        }
    } else if (nextTeamSize < 2) {
        nextTeamSize = 4;
    }

    const nextEvaluationMode = evaluationMode !== undefined
        ? String(evaluationMode).trim().toUpperCase()
        : current.evaluationMode;
    if (!VALID_EVALUATION_MODES.includes(nextEvaluationMode)) {
        throw new SectionServiceError("Evaluation mode must be MARKS or GRADES.", 400);
    }

    const nextMaxMarks = defaultMaxMarks !== undefined ? Number(defaultMaxMarks) : current.defaultMaxMarks;
    if (!Number.isFinite(nextMaxMarks) || nextMaxMarks < 1 || nextMaxMarks > 1000) {
        throw new SectionServiceError("Default maximum marks must be between 1 and 1000.", 400);
    }

    await db.execute(
        `INSERT INTO section_rules
            (section, allocation_mode, max_team_size, evaluation_mode, default_max_marks, updated_by)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
            allocation_mode = VALUES(allocation_mode),
            max_team_size = VALUES(max_team_size),
            evaluation_mode = VALUES(evaluation_mode),
            default_max_marks = VALUES(default_max_marks),
            updated_by = VALUES(updated_by)`,
        [cleanSection, nextAllocationMode, nextTeamSize, nextEvaluationMode, nextMaxMarks, actorUser?.id || null]
    );

    return resolveEffectiveClassRules({ section: cleanSection });
};

export const updateFacultyEvaluationSettings = async ({
    facultyUserId,
    evaluationMode,
    defaultMaxMarks,
    syncAssignedSections = true
}) => {
    const cleanMode = String(evaluationMode || "").trim().toUpperCase();
    const numericMax = Number(defaultMaxMarks);

    if (!VALID_EVALUATION_MODES.includes(cleanMode)) {
        throw new SectionServiceError("Evaluation mode must be MARKS or GRADES.", 400);
    }
    if (!Number.isFinite(numericMax) || numericMax < 1 || numericMax > 1000) {
        throw new SectionServiceError("Default maximum marks must be between 1 and 1000.", 400);
    }

    await db.execute(
        `INSERT INTO faculty_profiles (user_id, evaluation_mode, default_max_marks)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE
            evaluation_mode = VALUES(evaluation_mode),
            default_max_marks = VALUES(default_max_marks)`,
        [facultyUserId, cleanMode, numericMax]
    );

    if (syncAssignedSections) {
        await db.execute(
            `UPDATE section_rules sr
             INNER JOIN section_faculty_assignments sfa ON LOWER(sfa.section) = LOWER(sr.section)
             SET sr.evaluation_mode = ?, sr.default_max_marks = ?, sr.updated_by = ?
             WHERE sfa.faculty_id = ?`,
            [cleanMode, numericMax, facultyUserId, facultyUserId]
        );
    }

    return getFacultyEvaluationSettings(facultyUserId);
};

/**
 * Builds the complete Faculty (or Admin inspecting a section) Class Workspace:
 * students directory, teams + capacity controls, student project selections, and class rules,
 * filterable across active courses assigned to the section.
 */
export const getFacultyClassWorkspace = async ({ actorUser, requestedSection = "", requestedCourseId = "" }) => {
    const evaluationSettings =
        actorUser.role === "FACULTY"
            ? await getFacultyEvaluationSettings(actorUser.id)
            : { evaluationMode: "MARKS", defaultMaxMarks: 100 };

    let assignedSections = [];
    if (actorUser.role === "ADMIN") {
        assignedSections = await listKnownSectionNames();
    } else {
        assignedSections = await getAssignedSectionsForFaculty(actorUser.id);
    }

    if (assignedSections.length === 0) {
        return {
            assignedSections: [],
            activeSection: null,
            courses: [],
            activeCourseId: "ALL",
            rules: null,
            evaluationSettings,
            students: [],
            teams: [],
            studentSelections: []
        };
    }

    const reqClean = normalizeSectionName(requestedSection);
    const matchedSection = reqClean
        ? assignedSections.find((s) => s.toLowerCase() === reqClean.toLowerCase())
        : null;
    const activeSection = matchedSection || assignedSections[0];

    const [rules, sectionCourses] = await Promise.all([
        resolveEffectiveClassRules({ section: activeSection }),
        getCoursesForUser({ actorUser, sectionOverride: activeSection })
    ]);

    const parsedCourseId = Number(requestedCourseId);
    const matchedCourse =
        Number.isInteger(parsedCourseId) && parsedCourseId > 0
            ? sectionCourses.find((c) => c.id === parsedCourseId)
            : null;
    const activeCourseId = matchedCourse ? matchedCourse.id : "ALL";
    const courseFilterId = matchedCourse ? matchedCourse.id : null;

    const teamCourseSql = courseFilterId ? " AND t.course_id = ?" : "";
    const teamCourseParams = courseFilterId ? [courseFilterId] : [];
    const allocCourseSql = courseFilterId ? " AND pa.course_id = ?" : "";
    const allocCourseParams = courseFilterId ? [courseFilterId] : [];

    const [
        [studentRows],
        [teamRows],
        [allocationRows]
    ] = await Promise.all([
        db.execute(
            `SELECT u.id, u.name, u.email, u.college_id AS collegeId, u.mobile,
                    u.section, u.account_status AS accountStatus,
                    COALESCE(sp.batch, '2025-27') AS batch,
                    sp.semester
             FROM users u
             LEFT JOIN student_profiles sp ON sp.user_id = u.id
             WHERE u.role = 'STUDENT'
               AND LOWER(TRIM(u.section)) = LOWER(?)
             ORDER BY u.name ASC`,
            [activeSection]
        ),
        db.execute(
            `SELECT t.id, t.team_code AS teamCode, t.team_name AS teamName, t.batch,
                    t.course_id AS courseId, c.course_code AS courseCode, c.title AS courseTitle,
                    t.leader_student_id AS leaderStudentId, t.assigned_faculty_id AS assignedFacultyId,
                    t.max_members_override AS maxMembersOverride,
                    l.name AS leaderName, l.college_id AS leaderCollegeId, l.section AS leaderSection,
                    fac.name AS assignedFacultyName
             FROM teams t
             INNER JOIN users l ON l.id = t.leader_student_id
             LEFT JOIN courses c ON c.id = t.course_id
             LEFT JOIN users fac ON fac.id = t.assigned_faculty_id
             WHERE (
                    LOWER(TRIM(l.section)) = LOWER(?)
                    OR EXISTS (
                        SELECT 1
                        FROM team_members tm2
                        INNER JOIN users su ON su.id = tm2.student_id
                        WHERE tm2.team_id = t.id AND LOWER(TRIM(su.section)) = LOWER(?)
                    )
                )
               ${teamCourseSql}
             ORDER BY t.created_at DESC, t.id DESC`,
            [activeSection, activeSection, ...teamCourseParams]
        ),
        db.execute(
            `SELECT pa.id, pa.allocation_code AS allocationCode, pa.project_id AS projectId,
                    pa.course_id AS courseId, c.course_code AS courseCode, c.title AS courseTitle,
                    pi.project_code AS projectCode, pi.title AS projectTitle,
                    pi.description, pi.problem_statement AS problemStatement,
                    pi.proposed_solution AS proposedSolution, pi.expected_outcome AS expectedOutcome,
                    pi.difficulty, pi.contributor_type AS contributorType,
                    pi.allow_multiple_teams AS allowMultipleTeams,
                    COALESCE(
                        fu.name,
                        au.name,
                        pstu.name,
                        CASE WHEN pi.contributor_type = 'ADMIN' THEN 'Department Admin' ELSE NULL END
                    ) AS contributorName,
                    cat.label AS categoryName,
                    sdg.code AS sdgCode,
                    sdg.label AS sdgName,
                    dom.label AS domainName,
                    pa.target_type AS targetType, pa.team_id AS teamId, pa.student_id AS studentId,
                    t.team_code AS teamCode, t.team_name AS teamName,
                    t.leader_student_id AS leaderStudentId,
                    t.max_members_override AS maxMembersOverride,
                    ldr.name AS leaderName, ldr.college_id AS leaderCollegeId,
                    stu.name AS studentName, stu.college_id AS studentCollegeId,
                    stu.email AS studentEmail, stu.section AS studentSection,
                    COALESCE(t.team_name, stu.name) AS targetName,
                    COALESCE(t.team_code, stu.college_id) AS targetCode,
                    pa.faculty_id AS facultyId, fac.name AS facultyName,
                    pa.allocation_type AS allocationType, pa.status,
                    pa.progress_percent AS progressPercent, pa.batch,
                    DATE_FORMAT(pa.assigned_date, '%Y-%m-%d') AS assignedDate,
                    DATE_FORMAT(pa.deadline_date, '%Y-%m-%d') AS deadlineDate
             FROM project_allocations pa
             INNER JOIN project_ideas pi ON pi.id = pa.project_id
             LEFT JOIN courses c ON c.id = pa.course_id
             LEFT JOIN users fu ON fu.id = pi.faculty_id AND pi.contributor_type = 'FACULTY'
             LEFT JOIN alumni au ON au.id = pi.alumni_id AND pi.contributor_type = 'ALUMNI'
             LEFT JOIN users pstu ON pstu.id = pi.student_id AND pi.contributor_type = 'STUDENT'
             LEFT JOIN lookup_tags cat ON cat.id = pi.category_id AND cat.tag_type = 'CATEGORY'
             LEFT JOIN lookup_tags sdg ON sdg.id = pi.sdg_id AND sdg.tag_type = 'SDG'
             LEFT JOIN lookup_tags dom ON dom.id = pi.domain_id AND dom.tag_type = 'DOMAIN'
             LEFT JOIN users fac ON fac.id = pa.faculty_id
             LEFT JOIN teams t ON t.id = pa.team_id
             LEFT JOIN users ldr ON ldr.id = t.leader_student_id
             LEFT JOIN users stu ON stu.id = pa.student_id
             WHERE pa.status IN ('PENDING_APPROVAL', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED')
               AND (
                   (pa.target_type = 'STUDENT' AND LOWER(TRIM(stu.section)) = LOWER(?))
                   OR (pa.target_type = 'TEAM' AND (
                       LOWER(TRIM(ldr.section)) = LOWER(?)
                       OR EXISTS (
                           SELECT 1
                           FROM team_members tm3
                           INNER JOIN users ms ON ms.id = tm3.student_id
                           WHERE tm3.team_id = t.id AND LOWER(TRIM(ms.section)) = LOWER(?)
                       )
                   ))
               )
               ${allocCourseSql}
             ORDER BY pa.created_at DESC, pa.id DESC`,
            [activeSection, activeSection, activeSection, ...allocCourseParams]
        )
    ]);

    const teamIds = [...new Set([...teamRows.map((t) => t.id), ...allocationRows.map((a) => a.teamId).filter(Boolean)])];
    const projectIds = [...new Set(allocationRows.map((a) => a.projectId).filter(Boolean))];
    const membersByTeam = new Map();
    const tagsByProjectId = new Map();

    await Promise.all([
        (async () => {
            if (teamIds.length === 0) return;
            const placeholders = teamIds.map(() => "?").join(",");
            const [memberRows] = await db.execute(
                `SELECT tm.team_id AS teamId, u.id AS studentId, u.name, u.college_id AS collegeId,
                        u.email, u.section, sp.batch
                 FROM team_members tm
                 INNER JOIN users u ON u.id = tm.student_id
                 LEFT JOIN student_profiles sp ON sp.user_id = u.id
                 WHERE tm.team_id IN (${placeholders})
                 ORDER BY u.name ASC`,
                teamIds
            );
            for (const m of memberRows) {
                if (!membersByTeam.has(m.teamId)) membersByTeam.set(m.teamId, []);
                membersByTeam.get(m.teamId).push(m);
            }
        })(),
        (async () => {
            if (projectIds.length === 0) return;
            const placeholders = projectIds.map(() => "?").join(",");
            const [tagRows] = await db.execute(
                `SELECT project_id AS projectId, tech_name AS techName
                 FROM project_tech_tags
                 WHERE project_id IN (${placeholders})
                 ORDER BY tech_name ASC`,
                projectIds
            );
            for (const row of tagRows) {
                if (!tagsByProjectId.has(row.projectId)) tagsByProjectId.set(row.projectId, []);
                tagsByProjectId.get(row.projectId).push(row.techName);
            }
        })()
    ]);

    const allocByTeamId = new Map();
    const allocByStudentId = new Map();
    const teamMemberLookup = new Map();

    for (const a of allocationRows) {
        if (a.targetType === "TEAM" && a.teamId) {
            if (!allocByTeamId.has(a.teamId)) allocByTeamId.set(a.teamId, a);
            for (const m of membersByTeam.get(a.teamId) || []) {
                if (!allocByStudentId.has(m.studentId)) allocByStudentId.set(m.studentId, []);
                allocByStudentId.get(m.studentId).push(a);
            }
        } else if (a.targetType === "STUDENT" && a.studentId) {
            if (!allocByStudentId.has(a.studentId)) allocByStudentId.set(a.studentId, []);
            allocByStudentId.get(a.studentId).push(a);
        }
    }

    const teams = teamRows.map((t) => {
        const rawMembers = (membersByTeam.get(t.id) || []).map((m) => ({
            ...m,
            isLeader: Number(m.studentId) === Number(t.leaderStudentId)
        }));
        rawMembers.sort((a, b) => (a.isLeader === b.isLeader ? a.name.localeCompare(b.name) : a.isLeader ? -1 : 1));
        const maxOverride =
            t.maxMembersOverride !== null && t.maxMembersOverride !== undefined
                ? Number(t.maxMembersOverride)
                : null;
        const effectiveMaxSize = maxOverride || rules.maxTeamSize;
        const activeAlloc = allocByTeamId.get(t.id) || null;

        for (const m of rawMembers) {
            if (!teamMemberLookup.has(m.studentId)) teamMemberLookup.set(m.studentId, []);
            teamMemberLookup.get(m.studentId).push({
                teamId: t.id,
                teamCode: t.teamCode,
                teamName: t.teamName,
                courseId: t.courseId || null,
                courseCode: t.courseCode || null,
                isLeader: m.isLeader,
                effectiveMaxSize
            });
        }

        return {
            ...t,
            maxMembersOverride: maxOverride,
            effectiveMaxSize,
            memberCount: rawMembers.length,
            members: rawMembers,
            activeAllocation: activeAlloc
                ? {
                      id: activeAlloc.id,
                      allocationCode: activeAlloc.allocationCode,
                      projectCode: activeAlloc.projectCode,
                      projectTitle: activeAlloc.projectTitle,
                      status: activeAlloc.status,
                      progressPercent: Number(activeAlloc.progressPercent || 0)
                  }
                : null
        };
    });

    const students = studentRows.map((s) => {
        const stuTeams = teamMemberLookup.get(s.id) || [];
        const primaryTeam = stuTeams[0] || null;
        const stuAllocs = allocByStudentId.get(s.id) || [];
        const primaryAlloc = stuAllocs[0] || null;

        return {
            ...s,
            teamId: primaryTeam?.teamId || null,
            teamCode: primaryTeam?.teamCode || null,
            teamName: primaryTeam?.teamName || null,
            isTeamLeader: Boolean(primaryTeam?.isLeader),
            teamMaxSize: primaryTeam ? primaryTeam.effectiveMaxSize : rules.maxTeamSize,
            teams: stuTeams,
            allocationId: primaryAlloc?.id || null,
            allocationCode: primaryAlloc?.allocationCode || null,
            allocationStatus: primaryAlloc?.status || null,
            progressPercent: primaryAlloc ? Number(primaryAlloc.progressPercent || 0) : null,
            projectCode: primaryAlloc?.projectCode || null,
            projectTitle: primaryAlloc?.projectTitle || null,
            facultyName: primaryAlloc?.facultyName || null,
            allocations: stuAllocs
        };
    });

    const teamById = new Map(teams.map((t) => [t.id, t]));

    const studentSelections = allocationRows.map((a) => {
        const matchedTeam = a.targetType === "TEAM" && a.teamId ? teamById.get(a.teamId) || null : null;
        const fallbackMembers =
            !matchedTeam && a.targetType === "TEAM" && a.teamId
                ? (membersByTeam.get(a.teamId) || [])
                      .map((m) => ({
                          ...m,
                          isLeader: Number(m.studentId) === Number(a.leaderStudentId)
                      }))
                      .sort((x, y) =>
                          x.isLeader === y.isLeader
                              ? x.name.localeCompare(y.name)
                              : x.isLeader
                                ? -1
                                : 1
                      )
                : [];
        const resolvedMembers = matchedTeam ? matchedTeam.members : fallbackMembers;
        const fallbackMaxOverride =
            a.maxMembersOverride !== null && a.maxMembersOverride !== undefined
                ? Number(a.maxMembersOverride)
                : null;
        const resolvedMaxOverride = matchedTeam ? matchedTeam.maxMembersOverride : fallbackMaxOverride;
        const resolvedEffectiveMax = matchedTeam
            ? matchedTeam.effectiveMaxSize
            : resolvedMaxOverride || rules.maxTeamSize;

        return {
            ...a,
            allowMultipleTeams: Boolean(a.allowMultipleTeams),
            progressPercent: Number(a.progressPercent || 0),
            tags: tagsByProjectId.get(a.projectId) || [],
            teamName: matchedTeam?.teamName || a.teamName || null,
            teamCode: matchedTeam?.teamCode || a.teamCode || null,
            leaderStudentId: matchedTeam?.leaderStudentId || a.leaderStudentId || null,
            leaderName: matchedTeam?.leaderName || a.leaderName || null,
            leaderCollegeId: matchedTeam?.leaderCollegeId || a.leaderCollegeId || null,
            maxMembersOverride: resolvedMaxOverride,
            effectiveMaxSize: resolvedEffectiveMax,
            members: resolvedMembers,
            memberCount: a.targetType === "TEAM" ? resolvedMembers.length : 1
        };
    });

    return {
        assignedSections,
        activeSection,
        courses: sectionCourses,
        activeCourseId,
        rules,
        evaluationSettings,
        students,
        teams,
        studentSelections
    };
};

/**
 * Allows section-assigned faculty (or Admin) to increase or decrease a particular team's member limit.
 */
export const updateTeamSizeOverride = async ({ teamId, maxMembersOverride, actorUser }) => {
    const numericTeamId = Number(teamId);
    if (!Number.isInteger(numericTeamId) || numericTeamId <= 0) {
        throw new SectionServiceError("Invalid team ID.", 400);
    }

    const nextOverride =
        maxMembersOverride === null || maxMembersOverride === undefined || maxMembersOverride === ""
            ? null
            : Number(maxMembersOverride);

    if (nextOverride !== null && (!Number.isInteger(nextOverride) || nextOverride < 1 || nextOverride > 12)) {
        throw new SectionServiceError("Team size limit must be an integer between 1 and 12.", 400);
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [teamRows] = await connection.execute(
            `SELECT t.id, t.team_name, t.team_code, t.leader_student_id, t.assigned_faculty_id,
                    l.section AS leader_section
             FROM teams t
             INNER JOIN users l ON l.id = t.leader_student_id
             WHERE t.id = ?
             LIMIT 1 FOR UPDATE`,
            [numericTeamId]
        );
        if (!teamRows.length) {
            throw new SectionServiceError("Team not found.", 404);
        }

        const team = teamRows[0];
        if (actorUser.role === "FACULTY") {
            const [memberSecRows] = await connection.execute(
                `SELECT 1
                 FROM section_faculty_assignments sfa
                 WHERE sfa.faculty_id = ?
                   AND (
                       LOWER(sfa.section) = LOWER(COALESCE(?, ''))
                       OR EXISTS (
                           SELECT 1 FROM team_members tm
                           INNER JOIN users su ON su.id = tm.student_id
                           WHERE tm.team_id = ? AND LOWER(sfa.section) = LOWER(COALESCE(su.section, ''))
                       )
                   )
                 LIMIT 1`,
                [actorUser.id, team.leader_section, numericTeamId]
            );
            const isAssignedFaculty = Number(team.assigned_faculty_id) === Number(actorUser.id);
            if (!memberSecRows.length && !isAssignedFaculty) {
                throw new SectionServiceError(
                    "You can only modify teams belonging to your assigned section.",
                    403
                );
            }
        } else if (actorUser.role !== "ADMIN") {
            throw new SectionServiceError("Only administrators or section faculty can update team capacity.", 403);
        }

        const [[countRow]] = await connection.execute(
            `SELECT COUNT(*) AS memberCount FROM team_members WHERE team_id = ?`,
            [numericTeamId]
        );
        const currentMembers = Number(countRow?.memberCount || 0);
        const classRules = await resolveEffectiveClassRules({ section: team.leader_section, connection });
        const effectiveNextLimit = nextOverride !== null ? nextOverride : classRules.maxTeamSize;

        if (effectiveNextLimit < currentMembers) {
            throw new SectionServiceError(
                `Team "${team.team_name}" currently has ${currentMembers} member(s). Remove a member before reducing the limit below ${currentMembers}.`,
                400
            );
        }

        await connection.execute(
            `UPDATE teams SET max_members_override = ? WHERE id = ?`,
            [nextOverride, numericTeamId]
        );

        await createBulkNotifications(
            [team.leader_student_id],
            "Team Size Limit Updated",
            `Faculty updated team "${team.team_name}" capacity to ${effectiveNextLimit} member(s). You can invite teammates up to ${effectiveNextLimit} students.`,
            connection
        );

        await connection.commit();
        return {
            teamId: numericTeamId,
            maxMembersOverride: nextOverride,
            effectiveMaxSize: effectiveNextLimit
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

/**
 * Allows section-assigned faculty (or Admin) to add or remove a student in a section team.
 */
export const manageSectionTeamMember = async ({ teamId, action, studentId, actorUser }) => {
    const numericTeamId = Number(teamId);
    const numericStudentId = Number(studentId);
    const cleanAction = String(action || "").trim().toUpperCase();

    if (!Number.isInteger(numericTeamId) || numericTeamId <= 0) {
        throw new SectionServiceError("Invalid team ID.", 400);
    }
    if (!Number.isInteger(numericStudentId) || numericStudentId <= 0) {
        throw new SectionServiceError("Invalid student ID.", 400);
    }
    if (!["ADD", "REMOVE"].includes(cleanAction)) {
        throw new SectionServiceError("Action must be ADD or REMOVE.", 400);
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [teamRows] = await connection.execute(
            `SELECT t.id, t.team_name, t.batch, t.course_id, t.leader_student_id, t.assigned_faculty_id,
                    l.section AS leader_section
             FROM teams t
             INNER JOIN users l ON l.id = t.leader_student_id
             WHERE t.id = ?
             LIMIT 1 FOR UPDATE`,
            [numericTeamId]
        );
        if (!teamRows.length) {
            throw new SectionServiceError("Team not found.", 404);
        }
        const team = teamRows[0];

        if (actorUser.role === "FACULTY") {
            const [accessRows] = await connection.execute(
                `SELECT 1 FROM section_faculty_assignments
                 WHERE faculty_id = ? AND LOWER(section) = LOWER(COALESCE(?, '')) LIMIT 1`,
                [actorUser.id, team.leader_section]
            );
            if (!accessRows.length && Number(team.assigned_faculty_id) !== Number(actorUser.id)) {
                throw new SectionServiceError("You can only modify teams in your assigned section.", 403);
            }
        } else if (actorUser.role !== "ADMIN") {
            throw new SectionServiceError("Unauthorized.", 403);
        }

        if (cleanAction === "REMOVE") {
            if (Number(team.leader_student_id) === numericStudentId) {
                throw new SectionServiceError("Cannot remove the Team Leader from the team.", 400);
            }
            const [delRes] = await connection.execute(
                `DELETE FROM team_members WHERE team_id = ? AND student_id = ?`,
                [numericTeamId, numericStudentId]
            );
            if (!delRes.affectedRows) {
                throw new SectionServiceError("Student is not a member of this team.", 404);
            }
            await createBulkNotifications(
                [numericStudentId],
                "Removed from Team",
                `You were removed from team "${team.team_name}".`,
                connection
            );
        } else {
            const capacity = await resolveTeamCapacityLimit(numericTeamId, connection);
            const [[countRow]] = await connection.execute(
                `SELECT COUNT(*) AS memberCount FROM team_members WHERE team_id = ?`,
                [numericTeamId]
            );
            if (Number(countRow?.memberCount || 0) >= capacity.effectiveMaxSize) {
                throw new SectionServiceError(
                    `Team "${team.team_name}" already reached its limit of ${capacity.effectiveMaxSize} members. Increase the team limit first.`,
                    409
                );
            }

            const [stuRows] = await connection.execute(
                `SELECT u.id, u.name FROM users u WHERE u.id = ? AND u.role = 'STUDENT' LIMIT 1`,
                [numericStudentId]
            );
            if (!stuRows.length) {
                throw new SectionServiceError("Student not found.", 404);
            }

            const teamCourseScopeId = Number(team.course_id || 0);
            const [existingTeam] = await connection.execute(
                `SELECT t.team_name FROM team_members tm INNER JOIN teams t ON t.id = tm.team_id
                 WHERE tm.student_id = ? AND tm.course_scope_id = ? LIMIT 1`,
                [numericStudentId, teamCourseScopeId]
            );
            if (existingTeam.length) {
                throw new SectionServiceError(
                    `${stuRows[0].name} already belongs to team "${existingTeam[0].team_name}" for this course.`,
                    409
                );
            }

            const [existingIndivAlloc] = await connection.execute(
                `SELECT allocation_code FROM project_allocations
                 WHERE target_type = 'STUDENT' AND student_id = ?
                   AND COALESCE(course_id, 0) = ?
                   AND status IN ('PENDING_APPROVAL', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED')
                 LIMIT 1`,
                [numericStudentId, teamCourseScopeId]
            );
            if (existingIndivAlloc.length) {
                throw new SectionServiceError(
                    `${stuRows[0].name} already has an active individual allocation (${existingIndivAlloc[0].allocation_code}) in this course.`,
                    409
                );
            }

            await connection.execute(
                `INSERT INTO team_members (team_id, student_id, course_scope_id) VALUES (?, ?, ?)`,
                [numericTeamId, numericStudentId, teamCourseScopeId]
            );
            if (team.assigned_faculty_id) {
                await connection.execute(
                    `UPDATE student_profiles SET assigned_faculty_id = ? WHERE user_id = ?`,
                    [team.assigned_faculty_id, numericStudentId]
                );
            }
            await createBulkNotifications(
                [numericStudentId],
                "Added to Project Team",
                `You were added to team "${team.team_name}".`,
                connection
            );
        }

        await connection.commit();
        return { success: true };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

export const getPortalRulesForUser = async (actorUser) => {
    if (!actorUser) return null;

    if (actorUser.role === "STUDENT") {
        return resolveEffectiveClassRules({ studentUserId: actorUser.id });
    }
    if (actorUser.role === "FACULTY") {
        const [assignedSections, evaluationSettings, systemSettings] = await Promise.all([
            getAssignedSectionsForFaculty(actorUser.id),
            getFacultyEvaluationSettings(actorUser.id),
            getSystemSettings()
        ]);
        return {
            assignedSections,
            ...evaluationSettings,
            allocationMode: systemSettings.allocation_mode || "TEAM",
            maxTeamSize: Number(systemSettings.max_team_size || 4)
        };
    }
    const systemSettings = await getSystemSettings();
    return {
        allocationMode: systemSettings.allocation_mode || "TEAM",
        maxTeamSize: Number(systemSettings.max_team_size || 4)
    };
};
