
import express from "express";

import {
    authenticateSession,
    authenticateUser,
    authorizeRoles
} from "../middleware/authMiddleware.js";

import {
    generateCsrfToken
} from "../middleware/csrfMiddleware.js";

const router = express.Router();

// Generate CSRF token for authenticated or pending-activation session
router.get(
    "/csrf-token",
    authenticateSession,
    (req, res) => {
        const csrfToken = generateCsrfToken(req, res);

        return res.status(200).json({
            success: true,
            csrfToken
        });
    }
);

// Get currently logged-in user (alongside a fresh CSRF token to avoid an extra round-trip)
router.get("/me", authenticateSession, (req, res) => {
    const csrfToken = generateCsrfToken(req, res);

    return res.status(200).json({
        success: true,
        message: "User session verified.",
        user: req.user,
        csrfToken
    });
});

// Admin-only route
router.get(
    "/admin",
    authenticateUser,
    authorizeRoles("ADMIN"),
    (req, res) => {
        return res.status(200).json({
            success: true,
            message: "Welcome Admin!"
        });
    }
);

// Faculty and Admin route
router.get(
    "/faculty",
    authenticateUser,
    authorizeRoles("ADMIN", "FACULTY"),
    (req, res) => {
        return res.status(200).json({
            success: true,
            message: "Welcome Faculty!"
        });
    }
);

export default router;
