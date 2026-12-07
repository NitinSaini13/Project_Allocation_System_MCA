
import "./config/env.js";

import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";

import { connectDB } from "./config/db.js";
import { verifyEmailConnection } from "./services/emailService.js";
import authRoutes from "./routes/authRoutes.js";
import protectedRoutes from "./routes/protectedRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import allocationRoutes from "./routes/allocationRoutes.js";
import projectRoutes from "./routes/projectRoutes.js";
import concernRoutes from "./routes/concernRoutes.js";
import alumniRoutes from "./routes/alumniRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import analyticsRoutes from "./routes/analyticsRoutes.js";

const app = express();
console.log("Loaded CLIENT_URL:", process.env.CLIENT_URL);

// Security middleware
app.use(helmet());

// CORS configuration
const configuredOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
    .split(",")
    .map((u) => u.trim().replace(/\/$/, ""))
    .filter(Boolean);

app.use(cors({
    origin: (origin, callback) => {
        const isLocalDevOrigin =
            process.env.NODE_ENV !== "production" &&
            typeof origin === "string" &&
            /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);

        if (!origin || configuredOrigins.includes(origin) || isLocalDevOrigin) {
            return callback(null, true);
        }
        return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "X-CSRF-Token"]
}));

// Request parsing middleware
app.use(express.json());
app.use(cookieParser());

// Authentication routes
app.use("/api/auth", authRoutes);

// Protected routes
app.use("/api/protected", protectedRoutes);
app.use("/api/users", userRoutes);
app.use("/api/allocations", allocationRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/concerns", concernRoutes);
app.use("/api/alumni", alumniRoutes);

// Notifications, Admin Settings & Analytics routes - Person 7
app.use("/api/notifications", notificationRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/analytics", analyticsRoutes);

// Test route
app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Project Allocation System Backend is running!"
    });
});

// Start server after database connection
const startServer = async () => {
    try {
        await connectDB();

        try {
            await verifyEmailConnection();
        } catch (error) {
            console.error("Email service is unavailable.");
        }

        const PORT = process.env.PORT || 5000;

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Failed to start server:", error.message);
        process.exit(1);
    }
};

startServer();
