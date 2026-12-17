
import crypto from "crypto";
import bcrypt from "bcryptjs";

import { db } from "../config/db.js";
import { invalidateUserAuthCache } from "../middleware/authMiddleware.js";
import { sendEmail } from "./emailService.js";

const TEMP_PW_UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const TEMP_PW_LOWER = "abcdefghijkmnopqrstuvwxyz";
const TEMP_PW_DIGITS = "23456789";
const TEMP_PW_SPECIAL = "@#$%!&*?";
const TEMP_PW_ALL = `${TEMP_PW_UPPER}${TEMP_PW_LOWER}${TEMP_PW_DIGITS}${TEMP_PW_SPECIAL}`;

const escapeHtml = (value = "") =>
    String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

const formatRoleLabel = (role) => {
    const normalized = String(role || "").toUpperCase();
    if (normalized === "STUDENT") return "Student";
    if (normalized === "FACULTY") return "Faculty";
    if (normalized === "ADMIN") return "Administrator";
    return normalized || "User";
};

const formatExpiryLabel = (dateValue) => {
    const parsed = new Date(dateValue);
    if (Number.isNaN(parsed.getTime())) return "In 7 days";
    return parsed.toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
    });
};

export const getTempPasswordExpiryDays = () => {
    const raw = process.env.TEMP_PASSWORD_EXPIRY_DAYS;
    const days = raw === undefined || raw === "" ? 7 : Number(raw);
    if (!Number.isFinite(days) || days <= 0) {
        throw new Error("Invalid TEMP_PASSWORD_EXPIRY_DAYS configuration.");
    }
    return days;
};

/**
 * Generates a cryptographically random 12-character temporary password
 * containing uppercase, lowercase, digits, and special characters.
 */
export const generateTemporaryPassword = () => {
    const pick = (pool) => pool[crypto.randomInt(0, pool.length)];
    const chars = [
        pick(TEMP_PW_UPPER),
        pick(TEMP_PW_UPPER),
        pick(TEMP_PW_LOWER),
        pick(TEMP_PW_LOWER),
        pick(TEMP_PW_DIGITS),
        pick(TEMP_PW_DIGITS),
        pick(TEMP_PW_SPECIAL),
        pick(TEMP_PW_SPECIAL)
    ];

    while (chars.length < 12) {
        chars.push(pick(TEMP_PW_ALL));
    }

    for (let i = chars.length - 1; i > 0; i -= 1) {
        const j = crypto.randomInt(0, i + 1);
        [chars[i], chars[j]] = [chars[j], chars[i]];
    }

    return chars.join("");
};

/**
 * Validates strong password complexity for mandatory activation password changes.
 */
export const validateStrongPassword = (password) => {
    if (
        typeof password !== "string" ||
        password.length < 8 ||
        Buffer.byteLength(password, "utf8") > 72
    ) {
        throw new Error("Password must be between 8 characters and 72 bytes.");
    }
    if (
        !/[A-Z]/.test(password) ||
        !/[a-z]/.test(password) ||
        !/[0-9]/.test(password) ||
        !/[^A-Za-z0-9]/.test(password)
    ) {
        throw new Error(
            "Password must include at least one uppercase letter, lowercase letter, number, and special character."
        );
    }
};

/**
 * Creates a fresh temporary password, its bcrypt hash, and its configured expiration timestamp.
 */
export const createTemporaryCredentials = async () => {
    const expiryDays = getTempPasswordExpiryDays();
    const temporaryPassword = generateTemporaryPassword();
    const temporaryPasswordHash = await bcrypt.hash(temporaryPassword, 12);
    const expiresAt = new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000);

    return {
        temporaryPassword,
        temporaryPasswordHash,
        expiresAt,
        expiryDays
    };
};

const ACTIVATION_RESEND_COOLDOWN_MS = 60 * 1000;
const recentSelfActivationRequests = new Map();

/**
 * Resolves the primary frontend base URL from CLIENT_URL (supporting comma-separated origins).
 * Avoids hardcoding localhost in production and validates protocol.
 */
