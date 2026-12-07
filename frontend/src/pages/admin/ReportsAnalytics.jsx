import { useEffect, useState } from "react";
import {
    Download,
    FileSpreadsheet,
    GraduationCap,
    Layers,
    AlertTriangle,
    ClipboardList,
} from "lucide-react";
import {
    exportDepartmentAnalyticsExcel,
    getAdminAnalytics,
    getFacultyAnalytics,
} from "../../services/adminAnalyticsService";
import { useAuth } from "../../context/AuthContext";
import formatStatusLabel from "../../utils/formatLabel";

function ReportsAnalytics() {
    const { user } = useAuth();
    const isAdmin = user?.role === "ADMIN";

    const [loading, setLoading] = useState(true);
    const [exporting, setExporting] = useState(false);
    const [error, setError] = useState("");
    const [batchFilter, setBatchFilter] = useState("");
    const [adminData, setAdminData] = useState(null);
    const [facultyData, setFacultyData] = useState(null);

    useEffect(() => {
        const load = async () => {
            try {
                setLoading(true);
                setError("");
                if (isAdmin) {
                    const res = await getAdminAnalytics(
                        batchFilter ? { batch: batchFilter } : {}
                    );
                    setAdminData(res.analytics || null);
                } else {
                    const res = await getFacultyAnalytics();
                    setFacultyData(res.analytics || null);
                }
            } catch (err) {
                setError(
                    err.response?.data?.message ||
                        "Failed to load analytics report."
                );
            } finally {
                setLoading(false);
            }
        };
        load();
    }, [isAdmin, batchFilter]);

    const handleDownloadExcel = async () => {
        try {
            setExporting(true);
            await exportDepartmentAnalyticsExcel(
                batchFilter ? { batch: batchFilter } : {}
            );
        } catch (err) {
            setError(
                err.response?.data?.message ||
                    "Excel export failed. Ensure the backend server is running."
            );
        } finally {
            setExporting(false);
        }
    };

    if (loading && !adminData && !facultyData) {
        return (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
                Generating analytics report...
            </div>
        );
    }

    if (!isAdmin && facultyData) {
        const kpis = facultyData.kpis || {};
        const faculty = facultyData.faculty || {};
        return (
            <div className="space-y-6">
                <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900">
                            Supervision Reports
                        </h1>
                        <p className="mt-1 text-sm text-slate-500">
                            Workload, milestone completion, and department Excel export
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={handleDownloadExcel}
                        disabled={exporting}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#23418F] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1b3473] disabled:opacity-60"
                    >
                        <Download size={16} />
                        {exporting ? "Exporting..." : "Download Excel Report"}
                    </button>
                </div>

                {error && (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                        {error}
                    </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="rounded-2xl border border-slate-200 bg-white p-5">
                        <p className="text-xs font-semibold uppercase text-slate-500">
                            Active Supervisions
                        </p>
                        <p className="mt-2 text-3xl font-bold text-slate-900">
                            {faculty.activeSupervisions || 0} /{" "}
                            {faculty.max_supervision_limit || 10}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                            {faculty.utilizationPercent || 0}% utilization
                        </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-5">
                        <p className="text-xs font-semibold uppercase text-slate-500">
                            Average Milestone Progress
                        </p>
                        <p className="mt-2 text-3xl font-bold text-[#23418F]">
                            {kpis.avgProgress || 0}%
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                            {kpis.completed || 0} completed projects
                        </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-5">
                        <p className="text-xs font-semibold uppercase text-slate-500">
                            Student Concerns
                        </p>
                        <p className="mt-2 text-3xl font-bold text-amber-600">
                            {kpis.openConcerns || 0} open
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                            {kpis.totalConcerns || 0} total assigned
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    const kpis = adminData?.kpis || {};
    const breakdowns = adminData?.breakdowns || {};
    const availableBatches = adminData?.filters?.availableBatches || [];

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 md:flex-row md:items-center md:justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">
                        Department Reports & Analytics
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Cross-module insights across allocations, domains, faculty load, and concerns
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <select
                        value={batchFilter}
                        onChange={(e) => setBatchFilter(e.target.value)}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-medium text-slate-700 outline-none focus:border-[#23418F]"
                    >
                        <option value="">All Batches</option>
                        {availableBatches.map((b) => (
                            <option key={b} value={b}>
                                Batch {b}
                            </option>
                        ))}
                    </select>

                    <button
                        type="button"
                        onClick={handleDownloadExcel}
                        disabled={exporting}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#23418F] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1b3473] disabled:opacity-60"
                    >
                        <FileSpreadsheet size={16} />
                        {exporting ? "Exporting..." : "Export Excel (.xlsx)"}
                    </button>
                </div>
            </div>

            {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    {error}
                </div>
            )}

            {/* Breakdown Cards */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                {/* Allocation Type Breakdown */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6">
                    <div className="flex items-center gap-2 text-slate-900">
                        <ClipboardList size={18} className="text-[#23418F]" />
                        <h2 className="text-base font-semibold">
                            Allocations by Channel
                        </h2>
                    </div>
                    <div className="mt-4 space-y-3">
                        {(breakdowns.allocationByType || []).length === 0 ? (
                            <p className="text-xs text-slate-500">
                                No allocation data available.
                            </p>
                        ) : (
                            (breakdowns.allocationByType || []).map((item) => (
                                <div
                                    key={item.type}
                                    className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm"
                                >
                                    <span className="font-medium text-slate-700">
                                        {formatStatusLabel(item.type)}
                                    </span>
                                    <span className="font-bold text-[#23418F]">
                                        {item.count}
                                    </span>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Projects by Domain */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6">
                    <div className="flex items-center gap-2 text-slate-900">
                        <Layers size={18} className="text-emerald-600" />
                        <h2 className="text-base font-semibold">
                            Project Ideas by Domain
                        </h2>
                    </div>
                    <div className="mt-4 space-y-3">
                        {(breakdowns.projectsByDomain || []).length === 0 ? (
                            <p className="text-xs text-slate-500">
                                No project domain data available.
                            </p>
                        ) : (
                            (breakdowns.projectsByDomain || []).map((item) => (
                                <div
                                    key={item.domain}
                                    className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm"
                                >
                                    <span className="font-medium text-slate-700">
                                        {item.domain}
                                    </span>
                                    <span className="font-bold text-emerald-700">
                                        {item.count}
                                    </span>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Concerns by Category */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6">
                    <div className="flex items-center gap-2 text-slate-900">
                        <AlertTriangle size={18} className="text-amber-600" />
                        <h2 className="text-base font-semibold">
                            Concerns by Category
                        </h2>
                    </div>
                    <div className="mt-4 space-y-3">
                        {(breakdowns.concernsByCategory || []).length === 0 ? (
                            <p className="text-xs text-slate-500">
                                No student concerns recorded.
                            </p>
                        ) : (
                            (breakdowns.concernsByCategory || []).map((item) => (
                                <div
                                    key={item.category}
                                    className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm"
                                >
                                    <span className="font-medium text-slate-700">
                                        {formatStatusLabel(item.category)}
                                    </span>
                                    <span className="font-bold text-amber-700">
                                        {item.count}
                                    </span>
                                </div>
                            ))
                        )}
                    </div>
                    <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs text-slate-600">
                        Pending Review: <strong>{kpis.concerns?.pendingReview || 0}</strong> ·
                        Under Discussion:{" "}
                        <strong>{kpis.concerns?.underDiscussion || 0}</strong> ·
                        Approved: <strong>{kpis.concerns?.approved || 0}</strong>
                    </div>
                </div>
            </div>

            {/* Full Faculty Workload Table */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <div className="flex items-center gap-2">
                    <GraduationCap size={20} className="text-[#23418F]" />
                    <h2 className="text-base font-semibold text-slate-900">
                        Faculty Supervision Workload Report
                    </h2>
                </div>

                <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead>
                            <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                                <th className="pb-3 pr-4">Faculty</th>
                                <th className="pb-3 pr-4">Designation</th>
                                <th className="pb-3 pr-4">Active</th>
                                <th className="pb-3 pr-4">Completed</th>
                                <th className="pb-3 pr-4">Max Limit</th>
                                <th className="pb-3 text-right">Utilization</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {(breakdowns.facultyLoad || []).map((fac) => (
                                <tr key={fac.id} className="hover:bg-slate-50">
                                    <td className="py-3 pr-4">
                                        <p className="font-semibold text-slate-900">
                                            {fac.name}
                                        </p>
                                        <p className="text-xs text-slate-500">
                                            {fac.email}
                                        </p>
                                    </td>
                                    <td className="py-3 pr-4 text-xs text-slate-600">
                                        {fac.designation}
                                    </td>
                                    <td className="py-3 pr-4 font-semibold text-[#23418F]">
                                        {fac.activeAllocations}
                                    </td>
                                    <td className="py-3 pr-4 text-emerald-700">
                                        {fac.completedAllocations}
                                    </td>
                                    <td className="py-3 pr-4 text-slate-700">
                                        {fac.maxLimit}
                                    </td>
                                    <td className="py-3 text-right font-semibold text-slate-900">
                                        {fac.utilizationPercent}%
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

export default ReportsAnalytics;

