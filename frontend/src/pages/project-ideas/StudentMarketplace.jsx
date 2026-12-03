import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import {
    getProjects,
    getLookupTags,
    selectProjectForStudent,
} from "../../services/projectService";
import ProjectFilters from "../../components/project-ideas/ProjectFilters";
import ProjectCard from "../../components/project-ideas/ProjectCard";
import ConfirmModal from "../../components/project-ideas/ConfirmModal";
import Pagination from "../../components/project-ideas/Pagination";
import Toast from "../../components/project-ideas/Toast";
import { Search, FolderOpen, Loader2 } from "lucide-react";

const EMPTY_FILTERS = {
    search: "",
    category_id: "",
    sdg_id: "",
    domain_id: "",
    difficulty: "",
};

function StudentMarketplace() {
    const { user } = useAuth();
    const basePath = "/student/projects";

    const [projects, setProjects] = useState([]);
    const [pagination, setPagination] = useState(null);
    const [lookups, setLookups] = useState({ categories: [], sdgs: [], domains: [] });
    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [selectTarget, setSelectTarget] = useState(null);
    const [selectLoading, setSelectLoading] = useState(false);
    const [toast, setToast] = useState(null);
    const [reloadKey, setReloadKey] = useState(0);

    const showToast = (message, type = "success") => setToast({ message, type });

    useEffect(() => {
        let cancelled = false;

        const load = async () => {
            try {
                // role=STUDENT is enforced server-side too; here it also keeps
                // the mock branch honest about never showing unapproved projects.
                const response = await getProjects({
                    ...filters,
                    page,
                    limit: 9,
                    role: user?.role || "STUDENT",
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
    }, [filters, page, user, reloadKey]);

    useEffect(() => {
        getLookupTags()
            .then((res) => setLookups(res.data || { categories: [], sdgs: [], domains: [] }))
            .catch(() => setLookups({ categories: [], sdgs: [], domains: [] }));
    }, []);

    const handleFilterChange = (field, value) => {
        setFilters((prev) => ({ ...prev, [field]: value }));
        setPage(1);
        setLoading(true);
    };

    const handlePageChange = (nextPage) => {
        setPage(nextPage);
        setLoading(true);
    };

    const handleSelectConfirm = async () => {
        if (!selectTarget) return;

        const targetId = selectTarget.id;

        try {
            setSelectLoading(true);
            const response = await selectProjectForStudent(targetId);
            showToast(response.message || "Project selection request submitted.");
            setProjects((prev) =>
                prev.map((p) =>
                    p.id === targetId ? { ...p, availability_status: "SELECTED" } : p
                )
            );
            setSelectTarget(null);
        } catch (err) {
            showToast(err.response?.data?.message || err.message || "Unable to select project.", "error");
        } finally {
            setSelectLoading(false);
        }
    };

    return (
        <div className="space-y-5">
            {/* Header */}
            <div>
                <h1 className="text-[22px] font-bold tracking-tight text-slate-900">
                    Project Marketplace
                </h1>
                <p className="mt-0.5 text-[13px] text-slate-500">
                    Browse approved projects and select one for your allocation.
                </p>
            </div>

            {/* Filters */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <ProjectFilters
                    filters={filters}
                    onFilterChange={handleFilterChange}
                    lookups={lookups}
                />
            </div>

            {/* Grid */}
            {loading ? (
                <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-6 py-24 text-slate-500 shadow-sm">
                    <Loader2 size={18} className="animate-spin" />
                    <span className="text-[13px]">Loading projects...</span>
                </div>
            ) : error ? (
                <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
                    <FolderOpen size={28} className="mx-auto text-slate-300" />
                    <p className="mt-2 text-[14px] font-semibold text-slate-700">{error}</p>
                    <button
                        type="button"
                        onClick={() => {
                            setLoading(true);
                            setReloadKey((k) => k + 1);
                        }}
                        className="mt-3 rounded-lg border border-slate-200 px-4 py-2 text-[12.5px] font-semibold text-[#23418F] transition hover:bg-slate-50"
                    >
                        Retry
                    </button>
                </div>
            ) : projects.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white px-6 py-20 text-center shadow-sm">
                    <Search size={28} className="mx-auto text-slate-300" />
                    <p className="mt-2 text-[14px] font-semibold text-slate-700">No projects available</p>
                    <p className="mt-1 text-[12.5px] text-slate-500">
                        No approved projects match your current filters.
                    </p>
                </div>
            ) : (
                <>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {projects.map((project) => (
                            <ProjectCard
                                key={project.id}
                                project={project}
                                basePath={basePath}
                                onSelect={setSelectTarget}
                            />
                        ))}
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <Pagination pagination={pagination} onPageChange={handlePageChange} />
                    </div>
                </>
            )}

            {/* Select confirmation */}
            <ConfirmModal
                open={Boolean(selectTarget)}
                title="Select this project?"
                message={
                    selectTarget
                        ? `You are about to select "${selectTarget.title}" (${selectTarget.project_code}). Your selection request will be sent to the allocation module for processing.`
                        : ""
                }
                confirmLabel="Select Project"
                loading={selectLoading}
                onConfirm={handleSelectConfirm}
                onCancel={() => setSelectTarget(null)}
            />

            <Toast toast={toast} onClose={() => setToast(null)} />
        </div>
    );
}

export default StudentMarketplace;
