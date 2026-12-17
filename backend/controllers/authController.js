import {
  PasswordActionError,
  completeTemporaryPasswordChange,
  requestFreshActivationCredentials,
  requestPasswordSetupOrReset,
  resetPassword,
} from "../services/passwordService.js";
import bcrypt from "bcryptjs";
import {db} from "../config/db.js";
import { generateToken } from "../utils/generateToken.js";
import { getTempSessionDigest, primeUserAuthCache } from "../middleware/authMiddleware.js";
import { generateCsrfToken } from "../middleware/csrfMiddleware.js";
import { recordActivityLog } from "../services/auditLogService.js";

const AUTH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  maxAge: 24 * 60 * 60 * 1000,
  path: "/",
};

const setSessionCookie = (res, token) => {
  res.cookie("token", token, AUTH_COOKIE_OPTIONS);
};

// Request password reset (ACTIVE accounts only; generic response prevents enumeration)
export const forgotPassword=async (req, res) => {
  try {
    const {identifier}=req.body;

    if (typeof identifier!=="string"||!identifier.trim()) {
      return res.status(400).json({
        success:false,
        message:"Email or College ID is required.",
      });
    }

    await requestPasswordSetupOrReset(identifier);

    // Generic response prevents account enumeration
    return res.status(200).json({
      success: true,
      message:
        "If an eligible active account exists, a password reset link will be sent to its registered email. Accounts awaiting first-time activation should request fresh activation credentials instead.",
    });
  } catch (error) {
    console.error("Forgot password error:",error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to process your request. Please try again later.",
    });
  }
};

// Request fresh temporary activation credentials (PENDING_ACTIVATION accounts only; generic response prevents enumeration)
export const requestActivationCredentials = async (req, res) => {
  try {
    const { identifier } = req.body;

    if (typeof identifier !== "string" || !identifier.trim()) {
      return res.status(400).json({
        success: false,
        message: "Email or College ID is required.",
      });
    }

    await requestFreshActivationCredentials(identifier);

    // Generic response prevents account enumeration
    return res.status(200).json({
      success: true,
      message:
        "If an eligible account awaiting activation exists, fresh temporary login credentials have been sent to its registered email.",
    });
  } catch (error) {
    console.error("Request activation credentials error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to process your request. Please try again later.",
    });
  }
};

// Set a new password using the emailed token (ACTIVE accounts only)
export const setPassword = async (req,res) => {
  try {
    const {token,newPassword }=req.body;

    if (typeof token !== "string" || typeof newPassword !== "string") {
      return res.status(400).json({
        success: false,
        message: "Token and new password are required.",
      });
    }

    const result = await resetPassword(token, newPassword);

    return res.status(200).json({
      success: true,
      message: result.message,
    });
  } catch (error) {
    if (error instanceof PasswordActionError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }

    console.error("Set password error:", error.message);

    const isValidationError = [
      "Invalid or expired password link.",
      "This account is inactive.",
      "Password must be at least 8 characters and no more than 72 bytes.",
    ].includes(error.message);

    return res.status(isValidationError ? 400 : 500).json({
      success: false,
      message: isValidationError
        ? error.message
        : "Unable to set password. Please try again later.",
    });
  }
};


