import { db } from "../config/db.js";

const resolveActorSnapshot = async ({ actor = null, actorUserId = null, actorName = "", actorEmail = null, actorRole = "" }) => {
    const resolvedId = actor?.id ?? actorUserId ?? null;
    let name = actor?.name || actorName || "";
    let email = actor?.email || actorEmail || null;
    let role = actor?.role || actorRole || "";

    if (resolvedId && (!name || !email || !role)) {
        try {
            const [[row]] = await db.execute(
                `SELECT id, name, email, role FROM users WHERE id = ? LIMIT 1`,
                [Number(resolvedId)]
            );
            if (row) {
                name = name || row.name;
                email = email || row.email;
                role = role || row.role;
            }
        } catch {
            // Best-effort lookup; fall back to provided values.
        }
    }

    return {
        actorUserId: resolvedId ? Number(resolvedId) : null,
        actorName: String(name || "System").slice(0, 120),
        actorEmail: email ? String(email).slice(0, 160) : null,
        actorRole: String(role || "SYSTEM").trim().toUpperCase().slice(0, 32)
    };
};

/**
 * Persists an immutable audit trail entry. Never throws to avoid blocking primary operations.
 */
export const recordActivityLog = async ({
    actor = null,
    actorUserId = null,
    actorName = "",
    actorEmail = null,
    actorRole = "",
    action,
    module,
    entityType = null,
    entityId = null,
    entityLabel = null,
    description,
    metadata = null
}) => {
    try {
        if (!action || !module || !description) return;
        const resolved = await resolveActorSnapshot({
            actor,
            actorUserId,
            actorName,
            actorEmail,
            actorRole
        });

        await db.execute(
            `INSERT INTO activity_logs (
                actor_user_id, actor_name, actor_email, actor_role,
                action, module, entity_type, entity_id, entity_label, description, metadata
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                resolved.actorUserId,
                resolved.actorName,
                resolved.actorEmail,
                resolved.actorRole,
                String(action).trim().toUpperCase().slice(0, 64),
                String(module).trim().toUpperCase().slice(0, 48),
                entityType ? String(entityType).trim().toUpperCase().slice(0, 48) : null,
                entityId !== null && entityId !== undefined ? String(entityId).slice(0, 64) : null,
                entityLabel ? String(entityLabel).slice(0, 200) : null,
                String(description).trim(),
                metadata ? JSON.stringify(metadata) : null
            ]
        );
    } catch (error) {
        console.error("recordActivityLog failed:", error.message);
    }
};

/**
 * Admin-only: Fetches paginated activity logs with optional filters.
 */
export const listActivityLogs = async ({
    page = 1,
    limit = 25,
    search = "",
    module = "",
    action = "",
    actorRole = ""
} = {}) => {
    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 25));
    const offset = (safePage - 1) * safeLimit;

    const where = [];
    const params = [];

    if (module && String(module).trim()) {
        where.push("al.module = ?");
        params.push(String(module).trim().toUpperCase());
    }
    if (action && String(action).trim()) {
        where.push("al.action = ?");
        params.push(String(action).trim().toUpperCase());
    }
    if (actorRole && String(actorRole).trim()) {
        where.push("al.actor_role = ?");
        params.push(String(actorRole).trim().toUpperCase());
    }
    if (search && String(search).trim()) {
        const like = `%${String(search).trim()}%`;
        where.push(
            `(al.actor_name LIKE ? OR al.actor_email LIKE ? OR al.entity_label LIKE ? OR al.description LIKE ? OR al.action LIKE ?)`
        );
        params.push(like, like, like, like, like);
    }

    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const [[countRows], [rows], [moduleRows], [actionRows], [roleRows]] = await Promise.all([
        db.execute(
            `SELECT COUNT(*) AS total FROM activity_logs al ${whereSql}`,
            params
        ),
        db.execute(
            `SELECT al.id,
                    al.actor_user_id AS actorUserId,
                    al.actor_name AS actorName,
                    al.actor_email AS actorEmail,
                    al.actor_role AS actorRole,
                    al.action,
                    al.module,
                    al.entity_type AS entityType,
                    al.entity_id AS entityId,
                    al.entity_label AS entityLabel,
                    al.description,
                    al.metadata,
                    al.created_at AS createdAt
             FROM activity_logs al
             ${whereSql}
             ORDER BY al.created_at DESC, al.id DESC
             LIMIT ${safeLimit} OFFSET ${offset}`,
            params
        ),
        db.execute(`SELECT DISTINCT module FROM activity_logs ORDER BY module ASC`),
        db.execute(`SELECT DISTINCT action FROM activity_logs ORDER BY action ASC`),
        db.execute(`SELECT DISTINCT actor_role AS actorRole FROM activity_logs ORDER BY actor_role ASC`)
    ]);

    const total = Number(countRows[0]?.total || 0);
    const logs = rows.map((row) => {
        let parsedMeta = null;
        if (row.metadata) {
            try {
                parsedMeta = typeof row.metadata === "string" ? JSON.parse(row.metadata) : row.metadata;
            } catch {
                parsedMeta = null;
            }
        }
        return { ...row, metadata: parsedMeta };
    });

    return {
        logs,
        pagination: {
            page: safePage,
            limit: safeLimit,
            total,
            totalPages: Math.max(1, Math.ceil(total / safeLimit))
        },
        availableFilters: {
            modules: moduleRows.map((r) => r.module),
            actions: actionRows.map((r) => r.action),
            roles: roleRows.map((r) => r.actorRole)
        }
    };
};