export const resolveClientBaseUrl = () => {
    const raw = String(process.env.CLIENT_URL || "")
        .split(",")
        .map((entry) => entry.trim().replace(/\/+$/, ""))
        .filter(Boolean);

    let candidate = raw[0] || "";
    if (!candidate) {
        if (process.env.NODE_ENV === "production") {
            throw new Error("CLIENT_URL must be configured in production.");
        }
        candidate = "http://localhost:5173";
    }

    let parsed;
    try {
        parsed = new URL(candidate);
    } catch {
        throw new Error(`Invalid CLIENT_URL configuration: "${candidate}".`);
    }

    if (!["http:", "https:"].includes(parsed.protocol)) {
        throw new Error("CLIENT_URL must use http:// or https://.");
    }

    return parsed.origin + parsed.pathname.replace(/\/+$/, "");
};

/**
 * Sends a responsive ProjectHub-branded activation email containing temporary login credentials.
 */
export const sendTemporaryActivationEmail = async ({
    name,
    email,
    role,
    temporaryPassword,
    expiresAt,
    expiryDays,
    isResend = false
}) => {
    const clientUrl = resolveClientBaseUrl();
    const loginUrl = `${clientUrl}/login`;
    const roleLabel = formatRoleLabel(role);
    const expiryFormatted = formatExpiryLabel(expiresAt);
    const validityWindow = expiryDays === 1 ? "24 hours" : `${expiryDays} days`;

    await sendEmail({
        to: email,
        subject: isResend
            ? "ProjectHub KIET - Updated Account Activation Credentials"
            : "ProjectHub KIET - Activate Your Account",
        html: `
            <div style="background-color:#EEF2FB;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;color:#334155;">
                <div style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid #DCE2EE;border-radius:16px;overflow:hidden;box-shadow:0 12px 30px rgba(11,27,90,0.08);">
                    <div style="background:linear-gradient(135deg,#0B1B5A 0%,#1E3A8A 100%);padding:24px 32px;color:#ffffff;">
                        <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#BFDBFE;">
                            ProjectHub · KIET Department Portal
                        </p>
                        <h1 style="margin:0;font-size:21px;line-height:1.3;font-weight:700;color:#ffffff;">
                            ${isResend ? "Your Updated Temporary Login Credentials" : "Welcome to ProjectHub — Activate Your Account"}
                        </h1>
                    </div>

                    <div style="padding:28px 32px;">
                        <p style="margin:0 0 14px;font-size:14px;line-height:1.6;">
                            Hello <strong>${escapeHtml(name)}</strong>,
                        </p>

                        <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#475569;">
                            ${isResend
                                ? "New temporary activation credentials have been issued for your ProjectHub account. Previous temporary credentials have been invalidated."
                                : `Your <strong>${escapeHtml(roleLabel)}</strong> account has been created in the ProjectHub MCA Department Portal. Use the temporary credentials below to sign in for the first time.`}
                        </p>

                        <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:18px 20px;margin:0 0 20px;font-size:13.5px;line-height:1.8;">
                            <div><span style="color:#64748B;">Account Holder:</span> <strong style="color:#0F172A;">${escapeHtml(name)}</strong></div>
                            <div><span style="color:#64748B;">Role:</span> <strong style="color:#0F172A;">${escapeHtml(roleLabel)}</strong></div>
                            <div><span style="color:#64748B;">Username (Registered Email):</span> <strong style="color:#0F172A;">${escapeHtml(email)}</strong></div>
                            <div style="margin-top:8px;">
                                <span style="color:#64748B;display:block;font-size:12px;">Temporary Password:</span>
                                <code style="display:inline-block;margin-top:4px;background:#EEF2FF;border:1px solid #C7D2FE;color:#1E3A8A;padding:8px 14px;border-radius:8px;font-family:'Courier New',monospace;font-size:15px;font-weight:700;letter-spacing:0.04em;">${escapeHtml(temporaryPassword)}</code>
                            </div>
                            <div style="margin-top:10px;font-size:12.5px;color:#B45309;">
                                <strong>Expires On:</strong> ${escapeHtml(expiryFormatted)} (Valid for ${escapeHtml(validityWindow)})
                            </div>
                        </div>

                        <div style="background:#EFF6FF;border-left:4px solid #1E3A8A;border-radius:8px;padding:12px 16px;margin:0 0 24px;font-size:13px;line-height:1.6;color:#1E3A8A;">
                            <strong>First-Login Instructions:</strong><br/>
                            1. Click the login button below and sign in using your registered email and temporary password.<br/>
                            2. You will be automatically directed to the <strong>Change Password</strong> page.<br/>
                            3. Set a strong personal password to activate your account before accessing your dashboard.
                        </div>

                        <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:24px auto 18px;">
                            <tr>
                                <td align="center" bgcolor="#0A4FD8" style="border-radius:10px;">
                                    <a href="${escapeHtml(loginUrl)}"
                                       target="_blank"
                                       rel="noopener noreferrer"
                                       style="display:inline-block;padding:13px 28px;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;">
                                        Sign In to ProjectHub
                                    </a>
                                </td>
                            </tr>
                        </table>

                        <p style="margin:0;font-size:12px;line-height:1.6;color:#64748B;text-align:center;">
                            If the button does not work, copy or click this login URL:<br/>
                            <a href="${escapeHtml(loginUrl)}" target="_blank" rel="noopener noreferrer" style="color:#1E3A8A;word-break:break-all;">${escapeHtml(loginUrl)}</a>
                        </p>
                    </div>
                </div>
            </div>
        `
    });
};

