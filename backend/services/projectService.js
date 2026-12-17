// Project Ideas & Marketplace — service layer (canonical schema).
//
// Canonical schema: backend/db/migrations/001_init_schema.sql
//   project_ideas: id BIGINT, project_code, title VARCHAR(200), description,
//     contributor_type ENUM('ALUMNI','FACULTY','ADMIN'), alumni_id, faculty_id,
//     category_id/sdg_id/domain_id -> lookup_tags.id,
//     difficulty ENUM('EASY','INTERMEDIATE','ADVANCED'),
//     approval_status ENUM('PENDING_REVIEW','APPROVED','REJECTED'),
//     availability_status ENUM('AVAILABLE','FACULTY_ASSIGNED','SELECTED'),
//     allow_multiple_teams BOOLEAN, created_at
//   lookup_tags: id, tag_type ENUM('CATEGORY','SDG','DOMAIN'), code, label, is_active
//   project_tech_tags: project_id BIGINT, tech_name VARCHAR(50), PK(project_id,tech_name)
//
// API-facing aliases kept for frontend compatibility (Phase 3 will align UI):
//   contributor_id  -> faculty_id (FACULTY) / alumni_id (ALUMNI) / NULL (ADMIN)
//   contributor_name-> users.name / alumni.name / 'Department Admin' (ADMIN)
//   multi_team_eligible -> allow_multiple_teams
//   tags            -> project_tech_tags.tech_name
//   *_name          -> lookup_tags.label
//
// Cross-module exports for other teammates:
//   createProjectForAlumni(payload)      -> Mahi's alumni submission module
//   validateSelectable(projectId)        -> Person 4 allocation module
//   updateAvailability(projectId, status)-> availability writer (semantics pending)
//   updateProjectStatus(projectId, status, actor)
//   getLookupTags()

import { db } from "../config/db.js";

const PROJECT_SELECT = `
    p.id,
    p.project_code,
    p.title,
    p.description,
    p.problem_statement,
    p.proposed_solution,
    p.expected_outcome,
    p.expected_outcome AS expected_outcomes,
    p.contributor_type,
    CASE
        WHEN p.contributor_type = 'FACULTY' THEN p.faculty_id
        WHEN p.contributor_type = 'ALUMNI' THEN p.alumni_id
        WHEN p.contributor_type = 'STUDENT' THEN p.student_id
        ELSE NULL
    END AS contributor_id,
    COALESCE(
        fu.name,
        au.name,
        su.name,
        CASE WHEN p.contributor_type = 'ADMIN' THEN 'Department Admin' ELSE NULL END
    ) AS contributor_name,
    p.faculty_id,
    p.alumni_id,
    p.student_id,
    p.category_id,
    cat.label AS category_name,
    p.sdg_id,
    sdg.code AS sdg_code,
    sdg.label AS sdg_name,
    p.domain_id,
    dom.label AS domain_name,
    p.difficulty,
    p.approval_status,
    p.availability_status,
    p.allow_multiple_teams AS multi_team_eligible,
    p.allow_multiple_teams,
    p.created_at
`;

const PROJECT_FROM = `
    FROM project_ideas p
    LEFT JOIN users fu
        ON fu.id = p.faculty_id
       AND p.contributor_type = 'FACULTY'
    LEFT JOIN alumni au
        ON au.id = p.alumni_id
       AND p.contributor_type = 'ALUMNI'
    LEFT JOIN users su
        ON su.id = p.student_id
       AND p.contributor_type = 'STUDENT'
    LEFT JOIN lookup_tags cat
        ON cat.id = p.category_id
       AND cat.tag_type = 'CATEGORY'
    LEFT JOIN lookup_tags sdg
        ON sdg.id = p.sdg_id
       AND sdg.tag_type = 'SDG'
    LEFT JOIN lookup_tags dom
        ON dom.id = p.domain_id
       AND dom.tag_type = 'DOMAIN'
`;

// ---------------------------------------------------------------------------
// Validation helpers (manual — repo has no validation library)
// ---------------------------------------------------------------------------

const CONTRIBUTOR_TYPES = ["ADMIN", "FACULTY", "ALUMNI", "STUDENT"];
const DIFFICULTIES = ["EASY", "INTERMEDIATE", "ADVANCED"];
const AVAILABILITY_STATUSES = ["AVAILABLE", "FACULTY_ASSIGNED", "SELECTED"];

const MAX_TITLE_LENGTH = 200;
const MAX_TAGS = 15;
const MAX_TAG_LENGTH = 50;

