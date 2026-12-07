import express from "express";
import {
    downloadDepartmentReport,
    fetchAdminAnalytics,
    fetchFacultyAnalytics
} from "../controllers/analyticsController.js";
import {
    authenticateUser,
    authorizeRoles
} from "../middleware/authMiddleware.js";

const router = express.Router();

// Admin department-wide analytics
router.get(
    "/admin",
    authenticateUser,
    authorizeRoles("ADMIN"),
    fetchAdminAnalytics
);

// Faculty supervision analytics
router.get(
    "/faculty",
    authenticateUser,
    authorizeRoles("FACULTY", "ADMIN"),
    fetchFacultyAnalytics
);

// Export multi-sheet Excel report
router.get(
    "/export",
    authenticateUser,
    authorizeRoles("ADMIN", "FACULTY"),
    downloadDepartmentReport
);

export default router;

