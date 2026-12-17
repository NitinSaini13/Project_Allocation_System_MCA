
import express from "express";
import rateLimit from "express-rate-limit";

import {
    changePassword,
    forgotPassword,
    requestActivationCredentials,
    setPassword,
    loginUser,
    logoutUser
} from "../controllers/authController.js";

import {
    authenticateSession
} from "../middleware/authMiddleware.js";

import {
    doubleCsrfProtection
} from "../middleware/csrfMiddleware.js";

const router = express.Router();

// Limit password setup/reset requests
const passwordRequestLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many requests. Please try again after 15 minutes."
    }
});

// Limit mandatory first-login password change attempts
const changePasswordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many password change attempts. Please try again after 15 minutes."
    }
});

// Login
router.post("/login", loginUser);

// Complete mandatory first-login password change using temporary session
router.post(
    "/change-password",
    changePasswordLimiter,
    authenticateSession,
    doubleCsrfProtection,
    changePassword
);

// Logout requires an authenticated or pending-activation session and valid CSRF token
router.post(
    "/logout",
    authenticateSession,
    doubleCsrfProtection,
    logoutUser
);

// Limit self-service temporary credential reissue requests
const activationRequestLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 3,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many activation requests. Please try again after 15 minutes."
    }
});

// Request password reset (ACTIVE accounts only)
router.post(
    "/forgot-password",
    passwordRequestLimiter,
    forgotPassword
);

// Request fresh temporary activation credentials (PENDING_ACTIVATION accounts only)
router.post(
    "/request-activation-credentials",
    activationRequestLimiter,
    requestActivationCredentials
);

// Set new password
router.post(
    "/reset-password",
    passwordRequestLimiter,
    setPassword
);

export default router;
