
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { db } from "../config/db.js";

const AUTH_CACHE_TTL_MS = 15_000;
const userAuthCache = new Map();

export const getTempSessionDigest = (tempPasswordHash) => {
    if (!tempPasswordHash) return null;
    return crypto
        .createHash("sha256")
        .update(String(tempPasswordHash))
        .digest("hex")
        .slice(0, 16);
};

export const invalidateUserAuthCache = (userId) => {
    if (userId !== undefined && userId !== null) {
        userAuthCache.delete(Number(userId));
    }
};

export const invalidateAuthUserCache = invalidateUserAuthCache;

export const primeUserAuthCache = (user) => {
    if (user?.id) {
        const accountStatus = user.account_status || user.accountStatus || "ACTIVE";
        const mustChangePassword = Boolean(
            user.must_change_password ?? user.mustChangePassword ?? false
        );
        const tempDigest =
            user.tempSessionDigest ??
            getTempSessionDigest(user.temp_password_hash ?? user.tempPasswordHash);

        userAuthCache.set(Number(user.id), {
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                collegeId: user.collegeId ?? user.college_id ?? null,
                role: user.role,
                avatarUrl: user.avatarUrl ?? user.avatar_url ?? null,
                account_status: accountStatus,
                must_change_password: mustChangePassword,
                temp_password_expires_at:
                    user.temp_password_expires_at ?? user.tempPasswordExpiresAt ?? null,
                tempSessionDigest: tempDigest
            },
            expiresAt: Date.now() + AUTH_CACHE_TTL_MS
        });
    }
};

const createAuthMiddleware = ({ allowPasswordChangeOnly = false } = {}) => {
    return async (req, res, next) => {
        try {
            // Read JWT from HttpOnly cookie
            const token = req.cookies?.token;

            if (!token) {
                return res.status(401).json({
                    success: false,
                    message: "Authentication required."
                });
            }

            // Verify JWT
            const decoded = jwt.verify(token, process.env.JWT_SECRET);

            const cacheKey = Number(decoded.id);
            const cached = userAuthCache.get(cacheKey);
            let user = null;

            if (cached && cached.expiresAt > Date.now()) {
                user = cached.user;
            } else {
                // Fetch latest user details from MySQL
                const [users] = await db.execute(
                    `SELECT id, name, email, college_id AS collegeId, role,
                            avatar_url AS avatarUrl, account_status,
                            must_change_password, temp_password_hash,
                            temp_password_expires_at
                     FROM users
                     WHERE id = ?
                     LIMIT 1`,
                    [decoded.id]
                );

                if (users.length === 0) {
                    return res.status(401).json({
                        success: false,
                        message: "User account not found."
                    });
                }

                user = {
                    ...users[0],
                    must_change_password: Boolean(users[0].must_change_password),
                    tempSessionDigest: getTempSessionDigest(users[0].temp_password_hash)
                };
                delete user.temp_password_hash;
                primeUserAuthCache(user);
            }

            if (!["ACTIVE", "PENDING_ACTIVATION"].includes(user.account_status)) {
                return res.status(403).json({
                    success: false,
                    message: "Your account is not active."
                });
            }

            const pendingActivation =
                user.account_status === "PENDING_ACTIVATION" ||
                Boolean(user.must_change_password);

            if (pendingActivation) {
                if (!allowPasswordChangeOnly) {
                    return res.status(403).json({
                        success: false,
                        code: "PASSWORD_CHANGE_REQUIRED",
                        requiresPasswordChange: true,
                        message: "Password change required before accessing ProjectHub."
                    });
                }

                const tempExpiresMs = user.temp_password_expires_at
                    ? new Date(user.temp_password_expires_at).getTime()
                    : 0;
                const digestMatches =
                    decoded.scope === "PASSWORD_CHANGE_ONLY" &&
                    Boolean(user.tempSessionDigest) &&
                    decoded.tempSessionDigest === user.tempSessionDigest;

                if (!digestMatches || !tempExpiresMs || tempExpiresMs <= Date.now()) {
                    return res.status(401).json({
                        success: false,
                        code: "TEMP_SESSION_INVALID",
                        message: "Your temporary activation session is invalid or expired. Please sign in again."
                    });
                }
            } else if (decoded.scope === "PASSWORD_CHANGE_ONLY") {
                return res.status(401).json({
                    success: false,
                    message: "Temporary session expired after activation. Please continue with your active session."
                });
            }

            // Attach authenticated user to request
            req.user = {
                id: user.id,
                name: user.name,
                email: user.email,
                collegeId: user.collegeId ?? null,
                role: user.role,
                avatarUrl: user.avatarUrl ?? null,
                accountStatus: user.account_status,
                mustChangePassword: pendingActivation,
                ...(pendingActivation
                    ? { tempPasswordExpiresAt: user.temp_password_expires_at }
                    : {})
            };

            next();
        } catch (error) {
            if (
                error.name === "JsonWebTokenError" ||
                error.name === "TokenExpiredError" ||
                error.name === "NotBeforeError"
            ) {
                return res.status(401).json({
                    success: false,
                    message: "Invalid or expired session."
                });
            }

            console.error("Authentication error:", error.message);

            return res.status(500).json({
                success: false,
                message: "Authentication failed."
            });
        }
    };
};

export const authenticateUser = createAuthMiddleware({ allowPasswordChangeOnly: false });
export const authenticateSession = createAuthMiddleware({ allowPasswordChangeOnly: true });

// Role-based authorization
export const authorizeRoles=(...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                success:false,
                message:"Authentication required."
            });
        }

        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Access denied."
            });
        }

        next();
    };
};
