import {
    createLookupTag,
    getSystemSettings,
    listLookupTags,
    updateLookupTagStatus,
    updateSystemSettings
} from "../services/adminService.js";

export const fetchSystemSettings = async (req, res) => {
    try {
        const settings = await getSystemSettings();
        return res.status(200).json({
            success: true,
            settings
        });
    } catch (error) {
        console.error("fetchSystemSettings error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to load system settings."
        });
    }
};

export const saveSystemSettings = async (req, res) => {
    try {
        const settings = await updateSystemSettings(req.body || {});
        return res.status(200).json({
            success: true,
            message: "System settings updated successfully.",
            settings
        });
    } catch (error) {
        console.error("saveSystemSettings error:", error.message);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to update system settings."
        });
    }
};

export const getAdminLookupTags = async (req, res) => {
    try {
        const { tagType } = req.query;
        const tags = await listLookupTags({ tagType, includeInactive: true });
        return res.status(200).json({
            success: true,
            tags
        });
    } catch (error) {
        console.error("getAdminLookupTags error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to load lookup tags."
        });
    }
};

export const addAdminLookupTag = async (req, res) => {
    try {
        const tag = await createLookupTag(req.body || {});
        return res.status(201).json({
            success: true,
            message: "Lookup tag created.",
            tag
        });
    } catch (error) {
        console.error("addAdminLookupTag error:", error.message);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to create lookup tag."
        });
    }
};

export const toggleAdminLookupTag = async (req, res) => {
    try {
        const tagId = Number(req.params.id);
        if (!Number.isInteger(tagId) || tagId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid tag ID."
            });
        }

        const { is_active } = req.body || {};
        if (typeof is_active !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "is_active boolean is required."
            });
        }

        const tag = await updateLookupTagStatus(tagId, is_active);
        return res.status(200).json({
            success: true,
            message: "Lookup tag updated.",
            tag
        });
    } catch (error) {
        console.error("toggleAdminLookupTag error:", error.message);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to update lookup tag."
        });
    }
};

