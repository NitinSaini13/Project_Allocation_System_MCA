
import jwt from "jsonwebtoken";
import { db } from "../config/db.js";

export const authenticateUser = async (req, res, next) => {
    try {
        // Read JWT from HttpOnly cookie
        const token = req.cookies?.token;

        if(!token) {
            return res.status(401).json({
                success: false,
                message: "Authentication required."
            });
        }

        // Verify JWT
        const decoded=jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // Fetch latest user details from MySQL
        const [users]=await db.execute(
            `SELECT id,name,email,role,account_status
             FROM users
             WHERE id = ?
             LIMIT 1`,
            [decoded.id]
        );

        if (users.length === 0) {
            return res.status(401).json({
                success:false,
                message:"User account not found."
            });
        }

        const user=users[0];

        if (user.account_status !== "ACTIVE") {
            return res.status(403).json({
                success:false,
                message:"Your account is not active."
            });
        }

        // Attach authenticated user to request
        req.user={
            id:user.id,
            name:user.name,
            email:user.email,
            role:user.role
        };

        next();

    }catch(error){
        if(
            error.name==="JsonWebTokenError" ||
            error.name==="TokenExpiredError" ||
            error.name==="NotBeforeError"
        ){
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
