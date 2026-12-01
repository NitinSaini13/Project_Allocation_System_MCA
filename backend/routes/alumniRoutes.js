import express from "express";

import {
    fetchAlumni,
    createAlumni,
    editAlumni,
    removeAlumni
} from "../controllers/alumniController.js";

import {
    authenticateUser,
    authorizeRoles
} from "../middleware/authMiddleware.js";

import { doubleCsrfProtection } from "../middleware/csrfMiddleware.js";

const router = express.Router();

// View and search alumni
router.get(
    "/",
    authenticateUser,
    authorizeRoles("ADMIN"),
    fetchAlumni
);

// Add new alumni
router.post(
    "/",
    authenticateUser,
    authorizeRoles("ADMIN"),
    doubleCsrfProtection,
    createAlumni
);

// Edit alumni
router.put(
    "/:id",
    authenticateUser,
    authorizeRoles("ADMIN"),
    doubleCsrfProtection,
    editAlumni
);

// Delete alumni
router.delete(
    "/:id",
    authenticateUser,
    authorizeRoles("ADMIN"),
    doubleCsrfProtection,
    removeAlumni
);

export default router;