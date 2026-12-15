import { CheckCircle2, ClipboardList, Trash2, Users, X } from "lucide-react";

const AVAILABILITY_OPTIONS = [
    { value: "AVAILABLE", label: "Available" },
    { value: "FACULTY_ASSIGNED", label: "Faculty Assigned" },
    { value: "SELECTED", label: "Selected" },
];

const AVAILABILITY_BADGE_MAP = {
    AVAILABLE: {
        label: "Available",
        pill: "bg-emerald-50 text-emerald-700",
        dot: "bg-emerald-500",
    },
    FACULTY_ASSIGNED: {
        label: "Faculty Assigned",
        pill: "bg-blue-50 text-blue-700",
        dot: "bg-blue-500",
    },
    SELECTED: {
        label: "Selected",
        pill: "bg-blue-50 text-blue-700",
        dot: "bg-blue-500",
    },
};

const DIFFICULTY_LABELS = {
    EASY: "Easy",
    INTERMEDIATE: "Intermediate",
    ADVANCED: "Advanced",
};

const DEFAULT_OUTCOMES = [
    "Functional end-to-end prototype",
    "Validated model or system performance",
    "Technical documentation and deployment guide",
];

// eslint-disable-next-line react-refresh/only-export-components
export const canEditProject = (
    project,
    role,
    currentUserId = null,
    hasAssignedSection = true
) => {
    if (!project) return false;
    if (role === "ADMIN") return true;
    if (role !== "FACULTY") return false;
    if (hasAssignedSection) return true;

    const ownerFacultyId =
        project.faculty_id ??
        (project.contributor_type === "FACULTY" ? project.contributor_id : null);

    return (
        project.contributor_type === "FACULTY" &&
        ownerFacultyId !== null &&
        ownerFacultyId !== undefined &&
        currentUserId !== null &&
        currentUserId !== undefined &&
        Number(ownerFacultyId) === Number(currentUserId)
    );
};

const normalizeOutcomes = (rawOutcomes) => {
    if (Array.isArray(rawOutcomes) && rawOutcomes.length > 0) {
        return rawOutcomes;
    }
    if (typeof rawOutcomes === "string" && rawOutcomes.trim()) {
        return rawOutcomes
            .split(/\r?\n/)
            .map((line) => line.replace(/^[-•*]\s*/, "").trim())
            .filter(Boolean);
    }
    return DEFAULT_OUTCOMES;
};

