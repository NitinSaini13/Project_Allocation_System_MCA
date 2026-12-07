import formatStatusLabel from "../../utils/formatLabel";

const BADGE_STYLES = {
    // Allocation statuses
    ASSIGNED: {
        label: "Assigned",
        classes: "bg-blue-50 text-blue-700 border-blue-200"
    },
    IN_PROGRESS: {
        label: "In Progress",
        classes: "bg-indigo-50 text-[#23418F] border-indigo-200"
    },
    PENDING_APPROVAL: {
        label: "Pending Approval",
        classes: "bg-amber-50 text-amber-700 border-amber-200"
    },
    CHANGED: {
        label: "Changed",
        classes: "bg-slate-100 text-slate-600 border-slate-200"
    },
    COMPLETED: {
        label: "Completed",
        classes: "bg-emerald-50 text-emerald-700 border-emerald-200"
    },

    // Allocation types
    FACULTY_ASSIGNED: {
        label: "Faculty Assigned",
        classes: "bg-violet-50 text-violet-700 border-violet-200"
    },
    STUDENT_SELECTED: {
        label: "Student Selected",
        classes: "bg-cyan-50 text-cyan-700 border-cyan-200"
    },
    FACULTY_REASSIGNED: {
        label: "Faculty Reassigned",
        classes: "bg-orange-50 text-orange-700 border-orange-200"
    },

    // Availability & difficulty
    AVAILABLE: {
        label: "Available",
        classes: "bg-emerald-50 text-emerald-700 border-emerald-200"
    },
    SELECTED: {
        label: "Selected",
        classes: "bg-cyan-50 text-cyan-700 border-cyan-200"
    },
    EASY: {
        label: "Easy",
        classes: "bg-emerald-50 text-emerald-700 border-emerald-200"
    },
    INTERMEDIATE: {
        label: "Intermediate",
        classes: "bg-sky-50 text-sky-700 border-sky-200"
    },
    ADVANCED: {
        label: "Advanced",
        classes: "bg-rose-50 text-rose-700 border-rose-200"
    },

    // Milestone states
    CURRENT: {
        label: "Current",
        classes: "bg-blue-50 text-[#0A4FD8] border-blue-200"
    },
    UPCOMING: {
        label: "Upcoming",
        classes: "bg-slate-50 text-slate-500 border-slate-200"
    }
};

function AllocationStatusBadge({ value, className = "" }) {
    const config = BADGE_STYLES[value] || {
        label: formatStatusLabel(value, "Unknown"),
        classes: "bg-slate-100 text-slate-600 border-slate-200"
    };

    return (
        <span
            className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${config.classes} ${className}`}
        >
            {config.label}
        </span>
    );
}

export default AllocationStatusBadge;
