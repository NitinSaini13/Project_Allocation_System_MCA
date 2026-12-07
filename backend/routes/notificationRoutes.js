import express from "express";
import {
    listMyNotifications,
    readAllNotifications,
    readNotification,
    removeNotification,
    sendBroadcastNotification
} from "../controllers/notificationController.js";
import {
    authenticateUser,
    authorizeRoles
} from "../middleware/authMiddleware.js";
import { doubleCsrfProtection } from "../middleware/csrfMiddleware.js";

const router = express.Router();

// Get authenticated user's notifications
router.get("/", authenticateUser, listMyNotifications);

// Mark all notifications as read
router.patch(
    "/read-all",
    authenticateUser,
    doubleCsrfProtection,
    readAllNotifications
);

// Mark a single notification as read
router.patch(
    "/:id/read",
    authenticateUser,
    doubleCsrfProtection,
    readNotification
);

// Delete a notification
router.delete(
    "/:id",
    authenticateUser,
    doubleCsrfProtection,
    removeNotification
);

// Admin broadcast announcement
router.post(
    "/broadcast",
    authenticateUser,
    authorizeRoles("ADMIN"),
    doubleCsrfProtection,
    sendBroadcastNotification
);

export default router;