export function ProjectDetailsCard({
    project,
    role,
    currentUserId,
    hasAssignedSection = true,
    onClose,
    onEdit,
    onDelete,
    onSelect,
    onAssign,
    onMultiTeamToggle,
    onAvailabilityChange,
    selectDisabled = false,
    selectLabel = "Select Project",
    actionLoading = false,
}) {
    if (!project) return null;

    const isMultiTeam = Boolean(
        project.allow_multiple_teams ?? project.multi_team_eligible
    );
    const allowManageProject = canEditProject(
        project,
        role,
        currentUserId,
        hasAssignedSection
    );
    const canManageMultiTeam =
        allowManageProject && typeof onMultiTeamToggle === "function";
    const canDeleteProject =
        allowManageProject && typeof onDelete === "function";
    const canAssignProject =
        (role === "ADMIN" || role === "FACULTY") &&
        typeof onAssign === "function" &&
        (project.availability_status === "AVAILABLE" || isMultiTeam);
    const availabilityMeta =
        AVAILABILITY_BADGE_MAP[project.availability_status] || AVAILABILITY_BADGE_MAP.AVAILABLE;

    const showEditButton = typeof onEdit === "function" && allowManageProject;

    const showSelectButton =
        role === "STUDENT" &&
        project.availability_status === "AVAILABLE" &&
        typeof onSelect === "function";

    const problemStatement =
        project.problem_statement ||
        "Current systems rely on fragmented and reactive processes, creating avoidable delays, operational cost and poor visibility for stakeholders.";
    const proposedSolution =
        project.proposed_solution ||
        "Design a secure, measurable platform with real-time data capture, actionable insights and a simple workflow for end users.";
    const outcomes = normalizeOutcomes(project.expected_outcomes ?? project.expected_outcome);
    const contributorTypeLabel = project.contributor_type
        ? project.contributor_type.charAt(0) + project.contributor_type.slice(1).toLowerCase()
        : "Admin";

    const metadataRows = [
        { label: "Contributor Type", value: contributorTypeLabel },
        { label: "Category", value: project.category_name || "—" },
        {
            label: "Sustainable Goal",
            value:
                project.sdg_code && project.sdg_name
                    ? `${project.sdg_code} — ${project.sdg_name}`
                    : project.sdg_code || project.sdg_name || "—",
        },
        { label: "Domain", value: project.domain_name || "—" },
        {
            label: "Technology",
            value: Array.isArray(project.tags) && project.tags.length > 0 ? project.tags.join(", ") : "—",
        },
        {
            label: "Difficulty",
            value: DIFFICULTY_LABELS[project.difficulty] || project.difficulty || "Intermediate",
        },
        { label: "Duration", value: project.duration || "12–16 weeks" },
        {
            label: "Team Capacity Mode",
            value:
                project.available_seats ||
                (isMultiTeam ? "2+ Teams Allowed" : "Single Team / Student"),
        },
    ];

    return (
        <div className="flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
            {/* Modal / Card Top Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
                <div>
                    <h2 className="text-[18px] font-semibold tracking-tight text-slate-900">
                        Project Idea Details
                    </h2>
                    <p className="mt-0.5 text-[12.5px] text-slate-500">
                        ProjectHub · KIET Department Portal
                    </p>
                </div>
                {onClose && (
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                        aria-label="Close project details"
                    >
                        <X size={20} />
                    </button>
                )}
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5">
                {/* Identity Row */}
                <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                        <span className="inline-flex rounded-md bg-[#EDF3FF] px-2.5 py-1 font-mono text-[11.5px] font-semibold text-[#1E3A8A]">
                            {project.project_code}
                        </span>
                        <h3 className="mt-2.5 text-[22px] font-semibold tracking-tight text-slate-900">
                            {project.title}
                        </h3>
                        <p className="mt-1 text-[13px] text-slate-500">
                            Contributed by {project.contributor_name || "Department Admin"}
                        </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <span
                            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-[12px] font-medium whitespace-nowrap ${
                                isMultiTeam
                                    ? "bg-[#EDF3FF] text-[#1E3A8A]"
                                    : "bg-slate-100 text-slate-600"
                            }`}
                        >
                            <Users size={13} />
                            {isMultiTeam ? "2+ Teams Allowed" : "Single Team"}
                        </span>
                        <span
                            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-[12px] font-medium whitespace-nowrap ${availabilityMeta.pill}`}
                        >
                            <span className={`h-1.5 w-1.5 rounded-full ${availabilityMeta.dot}`} />
                            {availabilityMeta.label}
                        </span>
                    </div>
                </div>

                {/* Two-column Details Section */}
                <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
                    {/* Left narrative */}
                    <div className="space-y-5 lg:col-span-7">
                        <div>
                            <h4 className="text-[13px] font-semibold text-slate-800">
                                Project description
                            </h4>
                            <p className="mt-1.5 whitespace-pre-wrap text-[13.5px] leading-relaxed text-slate-500">
                                {project.description}
                            </p>
                        </div>

                        <div>
                            <h4 className="text-[13px] font-semibold text-slate-800">
                                Problem statement
                            </h4>
                            <p className="mt-1.5 whitespace-pre-wrap text-[13.5px] leading-relaxed text-slate-500">
                                {problemStatement}
                            </p>
                        </div>

                        <div>
                            <h4 className="text-[13px] font-semibold text-slate-800">
                                Proposed solution
                            </h4>
                            <p className="mt-1.5 whitespace-pre-wrap text-[13.5px] leading-relaxed text-slate-500">
                                {proposedSolution}
                            </p>
                        </div>

                        <div>
                            <h4 className="text-[13px] font-semibold text-slate-800">
                                Expected outcomes
                            </h4>
                            <ul className="mt-1.5 space-y-1 pl-4 text-[13.5px] leading-relaxed text-slate-500">
                                {outcomes.map((item) => (
                                    <li key={item}>{item}</li>
                                ))}
                            </ul>
                        </div>
                    </div>

                    {/* Right specification card */}
                    <div className="space-y-4 lg:col-span-5">
                        <div className="rounded-xl bg-slate-50/90 px-5 py-2">
                            {metadataRows.map((row) => (
                                <div
                                    key={row.label}
                                    className="flex items-center justify-between gap-4 border-b border-slate-200/70 py-3 last:border-b-0"
                                >
                                    <span className="shrink-0 text-[13px] text-slate-500">
                                        {row.label}
                                    </span>
                                    <span className="text-right text-[13px] font-semibold text-slate-900">
                                        {row.value}
                                    </span>
                                </div>
                            ))}
                        </div>

                        {canManageMultiTeam && (
                            <div className="rounded-xl border border-blue-200 bg-[#F7F9FE] p-4">
                                <div className="flex items-start justify-between gap-3">
                                    <div>
                                        <p className="text-[13px] font-bold text-slate-900">
                                            Multiple Teams Sharing
                                        </p>
                                        <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-500">
                                            Enable two or more teams to select or be assigned this same project.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        disabled={actionLoading}
                                        onClick={() => onMultiTeamToggle(project, !isMultiTeam)}
                                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-semibold transition disabled:opacity-50 ${
                                            isMultiTeam
                                                ? "bg-[#1E3A8A] text-white hover:bg-[#172e6e]"
                                                : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                                        }`}
                                    >
                                        <Users size={13} />
                                        {isMultiTeam ? "2+ Teams Enabled" : "Allow 2+ Teams"}
                                    </button>
                                </div>
                            </div>
                        )}

                        {role === "ADMIN" && typeof onAvailabilityChange === "function" && (
                            <div className="rounded-xl border border-slate-200 bg-white p-4">
                                <label
                                    htmlFor="modal-availability-select"
                                    className="block text-[12px] font-semibold text-slate-700"
                                >
                                    Availability Status (Admin Override)
                                </label>
                                <select
                                    id="modal-availability-select"
                                    value={project.availability_status}
                                    disabled={actionLoading}
                                    onChange={(e) => onAvailabilityChange(project, e.target.value)}
                                    className="mt-2 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-[12.5px] font-semibold text-slate-800 outline-none focus:border-[#1E3A8A] disabled:opacity-50"
                                >
                                    {AVAILABILITY_OPTIONS.map((opt) => (
                                        <option key={opt.value} value={opt.value}>
                                            {opt.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 px-6 py-4">
                <div>
                    {canDeleteProject && (
                        <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => onDelete(project)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-[13px] font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                        >
                            <Trash2 size={14} />
                            Delete Idea
                        </button>
                    )}
                </div>

                <div className="ml-auto flex flex-wrap items-center gap-2.5">
                    {onClose && (
                        <button
                            type="button"
                            onClick={onClose}
                            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-[13px] font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                            Close
                        </button>
                    )}

                    {canAssignProject && (
                        <button
                            type="button"
                            onClick={() => onAssign(project)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#EDF3FF] px-4 py-2 text-[13px] font-semibold text-[#1E3A8A] transition hover:bg-blue-100"
                        >
                            <ClipboardList size={15} />
                            Assign Project
                        </button>
                    )}

                    {showEditButton && (
                        <button
                            type="button"
                            onClick={() => onEdit(project)}
                            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-[13px] font-semibold text-slate-800 transition hover:bg-slate-50"
                        >
                            Edit Project
                        </button>
                    )}

                    {showSelectButton && (
                        <button
                            type="button"
                            onClick={() => onSelect(project)}
                            disabled={actionLoading || selectDisabled}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-[13px] font-semibold text-white transition ${
                                actionLoading || selectDisabled
                                    ? "cursor-not-allowed bg-[#94A3C4]"
                                    : "bg-[#1E3A8A] hover:bg-[#172e6e]"
                            }`}
                        >
                            <CheckCircle2 size={15} />
                            {selectLabel}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}

function ProjectDetailsModal({ open, ...cardProps }) {
    if (!open || !cardProps.project) return null;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
            onClick={(e) => {
                if (e.target === e.currentTarget && cardProps.onClose) {
                    cardProps.onClose();
                }
            }}
        >
            <div className="w-full max-w-4xl">
                <ProjectDetailsCard {...cardProps} />
            </div>
        </div>
    );
}

export default ProjectDetailsModal;
