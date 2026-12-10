import { db } from "../config/db.js";
import { createNotification } from "./notificationService.js";

export class StudentIdeaError extends Error {
    constructor(message, statusCode = 400) {
        super(message);
        this.name = "StudentIdeaError";
        this.statusCode = statusCode;
    }
}

const normalizeTechStack = (rawStack) => {
    const items = Array.isArray(rawStack)
        ? rawStack
        : String(rawStack || "")
              .split(",")
              .map((part) => part.trim());

    const seen = new Set();
    const cleaned = [];
    for (const item of items) {
        const value = String(item || "").trim().slice(0, 50);
        if (!value) continue;
        const key = value.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        cleaned.push(value);
        if (cleaned.length >= 15) break;
    }
    return cleaned;
};

const validateIdeaPayload = (payload = {}) => {
    const title = String(payload.title || "").trim();
    const description = String(payload.description || "").trim();
    const problemStatement = String(payload.problemStatement ?? payload.problem_statement ?? "").trim();
    const proposedSolution = String(payload.proposedSolution ?? payload.proposed_solution ?? "").trim();
    const expectedOutcome = String(payload.expectedOutcome ?? payload.expected_outcome ?? "").trim();
    const techList = normalizeTechStack(payload.technologyStack ?? payload.technology_stack);

    if (title.length < 3 || title.length > 200) {
        throw new StudentIdeaError("Project Title must be between 3 and 200 characters.", 400);
    }
    if (!description || description.length < 10) {
        throw new StudentIdeaError("Project Description must be at least 10 characters.", 400);
    }
    if (!problemStatement || problemStatement.length < 10) {
        throw new StudentIdeaError("Problem Statement must be at least 10 characters.", 400);
    }
    if (!proposedSolution || proposedSolution.length < 10) {
        throw new StudentIdeaError("Proposed Solution must be at least 10 characters.", 400);
    }
    if (techList.length === 0) {
        throw new StudentIdeaError("Please provide at least one technology in Technology Stack.", 400);
    }
    if (!expectedOutcome || expectedOutcome.length < 5) {
        throw new StudentIdeaError("Expected Outcome is required.", 400);
    }

    const techString = techList.join(", ").slice(0, 500);

    return {
        title,
        description,
        problemStatement,
        proposedSolution,
        techList,
        techString,
        expectedOutcome
    };
};

const shapeIdeaRow = (row) => ({
    id: row.id,
    ideaCode: row.ideaCode,
    projectId: row.projectId || null,
    studentId: row.studentId,
    studentName: row.studentName,
    studentCollegeId: row.studentCollegeId,
    studentEmail: row.studentEmail,
    studentBatch: row.studentBatch,
    teamName: row.teamName || null,
    title: row.title,
    description: row.description,
    problemStatement: row.problemStatement,
    proposedSolution: row.proposedSolution,
    technologyStack: normalizeTechStack(row.technologyStack),
    technologyStackText: row.technologyStack,
    expectedOutcome: row.expectedOutcome,
    submittedAt: row.createdAt,
    updatedAt: row.updatedAt
});

const generateIdeaCode = async (connection) => {
    const year = new Date().getFullYear();
    const prefix = `SPI-${year}-`;
    const [[spiRows], [piRows]] = await Promise.all([
        connection.execute(
            `SELECT idea_code AS code FROM student_project_ideas WHERE idea_code LIKE ? ORDER BY id DESC LIMIT 10`,
            [`${prefix}%`]
        ),
        connection.execute(
            `SELECT project_code AS code FROM project_ideas WHERE project_code LIKE ? ORDER BY id DESC LIMIT 10`,
            [`${prefix}%`]
        )
    ]);

    let maxNum = 0;
    for (const row of [...spiRows, ...piRows]) {
        const parsed = Number.parseInt(String(row.code).slice(prefix.length), 10);
        if (!Number.isNaN(parsed) && parsed > maxNum) {
            maxNum = parsed;
        }
    }

    return `${prefix}${String(maxNum + 1).padStart(4, "0")}`;
};

const BASE_SELECT = `
    SELECT
        spi.id,
        spi.idea_code AS ideaCode,
        spi.project_id AS projectId,
        spi.student_id AS studentId,
        u.name AS studentName,
        u.college_id AS studentCollegeId,
        u.email AS studentEmail,
        sp.batch AS studentBatch,
        t.team_name AS teamName,
        spi.title,
        spi.description,
        spi.problem_statement AS problemStatement,
        spi.proposed_solution AS proposedSolution,
        spi.technology_stack AS technologyStack,
        spi.expected_outcome AS expectedOutcome,
        spi.created_at AS createdAt,
        spi.updated_at AS updatedAt
    FROM student_project_ideas spi
    INNER JOIN users u ON u.id = spi.student_id
    LEFT JOIN student_profiles sp ON sp.user_id = u.id
    LEFT JOIN team_members tm ON tm.student_id = u.id
    LEFT JOIN teams t ON t.id = tm.team_id
`;

