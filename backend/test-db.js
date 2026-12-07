import "./config/env.js";
import mysql from "mysql2/promise";

const SYSTEM_DBS = new Set([
    "information_schema",
    "mysql",
    "performance_schema",
    "metrics_schema",
    "sys"
]);

const bootstrap = async () => {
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
            ssl: useSsl ? { minVersion: "TLSv1.2", rejectUnauthorized: true } : undefined
        });

        console.log("Connected to MySQL/TiDB successfully!");

        const [databases] = await connection.execute("SHOW DATABASES");
        const dbNames = databases.map((d) => d.Database);
        console.log("Existing databases:", dbNames.join(", "));

        for (const dbName of dbNames) {
            if (SYSTEM_DBS.has(dbName)) continue;
            const [tables] = await connection.query(`SHOW TABLES FROM \`${dbName}\``);
            const tableNames = tables.map((row) => Object.values(row)[0]);
            console.log(`Tables in '${dbName}':`, tableNames.length ? tableNames.join(", ") : "(none)");
        }

        const targetDb = process.env.DB_NAME || "projectallocationDB";
        await connection.query(`CREATE DATABASE IF NOT EXISTS \`${targetDb}\``);
        console.log(`Database '${targetDb}' ready.`);
    } catch (error) {
        console.error("Connection failed:", error.message);
        process.exitCode = 1;
    } finally {
        if (connection) await connection.end();
    }
};

bootstrap();
