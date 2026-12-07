import { randomBytes } from "crypto";
import path from "path";
import { Readable } from "stream";
import ExcelJS from "exceljs";

import {
    getAllAlumni,
    getAlumniInvitationStats,
    bulkImportAlumni,
    addAlumni,
    updateAlumni,
    deleteAlumni
} from "../services/alumniService.js";

import {
    createProjectForAlumni,
    getLookupTags
} from "../services/projectService.js";

import { isEmailConfigured, sendEmail } from "../services/emailService.js";
import { db } from "../config/db.js";

const ALLOWED_DURATIONS = [24, 48, 72, 120, 168, 360];

// Get all alumni
export const fetchAlumni = async (req, res) => {
    try {
        const alumni = await getAllAlumni({
            search: req.query.search || "",
            graduationYear: req.query.graduationYear || "",
            invitationStatus: req.query.invitationStatus || ""
        });

        return res.status(200).json({
            success: true,
            total: alumni.length,
            alumni
        });
    } catch (error) {
        console.error("Fetch alumni error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch alumni."
        });
    }
};

// Get alumni outreach funnel statistics
export const fetchAlumniStats = async (req, res) => {
    try {
        const stats = await getAlumniInvitationStats();
        return res.status(200).json({
            success: true,
            stats,
            smtpConfigured: isEmailConfigured()
        });
    } catch (error) {
        console.error("Fetch alumni stats error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to fetch alumni outreach statistics."
        });
    }
};

// Add new alumni
export const createAlumni = async (req, res) => {
    try {
        const { name, email } = req.body;

        if (!name || !email) {
            return res.status(400).json({
                success: false,
                message: "Name and email are required."
            });
        }

        const id = await addAlumni(req.body);

        return res.status(201).json({
            success: true,
            message: "Alumni added successfully.",
            id
        });
    } catch (error) {
        console.error("Create alumni error:", error.message);

        return res.status(error.code === "ER_DUP_ENTRY" ? 409 : 500).json({
            success: false,
            message: error.code === "ER_DUP_ENTRY"
                ? "This email already exists."
                : "Unable to add alumni."
        });
    }
};

// Update alumni
export const editAlumni = async (req, res) => {
    try {
        const { name, email } = req.body;

        if (!name || !email) {
            return res.status(400).json({
                success: false,
                message: "Name and email are required."
            });
        }

        const updated = await updateAlumni(req.params.id, req.body);

        if (!updated) {
            return res.status(404).json({
                success: false,
                message: "Alumni not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Alumni updated successfully."
        });
    } catch (error) {
        console.error("Update alumni error:", error.message);

        return res.status(error.code === "ER_DUP_ENTRY" ? 409 : 500).json({
            success: false,
            message: error.code === "ER_DUP_ENTRY"
                ? "This email already exists."
                : "Unable to update alumni."
        });
    }
};

// Delete alumni
export const removeAlumni = async (req, res) => {
    try {
        const deleted = await deleteAlumni(req.params.id);

        if (!deleted) {
            return res.status(404).json({
                success: false,
                message: "Alumni not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Alumni deleted successfully."
        });
    } catch (error) {
        console.error("Delete alumni error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to delete alumni."
        });
    }
};

const buildAlumniInviteEmailHtml = ({ alumniName, durationHours, invitationLink, customMessage = "" }) => `
    <div style="font-family: Arial, sans-serif; padding: 20px;">
        <h2>Hello ${alumniName},</h2>
        <p>You are invited to join the Project Allocation System Alumni Network.</p>
        <p>Connect with your institution, share real-world project ideas, and mentor future MCA students.</p>
        ${customMessage ? `<p style="background:#f8fafc;padding:12px;border-left:3px solid #0A4FD8;">${String(customMessage).replace(/[<>]/g, "")}</p>` : ""}
        <p>This invitation link is valid for <strong>${durationHours} hours</strong>.</p>
        <a href="${invitationLink}"
           style="background-color: #15803d;
           color: white;
           padding: 12px 20px;
           text-decoration: none;
           border-radius: 6px;
           display: inline-block;">
           Accept Invitation
        </a>
        <p>Please accept the invitation before it expires.</p>
        <p>Regards,<br>Team Project Allocation System</p>
    </div>
`;

const issueInvitationForAlumniRecord = async ({ alumni, durationHours, customMessage = "" }) => {
    const token = randomBytes(32).toString("hex");
    const expiryDate = new Date(Date.now() + durationHours * 60 * 60 * 1000);
    const clientUrl = (process.env.CLIENT_URL || "http://localhost:5173").replace(/\/$/, "");
    const invitationLink = `${clientUrl}/alumni/invitation?token=${token}`;

    await db.execute(
        `UPDATE alumni
         SET invite_token = ?,
             invite_expires_at = ?,
             invitation_status = 'INVITATION_SENT',
             last_contact_at = NOW()
         WHERE id = ?`,
        [token, expiryDate, alumni.id]
    );

    let emailDelivered = false;
    let warning = null;
    try {
        await sendEmail({
            to: alumni.email,
            subject: "Invitation to Join Project Allocation System Alumni Network",
            html: buildAlumniInviteEmailHtml({
                alumniName: alumni.name,
                durationHours,
                invitationLink,
                customMessage
            })
        });
        emailDelivered = true;
    } catch (emailErr) {
        warning = emailErr.code === "EMAIL_NOT_CONFIGURED"
            ? "SMTP email credentials are not configured; invitation link generated."
            : emailErr.message;
    }

    return {
        id: alumni.id,
        name: alumni.name,
        email: alumni.email,
        invitationLink,
        expiresAt: expiryDate,
        emailDelivered,
        warning
    };
};

// Bulk import alumni from Excel (.xlsx) or CSV (.csv)
export const importAlumniRecords = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please upload an .xlsx or .csv file."
            });
        }

        const ext = path.extname(req.file.originalname || "").toLowerCase();
        const workbook = new ExcelJS.Workbook();
        if (ext === ".csv") {
            await workbook.csv.read(Readable.from(req.file.buffer));
        } else {
            await workbook.xlsx.load(req.file.buffer);
        }

        const sheet = workbook.worksheets[0];
        if (!sheet || sheet.rowCount < 2) {
            return res.status(400).json({
                success: false,
                message: "Uploaded file contains no data rows."
            });
        }

        const headerRow = sheet.getRow(1);
        const colMap = {};
        headerRow.eachCell((cell, colNumber) => {
            const key = String(cell.value || "")
                .trim()
                .toLowerCase()
                .replace(/[^a-z0-9]/g, "");
            colMap[colNumber] = key;
        });

        const records = [];
        for (let rowIdx = 2; rowIdx <= sheet.rowCount; rowIdx++) {
            const row = sheet.getRow(rowIdx);
            const raw = {};
            row.eachCell((cell, colNumber) => {
                const header = colMap[colNumber];
                if (!header) return;
                const val = typeof cell.value === "object" && cell.value?.text
                    ? cell.value.text
                    : cell.value;
                raw[header] = val;
            });
            if (Object.keys(raw).length === 0) continue;

            records.push({
                name: raw.name || raw.fullname || raw.alumniname || "",
                email: raw.email || raw.emailaddress || "",
                graduationYear: raw.graduationyear || raw.batchyear || raw.passoutyear || raw.year || null,
                company: raw.company || raw.organization || "",
                designation: raw.designation || raw.role || raw.title || ""
            });
        }

        const summary = await bulkImportAlumni(records);
        return res.status(200).json({
            success: true,
            message: `Imported ${summary.imported} alumni (${summary.skipped} skipped).`,
            summary
        });
    } catch (error) {
        console.error("Bulk alumni import error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to process alumni import file."
        });
    }
};

