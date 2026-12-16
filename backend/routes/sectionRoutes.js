import express from "express";
import {
    assignSectionFaculty,
    createAdminCourse,
    createAdminSection,
    fetchAdminSectionsOverview,
    fetchFacultyWorkspace,
    fetchKnownSectionsList,
    fetchMyCourses,
    fetchMyPortalRules,
    modifySectionTeamMember,
    removeAdminCourse,
    removeAdminSection,
    saveFacultyEvaluationPreferences,
    saveSectionRules,
    saveTeamSizeLimit,
    unassignSectionFaculty,
    updateAdminCourse
} from "../controllers/sectionController.js";
import { authenticateUser, authorizeRoles } from "../middleware/authMiddleware.js";
import { doubleCsrfProtection } from "../middleware/csrfMiddleware.js";

const router = express.Router();

router.use(authenticateUser);

// Current user's effective portal rules (allocationMode, maxTeamSize, evaluationMode) & courses
router.get("/my-rules", fetchMyPortalRules);
router.get("/list", fetchKnownSectionsList);
router.get("/courses/my", fetchMyCourses);

// Admin section & course management
router.get("/admin", authorizeRoles("ADMIN"), fetchAdminSectionsOverview);
router.post("/admin/sections", authorizeRoles("ADMIN"), doubleCsrfProtection, createAdminSection);
router.delete("/admin/sections/:section", authorizeRoles("ADMIN"), doubleCsrfProtection, removeAdminSection);
router.post("/admin/assign", authorizeRoles("ADMIN"), doubleCsrfProtection, assignSectionFaculty);
router.delete("/admin/assign", authorizeRoles("ADMIN"), doubleCsrfProtection, unassignSectionFaculty);
router.put("/admin/:section/rules", authorizeRoles("ADMIN"), doubleCsrfProtection, saveSectionRules);
router.post("/admin/courses", authorizeRoles("ADMIN"), doubleCsrfProtection, createAdminCourse);
router.put("/admin/courses/:courseId", authorizeRoles("ADMIN"), doubleCsrfProtection, updateAdminCourse);
router.delete("/admin/courses/:courseId", authorizeRoles("ADMIN"), doubleCsrfProtection, removeAdminCourse);

// Faculty (and Admin) section workspace & rules & team size control
router.get("/faculty", authorizeRoles("FACULTY", "ADMIN"), fetchFacultyWorkspace);
router.put(
    "/faculty/evaluation-settings",
    authorizeRoles("FACULTY", "ADMIN"),
    doubleCsrfProtection,
    saveFacultyEvaluationPreferences
);
router.put(
    "/faculty/:section/rules",
    authorizeRoles("FACULTY", "ADMIN"),
    doubleCsrfProtection,
    saveSectionRules
);
router.patch(
    "/faculty/teams/:teamId/size",
    authorizeRoles("FACULTY", "ADMIN"),
    doubleCsrfProtection,
    saveTeamSizeLimit
);
router.post(
    "/faculty/teams/:teamId/members",
    authorizeRoles("FACULTY", "ADMIN"),
    doubleCsrfProtection,
    modifySectionTeamMember
);

export default router;