/**
 * Generates fresh temporary credentials for an existing pending/eligible user,
 * invalidating any previous temporary credentials and sending an activation email.
 */
export const issueTemporaryCredentialsForUser = async (user, { isResend = false } = {}) => {
    const {
        temporaryPassword,
        temporaryPasswordHash,
        expiresAt,
        expiryDays
    } = await createTemporaryCredentials();

    await db.execute(
        `UPDATE users
         SET temp_password_hash = ?,
             temp_password_expires_at = ?,
             must_change_password = TRUE,
             account_status = 'PENDING_ACTIVATION',
             password_hash = NULL
         WHERE id = ?`,
        [temporaryPasswordHash, expiresAt, user.id]
    );

    await db.execute(
        `DELETE FROM password_reset_tokens
         WHERE user_id = ? AND used_at IS NULL`,
        [user.id]
    );

    invalidateUserAuthCache(user.id);

    let emailDelivered = true;
    let emailError = "";
    try {
        await sendTemporaryActivationEmail({
            name: user.name,
            email: user.email,
            role: user.role,
            temporaryPassword,
            expiresAt,
            expiryDays,
            isResend
        });
    } catch (err) {
        emailDelivered = false;
        emailError = err.message || "Email delivery failed.";
        console.warn(`Activation email failed for ${user.email}:`, emailError);
    }

    return {
        emailDelivered,
        emailError,
        expiresAt,
        expiryDays
    };
};

// Generate a secure random token
const generateToken=()=>{
    return crypto.randomBytes(32).toString("hex");
};

// Store only the SHA-256 hash in MySQL
const hashToken=(token)=>{
    return crypto.createHash("sha256").update(token).digest("hex");
};

/**
 * Public self-service recovery for accounts awaiting first-time activation
 * whose temporary credentials were lost or expired.
 * Never reveals account existence/state and only rotates DB credentials after email delivery succeeds.
 */
