
import multer from "multer";
import path from "path";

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