// Send or resend invitation with selected expiry
export const sendAlumniInvitation = async (req, res) => {
    try {
        const { id } = req.params;
        const durationHours = Number(req.body?.durationHours || 168);

        if (!ALLOWED_DURATIONS.includes(durationHours)) {
            return res.status(400).json({
                success: false,
                message: "Select a valid invitation duration."
            });
        }

        const [rows] = await db.execute(
            "SELECT * FROM alumni WHERE id = ?",
            [id]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Alumni not found."
            });
        }

        const result = await issueInvitationForAlumniRecord({
            alumni: rows[0],
            durationHours,
            customMessage: req.body?.customMessage || ""
        });

        return res.status(200).json({
            success: true,
            message: result.emailDelivered
                ? "Invitation sent successfully."
                : "Invitation token generated and saved (SMTP email not configured on server).",
            ...result
        });

    } catch (error) {
        console.error("Alumni invitation error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to send invitation."
        });
    }
};

// Batch send alumni invitations
export const sendBatchAlumniInvitations = async (req, res) => {
    try {
        const { alumniIds, durationHours = 168, customMessage = "" } = req.body || {};
        const parsedDuration = Number(durationHours);

        if (!ALLOWED_DURATIONS.includes(parsedDuration)) {
            return res.status(400).json({
                success: false,
                message: "Select a valid invitation duration."
            });
        }

        if (!Array.isArray(alumniIds) || alumniIds.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Select at least one alumni record to invite."
            });
        }

        const cleanIds = [...new Set(alumniIds.map(Number).filter((n) => Number.isInteger(n) && n > 0))];
        if (cleanIds.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid alumni IDs selected."
            });
        }

        const placeholders = cleanIds.map(() => "?").join(",");
        const [rows] = await db.execute(
            `SELECT * FROM alumni WHERE id IN (${placeholders})`,
            cleanIds
        );

        const results = [];
        let emailDeliveredCount = 0;
        let emailFailedCount = 0;

        for (const alumni of rows) {
            const outcome = await issueInvitationForAlumniRecord({
                alumni,
                durationHours: parsedDuration,
                customMessage
            });
            if (outcome.emailDelivered) {
                emailDeliveredCount++;
            } else {
                emailFailedCount++;
            }
            results.push(outcome);
        }

        return res.status(200).json({
            success: true,
            message:
                emailDeliveredCount > 0
                    ? `Invitations processed for ${results.length} alumni (${emailDeliveredCount} emails sent).`
                    : `Invitation links generated for ${results.length} alumni (SMTP email not configured on server).`,
            smtpConfigured: isEmailConfigured(),
            updatedCount: results.length,
            emailDeliveredCount,
            emailFailedCount,
            results
        });
    } catch (error) {
        console.error("Batch alumni invitation error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to send batch alumni invitations."
        });
    }
};

