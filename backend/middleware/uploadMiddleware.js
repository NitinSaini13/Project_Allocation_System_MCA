
import multer from "multer";
import path from "path";

const storage=multer.memoryStorage();

const fileFilter=(req, file, callback)=>{
    const extension=path.extname(file.originalname).toLowerCase();

    if (extension!==".xlsx") {
        return callback(
            new Error("Only .xlsx Excel files are allowed.")
        );
    }

    callback(null, true);
};

export const uploadExcel=multer({
    storage,
    fileFilter,
    limits:{
        fileSize:5*1024*1024 // 5 MB
    }
});