export const requestFreshActivationCredentials = async (identifier) => {
    const normalizedIdentifier = String(identifier || "").trim();
    if (!normalizedIdentifier) {
        throw new Error("Email or College ID is required.");
    }

    const column = normalizedIdentifier.includes("@") ? "email" : "college_id";
    const [users] = await db.execute(
        `SELECT id, name, email, role, account_status, must_change_password
         FROM users
         WHERE ${column} = ?
         LIMIT 1`,
        [column === "email" ? normalizedIdentifier.toLowerCase() : normalizedIdentifier]
    );

    if (users.length === 0) {
        return;
    }

    const user = users[0];
    const eligibleForActivation =
        user.account_status === "PENDING_ACTIVATION" ||
        (user.account_status === "ACTIVE" && Boolean(user.must_change_password));

    if (!eligibleForActivation) {
        return;
    }

    const now = Date.now();
    const lastSentAt = recentSelfActivationRequests.get(Number(user.id)) || 0;
    if (now - lastSentAt < ACTIVATION_RESEND_COOLDOWN_MS) {
        return;
    }

    const {
        temporaryPassword,
        temporaryPasswordHash,
        expiresAt,
        expiryDays
    } = await createTemporaryCredentials();

    try {
        await sendTemporaryActivationEmail({
            name: user.name,
            email: user.email,
            role: user.role,
            temporaryPassword,
            expiresAt,
            expiryDays,
            isResend: true
        });
    } catch (err) {
        console.warn(`Self-service activation email failed for ${user.email}:`, err.message);
        return;
    }

    await db.execute(
        `UPDATE users
         SET temp_password_hash = ?,
             temp_password_expires_at = ?,
             must_change_password = TRUE,
             account_status = 'PENDING_ACTIVATION',
             password_hash = NULL
         WHERE id = ?
           AND (account_status = 'PENDING_ACTIVATION' OR must_change_password = TRUE)`,
        [temporaryPasswordHash, expiresAt, user.id]
    );

    await db.execute(
        `DELETE FROM password_reset_tokens
         WHERE user_id = ? AND used_at IS NULL`,
        [user.id]
    );

    recentSelfActivationRequests.set(Number(user.id), now);
    invalidateUserAuthCache(user.id);
};

