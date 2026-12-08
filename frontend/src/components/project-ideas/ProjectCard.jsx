import { useNavigate } from "react-router-dom";
import { Eye, CheckCircle2, Users } from "lucide-react";

import { ApprovalBadge, AvailabilityPill, DifficultyBadge, ContributorBadge, LookupBadge } from "./Badges";

function ProjectCard({
    project,
    basePath,
    onSelect,
    selectionBlockReason = "",
    selectionBlockLabel = "",
}) {
    const navigate = useNavigate();
    const isMultiTeam = Boolean(
        project.allow_multiple_teams ?? project.multi_team_eligible
    );
    const isOpen =
        project.availability_status === "AVAILABLE" ||
        (isMultiTeam && project.availability_status === "SELECTED");
    const selectable = isOpen && !selectionBlockReason;
    const buttonLabel = !isOpen
        ? "Unavailable"
        : selectionBlockReason
          ? selectionBlockLabel || "Restricted"
          : "Select Project";

    return (
        <div className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="font-mono text-[11px] font-semibold text-[#23418F]">
                        {project.project_code}
                    </p>
                    <h3 className="mt-1 line-clamp-2 text-[15px] font-bold leading-snug text-slate-900">
                        {project.title}
                    </h3>
                </div>
                <AvailabilityPill status={project.availability_status} />
            </div>

            <p className="mt-2 line-clamp-3 text-[12.5px] leading-relaxed text-slate-500">
                {project.description}
            </p>

            <div className="mt-3 flex flex-wrap gap-1.5">
                <LookupBadge label={project.category_name} />
                <LookupBadge label={project.sdg_name} />
                <LookupBadge label={project.domain_name} />
                <DifficultyBadge difficulty={project.difficulty} />
            </div>

            {project.tags?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                    {project.tags.map((tag) => (
                        <span
                            key={tag}
                            className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                        >
                            {tag}
                        </span>
                    ))}
                </div>
            )}

            <div className="mt-auto pt-4">
                <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                    <div className="flex min-w-0 items-center gap-2">
                        <ContributorBadge type={project.contributor_type} />
                        <span className="truncate text-[11.5px] text-slate-500">
                            {project.contributor_name}
                        </span>
                        {(project.allow_multiple_teams ?? project.multi_team_eligible) && (
                            <span title="Multi-team eligible">
                                <Users size={14} className="text-[#23418F]" />
                            </span>
                        )}
                    </div>
                    <ApprovalBadge status={project.approval_status} />
                </div>

                <div className="mt-3 flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => navigate(`${basePath}/${project.id}`)}
                        className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 px-3 text-[12px] font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                        <Eye size={14} className="shrink-0" />
                        <span>View Details</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => onSelect(project)}
                        disabled={!selectable}
                        title={selectionBlockReason || ""}
                        className={`inline-flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-[12px] font-semibold transition ${
                            selectable
                                ? "bg-[#23418F] text-white hover:bg-[#1b3577]"
                                : "cursor-not-allowed bg-slate-100 text-slate-400"
                        }`}
                    >
                        <CheckCircle2 size={14} className="shrink-0" />
                        <span>{buttonLabel}</span>
                    </button>
                </div>
            </div>
        </div>
    );
}

export default ProjectCard;