const isPositiveInt = (value) => {
    const n = Number(value);
    return Number.isInteger(n) && n > 0;
};

const normalizeTags = (tags) => {
    if (!Array.isArray(tags)) return [];

    const seen = new Set();
    const result = [];

    for (const raw of tags) {
        const tag = String(raw).trim().slice(0, MAX_TAG_LENGTH);
        if (!tag) continue;

        const key = tag.toLowerCase();
        if (seen.has(key)) continue;

        seen.add(key);
        result.push(tag);
        if (result.length >= MAX_TAGS) break;
    }

    return result;
};

// Normalize the multi-SDG payload: accepts `sdg_ids` (array) or legacy
// `sdg_id` (scalar). Dedupes, keeps order, caps at 17 (UN SDG count).
// The first id is the PRIMARY SDG stored on project_ideas.sdg_id.
const normalizeSdgIds = (payload = {}) => {
    const raw =
        Array.isArray(payload.sdg_ids) && payload.sdg_ids.length > 0
            ? payload.sdg_ids
            : payload.sdg_id !== undefined && payload.sdg_id !== null && payload.sdg_id !== ""
              ? [payload.sdg_id]
              : [];

    const seen = new Set();
    const ids = [];
    for (const value of raw) {
        const n = Number(value);
        if (!isPositiveInt(n) || seen.has(n)) continue;
        seen.add(n);
        ids.push(n);
        if (ids.length >= 17) break;
    }
    return ids;
};

// Verify every selected id is an ACTIVE SDG row in lookup_tags.
const verifyActiveSdgs = async (connection, sdgIds) => {
    if (sdgIds.length === 0) return;
    const placeholders = sdgIds.map(() => "?").join(",");
    const [rows] = await connection.execute(
        `SELECT id FROM lookup_tags
         WHERE tag_type = 'SDG' AND is_active = TRUE AND id IN (${placeholders})`,
        sdgIds
    );
    if (rows.length !== sdgIds.length) {
        throw new Error("One or more selected SDGs are invalid or inactive.");
    }
};

// Replace a project's project_sdg_tags rows inside the caller's transaction.
const syncProjectSdgTags = async (connection, projectId, sdgIds) => {
    await connection.execute(
        `DELETE FROM project_sdg_tags WHERE project_id = ?`,
        [projectId]
    );
    if (sdgIds.length > 0) {
        const values = sdgIds.map(() => "(?, ?)").join(", ");
        const params = sdgIds.flatMap((sdgId) => [projectId, sdgId]);
        await connection.execute(
            `INSERT INTO project_sdg_tags (project_id, sdg_id) VALUES ${values}`,
            params
        );
    }
};

export const resolveOrCreateDomainId = async (connection, domainId, customDomain) => {
    const cleanCustom = customDomain ? String(customDomain).trim().slice(0, 100) : "";
    if (cleanCustom && (domainId === "OTHER" || !domainId)) {
        const baseCode = cleanCustom
            .toUpperCase()
            .replace(/[^A-Z0-9]+/g, "_")
            .replace(/^_+|_+$/g, "")
            .slice(0, 26) || "CUSTOM";

        const [existing] = await connection.execute(
            `SELECT id, is_active FROM lookup_tags
             WHERE tag_type = 'DOMAIN' AND (LOWER(label) = LOWER(?) OR code = ?)
             LIMIT 1`,
            [cleanCustom, baseCode]
        );
        if (existing.length > 0) {
            if (!existing[0].is_active) {
                await connection.execute(
                    `UPDATE lookup_tags SET is_active = TRUE WHERE id = ?`,
                    [existing[0].id]
                );
            }
            return existing[0].id;
        }

        const uniqueSuffix = Date.now().toString(36).slice(-4).toUpperCase();
        const [codeConflict] = await connection.execute(
            `SELECT id FROM lookup_tags WHERE tag_type = 'DOMAIN' AND code = ? LIMIT 1`,
            [baseCode]
        );
        const finalCode = codeConflict.length > 0
            ? `${baseCode.slice(0, 25)}_${uniqueSuffix}`.slice(0, 32)
            : baseCode;

        const [ins] = await connection.execute(
            `INSERT INTO lookup_tags (tag_type, code, label, is_active)
             VALUES ('DOMAIN', ?, ?, TRUE)`,
            [finalCode, cleanCustom]
        );
        return ins.insertId;
    }

    if (!isPositiveInt(domainId)) throw new Error("A valid domain_id is required.");
    return Number(domainId);
};