export const loginUser = async (req, res) => {
    try {
        const { identifier, password } = req.body;

        if (
            typeof identifier !== "string" ||
            !identifier.trim() ||
            typeof password !== "string" ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: "Email/College ID and password are required."
            });
        }

        const normalizedIdentifier = identifier.trim();

        const column = normalizedIdentifier.includes("@")
            ? "email"
            : "college_id";

        const [users] = await db.execute(
            `SELECT id, name, email, college_id, avatar_url,
                    password_hash, temp_password_hash, temp_password_expires_at,
                    must_change_password, role, account_status
             FROM users
             WHERE ${column} = ?
             LIMIT 1`,
            [
                column === "email"
                    ? normalizedIdentifier.toLowerCase()
                    : normalizedIdentifier
            ]
        );

        if (users.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Invalid credentials."
            });
        }

        const user = users[0];

        if (!["ACTIVE", "PENDING_ACTIVATION"].includes(user.account_status)) {
            return res.status(403).json({
                success: false,
                message: user.account_status === "ON_LEAVE"
                    ? "Your account is currently marked as on leave."
                    : "Your account is not active."
            });
        }

        const requiresPasswordChange =
            user.account_status === "PENDING_ACTIVATION" ||
            Boolean(user.must_change_password);

        if (requiresPasswordChange) {
            if (!user.temp_password_hash) {
                return res.status(403).json({
                    success: false,
                    message: "Account password has not been set yet. Use Forgot Password or ask Admin to resend activation credentials."
                });
            }

            const isTempValid = await bcrypt.compare(password, user.temp_password_hash);
            if (!isTempValid) {
                return res.status(401).json({
                    success: false,
                    message: "Invalid credentials."
                });
            }

            const expiresAtMs = user.temp_password_expires_at
                ? new Date(user.temp_password_expires_at).getTime()
                : 0;
            if (!expiresAtMs || Number.isNaN(expiresAtMs) || expiresAtMs <= Date.now()) {
                return res.status(403).json({
                    success: false,
                    code: "TEMP_PASSWORD_EXPIRED",
                    message: "Your temporary password has expired. Please contact an administrator to resend your activation credentials."
                });
            }

            const tempToken = generateToken(user, {
                scope: "PASSWORD_CHANGE_ONLY",
                mustChangePassword: true,
                tempSessionDigest: getTempSessionDigest(user.temp_password_hash)
            });
            primeUserAuthCache(user);
            setSessionCookie(res, tempToken);

            return res.status(200).json({
                success: true,
                requiresPasswordChange: true,
                message: "Temporary credentials verified. Please set a new password to activate your account.",
                user: {
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    collegeId: user.college_id,
                    role: user.role,
                    avatarUrl: user.avatar_url || null,
                    accountStatus: user.account_status,
                    mustChangePassword: true,
                    tempPasswordExpiresAt: user.temp_password_expires_at
                }
            });
        }

        if (!user.password_hash) {
            return res.status(403).json({
                success: false,
                message: "Account password has not been set yet. Use your activation link, Forgot Password, or ask Admin to set a password."
            });
        }

        const isPasswordValid = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: "Invalid credentials."
            });
        }

        const token = generateToken(user);
        primeUserAuthCache(user);
        setSessionCookie(res, token);

        return res.status(200).json({
            success: true,
            requiresPasswordChange: false,
            message: "Login successful!",
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                collegeId: user.college_id,
                role: user.role,
                avatarUrl: user.avatar_url || null,
                accountStatus: user.account_status,
                mustChangePassword: false
            }
        });

    } catch (error) {
        console.error("Login error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Something went wrong during login."
        });
    }
};

export const changePassword = async (req, res) => {
    try {
        const { newPassword, confirmPassword } = req.body;

        if (typeof newPassword !== "string" || !newPassword) {
            return res.status(400).json({
                success: false,
                message: "New password is required."
            });
        }

        if (confirmPassword !== undefined && newPassword !== confirmPassword) {
            return res.status(400).json({
                success: false,
                message: "Passwords do not match."
            });
        }

        const activatedUser = await completeTemporaryPasswordChange({
            userId: req.user.id,
            newPassword
        });

        const freshToken = generateToken(activatedUser);
        primeUserAuthCache(activatedUser);
        setSessionCookie(res, freshToken);
        req.cookies.token = freshToken;
        const csrfToken = generateCsrfToken(req, res, { overwrite: true });

        await recordActivityLog({
            actor: activatedUser,
            action: "ACCOUNT_ACTIVATED",
            module: "AUTH",
            entityType: activatedUser.role,
            entityId: activatedUser.id,
            entityLabel: `${activatedUser.name} (${activatedUser.email})`,
            description: `${activatedUser.name} set a permanent password and activated their ${activatedUser.role.toLowerCase()} account.`
        });

        return res.status(200).json({
            success: true,
            message: "Password updated successfully. Your account is now active.",
            user: activatedUser,
            csrfToken
        });
    } catch (error) {
        if (error instanceof PasswordActionError) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message
            });
        }

        console.error("Change password error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to update password. Please try again later."
        });
    }
};

export const logoutUser=(req,res) => {
    res.clearCookie("token", {
        httpOnly:true,
        secure:process.env.NODE_ENV==="production",
        sameSite:"lax",
        path:"/"
    });

    return res.status(200).json({
        success:true,
        message:"Logout successful."
    });
};
