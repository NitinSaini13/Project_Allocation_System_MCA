import express from "express";
import {
    addAdminLookupTag,
    fetchSystemSettings,
    getAdminActivityLogs,
    getAdminLookupTags,
    saveSystemSettings,
    toggleAdminLookupTag
} from "../controllers/adminController.js";
import {
    authenticateUser,
    authorizeRoles
} from "../middleware/authMiddleware.js";
import { doubleCsrfProtection } from "../middleware/csrfMiddleware.js";

const router = express.Router();

// All authenticated roles can read system settings (coordinator, deadline, rules)
router.get("/settings", authenticateUser, fetchSystemSettings);

// Admin only: update system settings
router.put(
    "/settings",
    authenticateUser,
    authorizeRoles("ADMIN"),
    doubleCsrfProtection,
    saveSystemSettings
);

// Admin only: lookup tags CRUD
router.get(
    "/lookup-tags",
    authenticateUser,
    authorizeRoles("ADMIN"),
    getAdminLookupTags
);

router.post(
    "/lookup-tags",
    authenticateUser,
    authorizeRoles("ADMIN"),
    doubleCsrfProtection,
    addAdminLookupTag
);

router.patch(
    "/lookup-tags/:id",
    authenticateUser,
    authorizeRoles("ADMIN"),
    doubleCsrfProtection,
    toggleAdminLookupTag
);

// Admin only: immutable audit activity logs
router.get(
    "/logs",
    authenticateUser,
    authorizeRoles("ADMIN"),
    getAdminActivityLogs
);

export default router;

