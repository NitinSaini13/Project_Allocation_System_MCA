import express from "express";

import {
    fetchAlumni,
    createAlumni,
    editAlumni,
    removeAlumni,
    sendAlumniInvitation,
    verifyAlumniInvitation,
    getAlumniProjectLookups,
    submitAlumniProjectIdea
} from "../controllers/alumniController.js";

import {
    authenticateUser,
    authorizeRoles
} from "../middleware/authMiddleware.js";

import { doubleCsrfProtection } from "../middleware/csrfMiddleware.js";

const router = express.Router();

// PUBLIC ROUTES — Alumni invitation flow

// Verify invitation token
router.get(
    "/invitation/verify",
    verifyAlumniInvitation
);

// Fetch Category, SDG and Domain dropdown options
router.get(
    "/invitation/lookups",
    getAlumniProjectLookups
);

// Submit project idea using invitation token
router.post(
    "/invitation/:token/submit",
    submitAlumniProjectIdea
);


// ADMIN ROUTES

// Get all alumni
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

// Update alumni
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

// Send or resend invitation
router.post(
    "/:id/invite",
    authenticateUser,
    authorizeRoles("ADMIN"),
    doubleCsrfProtection,
    sendAlumniInvitation
);

export default router;