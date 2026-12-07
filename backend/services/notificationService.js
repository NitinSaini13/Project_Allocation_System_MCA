import { db } from "../config/db.js";

/**
 * Create a single in-portal notification for a user.
 * Accepts an optional DB connection for transactional callers.
 */
export const createNotification = async (
    recipientUserId,
    title,
    message,
    conn = db
) => {
    const [result] = await conn.execute(
        `INSERT INTO notifications (recipient_user_id, title, message)
         VALUES (?, ?, ?)`,
        [recipientUserId, String(title).slice(0, 160), String(message).slice(0, 500)]
    );

    return {
        id: result.insertId,
        recipient_user_id: recipientUserId,
        title,
        message,
        is_read: false
    };
};

/**
 * Batch-create notifications for multiple recipient user IDs.
 */
export const createBulkNotifications = async (
    recipientUserIds,
    title,
    message,
    conn = db
) => {
    const uniqueIds = [...new Set(
        (recipientUserIds || [])
            .map((id) => Number(id))
            .filter((id) => Number.isInteger(id) && id > 0)
    )];

    if (uniqueIds.length === 0) {
        return { insertedCount: 0 };
    }

    const safeTitle = String(title).slice(0, 160);
    const safeMessage = String(message).slice(0, 500);

    const placeholders = uniqueIds.map(() => "(?, ?, ?)").join(", ");
    const values = [];
    for (const userId of uniqueIds) {
        values.push(userId, safeTitle, safeMessage);
    }

    const [result] = await conn.execute(
        `INSERT INTO notifications (recipient_user_id, title, message)
         VALUES ${placeholders}`,
        values
    );

    return { insertedCount: result.affectedRows || uniqueIds.length };
};

/**
 * Fetch notifications and unread count for the authenticated user.
 */
export const getUserNotifications = async (
    userId,
    { unreadOnly = false, limit = 25, offset = 0 } = {}
) => {
    const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 25, 1), 100);
    const safeOffset = Math.max(parseInt(offset, 10) || 0, 0);

    const whereClause = unreadOnly
        ? "WHERE recipient_user_id = ? AND is_read = FALSE"
        : "WHERE recipient_user_id = ?";

    const [[rows], [countRows]] = await Promise.all([
        db.execute(
            `SELECT id, recipient_user_id, title, message, is_read, created_at
             FROM notifications
             ${whereClause}
             ORDER BY created_at DESC, id DESC
             LIMIT ${safeLimit} OFFSET ${safeOffset}`,
            [userId]
        ),
        db.execute(
            `SELECT
                COUNT(*) AS totalCount,
                SUM(CASE WHEN is_read = FALSE THEN 1 ELSE 0 END) AS unreadCount
             FROM notifications
             WHERE recipient_user_id = ?`,
            [userId]
        )
    ]);

    return {
        notifications: rows.map((row) => ({
            ...row,
            is_read: Boolean(row.is_read)
        })),
        totalCount: Number(countRows[0]?.totalCount || 0),
        unreadCount: Number(countRows[0]?.unreadCount || 0)
    };
};

/**
 * Mark a single notification as read (scoped to recipient).
 */
export const markNotificationRead = async (notificationId, userId) => {
    const [result] = await db.execute(
        `UPDATE notifications
         SET is_read = TRUE
         WHERE id = ? AND recipient_user_id = ?`,
        [notificationId, userId]
    );

    return { updated: result.affectedRows > 0 };
};

/**
 * Mark all notifications as read for a user.
 */
export const markAllNotificationsRead = async (userId) => {
    const [result] = await db.execute(
        `UPDATE notifications
         SET is_read = TRUE
         WHERE recipient_user_id = ? AND is_read = FALSE`,
        [userId]
    );

    return { updatedCount: result.affectedRows || 0 };
};

/**
 * Delete a notification (scoped to recipient).
 */
export const deleteNotification = async (notificationId, userId) => {
    const [result] = await db.execute(
        `DELETE FROM notifications
         WHERE id = ? AND recipient_user_id = ?`,
        [notificationId, userId]
    );

    return { deleted: result.affectedRows > 0 };
};

/**
 * Broadcast an announcement notification to a target audience (Admin only).
 * targetRole: 'ALL' | 'STUDENT' | 'FACULTY' | 'ADMIN'
 */
export const broadcastNotification = async ({
    targetRole = "ALL",
    batch = "",
    title,
    message
}) => {
    const allowedTargets = ["ALL", "STUDENT", "FACULTY", "ADMIN"];
    const normalizedRole = String(targetRole).toUpperCase();

    if (!allowedTargets.includes(normalizedRole)) {
        const error = new Error("Invalid target role for broadcast.");
        error.statusCode = 400;
        throw error;
    }

    let query = `
        SELECT DISTINCT u.id
        FROM users u
        LEFT JOIN student_profiles sp ON sp.user_id = u.id
        WHERE u.account_status = 'ACTIVE'
    `;
    const params = [];

    if (normalizedRole !== "ALL") {
        query += " AND u.role = ?";
        params.push(normalizedRole);
    }

    if (batch && String(batch).trim()) {
        query += " AND sp.batch = ?";
        params.push(String(batch).trim());
    }

    const [recipients] = await db.execute(query, params);
    const recipientIds = recipients.map((r) => r.id);

    const { insertedCount } = await createBulkNotifications(
        recipientIds,
        title,
        message
    );

    return {
        recipientCount: insertedCount,
        targetRole: normalizedRole,
        batch: batch ? String(batch).trim() : null
    };
};

