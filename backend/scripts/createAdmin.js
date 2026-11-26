
import "./../config/env.js";

import bcrypt from "bcryptjs";
import { db } from "../config/db.js";

const createAdmin = async () => {
    try {
        const name=process.env.ADMIN_NAME?.trim();
        const email=process.env.ADMIN_EMAIL?.trim().toLowerCase();
        const collegeId=process.env.ADMIN_COLLEGE_ID?.trim();
        const password=process.env.ADMIN_INITIAL_PASSWORD;

        // Validate environment variables
        if(!name||!email||!collegeId||!password){
            throw new Error("Admin environment variables are missing.");
        }
        if(password.length<12||Buffer.byteLength(password, "utf8")>72) {
            throw new Error("Admin password must be at least 12 characters and no more than 72 bytes.");
        }

        // Check whether an Admin already exists
        const [admins]=await db.execute(
            "SELECT id FROM users WHERE role = 'ADMIN' LIMIT 1"
        );

        if(admins.length>0) {
            throw new Error("An Admin account already exists. Setup cancelled.");
        }

        // Check duplicate email or college ID
        const [existingUsers]=await db.execute(
            `SELECT id FROM users
             WHERE email = ? OR college_id = ?
             LIMIT 1`,
            [email,collegeId]
        );

        if(existingUsers.length>0) {
            throw new Error("This email or College ID is already registered.");
        }

        // Generate bcrypt password hash
        const passwordHash = await bcrypt.hash(password, 12);

        // Create the initial Admin account
        const [result]=await db.execute(
            `INSERT INTO users
                (name, email, college_id, password_hash,
                 role, account_status, created_by)
             VALUES (?, ?, ?, ?, 'ADMIN', 'ACTIVE', NULL)`,
            [name, email, collegeId, passwordHash]
        );

        console.log("Admin account created successfully!");
        console.log("Admin ID:", result.insertId);
        console.log("Email:", email);
        console.log("Role: ADMIN");
        console.log("Status: ACTIVE");

    } catch(error){
        console.error("Admin setup failed:", error.message);
        process.exitCode = 1;
    } finally {
        await db.end();
    }
};

createAdmin();