// Get alumni invitation using token
const getAlumniByToken = async (token) => {
    const [rows] = await db.execute(
        `SELECT
            id,
            name,
            email,
            invite_expires_at,
            invitation_status,
            CASE
                WHEN invite_expires_at IS NOT NULL
                     AND invite_expires_at > NOW()
                THEN 1
                ELSE 0
            END AS is_valid
         FROM alumni
         WHERE invite_token = ?`,
        [token]
    );

    return rows[0] || null;
};

// Verify Alumni Invitation Token
export const verifyAlumniInvitation = async (req, res) => {
    try {
        const { token } = req.query;

        if (!token || !/^[a-f0-9]{64}$/i.test(token)) {
            return res.status(400).json({
                success: false,
                message: "A valid invitation token is required."
            });
        }

        const alumni = await getAlumniByToken(token);

        if (!alumni) {
            return res.status(404).json({
                success: false,
                message: "Invalid invitation link."
            });
        }

        if (!alumni.is_valid) {
            return res.status(410).json({
                success: false,
                message: "This invitation link has expired."
            });
        }

        if (alumni.invitation_status === "IDEA_SUBMITTED") {
            return res.status(409).json({
                success: false,
                message: "Project idea has already been submitted."
            });
        }

        await db.execute(
            `UPDATE alumni
             SET invitation_status = 'LINK_OPENED'
             WHERE id = ? AND invitation_status != 'IDEA_SUBMITTED'`,
            [alumni.id]
        );

        return res.status(200).json({
            success: true,
            message: "Invitation verified successfully.",
            alumni: {
                id: alumni.id,
                name: alumni.name,
                email: alumni.email
            }
        });

    } catch (error) {
        console.error("Invitation verification error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to verify invitation."
        });
    }
};

// Get Category, SDG and Domain options for Alumni form
export const getAlumniProjectLookups = async (req, res) => {
    try {
        const lookups = await getLookupTags();

        return res.status(200).json({
            success: true,
            message: "Project form options fetched successfully.",
            data: lookups
        });
    } catch (error) {
        console.error("Alumni project lookups error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch project form options."
        });
    }
};

// Submit project idea through a valid Alumni invitation
export const submitAlumniProjectIdea = async (req, res) => {
    try {
        const { token } = req.params;

        if (!token || !/^[a-f0-9]{64}$/i.test(token)) {
            return res.status(400).json({
                success: false,
                message: "A valid invitation token is required."
            });
        }

        const alumni = await getAlumniByToken(token);

        if (!alumni) {
            return res.status(404).json({
                success: false,
                message: "Invalid invitation link."
            });
        }

        if (!alumni.is_valid) {
            return res.status(410).json({
                success: false,
                message: "This invitation link has expired."
            });
        }

        if (alumni.invitation_status === "IDEA_SUBMITTED") {
            return res.status(409).json({
                success: false,
                message: "You have already submitted a project idea."
            });
        }

        const {
            title,
            description,
            category_id,
            sdg_id,
            domain_id,
            custom_domain,
            difficulty,
            tags,
            allow_multiple_teams
        } = req.body || {};

        if (
            !title ||
            !String(title).trim() ||
            !description ||
            !String(description).trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Project title and description are required."
            });
        }

        const hasValidDomain =
            (domain_id && domain_id !== "OTHER") ||
            (custom_domain && String(custom_domain).trim());
        if (!category_id || !sdg_id || !hasValidDomain) {
            return res.status(400).json({
                success: false,
                message: "Category, SDG and Domain are required."
            });
        }

        const project = await createProjectForAlumni({
            alumni_id: alumni.id,
            title,
            description,
            category_id,
            sdg_id,
            domain_id,
            custom_domain,
            difficulty,
            tags,
            allow_multiple_teams
        });

        await db.execute(
            `UPDATE alumni
             SET invitation_status = 'IDEA_SUBMITTED'
             WHERE id = ?
               AND invite_token = ?
               AND invite_expires_at > NOW()
               AND invitation_status != 'IDEA_SUBMITTED'`,
            [alumni.id, token]
        );

        return res.status(201).json({
            success: true,
            message: "Project idea submitted successfully. It is pending review.",
            data: project
        });

    } catch (error) {
        console.error("Alumni project submission error:", error.message);

        const isClientError =
            Boolean(error.statusCode) ||
            /required|Invalid|not found|not allowed|only|must be|cannot/i.test(
                error.message || ""
            );

        return res.status(error.statusCode || (isClientError ? 400 : 500)).json({
            success: false,
            message: error.statusCode || isClientError
                ? error.message
                : "Unable to submit project idea."
        });
    }
};