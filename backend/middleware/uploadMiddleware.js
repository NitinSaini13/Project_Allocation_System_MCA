
import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const CONCERN_UPLOAD_DIR = path.resolve(__dirname, "..", "uploads", "concerns");

const storage = multer.memoryStorage();

const allowedTypes = {
    ".xlsx": [
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    ],
    ".csv": [
        "text/csv",
        "application/vnd.ms-excel",
        "application/csv",
        "text/plain"
    ]
};

const fileFilter = (req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const allowedMimeTypes = allowedTypes[extension];

    if (!allowedMimeTypes || !allowedMimeTypes.includes(file.mimetype)) {
        return callback(
            new Error("Only valid .xlsx or .csv files are allowed.")
        );
    }

    callback(null, true);
};

export const uploadExcel = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1
    }
});

const allowedConcernTypes = {
    ".pdf": ["application/pdf"],
    ".docx": [
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ],
    ".png": ["image/png"],
    ".jpg": ["image/jpeg", "image/pjpeg"],
    ".jpeg": ["image/jpeg", "image/pjpeg"],
    ".webp": ["image/webp"]
};

const concernStorage = multer.diskStorage({
    destination: (req, file, callback) => {
        fs.mkdirSync(CONCERN_UPLOAD_DIR, { recursive: true });
        callback(null, CONCERN_UPLOAD_DIR);
    },
    filename: (req, file, callback) => {
        const ext = path.extname(file.originalname || "").toLowerCase();
        callback(null, `concern-${Date.now()}-${crypto.randomUUID()}${ext}`);
    }
});

const concernFileFilter = (req, file, callback) => {
    const extension = path.extname(file.originalname || "").toLowerCase();
    const allowedMimeTypes = allowedConcernTypes[extension];

    if (!allowedMimeTypes || !allowedMimeTypes.includes(file.mimetype)) {
        return callback(
            new Error("Only PDF, DOCX, PNG, JPG, JPEG, or WEBP attachments are allowed.")
        );
    }

    callback(null, true);
};

export const uploadConcernAttachment = multer({
    storage: concernStorage,
    fileFilter: concernFileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1
    }
});
