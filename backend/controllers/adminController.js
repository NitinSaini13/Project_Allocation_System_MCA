import {
    createLookupTag,
    getSystemSettings,
    listLookupTags,
    updateLookupTagStatus,
    updateSystemSettings
} from "../services/adminService.js";
import { listActivityLogs, recordActivityLog } from "../services/auditLogService.js";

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
        await recordActivityLog({
            actor: req.user,
            action: "SETTINGS_UPDATED",
            module: "SETTINGS",
            entityType: "SYSTEM_SETTINGS",
            entityId: settings?.id || 1,
            entityLabel: settings?.department_name || "System Settings",
            description: `${req.user?.name || "Admin"} updated portal system settings.`
        });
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
        await recordActivityLog({
            actor: req.user,
            action: "LOOKUP_TAG_CREATED",
            module: "SETTINGS",
            entityType: "LOOKUP_TAG",
            entityId: tag?.id,
            entityLabel: tag?.label || tag?.code,
            description: `${req.user?.name || "Admin"} created ${tag?.tag_type || "lookup"} tag "${tag?.label || tag?.code}".`
        });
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
        await recordActivityLog({
            actor: req.user,
            action: "LOOKUP_TAG_TOGGLED",
            module: "SETTINGS",
            entityType: "LOOKUP_TAG",
            entityId: tag?.id || tagId,
            entityLabel: tag?.label || tag?.code || `#${tagId}`,
            description: `${req.user?.name || "Admin"} marked tag "${tag?.label || tagId}" as ${is_active ? "Active" : "Inactive"}.`
        });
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

export const getAdminActivityLogs = async (req, res) => {
    try {
        const { page, limit, search, module, action, actorRole } = req.query;
        const result = await listActivityLogs({
            page,
            limit,
            search,
            module,
            action,
            actorRole
        });
        return res.status(200).json({
            success: true,
            ...result
        });
    } catch (error) {
        console.error("getAdminActivityLogs error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to load activity logs."
        });
    }
};

