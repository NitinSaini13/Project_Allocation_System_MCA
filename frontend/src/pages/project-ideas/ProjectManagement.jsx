import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
    getProjects,
    getLookupTags,
    createProject,
    updateProject,
    updateProjectAvailability,
    updateProjectMultiTeam,
    deleteProject,
} from "../../services/projectService";
import ProjectFilters from "../../components/project-ideas/ProjectFilters";
import ProjectManagementTable from "../../components/project-ideas/ProjectManagementTable";
import ProjectFormModal from "../../components/project-ideas/ProjectFormModal";
import ProjectDetailsModal from "../../components/project-ideas/ProjectDetailsModal";
import ConfirmModal from "../../components/project-ideas/ConfirmModal";
import Pagination from "../../components/project-ideas/Pagination";
import Toast from "../../components/project-ideas/Toast";
import formatStatusLabel from "../../utils/formatLabel";
import { Plus, FolderOpen, Loader2 } from "lucide-react";

const EMPTY_FILTERS = {
    search: "",
    category_id: "",
    sdg_id: "",
    domain_id: "",
    difficulty: "",
};

const isAdminRole = (role) => role === "ADMIN";
const PAGE_LIMIT = 10;

function ProjectManagement({ role }) {
    const { user, portalRules, refreshPortalRules } = useAuth();
    const hasAssignedSection =
        role === "ADMIN" || Boolean(portalRules?.assignedSections?.length);
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const contributorTypeParam = searchParams.get("contributor_type") || "";
    const basePath = `/${role.toLowerCase()}/projects`;

    const [projects, setProjects] = useState([]);
    const [pagination, setPagination] = useState(null);
    const [lookups, setLookups] = useState({ categories: [], sdgs: [], domains: [] });
    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [formOpen, setFormOpen] = useState(false);
    const [viewingProject, setViewingProject] = useState(null);
    const [editingProject, setEditingProject] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [formLoading, setFormLoading] = useState(false);
    const [actionLoadingId, setActionLoadingId] = useState(null);
    const [toast, setToast] = useState(null);
    const [reloadKey, setReloadKey] = useState(0);

    const showToast = (message, type = "success") => setToast({ message, type });

    useEffect(() => {
        let cancelled = false;

        const load = async () => {
            try {
                const response = await getProjects({
                    ...filters,
                    contributor_type: contributorTypeParam,
                    page,
                    limit: PAGE_LIMIT,
                    role: user?.role,
                });

                if (cancelled) return;
                setProjects(response.data || []);
                setPagination(response.pagination || null);
                setError("");
            } catch (err) {
                if (!cancelled) {
                    setError(err.response?.data?.message || err.message || "Unable to load projects.");
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        load();
        return () => {
            cancelled = true;
        };
    }, [filters, contributorTypeParam, page, user, role, reloadKey]);

    useEffect(() => {
        getLookupTags()
            .then((res) => setLookups(res.data || { categories: [], sdgs: [], domains: [] }))
            .catch(() => setLookups({ categories: [], sdgs: [], domains: [] }));
    }, []);

    useEffect(() => {
        if (role === "FACULTY") {
            refreshPortalRules();
        }
    }, [role, refreshPortalRules]);

    const handleFilterChange = (field, value) => {
        if (field === "contributor_type") {
            const nextParams = new URLSearchParams(searchParams);
            if (value) nextParams.set("contributor_type", value);
            else nextParams.delete("contributor_type");
            setSearchParams(nextParams);
        } else {
            setFilters((prev) => ({ ...prev, [field]: value }));
        }
        setPage(1);
        setLoading(true);
    };

    const handlePageChange = (nextPage) => {
        setPage(nextPage);
        setLoading(true);
    };

    const handleFormSubmit = async (payload) => {
        try {
            setFormLoading(true);

            if (editingProject) {
                await updateProject(editingProject.id, payload);
                showToast("Project updated successfully.");
            } else {
                await createProject({
                    ...payload,
                    contributor_type: role,
                    contributor_name: user?.name || "Current User",
                    contributor_id: user?.id,
                });
                showToast("Project saved to project idea directory.");
            }

            setFormOpen(false);
            setEditingProject(null);
            if (payload.custom_domain) {
                getLookupTags()
                    .then((res) =>
                        setLookups(res.data || { categories: [], sdgs: [], domains: [] })
                    )
                    .catch(() => {});
            }
            setLoading(true);
            setReloadKey((k) => k + 1);
        } catch (err) {
            showToast(err.response?.data?.message || err.message || "Unable to save project.", "error");
        } finally {
            setFormLoading(false);
        }
    };

    const handleAvailabilityChange = async (project, availabilityStatus) => {
        try {
            setActionLoadingId(project.id);
            const response = await updateProjectAvailability(project.id, availabilityStatus);
            const updatedProject = response?.data;
            setViewingProject((prev) =>
                prev && prev.id === project.id
                    ? updatedProject || { ...prev, availability_status: availabilityStatus }
                    : prev
            );
            showToast(`"${project.title}" marked as ${formatStatusLabel(availabilityStatus)}.`);
            setLoading(true);
            setReloadKey((k) => k + 1);
        } catch (err) {
            showToast(err.response?.data?.message || err.message || "Unable to update availability.", "error");
            setLoading(true);
            setReloadKey((k) => k + 1);
        } finally {
            setActionLoadingId(null);
        }
    };

    const handleMultiTeamToggle = async (project, allowMultipleTeams) => {
        try {
            setActionLoadingId(project.id);
            const response = await updateProjectMultiTeam(project.id, allowMultipleTeams);
            const updatedProject = response?.data;
            setViewingProject((prev) =>
                prev && prev.id === project.id
                    ? updatedProject || { ...prev, allow_multiple_teams: allowMultipleTeams }
                    : prev
            );
            showToast(
                allowMultipleTeams
                    ? `Multi-team assignment enabled for "${project.title}".`
                    : `"${project.title}" set to single-team only.`
            );
            setLoading(true);
            setReloadKey((k) => k + 1);
        } catch (err) {
            showToast(
                err.response?.data?.message || err.message || "Unable to update multi-team setting.",
                "error"
            );
        } finally {
            setActionLoadingId(null);
        }
    };

    const handleConfirmDelete = async () => {
        if (!deleteTarget) return;
        try {
            setActionLoadingId(deleteTarget.id);
            await deleteProject(deleteTarget.id);
            showToast(`Project idea "${deleteTarget.title}" deleted.`);
            if (viewingProject?.id === deleteTarget.id) {
                setViewingProject(null);
            }
            setDeleteTarget(null);
            setLoading(true);
            setReloadKey((k) => k + 1);
        } catch (err) {
            showToast(
                err.response?.data?.message || err.message || "Unable to delete project.",
                "error"
            );
        } finally {
            setActionLoadingId(null);
        }
    };

    return (
        <div className="space-y-5">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-[22px] font-bold tracking-tight text-slate-900">
                        Project Ideas
                    </h1>
                    <p className="mt-0.5 text-[13px] text-slate-500">
                        Manage and organize project ideas across students, faculty, alumni, and admin.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => {
                        setEditingProject(null);
                        setFormOpen(true);
                    }}
                    className="flex items-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#172e6e]"
                >
                    <Plus size={16} />
                    Add Project
                </button>
            </div>

            {/* Unified Filters + Table + Pagination */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="p-4">
                    <ProjectFilters
                        filters={{ ...filters, contributor_type: contributorTypeParam }}
                        onFilterChange={handleFilterChange}
                        lookups={lookups}
                        compact
                        showContributorType={false}
                    />
                </div>

                {loading ? (
                    <div className="flex items-center justify-center gap-2 border-t border-slate-100 px-6 py-20 text-slate-500">
                        <Loader2 size={18} className="animate-spin" />
                        <span className="text-[13px]">Loading projects...</span>
                    </div>
                ) : error ? (
                    <div className="border-t border-slate-100 px-6 py-16 text-center">
                        <FolderOpen size={28} className="mx-auto text-slate-300" />
                        <p className="mt-2 text-[14px] font-semibold text-slate-700">{error}</p>
                        <button
                            type="button"
                            onClick={() => {
                                setLoading(true);
                                setReloadKey((k) => k + 1);
                            }}
                            className="mt-3 rounded-lg border border-slate-200 px-4 py-2 text-[12.5px] font-semibold text-[#1E3A8A] transition hover:bg-slate-50"
                        >
                            Retry
                        </button>
                    </div>
                ) : (
                    <>
                        <ProjectManagementTable
                            projects={projects}
                            basePath={basePath}
                            role={role}
                            currentUserId={user?.id}
                            hasAssignedSection={hasAssignedSection}
                            onView={setViewingProject}
                            onEdit={(project) => {
                                setEditingProject(project);
                                setFormOpen(true);
                            }}
                        />
                        <Pagination pagination={pagination} onPageChange={handlePageChange} />
                    </>
                )}
            </div>

            {/* Modals & Toast */}
            <ProjectDetailsModal
                open={Boolean(viewingProject)}
                project={viewingProject}
                role={role}
                currentUserId={user?.id}
                hasAssignedSection={hasAssignedSection}
                onClose={() => setViewingProject(null)}
                onEdit={(project) => {
                    setViewingProject(null);
                    setEditingProject(project);
                    setFormOpen(true);
                }}
                onDelete={(project) => setDeleteTarget(project)}
                onAssign={(project) => {
                    setViewingProject(null);
                    navigate(`/${role.toLowerCase()}/assignments?projectId=${project.id}`);
                }}
                onMultiTeamToggle={handleMultiTeamToggle}
                onAvailabilityChange={isAdminRole(role) ? handleAvailabilityChange : undefined}
                actionLoading={actionLoadingId === viewingProject?.id}
            />

            <ConfirmModal
                open={Boolean(deleteTarget)}
                title="Delete project idea?"
                message={
                    deleteTarget
                        ? `Are you sure you want to delete "${deleteTarget.title}" (${deleteTarget.project_code})? This action will be recorded in the Admin Activity Logs.`
                        : ""
                }
                confirmLabel="Delete Project"
                loading={actionLoadingId === deleteTarget?.id}
                onConfirm={handleConfirmDelete}
                onCancel={() => setDeleteTarget(null)}
            />

            <ProjectFormModal
                open={formOpen}
                project={editingProject}
                lookups={lookups}
                onSubmit={handleFormSubmit}
                onClose={() => {
                    setFormOpen(false);
                    setEditingProject(null);
                }}
                loading={formLoading}
            />

            <Toast toast={toast} onClose={() => setToast(null)} />
        </div>
    );
}

export default ProjectManagement;