export const listStudentIdeas = async ({ actorUser, search = "", batch = "" }) => {
    const where = ["spi.deleted_at IS NULL"];
    const params = [];

    if (actorUser.role === "STUDENT") {
        where.push("spi.student_id = ?");
        params.push(actorUser.id);
    } else if (batch && String(batch).trim()) {
        where.push("sp.batch = ?");
        params.push(String(batch).trim());
    }

    const cleanSearch = String(search || "").trim();
    if (cleanSearch) {
        const like = `%${cleanSearch}%`;
        where.push(
            `(spi.title LIKE ? OR spi.idea_code LIKE ? OR spi.technology_stack LIKE ? OR u.name LIKE ? OR u.college_id LIKE ?)`
        );
        params.push(like, like, like, like, like);
    }

    const [rows] = await db.execute(
        `${BASE_SELECT}
         WHERE ${where.join(" AND ")}
         ORDER BY spi.created_at DESC, spi.id DESC`,
        params
    );

    return rows.map(shapeIdeaRow);
};

export const getStudentIdeaById = async ({ ideaId, actorUser }) => {
    const [rows] = await db.execute(
        `${BASE_SELECT}
         WHERE spi.id = ? AND spi.deleted_at IS NULL
         LIMIT 1`,
        [Number(ideaId)]
    );

    if (!rows.length) {
        throw new StudentIdeaError("Project idea not found.", 404);
    }

    const idea = shapeIdeaRow(rows[0]);
    if (actorUser.role === "STUDENT" && Number(idea.studentId) !== Number(actorUser.id)) {
        throw new StudentIdeaError("You can only view your own submitted project ideas.", 403);
    }

    return idea;
};