const validateProjectPayload = ({
    title,
    description,
    category_id,
    sdg_ids,
    sdg_id,
    domain_id,
    custom_domain,
    difficulty,
    contributor_type,
}) => {
    if (!title || !String(title).trim()) throw new Error("Title is required.");
    if (String(title).trim().length > MAX_TITLE_LENGTH) {
        throw new Error(`Title cannot exceed ${MAX_TITLE_LENGTH} characters.`);
    }
    if (!description || !String(description).trim()) throw new Error("Description is required.");
    if (!isPositiveInt(category_id)) throw new Error("A valid category_id is required.");
    if (normalizeSdgIds({ sdg_ids, sdg_id }).length === 0) {
        throw new Error("At least one valid SDG is required.");
    }
    const hasCustomDomain = Boolean(custom_domain && String(custom_domain).trim());
    if (!isPositiveInt(domain_id) && !hasCustomDomain) {
        throw new Error("A valid domain or custom domain is required.");
    }
    if (!DIFFICULTIES.includes(difficulty)) throw new Error("Invalid difficulty.");
    if (contributor_type && !CONTRIBUTOR_TYPES.includes(contributor_type)) {
        throw new Error("Invalid contributor_type.");
    }
};

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

// Fetch tech tags for a list of project rows and attach them as `tags` arrays.
const attachTags = async (projects) => {
    if (projects.length === 0) return projects;

    const ids = projects.map((p) => p.id);
    const placeholders = ids.map(() => "?").join(",");

    const [rows] = await db.execute(
        `SELECT project_id, tech_name AS tag
         FROM project_tech_tags
         WHERE project_id IN (${placeholders})
         ORDER BY tech_name`,
        ids
    );

    const tagMap = new Map();
    for (const row of rows) {
        if (!tagMap.has(row.project_id)) tagMap.set(row.project_id, []);
        tagMap.get(row.project_id).push(row.tag);
    }

    return projects.map((p) => ({
        ...p,
        multi_team_eligible: Boolean(p.multi_team_eligible),
        allow_multiple_teams: Boolean(p.allow_multiple_teams),
        tags: tagMap.get(p.id) || [],
    }));
};

// Fetch all SDG tags for a list of project rows (single IN query, no N+1)
// and attach them as `sdgs: [{id, code, name}]`.
// Ordering: primary SDG (project_ideas.sdg_id) first, then numeric SDG order.
const attachSdgs = async (projects) => {
    if (projects.length === 0) return projects;

    const ids = projects.map((p) => p.id);
    const placeholders = ids.map(() => "?").join(",");

    let rows = [];
    try {
        [rows] = await db.execute(
            `SELECT pst.project_id AS projectId, lt.id, lt.code, lt.label AS name
             FROM project_sdg_tags pst
             INNER JOIN lookup_tags lt ON lt.id = pst.sdg_id
             WHERE pst.project_id IN (${placeholders})`,
            ids
        );
    } catch (error) {
        // project_sdg_tags may not exist yet (pre-migration) — degrade gracefully.
        console.error("attachSdgs failed:", error.message);
        return projects.map((p) => ({ ...p, sdgs: [] }));
    }

    const sdgNumeric = (code) =>
        parseInt(String(code || "").replace(/\D/g, ""), 10) || 0;

    const map = new Map();
    for (const row of rows) {
        if (!map.has(row.projectId)) map.set(row.projectId, []);
        map.get(row.projectId).push({ id: row.id, code: row.code, name: row.name });
    }

    return projects.map((p) => {
        const list = (map.get(p.id) || []).slice().sort((a, b) => {
            const aPrimary = Number(a.id) === Number(p.sdg_id) ? 0 : 1;
            const bPrimary = Number(b.id) === Number(p.sdg_id) ? 0 : 1;
            if (aPrimary !== bPrimary) return aPrimary - bPrimary;
            return sdgNumeric(a.code) - sdgNumeric(b.code);
        });
        return { ...p, sdgs: list };
    });
};

const shapeProjects = async (rows) => attachSdgs(await attachTags(rows));

