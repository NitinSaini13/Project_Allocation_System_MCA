import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    AlertTriangle,
    ArrowRight,
    BarChart3,
    Calendar,
    CheckCircle2,
    ClipboardList,
    FolderOpen,
    GraduationCap,
    Megaphone,
    UserRound,
    Users,
} from "lucide-react";
import AllocationStatusBadge from "../../components/allocations/AllocationStatusBadge";
import { getAdminAnalytics } from "../../services/adminAnalyticsService";

function AdminDashboard() {
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [batchFilter, setBatchFilter] = useState("");
    const [analytics, setAnalytics] = useState(null);

    useEffect(() => {
        let active = true;
        getAdminAnalytics(batchFilter ? { batch: batchFilter } : {})
            .then((res) => {
                if (!active) return;
                setError("");
                setAnalytics(res.analytics || null);
            })
            .catch((err) => {
                if (!active) return;
                setError(
                    err.response?.data?.message ||
                        "Failed to load department analytics."
                );
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [batchFilter]);

    if (loading && !analytics) {
        return (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
                Loading department overview and live analytics...
            </div>
        );
    }

    if (error && !analytics) {
        return (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
                {error}
            </div>
        );
    }

    const kpis = analytics?.kpis || {};
    const breakdowns = analytics?.breakdowns || {};
    const settings = analytics?.settings || {};
    const availableBatches = analytics?.filters?.availableBatches || [];
    const recentAllocations = analytics?.recentAllocations || [];

    const totalAlloc = kpis.allocations?.total || 0;
    const statusBars = [
        {
            label: "In Progress",
            count: kpis.allocations?.inProgress || 0,
            color: "bg-blue-600",
        },
        {
            label: "Assigned",
            count: kpis.allocations?.assigned || 0,
            color: "bg-indigo-500",
        },
        {
            label: "Pending Approval",
            count: kpis.allocations?.pendingApproval || 0,
            color: "bg-amber-500",
        },
        {
            label: "Completed",
            count: kpis.allocations?.completed || 0,
            color: "bg-emerald-600",
        },
        {
            label: "Changed",
            count: kpis.allocations?.changed || 0,
            color: "bg-slate-400",
        },
    ];

    const alumniTotal = kpis.alumni?.total || 0;
    const alumniFunnel = [
        { label: "Not Invited", count: kpis.alumni?.notInvited || 0, color: "bg-slate-400" },
        { label: "Invitation Sent", count: kpis.alumni?.invitationSent || 0, color: "bg-blue-500" },
        { label: "Link Opened", count: kpis.alumni?.linkOpened || 0, color: "bg-indigo-500" },
        { label: "Idea Submitted", count: kpis.alumni?.ideaSubmitted || 0, color: "bg-emerald-600" },
    ];

    return (
        <div className="space-y-6">
            {/* Header & Quick Controls */}
            <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 md:flex-row md:items-center md:justify-between">
                <div>
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#23418F]">
                        <span>{settings.department_name || "MCA Department"}</span>
                        <span>•</span>
                        <span>AY {settings.academic_year || "2025-26"}</span>
                    </div>
                    <h1 className="mt-1 text-2xl font-bold text-slate-900">
                        Department Overview
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Coordinator:{" "}
                        <span className="font-medium text-slate-700">
                            {settings.project_coordinator || "Dr. Rajeev Saxena"}
                        </span>
                        {settings.selection_deadline && (
                            <>
                                {" "}
                                · Selection Deadline:{" "}
                                <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                                    <Calendar size={13} />
                                    {settings.selection_deadline}
                                </span>
                            </>
                        )}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <select
                        value={batchFilter}
                        onChange={(e) => setBatchFilter(e.target.value)}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-medium text-slate-700 outline-none focus:border-[#23418F]"
                    >
                        <option value="">All Batches</option>
                        {availableBatches.map((batch) => (
                            <option key={batch} value={batch}>
                                Batch {batch}
                            </option>
                        ))}
                    </select>

                    <Link
                        to="/admin/assignments"
                        className="inline-flex items-center gap-2 rounded-xl bg-[#23418F] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#1b3473]"
                    >
                        <ClipboardList size={16} />
                        Assign Project
                    </Link>
                    <Link
                        to="/admin/reports"
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                        <BarChart3 size={16} />
                        Reports & Export
                    </Link>
                </div>
            </div>

            {/* KPI Grid */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Students
                        </span>
                        <div className="rounded-xl bg-[#EDF3FF] p-2.5 text-[#23418F]">
                            <Users size={20} />
                        </div>
                    </div>
                    <p className="mt-3 text-3xl font-bold text-slate-900">
                        {kpis.students?.total || 0}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                        {kpis.students?.active || 0} active ·{" "}
                        {kpis.students?.pending || 0} pending activation
                    </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Project Ideas
                        </span>
                        <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700">
                            <FolderOpen size={20} />
                        </div>
                    </div>
                    <p className="mt-3 text-3xl font-bold text-slate-900">
                        {kpis.projects?.total || 0}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                        {kpis.projects?.approved || 0} approved ·{" "}
                        {kpis.projects?.pendingReview || 0} pending review
                    </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Project Allocations
                        </span>
                        <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-700">
                            <ClipboardList size={20} />
                        </div>
                    </div>
                    <p className="mt-3 text-3xl font-bold text-slate-900">
                        {totalAlloc}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                        Avg progress{" "}
                        <span className="font-semibold text-slate-700">
                            {kpis.allocations?.avgProgress || 0}%
                        </span>{" "}
                        · {kpis.allocations?.completed || 0} completed
                    </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Open Concerns
                        </span>
                        <div className="rounded-xl bg-amber-50 p-2.5 text-amber-700">
                            <AlertTriangle size={20} />
                        </div>
                    </div>
                    <p className="mt-3 text-3xl font-bold text-slate-900">
                        {kpis.concerns?.openCount || 0}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                        {kpis.concerns?.total || 0} total submitted ·{" "}
                        {kpis.faculty?.active || 0} active faculty
                    </p>
                </div>
            </div>

            {/* Middle Analytics Grid */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                {/* Allocation Status Breakdown */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6">
                    <div className="flex items-center justify-between">
                        <h2 className="text-base font-semibold text-slate-900">
                            Allocation Status
                        </h2>
                        <Link
                            to="/admin/allocations"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#23418F] hover:underline"
                        >
                            View Ledger <ArrowRight size={13} />
                        </Link>
                    </div>

                    <div className="mt-5 space-y-4">
                        {statusBars.map((item) => {
                            const pct =
                                totalAlloc > 0
                                    ? Math.round((item.count / totalAlloc) * 100)
                                    : 0;
                            return (
                                <div key={item.label}>
                                    <div className="mb-1.5 flex items-center justify-between text-xs">
                                        <span className="font-medium text-slate-700">
                                            {item.label}
                                        </span>
                                        <span className="font-semibold text-slate-900">
                                            {item.count} ({pct}%)
                                        </span>
                                    </div>
                                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                                        <div
                                            className={`h-full rounded-full ${item.color}`}
                                            style={{ width: `${pct}%` }}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Faculty Supervision Load */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-2">
                    <div className="flex items-center justify-between">
                        <div>
                            <h2 className="text-base font-semibold text-slate-900">
                                Faculty Supervision Load
                            </h2>
                            <p className="text-xs text-slate-500">
                                Active allocations vs. maximum supervision limit
                            </p>
                        </div>
                        <GraduationCap size={20} className="text-[#23418F]" />
                    </div>

                    <div className="mt-4 space-y-3.5">
                        {(breakdowns.facultyLoad || []).length === 0 ? (
                            <p className="py-6 text-center text-sm text-slate-500">
                                No active faculty profiles found.
                            </p>
                        ) : (
                            (breakdowns.facultyLoad || []).slice(0, 6).map((fac) => (
                                <div
                                    key={fac.id}
                                    className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <div>
                                            <p className="text-sm font-semibold text-slate-900">
                                                {fac.name}
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                {fac.designation}
                                            </p>
                                        </div>
                                        <div className="text-right">
                                            <span className="text-sm font-bold text-[#23418F]">
                                                {fac.activeAllocations} / {fac.maxLimit}
                                            </span>
                                            <p className="text-[11px] text-slate-500">
                                                {fac.utilizationPercent}% capacity
                                            </p>
                                        </div>
                                    </div>
                                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                                        <div
                                            className={`h-full rounded-full ${
                                                fac.utilizationPercent >= 90
                                                    ? "bg-red-500"
                                                    : fac.utilizationPercent >= 70
                                                      ? "bg-amber-500"
                                                      : "bg-[#23418F]"
                                            }`}
                                            style={{
                                                width: `${fac.utilizationPercent}%`,
                                            }}
                                        />
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>

            {/* Bottom Row: Alumni Funnel & Recent Allocations */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                {/* Alumni Outreach Funnel */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6">
                    <div className="flex items-center justify-between">
                        <h2 className="text-base font-semibold text-slate-900">
                            Alumni Outreach Funnel
                        </h2>
                        <UserRound size={18} className="text-[#23418F]" />
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                        Total alumni contacts: {alumniTotal}
                    </p>

                    <div className="mt-4 space-y-3">
                        {alumniFunnel.map((stage) => {
                            const pct =
                                alumniTotal > 0
                                    ? Math.round((stage.count / alumniTotal) * 100)
                                    : 0;
                            return (
                                <div key={stage.label}>
                                    <div className="mb-1 flex justify-between text-xs">
                                        <span className="text-slate-600">
                                            {stage.label}
                                        </span>
                                        <span className="font-semibold text-slate-900">
                                            {stage.count}
                                        </span>
                                    </div>
                                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                                        <div
                                            className={`h-full rounded-full ${stage.color}`}
                                            style={{ width: `${pct}%` }}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Recent Allocations */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-2">
                    <div className="flex items-center justify-between">
                        <h2 className="text-base font-semibold text-slate-900">
                            Recent Project Allocations
                        </h2>
                        <Link
                            to="/admin/settings"
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#EDF3FF] px-3 py-1.5 text-xs font-semibold text-[#23418F] hover:bg-blue-100"
                        >
                            <Megaphone size={14} />
                            Broadcast Notice
                        </Link>
                    </div>

                    <div className="mt-4 overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead>
                                <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                                    <th className="pb-2.5 pr-3">Code</th>
                                    <th className="pb-2.5 pr-3">Project</th>
                                    <th className="pb-2.5 pr-3">Target</th>
                                    <th className="pb-2.5 pr-3">Faculty</th>
                                    <th className="pb-2.5 pr-3">Status</th>
                                    <th className="pb-2.5 text-right">Progress</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {recentAllocations.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={6}
                                            className="py-6 text-center text-xs text-slate-500"
                                        >
                                            No project allocations recorded yet.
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
                                            <td className="py-3 pr-3 text-xs text-slate-600">
                                                {row.faculty_name || (
                                                    <span className="inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                                                        No faculty assigned
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-3 pr-3">
                                                <AllocationStatusBadge value={row.status} />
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
        </div>
    );
}

export default AdminDashboard;
