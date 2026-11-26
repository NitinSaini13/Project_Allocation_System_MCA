
import express from "express";
import rateLimit from "express-rate-limit";

import {
    forgotPassword,
    setPassword,
    loginUser,
    logoutUser
} from "../controllers/authController.js";

import {
    authenticateUser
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

// Login
router.post("/login", loginUser);

// Logout requires an authenticated session and valid CSRF token
router.post(
    "/logout",
    authenticateUser,
    doubleCsrfProtection,
    logoutUser
);

// Request account activation or password reset
router.post(
    "/forgot-password",
    passwordRequestLimiter,
    forgotPassword
);

// Set new password
router.post(
    "/reset-password",
    passwordRequestLimiter,
    setPassword
);

export default router;
