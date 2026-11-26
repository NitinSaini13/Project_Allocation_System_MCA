
import express from "express";

import {
    createInternalUser,
    importStudents,
    importFaculty
} from "../controllers/userController.js";

import {
    authenticateUser,
    authorizeRoles
} from "../middleware/authMiddleware.js";

import { doubleCsrfProtection } from "../middleware/csrfMiddleware.js";
import { uploadExcel } from "../middleware/uploadMiddleware.js";

const router = express.Router();

// Individual account creation.
router.post(
    "/",
    authenticateUser,
    authorizeRoles("ADMIN"),
    doubleCsrfProtection,
    createInternalUser
);

// Bulk Student import.
router.post(
    "/import/students",
    authenticateUser,
    authorizeRoles("ADMIN"),
    doubleCsrfProtection,
    uploadExcel.single("file"),
    importStudents
);

// Bulk Faculty import.
router.post(
    "/import/faculty",
    authenticateUser,
    authorizeRoles("ADMIN"),
    doubleCsrfProtection,
    uploadExcel.single("file"),
    importFaculty
);

export default router;
