import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    ChevronLeft,
    ChevronRight,
    ClipboardList,
    Download,
    Eye,
    Plus,
    RotateCcw,
    Search,
    UserCheck,
    Users,
    ArrowLeftRight
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import AllocationStatusBadge from "../../components/allocations/AllocationStatusBadge";
import AllocationDetailModal from "../../components/allocations/AllocationDetailModal";
import {
    exportAllocationsExcel,
    getAllocationById,
    getAllocations
} from "../../services/allocationService";

function AllocationLedger() {
    const { user } = useAuth();
    const isAdmin = user?.role === "ADMIN";

    const [loading, setLoading] = useState(true);
    const [exporting, setExporting] = useState(false);
    const [error, setError] = useState("");

    const [summary, setSummary] = useState({
        total: 0,
        studentSelected: 0,
        facultyAssigned: 0,
        reassigned: 0
    });
    const [batches, setBatches] = useState([]);
    const [courses, setCourses] = useState([]);
    const [allocations, setAllocations] = useState([]);
    const [pagination, setPagination] = useState({
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 1
    });

    const [search, setSearch] = useState("");
    const [batch, setBatch] = useState("");
    const [courseId, setCourseId] = useState("");
    const [allocationType, setAllocationType] = useState("");
    const [status, setStatus] = useState("");
    const [page, setPage] = useState(1);

    const [detailModalAllocation, setDetailModalAllocation] = useState(null);
    const [loadingDetailId, setLoadingDetailId] = useState(null);

    const fetchLedger = useCallback(async () => {
        try {
            setLoading(true);
            setError("");
            const data = await getAllocations({
                page,
                limit: 10,
                search: search || undefined,
                batch: batch || undefined,
                courseId: courseId || undefined,
                allocationType: allocationType || undefined,
                status: status || undefined
            });
            setSummary(data.summary || {});
            setBatches(data.batches || []);
            setCourses(data.courses || []);
            setAllocations(data.allocations || []);
            setPagination(data.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
        } catch (err) {
            setError(err.response?.data?.message || "Failed to load allocation ledger.");
        } finally {
            setLoading(false);
        }
    }, [page, search, batch, courseId, allocationType, status]);

    useEffect(() => {
        const timer = setTimeout(fetchLedger, 200);
        return () => clearTimeout(timer);
    }, [fetchLedger]);

    const handleResetFilters = () => {
        setSearch("");
        setBatch("");
        setCourseId("");
        setAllocationType("");
        setStatus("");
        setPage(1);
    };

    const handleViewDetail = async (id) => {
        try {
            setLoadingDetailId(id);
            const res = await getAllocationById(id);
            setDetailModalAllocation(res.allocation);
        } catch (err) {
            setError(err.response?.data?.message || "Unable to open allocation details.");
        } finally {
            setLoadingDetailId(null);
        }
    };

    const handleExport = async () => {
        try {
            setExporting(true);
            await exportAllocationsExcel({
                search: search || undefined,
                batch: batch || undefined,
                courseId: courseId || undefined,
                allocationType: allocationType || undefined,
                status: status || undefined
            });
        } catch (err) {
            setError(err.response?.data?.message || "Failed to export Excel file.");
        } finally {
            setExporting(false);
        }
    };

    const kpiCards = [
        {
            label: "Total Allocations",
            value: summary.total,
            icon: ClipboardList,
            accent: "bg-blue-50 text-[#23418F]"
        },
        {
            label: "Student Selected",
            value: summary.studentSelected,
            icon: UserCheck,
            accent: "bg-cyan-50 text-cyan-700"
        },
        {
            label: "Faculty Assigned",
            value: summary.facultyAssigned,
            icon: Users,
            accent: "bg-violet-50 text-violet-700"
        },
        {
            label: "Reassigned",
            value: summary.reassigned,
            icon: ArrowLeftRight,
            accent: "bg-orange-50 text-orange-700"
        }
    ];

    const hasActiveFilters = Boolean(search || batch || courseId || allocationType || status);

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-[#0B1B5A]">
                        {isAdmin ? "Project Allocations" : "Project Allocation History"}
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        {isAdmin
                            ? "Auditable department-wide ledger of all project selections, faculty assignments, and reassignments."
                            : "Track all projects assigned or supervised by you along with student milestone progress."}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                        to={isAdmin ? "/admin/assignments" : "/faculty/assignments"}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#23418F] shadow-xs transition hover:bg-slate-50"
                    >
                        <Plus size={16} />
                        Assign Project
                    </Link>

                    <button
                        type="button"
                        disabled={exporting}
                        onClick={handleExport}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#0A4FD8] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:brightness-110 disabled:opacity-50"
                    >
                        <Download size={16} />
                        {exporting ? "Exporting..." : "Export to Excel"}
                    </button>
                </div>
            </div>

            {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {/* 4 KPI Summary Counters */}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {kpiCards.map((card) => {
                    const Icon = card.icon;
                    return (
                        <div
                            key={card.label}
                            className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                        >
                            <div>
                                <p className="text-xs font-semibold text-slate-500">
                                    {card.label}
                                </p>
                                <p className="mt-1.5 text-2xl font-extrabold text-slate-900">
                                    {card.value}
                                </p>
                            </div>
                            <div
                                className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.accent}`}
                            >
                                <Icon size={20} />
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Filters & Table Card */}
            <div className="rounded-2xl border border-slate-200 bg-white shadow-xs">
                <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-4">
                    <div className="relative min-w-[220px] flex-1">
                        <Search
                            size={16}
                            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => {
                                setSearch(e.target.value);
                                setPage(1);
                            }}
                            placeholder="Search Allocation ID, student/team, College ID, project..."
                            className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm text-slate-800 outline-none focus:border-[#0A4FD8]"
                        />
                    </div>

                    <select
                        value={batch}
                        onChange={(e) => {
                            setBatch(e.target.value);
                            setPage(1);
                        }}
                        className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 outline-none focus:border-[#0A4FD8]"
                    >
                        <option value="">All Batches</option>
                        {batches.map((b) => (
                            <option key={b} value={b}>
                                Batch {b}
                            </option>
                        ))}
                    </select>

                    {courses.length > 0 && (
                        <select
                            aria-label="Filter by course"
                            value={courseId}
                            onChange={(e) => {
                                setCourseId(e.target.value);
                                setPage(1);
                            }}
                            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 outline-none focus:border-[#0A4FD8]"
                        >
                            <option value="">All Courses</option>
                            {courses.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.courseCode} — {c.title}
                                </option>
                            ))}
                        </select>
                    )}

                    <select
                        value={allocationType}
                        onChange={(e) => {
                            setAllocationType(e.target.value);
                            setPage(1);
                        }}
                        className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 outline-none focus:border-[#0A4FD8]"
                    >
                        <option value="">All Types</option>
                        <option value="FACULTY_ASSIGNED">Faculty Assigned</option>
                        <option value="STUDENT_SELECTED">Student Selected</option>
                        <option value="FACULTY_REASSIGNED">Faculty Reassigned</option>
                    </select>

                    <select
                        value={status}
                        onChange={(e) => {
                            setStatus(e.target.value);
                            setPage(1);
                        }}
                        className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 outline-none focus:border-[#0A4FD8]"
                    >
                        <option value="">All Statuses</option>
                        <option value="ASSIGNED">Assigned</option>
                        <option value="PENDING_APPROVAL">Pending Approval</option>
                        <option value="IN_PROGRESS">In Progress</option>
                        <option value="COMPLETED">Completed</option>
                        <option value="CHANGED">Changed</option>
                    </select>

                    {hasActiveFilters && (
                        <button
                            type="button"
                            onClick={handleResetFilters}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                        >
                            <RotateCcw size={14} />
                            Reset
                        </button>
                    )}
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full min-w-[980px] border-collapse text-left text-sm">
                        <thead>
                            <tr className="border-b border-slate-200 bg-[#F7F9FE] text-xs font-semibold uppercase tracking-wider text-slate-500">
                                <th className="px-4 py-3.5">Allocation ID</th>
                                <th className="px-4 py-3.5">Student / Team</th>
                                <th className="px-4 py-3.5">College ID / Team Code</th>
                                <th className="px-4 py-3.5">Project Title</th>
                                <th className="px-4 py-3.5">Project ID</th>
                                <th className="px-4 py-3.5">Faculty</th>
                                <th className="px-4 py-3.5">Type</th>
                                <th className="px-4 py-3.5">Date</th>
                                <th className="px-4 py-3.5">Status</th>
                                <th className="px-4 py-3.5 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={10} className="px-4 py-12 text-center text-slate-500">
                                        Loading project allocations...
                                    </td>
                                </tr>
                            ) : allocations.length === 0 ? (
                                <tr>
                                    <td colSpan={10} className="px-4 py-12 text-center text-slate-500">
                                        No allocation records match the current filters.
                                    </td>
                                </tr>
                            ) : (
                                allocations.map((row) => (
                                    <tr key={row.id} className="transition hover:bg-slate-50/80">
                                        <td className="px-4 py-3.5 font-bold text-[#23418F]">
                                            {row.allocationCode}
                                        </td>
                                        <td className="px-4 py-3.5 font-semibold text-slate-900">
                                            {row.targetName}
                                        </td>
                                        <td className="px-4 py-3.5 font-mono text-xs text-slate-600">
                                            {row.targetCode}
                                        </td>
                                        <td className="max-w-[230px] truncate px-4 py-3.5 font-medium text-slate-800">
                                            {row.projectTitle}
                                        </td>
                                        <td className="px-4 py-3.5 font-mono text-xs text-slate-600">
                                            <span>{row.projectCode}</span>
                                            {row.courseCode && (
                                                <span
                                                    title={row.courseTitle || row.courseCode}
                                                    className="ml-1.5 inline-block rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#23418F]"
                                                >
                                                    {row.courseCode}
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3.5 text-slate-700">
                                            {row.facultyName || (
                                                <span className="inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                                                    No faculty assigned
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3.5">
                                            <AllocationStatusBadge value={row.allocationType} />
                                        </td>
                                        <td className="px-4 py-3.5 text-xs text-slate-600">
                                            {row.assignedDate}
                                        </td>
                                        <td className="px-4 py-3.5">
                                            <div className="flex items-center gap-2">
                                                <AllocationStatusBadge value={row.status} />
                                                <span className="text-xs font-semibold text-slate-500">
                                                    {row.progressPercent}%
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3.5 text-right">
                                            <button
                                                type="button"
                                                disabled={loadingDetailId === row.id}
                                                onClick={() => handleViewDetail(row.id)}
                                                title="View Allocation & Milestones"
                                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:text-[#0A4FD8]"
                                            >
                                                <Eye size={14} />
                                                View
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3.5 text-xs text-slate-600">
                    <span>
                        Showing page <strong>{pagination.page}</strong> of{" "}
                        <strong>{pagination.totalPages}</strong> ({pagination.total} total record(s))
                    </span>
                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            disabled={page <= 1}
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                        >
                            <ChevronLeft size={14} />
                            Prev
                        </button>
                        <button
                            type="button"
                            disabled={page >= pagination.totalPages}
                            onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                        >
                            Next
                            <ChevronRight size={14} />
                        </button>
                    </div>
                </div>
            </div>

            {detailModalAllocation && (
                <AllocationDetailModal
                    allocation={detailModalAllocation}
                    currentUser={user}
                    onClose={() => setDetailModalAllocation(null)}
                    onUpdated={(updated) => {
                        setDetailModalAllocation(updated);
                        fetchLedger();
                    }}
                />
            )}
        </div>
    );
}

export default AllocationLedger;
