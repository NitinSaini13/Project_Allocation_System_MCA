import express from "express";

import {
    assignAllocationFaculty,
    assignProjectByFaculty,
    bulkManageAllocationsAction,
    bulkUpdateMilestones,
    deleteAllocation,
    exportAllocations,
    fetchAllocationDetail,
    fetchAssignmentOptions,
    fetchMyProject,
    listAllocations,
    reviewPendingAllocation,
    selectProjectByStudent,
    updateAllocationMilestone
} from "../controllers/allocationController.js";

import {
    authenticateUser,
    authorizeRoles
} from "../middleware/authMiddleware.js";
import { doubleCsrfProtection } from "../middleware/csrfMiddleware.js";

const router = express.Router();

// Options for Faculty 2-Step Assignment Wizard
router.get(
    "/options",
    authenticateUser,
    authorizeRoles("FACULTY", "ADMIN"),
    fetchAssignmentOptions
);

// Student active project & 7-stage milestone tracker
router.get(
    "/my-project",
    authenticateUser,
    authorizeRoles("STUDENT"),
    fetchMyProject
);

// Export allocation ledger to XLSX
router.get(
    "/export",
    authenticateUser,
    authorizeRoles("ADMIN", "FACULTY"),
    exportAllocations
);

// Auditable allocation ledger (Admin = all, Faculty = supervised history)
router.get(
    "/",
    authenticateUser,
    authorizeRoles("ADMIN", "FACULTY"),
    listAllocations
);

// Single allocation detail (with 5 milestones & members)
router.get(
    "/:id",
    authenticateUser,
    authorizeRoles("ADMIN", "FACULTY", "STUDENT"),
    fetchAllocationDetail
);

// Faculty multi-target project assignment
router.post(
    "/faculty-assign",
    authenticateUser,
    authorizeRoles("FACULTY", "ADMIN"),
    doubleCsrfProtection,
    assignProjectByFaculty
);

// Student self-selection (with SELECT ... FOR UPDATE row locking)
router.post(
    "/student-select",
    authenticateUser,
    authorizeRoles("STUDENT"),
    doubleCsrfProtection,
    selectProjectByStudent
);

// Bulk approve or delete multiple allocations
router.post(
    "/bulk-action",
    authenticateUser,
    authorizeRoles("FACULTY", "ADMIN"),
    doubleCsrfProtection,
    bulkManageAllocationsAction
);

// Approve or reject pending student self-selection
router.patch(
    "/:id/decision",
    authenticateUser,
    authorizeRoles("FACULTY", "ADMIN"),
    doubleCsrfProtection,
    reviewPendingAllocation
);

// Delete an allocation record (Faculty/Admin)
router.delete(
    "/:id",
    authenticateUser,
    authorizeRoles("FACULTY", "ADMIN"),
    doubleCsrfProtection,
    deleteAllocation
);

// Bulk update milestone stages + full-team marks/grades
router.patch(
    "/:id/milestones",
    authenticateUser,
    authorizeRoles("FACULTY", "ADMIN"),
    doubleCsrfProtection,
    bulkUpdateMilestones
);

// Update one of the 7 milestone stages (1..7)
router.patch(
    "/:id/milestones/:stage",
    authenticateUser,
    authorizeRoles("FACULTY", "ADMIN"),
    doubleCsrfProtection,
    updateAllocationMilestone
);

// Assign or change faculty mentor on an allocation
router.patch(
    "/:id/faculty",
    authenticateUser,
    authorizeRoles("ADMIN", "FACULTY"),
    doubleCsrfProtection,
    assignAllocationFaculty
);

export default router;
