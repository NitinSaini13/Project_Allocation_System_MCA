import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    AlertTriangle,
    ArrowRight,
    BarChart3,
    CheckCircle2,
    ClipboardList,
    FolderOpen,
    GraduationCap,
} from "lucide-react";
import AllocationStatusBadge from "../../components/allocations/AllocationStatusBadge";
import { getFacultyAnalytics } from "../../services/adminAnalyticsService";

function FacultyDashboard() {
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [analytics, setAnalytics] = useState(null);

    useEffect(() => {
        const load = async () => {
            try {
                setLoading(true);
                const res = await getFacultyAnalytics();
                setAnalytics(res.analytics || null);
            } catch (err) {
                setError(
                    err.response?.data?.message ||
                        "Unable to load faculty dashboard."
                );
            } finally {
                setLoading(false);
            }
        };
        load();
    }, []);

    if (loading) {
        return (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
                Loading your supervision overview...
            </div>
        );
    }

    if (error) {
        return (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
                {error}
            </div>
        );
    }

    const faculty = analytics?.faculty || {};
    const kpis = analytics?.kpis || {};
    const recentAllocations = analytics?.recentAllocations || [];

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 md:flex-row md:items-center md:justify-between">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#23418F]">
                        Faculty Supervision Portal
                    </p>
                    <h1 className="mt-1 text-2xl font-bold text-slate-900">
                        Welcome, {faculty.name || "Faculty"}
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        {faculty.designation || "Faculty"}
                        {faculty.room_no ? ` · Room ${faculty.room_no}` : ""}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <Link
                        to="/faculty/assignments"
                        className="inline-flex items-center gap-2 rounded-xl bg-[#23418F] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#1b3473]"
                    >
                        <ClipboardList size={16} />
                        Assign Project
                    </Link>
                    <Link
                        to="/faculty/reports"
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                        <BarChart3 size={16} />
                        Reports
                    </Link>
                </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase text-slate-500">
                            Supervision Capacity
                        </span>
                        <div className="rounded-xl bg-[#EDF3FF] p-2.5 text-[#23418F]">
                            <GraduationCap size={20} />
                        </div>
                    </div>
                    <p className="mt-3 text-3xl font-bold text-slate-900">
                        {faculty.activeSupervisions || 0} /{" "}
                        {faculty.max_supervision_limit || 10}
                    </p>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                            className="h-full rounded-full bg-[#23418F]"
                            style={{ width: `${faculty.utilizationPercent || 0}%` }}
                        />
                    </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase text-slate-500">
                            Pending Approvals
                        </span>
                        <div className="rounded-xl bg-amber-50 p-2.5 text-amber-700">
                            <ClipboardList size={20} />
                        </div>
                    </div>
                    <p className="mt-3 text-3xl font-bold text-slate-900">
                        {kpis.pendingApproval || 0}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                        Avg milestone progress: {kpis.avgProgress || 0}%
                    </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase text-slate-500">
                            My Project Ideas
                        </span>
                        <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700">
                            <FolderOpen size={20} />
                        </div>
                    </div>
                    <p className="mt-3 text-3xl font-bold text-slate-900">
                        {kpis.submittedIdeas || 0}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                        {kpis.approvedIdeas || 0} approved
                    </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase text-slate-500">
                            Open Concerns
                        </span>
                        <div className="rounded-xl bg-red-50 p-2.5 text-red-600">
                            <AlertTriangle size={20} />
                        </div>
                    </div>
                    <p className="mt-3 text-3xl font-bold text-slate-900">
                        {kpis.openConcerns || 0}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                        {kpis.totalConcerns || 0} total raised
                    </p>
                </div>
            </div>

            {/* Recent Supervised Allocations */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold text-slate-900">
                        Recent Supervised Allocations
                    </h2>
                    <Link
                        to="/faculty/history"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#23418F] hover:underline"
                    >
                        Full History <ArrowRight size={13} />
                    </Link>
                </div>

                <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead>
                            <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                                <th className="pb-2.5 pr-3">Code</th>
                                <th className="pb-2.5 pr-3">Project</th>
                                <th className="pb-2.5 pr-3">Student / Team</th>
                                <th className="pb-2.5 pr-3">Status</th>
                                <th className="pb-2.5 text-right">Progress</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {recentAllocations.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={5}
                                        className="py-6 text-center text-xs text-slate-500"
                                    >
                                        No supervised allocations yet.
                                    </td>
                                </tr>
                            ) : (
                                recentAllocations.map((row) => (
                                    <tr key={row.id} className="hover:bg-slate-50">
                                        <td className="py-3 pr-3 font-mono text-xs font-semibold text-slate-700">
                                            {row.allocation_code}
                                        </td>
                                        <td className="py-3 pr-3 font-medium text-slate-900">
                                            {row.project_title}
                                        </td>
                                        <td className="py-3 pr-3 text-xs text-slate-600">
                                            {row.target_name}
                                        </td>
                                        <td className="py-3 pr-3">
                                            <AllocationStatusBadge status={row.status} />
                                        </td>
                                        <td className="py-3 text-right text-xs font-semibold text-slate-800">
                                            <span className="inline-flex items-center gap-1">
                                                <CheckCircle2
                                                    size={13}
                                                    className="text-emerald-600"
                                                />
                                                {row.progress_percent}%
                                            </span>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

export default FacultyDashboard;
