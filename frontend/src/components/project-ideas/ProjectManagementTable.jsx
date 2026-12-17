import { useNavigate } from "react-router-dom";
import { Pencil } from "lucide-react";

import { DifficultyBadge } from "./Badges";
import { canEditProject } from "./ProjectDetailsModal";
import { formatSdgList } from "../../utils/formatLabel";

function ProjectManagementTable({
    projects,
    basePath,
    role,
    currentUserId,
    hasAssignedSection = true,
    onView,
    onEdit,
}) {
    const navigate = useNavigate();
    const openDetails = (project) => {
        if (onView) onView(project);
        else navigate(`${basePath}/${project.id}`);
    };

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
            <table className="w-full min-w-[820px] text-left text-[13px]">
                <thead>
                    <tr className="border-y border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        <th className="whitespace-nowrap px-4 py-3">Project ID</th>
                        <th className="whitespace-nowrap px-4 py-3">Project Title</th>
                        <th className="whitespace-nowrap px-4 py-3">Contributor</th>
                        <th className="whitespace-nowrap px-4 py-3">Category</th>
                        <th className="whitespace-nowrap px-4 py-3">SDG</th>
                        <th className="whitespace-nowrap px-4 py-3">Domain</th>
                        <th className="whitespace-nowrap px-4 py-3">Difficulty</th>
                        <th className="whitespace-nowrap px-4 py-3 text-right">Actions</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {projects.map((project) => {
                        const allowEdit = canEditProject(
                            project,
                            role,
                            currentUserId,
                            hasAssignedSection
                        );

                        return (
                            <tr
                                key={project.id}
                                tabIndex={0}
                                onClick={() => openDetails(project)}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                        e.preventDefault();
                                        openDetails(project);
                                    }
                                }}
                                title="Click anywhere on this row to inspect full project details"
                                className="group cursor-pointer transition hover:bg-blue-50/40 focus:bg-blue-50/50 focus:outline-none"
                            >
                                <td className="whitespace-nowrap px-4 py-3.5">
                                    <span className="inline-flex rounded-md bg-[#EDF3FF] px-2.5 py-1 font-mono text-[11.5px] font-semibold text-[#1E3A8A] transition group-hover:bg-blue-100">
                                        {project.project_code}
                                    </span>
                                </td>
                                <td className="max-w-[260px] px-4 py-3.5">
                                    <span
                                        className="block truncate font-semibold text-slate-800 transition group-hover:text-[#1E3A8A]"
                                        title={project.title}
                                    >
                                        {project.title}
                                    </span>
                                </td>
                                <td className="whitespace-nowrap px-4 py-3.5 text-slate-700">
                                    <span
                                        className="block max-w-[180px] truncate font-medium text-slate-700"
                                        title={project.contributor_name || "Department Admin"}
                                    >
                                        {project.contributor_name || "Department Admin"}
                                    </span>
                                </td>
                                <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                                    {project.category_name || "—"}
                                </td>
                                <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                                    {formatSdgList(project, { codesOnly: true }) || "—"}
                                </td>
                                <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                                    {project.domain_name || "—"}
                                </td>
                                <td className="whitespace-nowrap px-4 py-3.5">
                                    <DifficultyBadge difficulty={project.difficulty} />
                                </td>
                                <td
                                    className="whitespace-nowrap px-4 py-3.5 text-right"
                                    onClick={(e) => e.stopPropagation()}
                                >
                                    <div className="flex items-center justify-end gap-1.5">
                                        {allowEdit ? (
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onEdit(project);
                                                }}
                                                className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-slate-600 transition hover:bg-slate-50"
                                            >
                                                <Pencil size={13} />
                                                Edit
                                            </button>
                                        ) : (
                                            <span className="text-[11px] font-medium text-slate-400">
                                                —
                                            </span>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}

export default ProjectManagementTable;