// Generate PRJ-YYYY-XXXX inside the caller's transaction.
// Relies on UNIQUE project_code; concurrent duplicates surface as DB errors.
const generateProjectCode = async (connection, year = new Date().getFullYear()) => {
    const prefix = `PRJ-${year}-`;

    const [rows] = await connection.execute(
        `SELECT project_code
         FROM project_ideas
         WHERE project_code LIKE ?
         ORDER BY project_code DESC
         LIMIT 1`,
        [`${prefix}%`]
    );

    let next = 1;
    if (rows.length > 0) {
        const last = rows[0].project_code.slice(prefix.length);
        const parsed = parseInt(last, 10);
        if (!Number.isNaN(parsed)) next = parsed + 1;
    }

    return `${prefix}${String(next).padStart(4, "0")}`;
};

// ---------------------------------------------------------------------------
// Core create (transaction: project_ideas + project_tech_tags)
// ---------------------------------------------------------------------------

// contributor: { type, facultyId, alumniId }
const insertProject = async (payload, contributor) => {
    validateProjectPayload({ ...payload, contributor_type: contributor.type });

    if (contributor.type === "FACULTY" && !isPositiveInt(contributor.facultyId)) {
        throw new Error("A valid faculty contributor is required.");
    }
    if (contributor.type === "ALUMNI" && !isPositiveInt(contributor.alumniId)) {
        throw new Error("A valid alumni_id is required for alumni submissions.");
    }

    const tags = normalizeTags(payload.tags);
    const sdgIds = normalizeSdgIds(payload);
    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        await verifyActiveSdgs(connection, sdgIds);
        const resolvedDomainId = await resolveOrCreateDomainId(
            connection,
            payload.domain_id,
            payload.custom_domain
        );
        const projectCode = await generateProjectCode(connection);
        const allowMultipleTeams =
            payload.allow_multiple_teams ?? payload.multi_team_eligible ?? false;

        const [result] = await connection.execute(
            `INSERT INTO project_ideas
                (project_code, title, description, contributor_type,
                 alumni_id, faculty_id,
                 category_id, sdg_id, domain_id, difficulty,
                 approval_status, availability_status, allow_multiple_teams)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'APPROVED', 'AVAILABLE', ?)`,
            [
                projectCode,
                String(payload.title).trim(),
                String(payload.description).trim(),
                contributor.type,
                contributor.alumniId ?? null,
                contributor.facultyId ?? null,
                Number(payload.category_id),
                sdgIds[0],
                resolvedDomainId,
                payload.difficulty,
                allowMultipleTeams ? 1 : 0,
            ]
        );

        const projectId = result.insertId;

        if (tags.length > 0) {
            const values = tags.map(() => "(?, ?)").join(", ");
            const params = tags.flatMap((tag) => [projectId, tag]);

            await connection.execute(
                `INSERT INTO project_tech_tags (project_id, tech_name)
                 VALUES ${values}`,
                params
            );
        }

        await syncProjectSdgTags(connection, projectId, sdgIds);

        await connection.commit();

        return getProjectById(projectId);
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

// HTTP-facing create (ADMIN / FACULTY via route; req.user supplies contributor)
export const createProject = async (payload, user) => {
    if (!["ADMIN", "FACULTY"].includes(user.role)) {
        const error = new Error("You are not allowed to create projects.");
        error.statusCode = 403;
        throw error;
    }

    return insertProject(payload, {
        type: user.role,
        facultyId: user.role === "FACULTY" ? user.id : null,
        alumniId: null,
    });
};

// ---------------------------------------------------------------------------
// Alumni contract — for Mahi's alumni submission module.
// Requires canonical alumni_id; contributor_name is derived from alumni.name.
// ---------------------------------------------------------------------------
export const createProjectForAlumni = async (payload) => {
    if (!isPositiveInt(payload.alumni_id)) {
        throw new Error("A valid alumni_id is required for alumni submissions.");
    }

    const [alumniRows] = await db.execute(
        `SELECT id FROM alumni WHERE id = ? LIMIT 1`,
        [Number(payload.alumni_id)]
    );
    if (alumniRows.length === 0) {
        throw new Error("Invalid alumni_id.");
    }

    return insertProject(
        { ...payload, allow_multiple_teams: false, multi_team_eligible: false },
        {
            type: "ALUMNI",
            facultyId: null,
            alumniId: Number(payload.alumni_id),
        }
    );
};

// ---------------------------------------------------------------------------
// List / search / filter / paginate
// ---------------------------------------------------------------------------
// Enrich project objects with per-course availability and student duplicate-pick guards.
const enrichProjectsWithCourseContext = async (projects, { courseId = null, actorUser = null } = {}) => {
    if (!projects.length) return projects;

    const numericCourseId =
        courseId !== null && courseId !== undefined && String(courseId).trim() !== ""
            ? Number(courseId)
            : null;
    let course = null;
    if (numericCourseId && Number.isInteger(numericCourseId) && numericCourseId > 0) {
        const [cRows] = await db.execute(
            `SELECT id, course_code, title, allow_cross_course_repick
             FROM courses WHERE id = ? AND is_active = TRUE LIMIT 1`,
            [numericCourseId]
        );
        course = cRows[0] || null;
    }

    const projectIds = projects.map((p) => p.id);
    const placeholders = projectIds.map(() => "?").join(", ");

    const [allocRows] = await db.execute(
        `SELECT pa.project_id AS projectId, pa.course_id AS courseId, pa.status,
                c.course_code AS courseCode
         FROM project_allocations pa
         LEFT JOIN courses c ON c.id = pa.course_id
         WHERE pa.project_id IN (${placeholders})
           AND pa.status IN ('PENDING_APPROVAL', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED')`,
        projectIds
    );

    const allocsByProject = new Map();
    for (const a of allocRows) {
        if (!allocsByProject.has(a.projectId)) allocsByProject.set(a.projectId, []);
        allocsByProject.get(a.projectId).push(a);
    }

    const studentUsedMap = new Map();
    if (actorUser?.role === "STUDENT" && actorUser?.id) {
        const [stuRows] = await db.execute(
            `SELECT DISTINCT pa.project_id AS projectId, c.course_code AS courseCode
             FROM project_allocations pa
             LEFT JOIN courses c ON c.id = pa.course_id
             LEFT JOIN team_members tm ON pa.target_type = 'TEAM' AND tm.team_id = pa.team_id
             WHERE pa.project_id IN (${placeholders})
               AND pa.status IN ('PENDING_APPROVAL', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED')
               AND ((pa.target_type = 'STUDENT' AND pa.student_id = ?) OR tm.student_id = ?)`,
            [...projectIds, actorUser.id, actorUser.id]
        );
        for (const r of stuRows) {
            if (!studentUsedMap.has(r.projectId)) {
                studentUsedMap.set(r.projectId, r.courseCode || "another course");
            }
        }
    }

    return projects.map((p) => {
        const pAllocs = allocsByProject.get(p.id) || [];
        const pickedByYouIn = studentUsedMap.get(p.id) || null;

        if (!course) {
            return {
                ...p,
                course_block_reason: pickedByYouIn
                    ? `You have already selected this project in ${pickedByYouIn}.`
                    : "",
                course_block_label: pickedByYouIn ? "Already Picked" : "",
                course_selectable: !pickedByYouIn
            };
        }

        const sameCourseActive = pAllocs.filter(
            (a) =>
                Number(a.courseId || 0) === course.id &&
                ["PENDING_APPROVAL", "ASSIGNED", "IN_PROGRESS"].includes(a.status)
        );
        const otherCourseAllocs = pAllocs.filter((a) => Number(a.courseId || 0) !== course.id);

        if (pickedByYouIn) {
            return {
                ...p,
                availability_status: p.availability_status,
                course_block_reason: `You already selected this project in ${pickedByYouIn}. You cannot pick the same project twice.`,
                course_block_label: "Picked Before",
                course_selectable: false
            };
        }

        if (!course.allow_cross_course_repick && otherCourseAllocs.length > 0) {
            return {
                ...p,
                availability_status: "SELECTED",
                course_block_reason: `This course allows unique unassigned projects only (already assigned in ${otherCourseAllocs[0].courseCode || "another course"}).`,
                course_block_label: "Used Elsewhere",
                course_selectable: false
            };
        }

        if (!p.allow_multiple_teams && sameCourseActive.length > 0) {
            return {
                ...p,
                availability_status: "SELECTED",
                course_block_reason: `Already selected in ${course.course_code}.`,
                course_block_label: "Unavailable",
                course_selectable: false
            };
        }

        return {
            ...p,
            availability_status: "AVAILABLE",
            course_block_reason: "",
            course_block_label: "",
            course_selectable: true
        };
    });
};

export const listProjects = async ({
    search,
    category_id,
    sdg_id,
    domain_id,
    difficulty,
    contributor_type,
    availability_status,
    courseId,
    actorUser,
    page = 1,
    limit = 10,
}) => {
    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const offset = (safePage - 1) * safeLimit;

    const where = ["p.deleted_at IS NULL"];
    const params = [];

    if (!courseId && availability_status && AVAILABILITY_STATUSES.includes(availability_status)) {
        where.push("p.availability_status = ?");
        params.push(availability_status);
    }

    if (category_id && isPositiveInt(category_id)) {
        where.push("p.category_id = ?");
        params.push(Number(category_id));
    }

    if (sdg_id && isPositiveInt(sdg_id)) {
        // Match projects where this SDG is the primary OR any tagged SDG.
        where.push(
            `(p.sdg_id = ? OR EXISTS (
                SELECT 1 FROM project_sdg_tags pst
                WHERE pst.project_id = p.id AND pst.sdg_id = ?
            ))`
        );
        params.push(Number(sdg_id), Number(sdg_id));
    }

    if (domain_id && isPositiveInt(domain_id)) {
        where.push("p.domain_id = ?");
        params.push(Number(domain_id));
    }

    if (difficulty && DIFFICULTIES.includes(difficulty)) {
        where.push("p.difficulty = ?");
        params.push(difficulty);
    }

    if (contributor_type && CONTRIBUTOR_TYPES.includes(contributor_type)) {
        where.push("p.contributor_type = ?");
        params.push(contributor_type);
    }

    if (search && String(search).trim()) {
        where.push("(p.title LIKE ? OR p.project_code LIKE ?)");
        const term = `%${String(search).trim()}%`;
        params.push(term, term);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

    const [[countRows], [rows]] = await Promise.all([
        db.execute(
            `SELECT COUNT(*) AS total
             FROM project_ideas p
             ${whereSql}`,
            params
        ),
        db.execute(
            `SELECT ${PROJECT_SELECT}
             ${PROJECT_FROM}
             ${whereSql}
             ORDER BY p.created_at DESC, p.id DESC
             LIMIT ${safeLimit} OFFSET ${offset}`,
            params
        )
    ]);
    const total = countRows[0].total;

    const shaped = await shapeProjects(rows);
    const data = await enrichProjectsWithCourseContext(shaped, { courseId, actorUser });

    return {
        data,
        pagination: {
            page: safePage,
            limit: safeLimit,
            total,
            totalPages: Math.max(1, Math.ceil(total / safeLimit)),
        },
    };
};

// ---------------------------------------------------------------------------
// Single project (with lookup names via joins + tech tags)
// ---------------------------------------------------------------------------
export const getProjectById = async (id, { courseId = null, actorUser = null } = {}) => {
    if (!isPositiveInt(id)) return null;

    const [rows] = await db.execute(
        `SELECT ${PROJECT_SELECT}
         ${PROJECT_FROM}
         WHERE p.id = ? AND p.deleted_at IS NULL
         LIMIT 1`,
        [Number(id)]
    );

    if (rows.length === 0) return null;

    const shaped = await shapeProjects(rows);
    const [project] = await enrichProjectsWithCourseContext(shaped, { courseId, actorUser });
    return project;
};

// ---------------------------------------------------------------------------
// Update project fields + tech tags (ADMIN & FACULTY).
// approval_status and availability_status are intentionally NOT changed here.
// ---------------------------------------------------------------------------
export const facultyHasAssignedSection = async (facultyUserId, connection = db) => {
    if (!isPositiveInt(facultyUserId)) return false;
    const [rows] = await connection.execute(
        `SELECT 1 FROM section_faculty_assignments WHERE faculty_id = ? LIMIT 1`,
        [Number(facultyUserId)]
    );
    return rows.length > 0;
};

const assertCanManageProject = async (
    project,
    user,
    { actionLabel = "modify", connection = db } = {}
) => {
    if (!user) {
        const error = new Error("Authentication required.");
        error.statusCode = 401;
        throw error;
    }

    if (user.role === "ADMIN") return;

    if (user.role !== "FACULTY") {
        const error = new Error(`You are not allowed to ${actionLabel} projects.`);
        error.statusCode = 403;
        throw error;
    }

    const isOwner =
        project.contributor_type === "FACULTY" &&
        project.faculty_id !== null &&
        project.faculty_id !== undefined &&
        Number(project.faculty_id) === Number(user.id);

    if (isOwner) return;

    const hasSection = await facultyHasAssignedSection(user.id, connection);
    if (!hasSection) {
        const error = new Error(
            "Faculty members without an assigned section can only edit or delete their own project ideas."
        );
        error.statusCode = 403;
        throw error;
    }
};

export const updateProject = async (id, payload, user) => {
    if (!isPositiveInt(id)) throw new Error("Invalid project id.");

    const existing = await getProjectById(id);
    if (!existing) {
        const error = new Error("Project not found.");
        error.statusCode = 404;
        throw error;
    }

    await assertCanManageProject(existing, user, { actionLabel: "edit" });

    validateProjectPayload(payload);

    const tags = normalizeTags(payload.tags);
    const sdgIds = normalizeSdgIds(payload);
    const allowMultipleTeams =
        payload.allow_multiple_teams ?? payload.multi_team_eligible ?? existing.allow_multiple_teams;

    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        await verifyActiveSdgs(connection, sdgIds);
        const resolvedDomainId = await resolveOrCreateDomainId(
            connection,
            payload.domain_id,
            payload.custom_domain
        );

        await connection.execute(
            `UPDATE project_ideas
             SET title = ?,
                 description = ?,
                 category_id = ?,
                 sdg_id = ?,
                 domain_id = ?,
                 difficulty = ?,
                 allow_multiple_teams = ?
             WHERE id = ?`,
            [
                String(payload.title).trim(),
                String(payload.description).trim(),
                Number(payload.category_id),
                sdgIds[0],
                resolvedDomainId,
                payload.difficulty,
                allowMultipleTeams ? 1 : 0,
                Number(id),
            ]
        );

        await syncProjectSdgTags(connection, Number(id), sdgIds);

        // Replace tech tags atomically.
        await connection.execute(
            `DELETE FROM project_tech_tags WHERE project_id = ?`,
            [Number(id)]
        );

        if (tags.length > 0) {
            const values = tags.map(() => "(?, ?)").join(", ");
            const params = tags.flatMap((tag) => [Number(id), tag]);

            await connection.execute(
                `INSERT INTO project_tech_tags (project_id, tech_name)
                 VALUES ${values}`,
                params
            );
        }

        // Keep linked student_project_ideas mirror synchronized if this project originated from a student idea.
        await connection.execute(
            `UPDATE student_project_ideas
             SET title = ?,
                 description = ?,
                 category_id = ?,
                 sdg_id = ?,
                 domain_id = ?,
                 difficulty = ?,
                 technology_stack = ?
             WHERE project_id = ? AND deleted_at IS NULL`,
            [
                String(payload.title).trim(),
                String(payload.description).trim(),
                Number(payload.category_id),
                sdgIds[0],
                resolvedDomainId,
                payload.difficulty,
                tags.join(", ").slice(0, 500),
                Number(id),
            ]
        );

        await connection.commit();
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }

    return getProjectById(id);
};

// ---------------------------------------------------------------------------
// Cross-module contracts for Person 4's allocation module
// ---------------------------------------------------------------------------

// Throws with .statusCode set; returns the project row when selectable.
export const validateSelectable = async (projectId) => {
    const project = await getProjectById(projectId);

    if (!project) {
        const error = new Error("Project not found.");
        error.statusCode = 404;
        throw error;
    }

    if (project.availability_status !== "AVAILABLE") {
        const error = new Error("Project is not currently available.");
        error.statusCode = 409;
        throw error;
    }

    return project;
};

// Availability writer. Canonical values: AVAILABLE / FACULTY_ASSIGNED / SELECTED.
// NOTE: Person 4's allocationService currently writes availability_status
// directly; whether this function should remain the sole writer is pending
// confirmation with Person 4.
export const updateAvailability = async (projectId, availabilityStatus) => {
    if (!isPositiveInt(projectId)) throw new Error("Invalid project id.");
    if (!AVAILABILITY_STATUSES.includes(availabilityStatus)) {
        throw new Error("Invalid availability_status.");
    }

    const [existing] = await db.execute(
        `SELECT id FROM project_ideas WHERE id = ? AND deleted_at IS NULL LIMIT 1`,
        [Number(projectId)]
    );

    if (existing.length === 0) {
        const error = new Error("Project not found.");
        error.statusCode = 404;
        throw error;
    }

    await db.execute(
        `UPDATE project_ideas
         SET availability_status = ?
         WHERE id = ?`,
        [availabilityStatus, Number(projectId)]
    );

    return getProjectById(projectId);
};

// Multi-team eligibility toggle (ADMIN / FACULTY via Project Ideas directory).
export const updateMultiTeamEligibility = async (projectId, allowMultipleTeams, user = null) => {
    if (!isPositiveInt(projectId)) throw new Error("Invalid project id.");
    if (typeof allowMultipleTeams !== "boolean") {
        throw new Error("allow_multiple_teams must be a boolean.");
    }

    const [existingRows] = await db.execute(
        `SELECT id, contributor_type, faculty_id
         FROM project_ideas
         WHERE id = ? AND deleted_at IS NULL
         LIMIT 1`,
        [Number(projectId)]
    );

    if (existingRows.length === 0) {
        const error = new Error("Project not found.");
        error.statusCode = 404;
        throw error;
    }

    if (user) {
        await assertCanManageProject(existingRows[0], user, { actionLabel: "update" });
    }

    await db.execute(
        `UPDATE project_ideas
         SET allow_multiple_teams = ?
         WHERE id = ?`,
        [allowMultipleTeams ? 1 : 0, Number(projectId)]
    );

    return getProjectById(projectId);
};

// Soft-delete project idea (ADMIN / FACULTY) when no active allocation references it.
export const deleteProject = async (id, user) => {
    if (!isPositiveInt(id)) throw new Error("Invalid project id.");
    if (!["ADMIN", "FACULTY"].includes(user?.role)) {
        const error = new Error("You are not allowed to delete projects.");
        error.statusCode = 403;
        throw error;
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [rows] = await connection.execute(
            `SELECT id, project_code, title, contributor_type, faculty_id, student_id
             FROM project_ideas
             WHERE id = ? AND deleted_at IS NULL
             LIMIT 1 FOR UPDATE`,
            [Number(id)]
        );
        if (rows.length === 0) {
            const error = new Error("Project not found.");
            error.statusCode = 404;
            throw error;
        }
        const project = rows[0];

        await assertCanManageProject(project, user, { actionLabel: "delete", connection });

        const [allocRows] = await connection.execute(
            `SELECT allocation_code
             FROM project_allocations
             WHERE project_id = ?
               AND status IN ('PENDING_APPROVAL', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED')
             LIMIT 1 FOR UPDATE`,
            [project.id]
        );
        if (allocRows.length > 0) {
            const error = new Error(
                `Cannot delete "${project.title}" because it has active allocation ${allocRows[0].allocation_code}.`
            );
            error.statusCode = 409;
            throw error;
        }

        await connection.execute(
            `UPDATE project_ideas
             SET deleted_at = NOW(), deleted_by_user_id = ?
             WHERE id = ?`,
            [user.id, project.id]
        );

        await connection.execute(
            `UPDATE student_project_ideas
             SET deleted_at = NOW(), deleted_by_user_id = ?
             WHERE project_id = ? AND deleted_at IS NULL`,
            [user.id, project.id]
        );

        await connection.commit();
        return {
            id: project.id,
            project_code: project.project_code,
            title: project.title,
            contributor_type: project.contributor_type,
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

// ---------------------------------------------------------------------------
// Lookup tags (Category / SDG / Domain dropdowns)
//
// Canonical lookup_tags: id, tag_type ENUM('CATEGORY','SDG','DOMAIN'),
// code, label, is_active. Only active tags are offered as options.
// ---------------------------------------------------------------------------
const LOOKUP_CACHE_TTL_MS = 60_000;
let lookupTagsCache = null;
let lookupTagsExpiresAt = 0;

export const invalidateLookupTagsCache = () => {
    lookupTagsCache = null;
    lookupTagsExpiresAt = 0;
};

export const getLookupTags = async () => {
    if (lookupTagsCache && lookupTagsExpiresAt > Date.now()) {
        return lookupTagsCache;
    }

    try {
        const [rows] = await db.execute(
            `SELECT id, tag_type, code, label
             FROM lookup_tags
             WHERE is_active = TRUE
             ORDER BY tag_type, label`
        );

        const lookups = { categories: [], sdgs: [], domains: [] };
        const map = { CATEGORY: "categories", SDG: "sdgs", DOMAIN: "domains" };

        for (const row of rows) {
            const key = map[row.tag_type];
            if (key) lookups[key].push({ id: row.id, name: row.label, code: row.code });
        }

        // SDGs display in numeric order (SDG 1 .. SDG 17) regardless of id.
        lookups.sdgs.sort(
            (a, b) =>
                (parseInt(String(a.code).replace(/\D/g, ""), 10) || 0) -
                (parseInt(String(b.code).replace(/\D/g, ""), 10) || 0)
        );

        lookupTagsCache = lookups;
        lookupTagsExpiresAt = Date.now() + LOOKUP_CACHE_TTL_MS;
        return lookups;
    } catch (error) {
        // lookup_tags may not exist yet — return empty lists instead of 500.
        console.error("getLookupTags failed:", error.message);
        return { categories: [], sdgs: [], domains: [] };
    }
};
