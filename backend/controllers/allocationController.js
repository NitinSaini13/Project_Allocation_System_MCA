import {
    AppError,
    buildAllocationsExcelWorkbook,
    bulkManageAllocations,
    bulkUpdateAllocationMilestones,
    decidePendingAllocation,
    deleteAllocationByFaculty,
    facultyAssignProject,
    getAllocationById,
    getAllocationLedger,
    getAssignmentOptions,
    getStudentActiveProject,
    studentSelectProject,
    updateAllocationFaculty,
    updateMilestoneStage
} from "../services/allocationService.js";
import { recordActivityLog } from "../services/auditLogService.js";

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
        const data = await getAssignmentOptions({
            courseId: req.query.courseId || null
        });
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
            courseId,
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
            courseId: courseId ?? null,
            targets,
            facultyId: requestedFacultyId,
            actorUser: req.user,
            batch,
            assignedDate,
            deadlineDate,
            remarks
        });

        await recordActivityLog({
            actor: req.user,
            action: "PROJECT_ASSIGNED",
            module: "ALLOCATIONS",
            entityType: "PROJECT_ALLOCATION",
            entityId: result.project?.id || projectId,
            entityLabel: result.project ? `${result.project.projectCode} — ${result.project.title}` : `Project #${projectId}`,
            description: `${req.user?.name || req.user?.role} assigned "${result.project?.title || `Project #${projectId}`}" to ${result.allocations.length} target(s).`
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
        const { projectId, courseId, remarks } = req.body;
        const allocation = await studentSelectProject({
            studentUserId: req.user.id,
            projectId: Number(projectId),
            courseId: courseId ?? null,
            remarks
        });

        await recordActivityLog({
            actor: req.user,
            action: "PROJECT_SELECTED",
            module: "ALLOCATIONS",
            entityType: "PROJECT_ALLOCATION",
            entityId: allocation?.id,
            entityLabel: `${allocation?.allocationCode || ""} — ${allocation?.projectTitle || ""}`.trim(),
            description: `${req.user?.name || "Student"} selected project "${allocation?.projectTitle || `#${projectId}`}" (${allocation?.allocationCode || ""}).`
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

        await recordActivityLog({
            actor: req.user,
            action: "ALLOCATION_DECIDED",
            module: "ALLOCATIONS",
            entityType: "PROJECT_ALLOCATION",
            entityId: allocation?.id || req.params.id,
            entityLabel: allocation?.allocationCode || `#${req.params.id}`,
            description: `${req.user?.name || req.user?.role} ${decision === "APPROVE" ? "approved" : "declined"} allocation ${allocation?.allocationCode || `#${req.params.id}`}.`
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

export const deleteAllocation = async (req, res) => {
    try {
        const deleted = await deleteAllocationByFaculty({
            allocationId: Number(req.params.id),
            actorUser: req.user
        });

        await recordActivityLog({
            actor: req.user,
            action: "ALLOCATION_DELETED",
            module: "ALLOCATIONS",
            entityType: "PROJECT_ALLOCATION",
            entityId: deleted.id,
            entityLabel: `${deleted.allocationCode} — ${deleted.projectTitle}`,
            description: `${req.user?.name || req.user?.role} deleted allocation ${deleted.allocationCode} (${deleted.projectTitle}).`
        });

        return res.status(200).json({
            success: true,
            message: `Allocation ${deleted.allocationCode} deleted.`,
            deleted
        });
    } catch (error) {
        return handleError(res, error, "Unable to delete allocation.");
    }
};

export const bulkManageAllocationsAction = async (req, res) => {
    try {
        const { allocationIds, action, remarks } = req.body || {};
        const result = await bulkManageAllocations({
            allocationIds,
            action,
            actorUser: req.user,
            remarks
        });

        await recordActivityLog({
            actor: req.user,
            action:
                result.action === "APPROVE"
                    ? "BULK_ALLOCATIONS_APPROVED"
                    : "BULK_ALLOCATIONS_DELETED",
            module: "ALLOCATIONS",
            entityType: "PROJECT_ALLOCATION",
            entityId: result.processedIds.join(",") || null,
            entityLabel: `${result.processedCount} allocation(s)`,
            description: `${req.user?.name || req.user?.role} bulk-${result.action === "APPROVE" ? "approved" : "deleted"} ${result.processedCount} allocation(s).`,
            metadata: {
                processedIds: result.processedIds,
                skippedCount: result.skipped.length
            }
        });

        return res.status(200).json({
            success: true,
            message:
                result.action === "APPROVE"
                    ? `${result.processedCount} allocation(s) approved${result.skipped.length ? ` (${result.skipped.length} skipped)` : ""}.`
                    : `${result.processedCount} allocation(s) deleted.`,
            ...result
        });
    } catch (error) {
        return handleError(res, error, "Unable to complete bulk allocation action.");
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
                courseId: req.query.courseId,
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
                courseId: req.query.courseId,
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
        const result = await getStudentActiveProject(req.user.id, req.query.courseId || null);
        return res.status(200).json({
            success: true,
            ...result
        });
    } catch (error) {
        return handleError(res, error, "Unable to fetch your active project.");
    }
};

export const updateAllocationMilestone = async (req, res) => {
    try {
        const {
            status,
            dueDate,
            completedAt,
            marksObtained,
            maxMarks,
            grade,
            evaluationRemarks,
            memberScores,
            applyToMembers
        } = req.body || {};
        const allocation = await updateMilestoneStage({
            allocationId: Number(req.params.id),
            stageOrder: req.params.stage,
            status,
            dueDate,
            completedAt,
            marksObtained,
            maxMarks,
            grade,
            evaluationRemarks,
            memberScores,
            applyToMembers: Boolean(applyToMembers),
            actorUser: req.user
        });

        await recordActivityLog({
            actor: req.user,
            action: "MILESTONE_UPDATED",
            module: "ALLOCATIONS",
            entityType: "PROJECT_ALLOCATION",
            entityId: allocation?.id || req.params.id,
            entityLabel: allocation?.allocationCode || `#${req.params.id}`,
            description: `${req.user?.name || req.user?.role} updated milestone stage ${req.params.stage} for allocation ${allocation?.allocationCode || `#${req.params.id}`}.`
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

export const bulkUpdateMilestones = async (req, res) => {
    try {
        const { stages } = req.body || {};
        const allocation = await bulkUpdateAllocationMilestones({
            allocationId: Number(req.params.id),
            stages,
            actorUser: req.user
        });

        await recordActivityLog({
            actor: req.user,
            action: "MILESTONES_BULK_UPDATED",
            module: "ALLOCATIONS",
            entityType: "PROJECT_ALLOCATION",
            entityId: allocation?.id || req.params.id,
            entityLabel: allocation?.allocationCode || `#${req.params.id}`,
            description: `${req.user?.name || req.user?.role} updated milestone stages & marks for allocation ${allocation?.allocationCode || `#${req.params.id}`}.`
        });

        return res.status(200).json({
            success: true,
            message: "Milestones and evaluation scores saved successfully.",
            allocation
        });
    } catch (error) {
        return handleError(res, error, "Unable to save milestone evaluation.");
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

        await recordActivityLog({
            actor: req.user,
            action: "MENTOR_UPDATED",
            module: "ALLOCATIONS",
            entityType: "PROJECT_ALLOCATION",
            entityId: allocation?.id || req.params.id,
            entityLabel: allocation?.allocationCode || `#${req.params.id}`,
            description: `${req.user?.name || req.user?.role} updated faculty mentor on ${allocation?.allocationCode || `#${req.params.id}`} to ${allocation?.facultyName || "No faculty assigned"}.`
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