// Request password reset (strictly ACTIVE accounts that have completed activation)
export const requestPasswordSetupOrReset=async(identifier) => {
    const normalizedIdentifier =identifier.trim();

    if(!normalizedIdentifier){
        throw new Error("Email or College ID is required.");
    }

    // Find user using email or College ID
    const column=normalizedIdentifier.includes("@")
        ? "email"
        : "college_id";

    const [users]=await db.execute(
        `SELECT id, name, email, password_hash, account_status, must_change_password
         FROM users
         WHERE ${column} = ?
         LIMIT 1`,
        [
            column === "email"
                ? normalizedIdentifier.toLowerCase()
                : normalizedIdentifier
        ]
    );

    // Do not reveal whether an account exists
    if (users.length === 0) {
        return;
    }

    const user = users[0];

    // Normal password reset is strictly restricted to activated ACTIVE accounts.
    // PENDING_ACTIVATION, INACTIVE, ON_LEAVE, and must_change_password accounts are silently skipped
    // so callers cannot bypass mandatory first-time login activation or enumerate account status.
    if (user.account_status !== "ACTIVE" || Boolean(user.must_change_password)) {
        return;
    }

    const rawToken = generateToken();
    const tokenHash = hashToken(rawToken);

    const expiryMinutes = Number(
        process.env.PASSWORD_RESET_EXPIRES_MINUTES || 15
    );

    if (!Number.isInteger(expiryMinutes) || expiryMinutes <= 0) {
        throw new Error("Invalid token expiry configuration.");
    }

    const expiresAt = new Date(
        Date.now() + expiryMinutes * 60 * 1000
    );

    // Remove previous unused tokens for this user
    await db.execute(
        `DELETE FROM password_reset_tokens
         WHERE user_id = ? AND used_at IS NULL`,
        [user.id]
    );

    // Store the hashed token
    await db.execute(
        `INSERT INTO password_reset_tokens
         (user_id, token_hash, expires_at)
         VALUES (?, ?, ?)`,
        [user.id, tokenHash, expiresAt]
    );

    const clientUrl = resolveClientBaseUrl();

    const resetUrl =
        `${clientUrl}/reset-password?token=${rawToken}`;

    try {
        await sendEmail({
            to: user.email,
            subject: "ProjectHub KIET - Reset Your Password",

            html: `
                <div style="background-color:#EEF2FB;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;color:#334155;">
                    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #DCE2EE;border-radius:16px;overflow:hidden;">
                        <div style="background:linear-gradient(135deg,#0B1B5A 0%,#1E3A8A 100%);padding:22px 28px;color:#ffffff;">
                            <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#BFDBFE;">
                                ProjectHub · KIET Department Portal
                            </p>
                            <h2 style="margin:0;font-size:20px;color:#ffffff;">Reset Your Password</h2>
                        </div>
                        <div style="padding:26px 28px;">
                            <p style="margin:0 0 12px;font-size:14px;">Hello <strong>${escapeHtml(user.name)}</strong>,</p>
                            <p style="margin:0 0 20px;font-size:14px;color:#475569;line-height:1.6;">
                                We received a request to reset your ProjectHub account password.
                            </p>
                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:20px auto;">
                                <tr>
                                    <td align="center" bgcolor="#0A4FD8" style="border-radius:10px;">
                                        <a href="${escapeHtml(resetUrl)}" target="_blank" rel="noopener noreferrer"
                                           style="display:inline-block;padding:12px 26px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;">
                                            Reset Password
                                        </a>
                                    </td>
                                </tr>
                            </table>
                            <p style="margin:0 0 10px;font-size:12.5px;color:#64748B;">This link expires in ${escapeHtml(expiryMinutes)} minutes.</p>
                            <p style="margin:0 0 10px;font-size:12px;color:#64748B;">
                                Direct link: <a href="${escapeHtml(resetUrl)}" target="_blank" rel="noopener noreferrer" style="color:#1E3A8A;word-break:break-all;">${escapeHtml(resetUrl)}</a>
                            </p>
                            <p style="margin:0;font-size:12px;color:#94A3B8;">If you did not request this, please ignore this email.</p>
                        </div>
                    </div>
                </div>
            `
        });
    } catch (error) {
        // Remove the token if email delivery fails
        await db.execute(
            `DELETE FROM password_reset_tokens
             WHERE token_hash = ?`,
            [tokenHash]
        );

        throw error;
    }
};


// Set a new password using the email token
export const resetPassword = async (token, newPassword) => {

    if (!/^[a-f0-9]{64}$/i.test(token || "")) {
        throw new Error("Invalid or expired password link.");
    }

    if (
        typeof newPassword !== "string" ||
        newPassword.length < 8 ||
        Buffer.byteLength(newPassword, "utf8") > 72
    ) {
        throw new Error("Password must be at least 8 characters and no more than 72 bytes.");
    }

    const tokenHash = hashToken(token);

    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        // Find a valid, unused, non-expired token
        const [tokens] = await connection.execute(
            `SELECT
                prt.id AS token_id,
                u.id AS user_id,
                u.account_status,
                u.must_change_password
             FROM password_reset_tokens prt
             INNER JOIN users u ON prt.user_id = u.id
             WHERE prt.token_hash = ?
               AND prt.used_at IS NULL
               AND prt.expires_at > NOW()
             FOR UPDATE`,
            [tokenHash]
        );

        if (tokens.length === 0) {
            throw new Error("Invalid or expired password link.");
        }

        const user = tokens[0];

        if (user.account_status === "INACTIVE") {
            throw new PasswordActionError("This account is inactive.", 403);
        }

        if (user.account_status !== "ACTIVE" || Boolean(user.must_change_password)) {
            throw new PasswordActionError(
                "Password reset links cannot be used for accounts pending activation. Sign in with your temporary password or request fresh activation credentials.",
                403
            );
        }

        // Hash the new password using bcrypt
        const passwordHash = await bcrypt.hash(newPassword, 12);

        // Update password strictly for ACTIVE accounts that have completed first-login activation
        const [updateResult] = await connection.execute(
            `UPDATE users
             SET password_hash = ?,
                 password_changed_at = NOW()
             WHERE id = ?
               AND account_status = 'ACTIVE'
               AND must_change_password = FALSE`,
            [passwordHash, user.user_id]
        );

        if (updateResult.affectedRows !== 1) {
            throw new PasswordActionError(
                "Password reset is only allowed for active accounts.",
                403
            );
        }

        // Mark all outstanding tokens for this user as used
        await connection.execute(
            `UPDATE password_reset_tokens
             SET used_at = NOW()
             WHERE user_id = ?
               AND used_at IS NULL`,
            [user.user_id]
        );

        await connection.commit();
        invalidateUserAuthCache(user.user_id);

        return {
            message: "Password reset successfully. You can now sign in with your new password."
        };

    } catch (error) {
        await connection.rollback();
        throw error;

    } finally {
        connection.release();
    }
};

