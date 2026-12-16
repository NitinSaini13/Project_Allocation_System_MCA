import { useCallback, useEffect, useState } from "react";
import {
    ChevronLeft,
    ChevronRight,
    RefreshCw,
    RotateCcw,
    ScrollText,
    Search,
} from "lucide-react";
import { getActivityLogs } from "../../services/adminAnalyticsService";
import formatStatusLabel from "../../utils/formatLabel";

const ROLE_BADGE_MAP = {
    ADMIN: "bg-[#EDF3FF] text-[#1E3A8A] border-blue-200",
    FACULTY: "bg-violet-50 text-violet-700 border-violet-200",
    STUDENT: "bg-sky-50 text-sky-700 border-sky-200",
    ALUMNI: "bg-teal-50 text-teal-700 border-teal-200",
    SYSTEM: "bg-slate-100 text-slate-600 border-slate-200",
};

const ACTION_BADGE_STYLE = (action = "") => {
    if (/(DELETE|REMOVE|REJECT|CANCEL|UNASSIGN)/i.test(action)) {
        return "bg-rose-50 text-rose-700 border-rose-200";
    }
    if (/(CREATE|SUBMIT|ADD|ASSIGN|ACCEPT|APPROVE|SELECT)/i.test(action)) {
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
    }
    if (/(UPDATE|EDIT|REVIEW|REASSIGN|LIMIT|MULTI|DECIDE)/i.test(action)) {
        return "bg-amber-50 text-amber-800 border-amber-200";
    }
    return "bg-slate-100 text-slate-700 border-slate-200";
};

const formatDateTime = (value) => {
    if (!value) return "—";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
    });
};