export const createStudentIdea = async ({ studentUserId, payload }) => {
    const clean = validateIdeaPayload(payload);

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [dupRows] = await connection.execute(
            `SELECT id, title
             FROM student_project_ideas
             WHERE student_id = ?
               AND deleted_at IS NULL
               AND LOWER(TRIM(title)) = LOWER(?)
             LIMIT 1 FOR UPDATE`,
            [studentUserId, clean.title]
        );
        if (dupRows.length) {
            throw new StudentIdeaError(
                `You already submitted an active idea titled "${dupRows[0].title}". Edit it instead of submitting a duplicate.`,
                409
            );
        }

        const [exactAcrossRows] = await connection.execute(
            `SELECT id
             FROM student_project_ideas
             WHERE deleted_at IS NULL
               AND LOWER(TRIM(title)) = LOWER(?)
               AND LOWER(TRIM(problem_statement)) = LOWER(?)
             LIMIT 1 FOR UPDATE`,
            [clean.title, clean.problemStatement]
        );
        if (exactAcrossRows.length) {
            throw new StudentIdeaError(
                "An active submission with the same project title and problem statement already exists.",
                409
            );
        }

        const ideaCode = await generateIdeaCode(connection);

        const [projectInsert] = await connection.execute(
            `INSERT INTO project_ideas
                (project_code, title, description, problem_statement, proposed_solution, expected_outcome,
                 contributor_type, student_id, difficulty, approval_status, availability_status, allow_multiple_teams)
             VALUES (?, ?, ?, ?, ?, ?, 'STUDENT', ?, 'INTERMEDIATE', 'APPROVED', 'AVAILABLE', FALSE)`,
            [
                ideaCode,
                clean.title,
                clean.description,
                clean.problemStatement,
                clean.proposedSolution,
                clean.expectedOutcome,
                studentUserId
            ]
        );
        const linkedProjectId = projectInsert.insertId;

        if (clean.techList.length > 0) {
            const tagValues = clean.techList.map(() => "(?, ?)").join(", ");
            const tagParams = clean.techList.flatMap((tag) => [linkedProjectId, tag]);
            await connection.execute(
                `INSERT INTO project_tech_tags (project_id, tech_name) VALUES ${tagValues}`,
                tagParams
            );
        }

        const [result] = await connection.execute(
            `INSERT INTO student_project_ideas
                (idea_code, student_id, project_id, title, description, problem_statement, proposed_solution, technology_stack, expected_outcome)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                ideaCode,
                studentUserId,
                linkedProjectId,
                clean.title,
                clean.description,
                clean.problemStatement,
                clean.proposedSolution,
                clean.techString,
                clean.expectedOutcome
            ]
        );

        await connection.commit();
        return getStudentIdeaById({
            ideaId: result.insertId,
            actorUser: { id: studentUserId, role: "STUDENT" }
        });
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

export const updateStudentIdea = async ({ ideaId, studentUserId, payload }) => {
    const clean = validateIdeaPayload(payload);

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [rows] = await connection.execute(
            `SELECT id, student_id, project_id
             FROM student_project_ideas
             WHERE id = ? AND deleted_at IS NULL
             LIMIT 1 FOR UPDATE`,
            [Number(ideaId)]
        );
        if (!rows.length) {
            throw new StudentIdeaError("Submitted project idea not found.", 404);
        }
        if (Number(rows[0].student_id) !== Number(studentUserId)) {
            throw new StudentIdeaError("You can only update your own submitted project ideas.", 403);
        }

        const [dupRows] = await connection.execute(
            `SELECT id, title
             FROM student_project_ideas
             WHERE student_id = ?
               AND id <> ?
               AND deleted_at IS NULL
               AND LOWER(TRIM(title)) = LOWER(?)
             LIMIT 1 FOR UPDATE`,
            [studentUserId, Number(ideaId), clean.title]
        );
        if (dupRows.length) {
            throw new StudentIdeaError(
                `Another active submission already uses the title "${dupRows[0].title}".`,
                409
            );
        }

        await connection.execute(
            `UPDATE student_project_ideas
             SET title = ?,
                 description = ?,
                 problem_statement = ?,
                 proposed_solution = ?,
                 technology_stack = ?,
                 expected_outcome = ?
             WHERE id = ?`,
            [
                clean.title,
                clean.description,
                clean.problemStatement,
                clean.proposedSolution,
                clean.techString,
                clean.expectedOutcome,
                Number(ideaId)
            ]
        );

        const linkedProjectId = rows[0].project_id;
        if (linkedProjectId) {
            await connection.execute(
                `UPDATE project_ideas
                 SET title = ?,
                     description = ?,
                     problem_statement = ?,
                     proposed_solution = ?,
                     expected_outcome = ?
                 WHERE id = ? AND deleted_at IS NULL`,
                [
                    clean.title,
                    clean.description,
                    clean.problemStatement,
                    clean.proposedSolution,
                    clean.expectedOutcome,
                    linkedProjectId
                ]
            );
            await connection.execute(`DELETE FROM project_tech_tags WHERE project_id = ?`, [linkedProjectId]);
            if (clean.techList.length > 0) {
                const tagValues = clean.techList.map(() => "(?, ?)").join(", ");
                const tagParams = clean.techList.flatMap((tag) => [linkedProjectId, tag]);
                await connection.execute(
                    `INSERT INTO project_tech_tags (project_id, tech_name) VALUES ${tagValues}`,
                    tagParams
                );
            }
        }

        await connection.commit();
        return getStudentIdeaById({
            ideaId: Number(ideaId),
            actorUser: { id: studentUserId, role: "STUDENT" }
        });
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

export const deleteStudentIdea = async ({ ideaId, actorUser }) => {
    if (!["FACULTY", "ADMIN"].includes(actorUser?.role)) {
        throw new StudentIdeaError(
            "Only Faculty or Admin can remove a submitted student project idea.",
            403
        );
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [rows] = await connection.execute(
            `SELECT id, idea_code, student_id, title, project_id
             FROM student_project_ideas
             WHERE id = ? AND deleted_at IS NULL
             LIMIT 1 FOR UPDATE`,
            [Number(ideaId)]
        );
        if (!rows.length) {
            throw new StudentIdeaError("Submitted project idea not found.", 404);
        }

        const idea = rows[0];
        await connection.execute(
            `UPDATE student_project_ideas
             SET deleted_at = NOW(), deleted_by_user_id = ?
             WHERE id = ?`,
            [actorUser.id, idea.id]
        );

        if (idea.project_id) {
            await connection.execute(
                `UPDATE project_ideas
                 SET deleted_at = NOW(), deleted_by_user_id = ?
                 WHERE id = ?`,
                [actorUser.id, idea.project_id]
            );
        }

        await createNotification(
            idea.student_id,
            "Submitted Project Idea Removed",
            `Your submitted idea "${idea.title}" (${idea.idea_code}) was removed from active ideas by ${actorUser.name || actorUser.role}.`,
            connection
        );

        await connection.commit();
        return {
            id: idea.id,
            ideaCode: idea.idea_code,
            title: idea.title
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};
