import {
    AppError,
    buildAllocationsExcelWorkbook,
    decidePendingAllocation,
    facultyAssignProject,
    getAllocationById,
    getAllocationLedger,
    getAssignmentOptions,
    getStudentActiveProject,
    studentSelectProject,
    updateAllocationFaculty,
    updateMilestoneStage
} from "../services/allocationService.js";

const handleError = (res, error, fallbackMessage) => {
    if (error instanceof AppError) {
        return res.status(error.statusCode).json({
            success: false,
            message: error.message
        });
    }

    console.error(`${fallbackMessage}:`, error);
    return res.status(500).json({
        success: false,
        message: fallbackMessage
    });
};

export const fetchAssignmentOptions = async (req, res) => {
    try {
        const data = await getAssignmentOptions();
        return res.status(200).json({
            success: true,
            ...data
        });
    } catch (error) {
        return handleError(res, error, "Unable to fetch assignment options.");
    }
};

export const assignProjectByFaculty = async (req, res) => {
    try {
        const {
            projectId,
            targets,
            facultyId,
            batch,
            assignedDate,
            deadlineDate,
            remarks
        } = req.body;

        const requestedFacultyId =
            req.user.role === "FACULTY"
                ? req.user.id
                : facultyId === "" || facultyId === undefined || facultyId === null
                  ? null
                  : Number(facultyId);

        const result = await facultyAssignProject({
            projectId: Number(projectId),
            targets,
            facultyId: requestedFacultyId,
            actorUser: req.user,
            batch,
            assignedDate,
            deadlineDate,
            remarks
        });

        return res.status(201).json({
            success: true,
            message: `Project assigned to ${result.allocations.length} target(s) successfully.`,
            ...result
        });
    } catch (error) {
        return handleError(res, error, "Unable to assign project.");
    }
};

export const selectProjectByStudent = async (req, res) => {
    try {
        const { projectId, remarks } = req.body;
        const allocation = await studentSelectProject({
            studentUserId: req.user.id,
            projectId: Number(projectId),
            remarks
        });

        return res.status(201).json({
            success: true,
            message:
                allocation.status === "PENDING_APPROVAL"
                    ? "Project selected and submitted for faculty approval."
                    : "Project selected and allocated successfully.",
            allocation
        });
    } catch (error) {
        return handleError(res, error, "Unable to select project.");
    }
};

export const reviewPendingAllocation = async (req, res) => {
    try {
        const { decision, remarks } = req.body;
        const allocation = await decidePendingAllocation({
            allocationId: Number(req.params.id),
            decision: String(decision || "").toUpperCase(),
            actorUser: req.user,
            remarks
        });

        return res.status(200).json({
            success: true,
            message: `Allocation ${decision === "APPROVE" ? "approved" : "declined"}.`,
            allocation
        });
    } catch (error) {
        return handleError(res, error, "Unable to update allocation decision.");
    }
};

export const listAllocations = async (req, res) => {
    try {
        const result = await getAllocationLedger(
            {
                page: req.query.page,
                limit: req.query.limit,
                search: req.query.search,
                batch: req.query.batch,
                allocationType: req.query.allocationType,
                status: req.query.status,
                scope: req.query.scope
            },
            req.user
        );

        return res.status(200).json({
            success: true,
            ...result
        });
    } catch (error) {
        return handleError(res, error, "Unable to fetch project allocations.");
    }
};

export const fetchAllocationDetail = async (req, res) => {
    try {
        const allocation = await getAllocationById(Number(req.params.id), req.user);
        return res.status(200).json({
            success: true,
            allocation
        });
    } catch (error) {
        return handleError(res, error, "Unable to fetch allocation details.");
    }
};

export const exportAllocations = async (req, res) => {
    try {
        const workbook = await buildAllocationsExcelWorkbook(
            {
                search: req.query.search,
                batch: req.query.batch,
                allocationType: req.query.allocationType,
                status: req.query.status,
                scope: req.query.scope
            },
            req.user
        );

        res.setHeader(
            "Content-Type",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        );
        res.setHeader(
            "Content-Disposition",
            'attachment; filename="project-allocations.xlsx"'
        );

        await workbook.xlsx.write(res);
        return res.end();
    } catch (error) {
        return handleError(res, error, "Unable to export allocations.");
    }
};

export const fetchMyProject = async (req, res) => {
    try {
        const allocation = await getStudentActiveProject(req.user.id);
        return res.status(200).json({
            success: true,
            allocation
        });
    } catch (error) {
        return handleError(res, error, "Unable to fetch your active project.");
    }
};

export const updateAllocationMilestone = async (req, res) => {
    try {
        const { status, dueDate, completedAt } = req.body;
        const allocation = await updateMilestoneStage({
            allocationId: Number(req.params.id),
            stageOrder: req.params.stage,
            status,
            dueDate,
            completedAt,
            actorUser: req.user
        });

        return res.status(200).json({
            success: true,
            message: "Milestone updated successfully.",
            allocation
        });
    } catch (error) {
        return handleError(res, error, "Unable to update milestone.");
    }
};

export const assignAllocationFaculty = async (req, res) => {
    try {
        const { facultyId } = req.body || {};
        const allocation = await updateAllocationFaculty({
            allocationId: Number(req.params.id),
            facultyId,
            actorUser: req.user
        });

        return res.status(200).json({
            success: true,
            message: allocation.facultyId
                ? `Faculty mentor assigned: ${allocation.facultyName}.`
                : "Faculty mentor unassigned.",
            allocation
        });
    } catch (error) {
        return handleError(res, error, "Unable to update faculty mentor.");
    }
};