export default function ActivityLogs() {
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [logs, setLogs] = useState([]);
    const [pagination, setPagination] = useState({
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 1,
    });
    const [availableFilters, setAvailableFilters] = useState({
        modules: [],
        actions: [],
        roles: [],
    });

    const [search, setSearch] = useState("");
    const [moduleFilter, setModuleFilter] = useState("");
    const [roleFilter, setRoleFilter] = useState("");
    const [actionFilter, setActionFilter] = useState("");
    const [page, setPage] = useState(1);

    const fetchLogs = useCallback(async () => {
        try {
            setLoading(true);
            setError("");
            const data = await getActivityLogs({
                page,
                limit: 20,
                search: search || undefined,
                module: moduleFilter || undefined,
                actorRole: roleFilter || undefined,
                action: actionFilter || undefined,
            });
            setLogs(data.logs || []);
            setPagination(
                data.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 }
            );
            setAvailableFilters(
                data.availableFilters || { modules: [], actions: [], roles: [] }
            );
        } catch (err) {
            setError(err.response?.data?.message || "Unable to load activity logs.");
        } finally {
            setLoading(false);
        }
    }, [page, search, moduleFilter, roleFilter, actionFilter]);

    useEffect(() => {
        const timer = setTimeout(fetchLogs, 200);
        return () => clearTimeout(timer);
    }, [fetchLogs]);

    const hasFilters = Boolean(search || moduleFilter || roleFilter || actionFilter);

    const handleReset = () => {
        setSearch("");
        setModuleFilter("");
        setRoleFilter("");
        setActionFilter("");
        setPage(1);
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EDF3FF] text-[#1E3A8A]">
                        <ScrollText size={22} />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-[#0B1B5A]">
                            Activity Logs
                        </h1>
                        <p className="mt-0.5 text-sm text-slate-500">
                            Admin-only audit trail recording when users submitted, edited, assigned, or deleted items across the portal.
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={fetchLogs}
                    disabled={loading}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-50"
                >
                    <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                    Refresh Logs
                </button>
            </div>

            {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {/* Filters & Table */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-4">
                    <div className="relative min-w-[230px] flex-1">
                        <Search
                            size={15}
                            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => {
                                setSearch(e.target.value);
                                setPage(1);
                            }}
                            placeholder="Search who, email, project title, action, or description..."
                            className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm text-slate-800 outline-none focus:border-[#0A4FD8]"
                        />
                    </div>

                    <select
                        aria-label="Filter by module"
                        value={moduleFilter}
                        onChange={(e) => {
                            setModuleFilter(e.target.value);
                            setPage(1);
                        }}
                        className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 outline-none focus:border-[#0A4FD8]"
                    >
                        <option value="">All Modules</option>
                        {(availableFilters.modules || []).map((mod) => (
                            <option key={mod} value={mod}>
                                {formatStatusLabel(mod)}
                            </option>
                        ))}
                    </select>

                    <select
                        aria-label="Filter by role"
                        value={roleFilter}
                        onChange={(e) => {
                            setRoleFilter(e.target.value);
                            setPage(1);
                        }}
                        className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 outline-none focus:border-[#0A4FD8]"
                    >
                        <option value="">All Roles</option>
                        {(availableFilters.roles || []).map((r) => (
                            <option key={r} value={r}>
                                {formatStatusLabel(r)}
                            </option>
                        ))}
                    </select>

                    <select
                        aria-label="Filter by action"
                        value={actionFilter}
                        onChange={(e) => {
                            setActionFilter(e.target.value);
                            setPage(1);
                        }}
                        className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 outline-none focus:border-[#0A4FD8]"
                    >
                        <option value="">All Actions</option>
                        {(availableFilters.actions || []).map((act) => (
                            <option key={act} value={act}>
                                {formatStatusLabel(act)}
                            </option>
                        ))}
                    </select>

                    {hasFilters && (
                        <button
                            type="button"
                            onClick={handleReset}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                        >
                            <RotateCcw size={13} />
                            Reset
                        </button>
                    )}
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full min-w-[920px] border-collapse text-left text-xs">
                        <thead>
                            <tr className="border-b border-slate-200 bg-[#F7F9FE] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                <th className="whitespace-nowrap px-4 py-3.5">When</th>
                                <th className="whitespace-nowrap px-4 py-3.5">Who</th>
                                <th className="whitespace-nowrap px-4 py-3.5">Module / Action</th>
                                <th className="whitespace-nowrap px-4 py-3.5">Item</th>
                                <th className="px-4 py-3.5">What Happened</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td
                                        colSpan={5}
                                        className="px-4 py-12 text-center text-sm text-slate-500"
                                    >
                                        Loading activity logs...
                                    </td>
                                </tr>
                            ) : logs.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={5}
                                        className="px-4 py-12 text-center text-sm text-slate-500"
                                    >
                                        No activity logs recorded yet matching the current filters.
                                    </td>
                                </tr>
                            ) : (
                                logs.map((log) => (
                                    <tr key={log.id} className="hover:bg-slate-50/70">
                                        <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                                            {formatDateTime(log.createdAt)}
                                        </td>
                                        <td className="px-4 py-3.5">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <span className="font-semibold text-slate-900">
                                                    {log.actorName}
                                                </span>
                                                <span
                                                    className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                                                        ROLE_BADGE_MAP[log.actorRole] ||
                                                        ROLE_BADGE_MAP.SYSTEM
                                                    }`}
                                                >
                                                    {formatStatusLabel(log.actorRole)}
                                                </span>
                                            </div>
                                            {log.actorEmail && (
                                                <p className="mt-0.5 text-[11px] text-slate-500">
                                                    {log.actorEmail}
                                                </p>
                                            )}
                                        </td>
                                        <td className="whitespace-nowrap px-4 py-3.5">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                                                    {formatStatusLabel(log.module)}
                                                </span>
                                                <span
                                                    className={`inline-flex rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${ACTION_BADGE_STYLE(
                                                        log.action
                                                    )}`}
                                                >
                                                    {formatStatusLabel(log.action)}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="max-w-[210px] truncate px-4 py-3.5 font-mono text-[11.5px] font-semibold text-[#1E3A8A]">
                                            <span title={log.entityLabel || ""}>
                                                {log.entityLabel || "—"}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3.5 text-slate-700">
                                            {log.description}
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
                        <strong>{pagination.totalPages}</strong> ({pagination.total} log entry/entries)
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
                            onClick={() =>
                                setPage((p) => Math.min(pagination.totalPages, p + 1))
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                        >
                            Next
                            <ChevronRight size={14} />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
