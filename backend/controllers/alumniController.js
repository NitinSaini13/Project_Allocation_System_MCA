import { randomBytes } from "crypto";

import {
    getAllAlumni,
    addAlumni,
    updateAlumni,
    deleteAlumni
} from "../services/alumniService.js";

import {
    createProjectForAlumni,
    getLookupTags
} from "../services/projectService.js";

import { sendEmail } from "../services/emailService.js";
import { db } from "../config/db.js";

const ALLOWED_DURATIONS = [24, 48, 72, 120, 168, 360];

// Get all alumni
export const fetchAlumni = async (req, res) => {
    try {
        const search = req.query.search || "";
        const alumni = await getAllAlumni(search);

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

// Send or resend invitation with selected expiry
export const sendAlumniInvitation = async (req, res) => {
    try {
        const { id } = req.params;
        const durationHours = Number(req.body.durationHours);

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

        const alumni = rows[0];
        const token = randomBytes(32).toString("hex");

        const expiryDate = new Date(
            Date.now() + durationHours * 60 * 60 * 1000
        );

        const invitationLink =
            `${process.env.CLIENT_URL}/alumni/invitation?token=${token}`;

        await db.execute(
            `UPDATE alumni
             SET invite_token = ?,
                 invite_expires_at = ?,
                 invitation_status = 'INVITATION_SENT',
                 last_contact_at = NOW()
             WHERE id = ?`,
            [token, expiryDate, id]
        );

        await sendEmail({
            to: alumni.email,
            subject: "Invitation to Join ProjectHub Alumni Network",
            html: `
                <div style="font-family: Arial, sans-serif; padding: 20px;">
                    <h2>Hello ${alumni.name},</h2>
                    <p>You are invited to join the ProjectHub Alumni Network.</p>
                    <p>Connect with your institution, share your experience
                    and contribute to future students.</p>
                    <p>This invitation link is valid for
                    <strong>${durationHours} hours</strong>.</p>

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
                    <p>Regards,<br>Team ProjectHub</p>
                </div>
            `
        });

        return res.status(200).json({
            success: true,
            message: "Invitation sent successfully.",
            expiresAt: expiryDate
        });

    } catch (error) {
        console.error("Alumni invitation error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to send invitation."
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

        if (!category_id || !sdg_id || !domain_id) {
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