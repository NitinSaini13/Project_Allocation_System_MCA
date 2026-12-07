import {
    broadcastNotification,
    deleteNotification,
    getUserNotifications,
    markAllNotificationsRead,
    markNotificationRead
} from "../services/notificationService.js";

export const listMyNotifications = async (req, res) => {
    try {
        const { unreadOnly, limit, offset } = req.query;

        const data = await getUserNotifications(req.user.id, {
            unreadOnly: unreadOnly === "true",
            limit,
            offset
        });

        return res.status(200).json({
            success: true,
            ...data
        });
    } catch (error) {
        console.error("listMyNotifications error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to load notifications."
        });
    }
};

export const readNotification = async (req, res) => {
    try {
        const notificationId = Number(req.params.id);
        if (!Number.isInteger(notificationId) || notificationId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification ID."
            });
        }

        const result = await markNotificationRead(notificationId, req.user.id);
        if (!result.updated) {
            return res.status(404).json({
                success: false,
                message: "Notification not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Notification marked as read."
        });
    } catch (error) {
        console.error("readNotification error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to update notification."
        });
    }
};

export const readAllNotifications = async (req, res) => {
    try {
        const result = await markAllNotificationsRead(req.user.id);
        return res.status(200).json({
            success: true,
            message: "All notifications marked as read.",
            ...result
        });
    } catch (error) {
        console.error("readAllNotifications error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to mark notifications as read."
        });
    }
};

export const removeNotification = async (req, res) => {
    try {
        const notificationId = Number(req.params.id);
        if (!Number.isInteger(notificationId) || notificationId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification ID."
            });
        }

        const result = await deleteNotification(notificationId, req.user.id);
        if (!result.deleted) {
            return res.status(404).json({
                success: false,
                message: "Notification not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Notification deleted."
        });
    } catch (error) {
        console.error("removeNotification error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to delete notification."
        });
    }
};

export const sendBroadcastNotification = async (req, res) => {
    try {
        const { targetRole, batch, title, message } = req.body;

        if (!title || !String(title).trim() || !message || !String(message).trim()) {
            return res.status(400).json({
                success: false,
                message: "Title and message are required."
            });
        }

        const result = await broadcastNotification({
            targetRole: targetRole || "ALL",
            batch: batch || "",
            title: String(title).trim(),
            message: String(message).trim()
        });

        return res.status(201).json({
            success: true,
            message: `Notification sent to ${result.recipientCount} recipient(s).`,
            ...result
        });
    } catch (error) {
        console.error("sendBroadcastNotification error:", error.message);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to broadcast notification."
        });
    }
};

