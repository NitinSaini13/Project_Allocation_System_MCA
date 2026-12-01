import {
    getAllAlumni,
    addAlumni,
    updateAlumni,
    deleteAlumni
} from "../services/alumniService.js";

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