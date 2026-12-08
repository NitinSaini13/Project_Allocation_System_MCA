export const MILESTONE_STAGES = [
    { stageOrder: 1, title: "Proposal approved", isMinor: false },
    { stageOrder: 2, title: "Presentation 1", isMinor: true },
    { stageOrder: 3, title: "MSE1 Evaluation", isMinor: false },
    { stageOrder: 4, title: "Presentation 2", isMinor: true },
    { stageOrder: 5, title: "MSE2 Evaluation", isMinor: false },
    { stageOrder: 6, title: "Presentation 3", isMinor: true },
    { stageOrder: 7, title: "ESE Evaluation", isMinor: false }
];

export const VALID_MILESTONE_STATUSES = ["COMPLETED", "CURRENT", "UPCOMING"];
export const VALID_ALLOCATION_STATUSES = [
    "PENDING_APPROVAL",
    "ASSIGNED",
    "IN_PROGRESS",
    "CHANGED",
    "COMPLETED"
];
export const VALID_ALLOCATION_TYPES = [
    "STUDENT_SELECTED",
    "FACULTY_ASSIGNED",
    "FACULTY_REASSIGNED"
];

/**
 * Generates an auditable allocation code (e.g., AL-250001) from the auto-increment ID.
 */
export const formatAllocationCode = (insertId) => {
    const numericId = Number(insertId);
    const codeNumber = 250000 + numericId;
    return `AL-${codeNumber}`;
};

/**
 * Normalizes a Date or YYYY-MM-DD input into a YYYY-MM-DD SQL date string.
 */
export const toSqlDate = (value) => {
    if (!value) return null;
    if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
        return value.trim();
    }
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return null;
    return parsed.toISOString().slice(0, 10);
};

/**
 * Computes evenly spaced due dates for the 5 milestone stages between start and deadline.
 */
export const buildMilestoneSeedRows = ({
    assignedDate,
    deadlineDate,
    pendingApproval = false
}) => {
    const startStr = toSqlDate(assignedDate) || toSqlDate(new Date());
    const endStr = toSqlDate(deadlineDate);

    const startMs = new Date(`${startStr}T00:00:00Z`).getTime();
    const endMs = endStr ? new Date(`${endStr}T00:00:00Z`).getTime() : null;
    const spanMs = endMs && endMs > startMs ? endMs - startMs : null;

    return MILESTONE_STAGES.map((stage, index) => {
        let dueDate = null;
        if (spanMs !== null) {
            const ratio = index / (MILESTONE_STAGES.length - 1);
            dueDate = new Date(startMs + Math.round(spanMs * ratio))
                .toISOString()
                .slice(0, 10);
        } else if (stage.stageOrder === 1) {
            dueDate = startStr;
        }

        let status = "UPCOMING";
        let completedAt = null;

        if (pendingApproval) {
            status = stage.stageOrder === 1 ? "CURRENT" : "UPCOMING";
        } else if (stage.stageOrder === 1) {
            status = "COMPLETED";
            completedAt = startStr;
        } else if (stage.stageOrder === 2) {
            status = "CURRENT";
        }

        return {
            stageOrder: stage.stageOrder,
            title: stage.title,
            dueDate,
            completedAt,
            status
        };
    });
};

/**
 * Calculates overall progress percentage and allocation status from 5 milestone statuses.
 */
export const computeAllocationProgress = (milestones, currentStatus) => {
    if (currentStatus === "PENDING_APPROVAL" || currentStatus === "CHANGED") {
        return {
            progressPercent: 0,
            nextStatus: currentStatus
        };
    }

    const totalStages = milestones.length || MILESTONE_STAGES.length;
    const completedCount = milestones.filter((m) => m.status === "COMPLETED").length;
    const progressPercent = Math.round((completedCount / totalStages) * 100);

    let nextStatus = "ASSIGNED";
    if (completedCount === totalStages) {
        nextStatus = "COMPLETED";
    } else if (completedCount >= 1) {
        nextStatus = "IN_PROGRESS";
    }

    return { progressPercent, nextStatus };
};