export class PasswordActionError extends Error {
    constructor(message, statusCode = 400) {
        super(message);
        this.name = "PasswordActionError";
        this.statusCode = statusCode;
    }
}

/**
 * Completes mandatory first-login password setup using a temporary credential session:
 * validates password complexity, blocks temporary credential reuse, invalidates the
 * temporary password, activates the account, and returns clean updated user data.
 */
export const completeTemporaryPasswordChange = async ({ userId, newPassword }) => {
    try {
        validateStrongPassword(newPassword);
    } catch (validationErr) {
        throw new PasswordActionError(validationErr.message, 400);
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [rows] = await connection.execute(
            `SELECT id, name, email, college_id AS collegeId, role, avatar_url AS avatarUrl,
                    account_status AS accountStatus, temp_password_hash AS tempPasswordHash,
                    temp_password_expires_at AS tempPasswordExpiresAt,
                    must_change_password AS mustChangePassword
             FROM users
             WHERE id = ?
             LIMIT 1
             FOR UPDATE`,
            [userId]
        );

        if (!rows.length) {
            throw new PasswordActionError("User account not found.", 404);
        }

        const user = rows[0];

        if (user.accountStatus === "INACTIVE" || user.accountStatus === "ON_LEAVE") {
            throw new PasswordActionError("Your account is not active.", 403);
        }

        const requiresChange =
            user.accountStatus === "PENDING_ACTIVATION" || Boolean(user.mustChangePassword);

        if (!requiresChange || !user.tempPasswordHash) {
            throw new PasswordActionError(
                "Password change via temporary credentials is not pending for this account.",
                400
            );
        }

        const expiresAtMs = user.tempPasswordExpiresAt
            ? new Date(user.tempPasswordExpiresAt).getTime()
            : 0;
        if (!expiresAtMs || Number.isNaN(expiresAtMs) || expiresAtMs <= Date.now()) {
            throw new PasswordActionError(
                "Your temporary password has expired. Please contact an administrator to resend activation credentials.",
                403
            );
        }

        const matchesTemporary = await bcrypt.compare(newPassword, user.tempPasswordHash);
        if (matchesTemporary) {
            throw new PasswordActionError(
                "Your new password must be different from the temporary password.",
                400
            );
        }

        const passwordHash = await bcrypt.hash(newPassword, 12);

        await connection.execute(
            `UPDATE users
             SET password_hash = ?,
                 temp_password_hash = NULL,
                 temp_password_expires_at = NULL,
                 must_change_password = FALSE,
                 account_status = 'ACTIVE',
                 password_changed_at = NOW()
             WHERE id = ?`,
            [passwordHash, user.id]
        );

        await connection.execute(
            `UPDATE password_reset_tokens
             SET used_at = NOW()
             WHERE user_id = ?
               AND used_at IS NULL`,
            [user.id]
        );

        await connection.commit();
        invalidateUserAuthCache(user.id);

        return {
            id: user.id,
            name: user.name,
            email: user.email,
            collegeId: user.collegeId,
            role: user.role,
            avatarUrl: user.avatarUrl || null,
            accountStatus: "ACTIVE",
            mustChangePassword: false
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};
