import {
    exportDepartmentReportExcel,
    getAdminDashboardAnalytics,
    getFacultyDashboardAnalytics
} from "../services/analyticsService.js";

export const fetchAdminAnalytics = async (req, res) => {
    try {
        const { batch } = req.query;
        const analytics = await getAdminDashboardAnalytics({ batch });
        return res.status(200).json({
            success: true,
            analytics
        });
    } catch (error) {
        console.error("fetchAdminAnalytics error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to load department analytics."
        });
    }
};

export const fetchFacultyAnalytics = async (req, res) => {
    try {
        const targetFacultyId =
            req.user.role === "ADMIN" && req.query.facultyId
                ? Number(req.query.facultyId)
                : req.user.id;

        const analytics = await getFacultyDashboardAnalytics(targetFacultyId);
        return res.status(200).json({
            success: true,
            analytics
        });
    } catch (error) {
        console.error("fetchFacultyAnalytics error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to load faculty analytics."
        });
    }
};

export const downloadDepartmentReport = async (req, res) => {
    try {
        const { batch } = req.query;
        const workbook = await exportDepartmentReportExcel({ batch });

        res.setHeader(
            "Content-Type",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        );
        res.setHeader(
            "Content-Disposition",
            `attachment; filename="department-analytics-report.xlsx"`
        );

        await workbook.xlsx.write(res);
        res.end();
    } catch (error) {
        console.error("downloadDepartmentReport error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to export department analytics report."
        });
    }
};

