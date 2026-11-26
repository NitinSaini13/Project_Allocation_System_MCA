
import ExcelJS from "exceljs";
import { db } from "../config/db.js";
import { createUser } from "../services/userService.js";
import { requestPasswordSetupOrReset } from "../services/passwordService.js";

// Existing individual account creation - preserved.
export const createInternalUser =async(req, res) => {
    let createdUser = null;

    try {
        const {name,email,collegeId,role }=req.body;

        createdUser=await createUser({
            name,
            email,
            collegeId,
            role,
            createdBy:req.user.id
        });

        await requestPasswordSetupOrReset(createdUser.email);

        return res.status(201).json({
            success:true,
            message:"Account created and activation email sent.",
            user:createdUser
        });

    } catch (error) {
        if (createdUser) {
            try {
                await db.execute(
                    "DELETE FROM users WHERE id = ? AND password_hash IS NULL",
                    [createdUser.id]
                );
            } catch (cleanupError) {
                console.error("Account cleanup failed:", cleanupError.message);
            }
        }

        console.error("User creation error:", error.message);

        return res.status(400).json({
            success: false,
            message: error.message || "Unable to create account."
        });
    }
};


// Convert Excel cell values into strings.
const getCellValue=(row,columnIndex) => {
    return String(row.getCell(columnIndex).text || "").trim();
};


// Common Excel import function for Students and Faculty.
const importUsersByRole=async(req, res, role) => {
    try {
        if (!req.file){
            return res.status(400).json({
                success:false,
                message:"Please upload an Excel file."
            });
        }

        const workbook=new ExcelJS.Workbook();

        try {
            await workbook.xlsx.load(req.file.buffer);
        } catch {
            return res.status(400).json({
                success:false,
                message:"Invalid Excel file. Please upload a valid .xlsx file."
            });
        }

        const worksheet = workbook.worksheets[0];

        if (!worksheet) {
            return res.status(400).json({
                success:false,
                message:"The Excel file contains no worksheet."
            });
        }

        // Read column headings from the first row.
        const headerRow =worksheet.getRow(1);
        const headers ={};

        headerRow.eachCell((cell, columnNumber) => {
            const header = cell.text.trim().toLowerCase();
            if (header) {
                headers[header]=columnNumber;
            }
        });

        const requiredColumns =
            role === "STUDENT"
                ? ["name","email","collegeid","section"]
                : ["name","email","collegeid"];

        const missingColumns = requiredColumns.filter(
            column => !headers[column]
        );

        if (missingColumns.length > 0) {
            return res.status(400).json({
                success: false,
                message: "Required Excel columns are missing.",
                missingColumns
            });
        }

        // Collect non-empty data rows.
        const dataRows = [];

        for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber++) {
            const row = worksheet.getRow(rowNumber);

            if (row.hasValues) {
                dataRows.push(row);
            }
        }

        if (dataRows.length === 0) {
            return res.status(400).json({
                success: false,
                message: "No student or faculty records found in the Excel file."
            });
        }

        if (dataRows.length > 500) {
            return res.status(400).json({
                success: false,
                message: "Maximum 500 records are allowed per import."
            });
        }

        const created = [];
        const failed = [];
        const emailFailed = [];

        const seenEmails = new Set();
        const seenCollegeIds = new Set();

        // Process each record independently.
        for (const row of dataRows) {
            const rowNumber = row.number;

            const name = getCellValue(row, headers.name);
            const email = getCellValue(row, headers.email).toLowerCase();
            const collegeId = getCellValue(row, headers.collegeid);
            const section =
                role === "STUDENT"
                    ? getCellValue(row, headers.section)
                    : null;

            try {
                if(!name || !email || !collegeId) {
                    throw new Error(
                        "Name, email and college ID are required."
                    );
                }

                if(role === "STUDENT" && !section) {
                    throw new Error("Student section is required.");
                }

                if(seenEmails.has(email)) {
                    throw new Error("Duplicate email within this Excel file.");
                }

                if(seenCollegeIds.has(collegeId.toLowerCase())) {
                    throw new Error("Duplicate college ID within this Excel file.");
                }

                const user=await createUser({
                    name,
                    email,
                    collegeId,
                    role,
                    section,
                    createdBy: req.user.id
                });

                seenEmails.add(email);
                seenCollegeIds.add(collegeId.toLowerCase());

                created.push({
                    row: rowNumber,
                    ...user
                });

                // Email failure does not delete the created account.
                try {
                    await requestPasswordSetupOrReset(user.email);
                } catch (emailError) {
                    console.error(
                        `Activation email failed for ${user.email}:`,
                        emailError.message
                    );

                    emailFailed.push({
                        row: rowNumber,
                        email: user.email,
                        message: "Account created, but activation email failed."
                    });
                }

            } catch (error) {
                failed.push({
                    row: rowNumber,
                    name,
                    email,
                    collegeId,
                    message: error.message
                });
            }
        }

        return res.status(200).json({
            success: true,
            message: `${role} import completed.`,
            summary: {
                total: dataRows.length,
                created: created.length,
                failed: failed.length,
                emailFailed: emailFailed.length
            },
            created,
            failed,
            emailFailed
        });

    } catch (error) {
        console.error("Excel import error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to process Excel import."
        });
    }
};


// Student Excel import.
export const importStudents = async (req, res) => {
    return importUsersByRole(req, res, "STUDENT");
};


// Faculty Excel import.
export const importFaculty = async (req, res) => {
    return importUsersByRole(req, res, "FACULTY");
};
