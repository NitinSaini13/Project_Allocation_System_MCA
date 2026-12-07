import "../config/env.js";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import mysql from "mysql2/promise";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const runMigrations = async () => {
    const dbName = process.env.DB_NAME || "projectallocationDB";
    const useSsl =
        process.env.DB_SSL === "true" ||
        (process.env.DB_HOST &&
            process.env.DB_HOST !== "localhost" &&
            process.env.DB_HOST !== "127.0.0.1");

    let connection;
    try {
        connection = await mysql.createConnection({
            host: process.env.DB_HOST,
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
            port: Number(process.env.DB_PORT) || 3306,
            ssl: useSsl ? { minVersion: "TLSv1.2", rejectUnauthorized: true } : undefined,
            multipleStatements: true
        });

        await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\``);
        await connection.query(`USE \`${dbName}\``);

        const sqlPath = path.resolve(__dirname, "../db/migrations/001_init_schema.sql");
        const sql = await fs.readFile(sqlPath, "utf8");

        await connection.query(sql);

        const [membershipIndex] = await connection.query(
            `SELECT 1 FROM information_schema.statistics
             WHERE table_schema = ? AND table_name = 'team_members' AND index_name = 'uq_team_members_student' LIMIT 1`,
            [dbName]
        );
        if (!membershipIndex.length) {
            const [duplicates] = await connection.query(
                `SELECT student_id FROM team_members GROUP BY student_id HAVING COUNT(*) > 1 LIMIT 1`
            );
            if (duplicates.length) {
                throw new Error("Cannot enforce one team per student: team_members contains duplicate student memberships. Resolve duplicates and rerun migrations.");
            }
            const migrationPath = path.resolve(__dirname, "../db/migrations/002_one_team_per_student.sql");
            await connection.query(await fs.readFile(migrationPath, "utf8"));
        }

        const [alumniExpiryCol] = await connection.query(
            `SELECT 1 FROM information_schema.columns
             WHERE table_schema = ? AND table_name = 'alumni' AND column_name = 'invite_expires_at' LIMIT 1`,
            [dbName]
        );
        if (!alumniExpiryCol.length) {
            await connection.query(
                `ALTER TABLE alumni ADD COLUMN invite_expires_at DATETIME NULL AFTER invite_token`
            );
        }

        const [difficultyCol] = await connection.query(
            `SELECT COLUMN_TYPE AS columnType
             FROM information_schema.columns
             WHERE table_schema = ? AND table_name = 'project_ideas' AND column_name = 'difficulty' LIMIT 1`,
            [dbName]
        );
        if (difficultyCol.length && !String(difficultyCol[0].columnType || "").includes("EASY")) {
            await connection.query(
                `ALTER TABLE project_ideas MODIFY COLUMN difficulty ENUM('EASY', 'INTERMEDIATE', 'ADVANCED') NOT NULL DEFAULT 'INTERMEDIATE'`
            );
        }

        const [allocFacultyCol] = await connection.query(
            `SELECT IS_NULLABLE AS isNullable
             FROM information_schema.columns
             WHERE table_schema = ? AND table_name = 'project_allocations' AND column_name = 'faculty_id' LIMIT 1`,
            [dbName]
        );
        const [concernFacultyCol] = await connection.query(
            `SELECT IS_NULLABLE AS isNullable
             FROM information_schema.columns
             WHERE table_schema = ? AND table_name = 'student_concerns' AND column_name = 'faculty_id' LIMIT 1`,
            [dbName]
        );
        if (
            allocFacultyCol[0]?.isNullable === "NO" ||
            concernFacultyCol[0]?.isNullable === "NO"
        ) {
            const nullableMigrationPath = path.resolve(
                __dirname,
                "../db/migrations/003_nullable_faculty.sql"
            );
            await connection.query(await fs.readFile(nullableMigrationPath, "utf8"));
        }

        const [tables] = await connection.query("SHOW TABLES");
        const tableNames = tables.map((row) => Object.values(row)[0]);
        console.log(`Migration succeeded on '${dbName}'. Tables (${tableNames.length}):`);
        console.log(tableNames.join(", "));
    } catch (error) {
        console.error("Migration failed:", error.message);
        process.exitCode = 1;
    } finally {
        if (connection) await connection.end();
    }
};

runMigrations();
