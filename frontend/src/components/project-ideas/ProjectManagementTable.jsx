import { useNavigate } from "react-router-dom";
import { Eye, CheckCircle2, XCircle, Pencil, Users, ClipboardList } from "lucide-react";

import {
    ApprovalBadge,
    AvailabilityPill,
    DifficultyBadge,
    ContributorBadge,
    LookupBadge,
} from "./Badges";
import formatStatusLabel from "../../utils/formatLabel";

const AVAILABILITY_OPTIONS = ["AVAILABLE", "FACULTY_ASSIGNED", "SELECTED"];

const canEditProject = (project, role, currentUserId) => {
    if (role === "ADMIN") return true;
    if (role !== "FACULTY" || project.contributor_type !== "FACULTY") return false;

    const ownerId = project.faculty_id ?? project.contributor_id;
    return Number(ownerId) === Number(currentUserId);
};

function ProjectManagementTable({
    projects,
    basePath,
    role,
    currentUserId,
    onEdit,
    onApprove,
    onReject,
    onAvailabilityChange,
    onMultiTeamToggle,
    actionLoadingId,
}) {
    const navigate = useNavigate();

    if (projects.length === 0) {
        return (
            <div className="px-6 py-16 text-center">
                <p className="text-[14px] font-semibold text-slate-700">No projects found</p>
                <p className="mt-1 text-[12.5px] text-slate-500">
                    Try adjusting your search or filters.
                </p>
            </div>
        );
    }

    return (
        <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-[12.5px]">
                <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        <th className="px-5 py-3">Project ID</th>
                        <th className="px-5 py-3">Title</th>
                        <th className="px-5 py-3">Contributor</th>
                        <th className="px-5 py-3">Category</th>
                        <th className="px-5 py-3">SDG</th>
                        <th className="px-5 py-3">Domain</th>
                        <th className="px-5 py-3">Difficulty</th>
                        <th className="px-5 py-3">Approval</th>
                        <th className="px-5 py-3">Availability</th>
                        <th className="px-5 py-3">Multi-Team</th>
                        <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {projects.map((project) => (
                        <tr key={project.id} className="transition hover:bg-slate-50/60">
                            <td className="whitespace-nowrap px-5 py-3 font-mono text-[11.5px] font-semibold text-[#23418F]">
                                {project.project_code}
                            </td>
                            <td className="max-w-[220px] px-5 py-3">
                                <p className="truncate font-semibold text-slate-800" title={project.title}>
                                    {project.title}
                                </p>
                            </td>
                            <td className="px-5 py-3">
                                <div className="flex items-center gap-2">
                                    <ContributorBadge type={project.contributor_type} />
                                    <span className="max-w-[130px] truncate text-slate-600">
                                        {project.contributor_name}
                                    </span>
                                </div>
                            </td>
                            <td className="px-5 py-3"><LookupBadge label={project.category_name} /></td>
                            <td className="px-5 py-3"><LookupBadge label={project.sdg_name} /></td>
                            <td className="px-5 py-3"><LookupBadge label={project.domain_name} /></td>
                            <td className="px-5 py-3"><DifficultyBadge difficulty={project.difficulty} /></td>
                            <td className="px-5 py-3"><ApprovalBadge status={project.approval_status} /></td>
                            <td className="px-5 py-3">
                                {role === "ADMIN" ? (
                                    <select
                                        value={project.availability_status}
                                        disabled={actionLoadingId === project.id}
                                        onChange={(e) =>
                                            onAvailabilityChange(project, e.target.value)
                                        }
                                        className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-[11.5px] font-semibold text-slate-700 outline-none transition focus:border-[#23418F] disabled:opacity-50"
                                        aria-label={`Availability for ${project.project_code}`}
                                    >
                                        {AVAILABILITY_OPTIONS.map((status) => (
                                            <option key={status} value={status}>
                                                {formatStatusLabel(status)}
                                            </option>
                                        ))}
                                    </select>
                                ) : (
                                    <AvailabilityPill status={project.availability_status} />
                                )}
                            </td>
                            <td className="px-5 py-3">
                                {(() => {
                                    const isMulti = Boolean(
                                        project.allow_multiple_teams ?? project.multi_team_eligible
                                    );
                                    return (
                                        <button
                                            type="button"
                                            disabled={actionLoadingId === project.id}
                                            onClick={() => onMultiTeamToggle(project, !isMulti)}
                                            title="Toggle whether multiple teams can take this project"
                                            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11.5px] font-semibold transition disabled:opacity-50 ${
                                                isMulti
                                                    ? "border-blue-200 bg-[#EDF3FF] text-[#23418F] hover:bg-blue-100"
                                                    : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                                            }`}
                                        >
                                            <Users size={12} />
                                            {isMulti ? "Multi-Team" : "Single Team"}
                                        </button>
                                    );
                                })()}
                            </td>
                            <td className="px-5 py-3">
                                <div className="flex items-center justify-end gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => navigate(`${basePath}/${project.id}`)}
                                        className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11.5px] font-semibold text-slate-600 transition hover:bg-slate-50"
                                    >
                                        <Eye size={13} />
                                        View
                                    </button>
                                    {canEditProject(project, role, currentUserId) && (
                                        <button
                                            type="button"
                                            onClick={() => onEdit(project)}
                                            className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11.5px] font-semibold text-slate-600 transition hover:bg-slate-50"
                                        >
                                            <Pencil size={13} />
                                            Edit
                                        </button>
                                    )}
                                    {(role === "ADMIN" || role === "FACULTY") &&
                                        project.approval_status === "APPROVED" &&
                                        (project.availability_status === "AVAILABLE" ||
                                            Boolean(
                                                project.allow_multiple_teams ??
                                                    project.multi_team_eligible
                                            )) && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    navigate(
                                                        `/${role.toLowerCase()}/assignments?projectId=${project.id}`
                                                    )
                                                }
                                                className="flex items-center gap-1 rounded-lg bg-[#EDF3FF] px-2.5 py-1.5 text-[11.5px] font-semibold text-[#23418F] transition hover:bg-blue-100"
                                            >
                                                <ClipboardList size={13} />
                                                Assign
                                            </button>
                                        )}
                                    {project.approval_status === "PENDING_REVIEW" && (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => onApprove(project)}
                                                disabled={actionLoadingId === project.id}
                                                className="flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11.5px] font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                                            >
                                                <CheckCircle2 size={13} />
                                                Approve
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => onReject(project)}
                                                disabled={actionLoadingId === project.id}
                                                className="flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1.5 text-[11.5px] font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
                                            >
                                                <XCircle size={13} />
                                                Reject
                                            </button>
                                        </>
                                    )}
                                </div>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export default ProjectManagementTable;
