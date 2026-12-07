import formatStatusLabel from "../../utils/formatLabel";

const approvalStyles = {
    APPROVED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    PENDING_REVIEW: "bg-amber-50 text-amber-700 ring-amber-200",
    REJECTED: "bg-red-50 text-red-700 ring-red-200",
};

const availabilityStyles = {
    AVAILABLE: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    FACULTY_ASSIGNED: "bg-sky-50 text-sky-700 ring-sky-200",
    SELECTED: "bg-orange-50 text-orange-700 ring-orange-200",
};

const difficultyStyles = {
    EASY: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    INTERMEDIATE: "bg-violet-50 text-violet-700 ring-violet-200",
    ADVANCED: "bg-rose-50 text-rose-700 ring-rose-200",
};

const difficultyLabels = {
    EASY: "Easy",
    INTERMEDIATE: "Intermediate",
    ADVANCED: "Advanced",
};

const contributorStyles = {
    ADMIN: "bg-[#EDF3FF] text-[#23418F] ring-blue-200",
    FACULTY: "bg-violet-50 text-violet-700 ring-violet-200",
    ALUMNI: "bg-teal-50 text-teal-700 ring-teal-200",
};

const baseBadge =
    "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset whitespace-nowrap";

export function ApprovalBadge({ status }) {
    return (
        <span className={`${baseBadge} ${approvalStyles[status] || approvalStyles.PENDING_REVIEW}`}>
            {formatStatusLabel(status, "Pending Review")}
        </span>
    );
}

export function AvailabilityPill({ status }) {
    return (
        <span className={`${baseBadge} ${availabilityStyles[status] || availabilityStyles.AVAILABLE}`}>
            {formatStatusLabel(status, "Available")}
        </span>
    );
}

export function DifficultyBadge({ difficulty }) {
    return (
        <span className={`${baseBadge} ${difficultyStyles[difficulty] || difficultyStyles.INTERMEDIATE}`}>
            {difficultyLabels[difficulty] || formatStatusLabel(difficulty, "Intermediate")}
        </span>
    );
}

export function ContributorBadge({ type }) {
    return (
        <span className={`${baseBadge} ${contributorStyles[type] || contributorStyles.ADMIN}`}>
            {formatStatusLabel(type, "Admin")}
        </span>
    );
}

export function LookupBadge({ label: badgeLabel }) {
    if (!badgeLabel) return null;
    return (
        <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-inset ring-slate-200">
            {badgeLabel}
        </span>
    );
}
