import { useCallback, useEffect, useMemo, useState } from "react";
import {
    AlertTriangle,
    CheckCircle2,
    Copy,
    ExternalLink,
    Eye,
    Lightbulb,
    Mail,
    MousePointerClick,
    RefreshCw,
    Search,
    Send,
    Users,
    X,
} from "lucide-react";
import api from "../../services/authService";

const STATUS_META = {
    NOT_INVITED: {
        label: "Not Invited",
        classes: "border-slate-200 bg-slate-100 text-slate-700",
    },
    INVITATION_SENT: {
        label: "Invitation Sent",
        classes: "border-blue-200 bg-blue-50 text-blue-700",
    },
    LINK_OPENED: {
        label: "Link Opened",
        classes: "border-amber-200 bg-amber-50 text-amber-700",
    },
    IDEA_SUBMITTED: {
        label: "Idea Submitted",
        classes: "border-emerald-200 bg-emerald-50 text-emerald-700",
    },
};

const DURATION_OPTIONS = [
    { value: 24, label: "24 hours" },
    { value: 48, label: "48 hours" },
    { value: 72, label: "72 hours" },
    { value: 120, label: "5 days (120h)" },
    { value: 168, label: "7 days (168h)" },
    { value: 360, label: "15 days (360h)" },
];

export default function AlumniInvitations() {
    const [alumni, setAlumni] = useState([]);
    const [stats, setStats] = useState({
        totalAlumni: 0,
        notInvited: 0,
        invitationSent: 0,
        linkOpened: 0,
        ideaSubmitted: 0,
        contactedCount: 0,
        responseRate: 0,
    });
    const [smtpConfigured, setSmtpConfigured] = useState(true);
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [selectedIds, setSelectedIds] = useState([]);
    const [durationHours, setDurationHours] = useState(168);
    const [customMessage, setCustomMessage] = useState("");
    const [showPreviewModal, setShowPreviewModal] = useState(false);
    const [lastResults, setLastResults] = useState([]);

    const reloadData = useCallback(async () => {
        setError("");
        try {
            const [listRes, statsRes] = await Promise.all([
                api.get("/alumni"),
                api.get("/alumni/invitations/stats"),
            ]);
            setAlumni(listRes.data?.alumni || []);
            setStats(statsRes.data?.stats || {});
            setSmtpConfigured(Boolean(statsRes.data?.smtpConfigured));
        } catch (err) {
            setError(
                err.response?.data?.message ||
                    "Unable to load alumni invitation data."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        let active = true;
        Promise.all([api.get("/alumni"), api.get("/alumni/invitations/stats")])
            .then(([listRes, statsRes]) => {
                if (!active) return;
                setAlumni(listRes.data?.alumni || []);
                setStats(statsRes.data?.stats || {});
                setSmtpConfigured(Boolean(statsRes.data?.smtpConfigured));
            })
            .catch((err) => {
                if (!active) return;
                setError(
                    err.response?.data?.message ||
                        "Unable to load alumni invitation data."
                );
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, []);

    const filteredAlumni = useMemo(() => {
        const q = search.trim().toLowerCase();
        return alumni.filter((item) => {
            if (statusFilter && item.invitation_status !== statusFilter) return false;
            if (!q) return true;
            return (
                (item.name || "").toLowerCase().includes(q) ||
                (item.email || "").toLowerCase().includes(q) ||
                (item.company || "").toLowerCase().includes(q)
            );
        });
    }, [alumni, search, statusFilter]);

    const toggleSelectOne = (id) => {
        setSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    const toggleSelectAllFiltered = () => {
        const filteredIdList = filteredAlumni.map((item) => item.id);
        const allSelected =
            filteredIdList.length > 0 &&
            filteredIdList.every((id) => selectedIds.includes(id));

        if (allSelected) {
            setSelectedIds((prev) => prev.filter((id) => !filteredIdList.includes(id)));
        } else {
            setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredIdList])));
        }
    };

    const copyText = async (text, label = "Invitation link") => {
        try {
            await navigator.clipboard.writeText(text);
            setNotice(`${label} copied to clipboard.`);
        } catch {
            setNotice(text);
        }
    };

    const handleSendBatch = async () => {
        if (selectedIds.length === 0) {
            setError("Select at least one alumni record from the table below.");
            return;
        }
        setError("");
        setNotice("");
        try {
            setSending(true);
            const res = await api.post("/alumni/invitations/send", {
                alumniIds: selectedIds,
                durationHours: Number(durationHours),
                customMessage: customMessage.trim(),
            });
            setNotice(res.data?.message || "Invitations processed.");
            setLastResults(res.data?.results || []);
            setSelectedIds([]);
            await reloadData();
        } catch (err) {
            setError(
                err.response?.data?.message || "Unable to send batch invitations."
            );
        } finally {
            setSending(false);
        }
    };

    const kpiCards = [
        {
            label: "Total Alumni",
            value: stats.totalAlumni || 0,
            sub: `${stats.notInvited || 0} pending invite`,
            icon: Users,
            accent: "bg-[#EDF3FF] text-[#23418F]",
        },
        {
            label: "Invitations Sent",
            value: stats.contactedCount || 0,
            sub: `${stats.invitationSent || 0} awaiting open`,
            icon: Mail,
            accent: "bg-blue-50 text-blue-700",
        },
        {
            label: "Links Opened",
            value: stats.linkOpened || 0,
            sub: "Visited portal link",
            icon: MousePointerClick,
            accent: "bg-amber-50 text-amber-700",
        },
        {
            label: "Ideas Submitted",
            value: stats.ideaSubmitted || 0,
            sub: `${stats.responseRate || 0}% response rate`,
            icon: Lightbulb,
            accent: "bg-emerald-50 text-emerald-700",
        },
    ];

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-[#0B1B5A]">
                        Email Invitations
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Manage alumni outreach campaigns, preview invitation templates, and track portal responses.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={reloadData}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                    <RefreshCw size={14} />
                    Refresh Funnel
                </button>
            </div>

            {!smtpConfigured && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
                    <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                    <div>
                        <span className="font-semibold">SMTP Email Not Configured:</span>{" "}
                        <code>EMAIL_USER</code> and <code>EMAIL_PASSWORD</code> are empty in backend configuration. Clicking Send Invitations will still generate secure invitation tokens & shareable links below.
                    </div>
                </div>
            )}

            {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {notice && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                    <CheckCircle2 size={16} className="shrink-0" />
                    <span>{notice}</span>
                </div>
            )}

            {/* KPI Funnel Row */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {kpiCards.map((card) => {
                    const Icon = card.icon;
                    return (
                        <div
                            key={card.label}
                            className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                        >
                            <div>
                                <p className="text-xs font-semibold uppercase text-slate-500">
                                    {card.label}
                                </p>
                                <p className="mt-1.5 text-3xl font-bold text-slate-900">
                                    {card.value}
                                </p>
                                <p className="mt-1 text-xs text-slate-400">{card.sub}</p>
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

            {/* Campaign Controls */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                    <div>
                        <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-600">
                            Invitation Link Validity
                        </label>
                        <select
                            value={durationHours}
                            onChange={(e) => setDurationHours(Number(e.target.value))}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#0A4FD8]"
                        >
                            {DURATION_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="lg:col-span-2">
                        <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-600">
                            Optional Custom Invitation Note
                        </label>
                        <input
                            type="text"
                            value={customMessage}
                            onChange={(e) => setCustomMessage(e.target.value)}
                            placeholder="e.g. We would love MCA capstone ideas in GenAI, Cloud, or Full-Stack Systems for Batch 2025-27."
                            className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#0A4FD8]"
                        />
                    </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <p className="text-xs text-slate-500">
                        <span className="font-semibold text-slate-800">
                            {selectedIds.length}
                        </span>{" "}
                        alumni selected for outreach
                    </p>
                    <div className="flex flex-wrap items-center gap-2.5">
                        <button
                            type="button"
                            onClick={() => setShowPreviewModal(true)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                            <Eye size={14} />
                            Preview Email
                        </button>
                        <button
                            type="button"
                            disabled={sending || selectedIds.length === 0}
                            onClick={handleSendBatch}
                            className="inline-flex items-center gap-2 rounded-xl bg-[#0A4FD8] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            <Send size={14} />
                            {sending
                                ? "Sending..."
                                : `Send Invitation (${selectedIds.length})`}
                        </button>
                    </div>
                </div>
            </div>

            {/* Generated Invitation Links (from most recent send) */}
            {lastResults.length > 0 && (
                <div className="rounded-2xl border border-blue-200 bg-[#F7FAFF] p-5">
                    <div className="flex items-center justify-between">
                        <h2 className="text-sm font-bold text-[#0B1B5A]">
                            Generated Invitation Links ({lastResults.length})
                        </h2>
                        <button
                            type="button"
                            onClick={() => setLastResults([])}
                            className="text-xs font-semibold text-slate-500 hover:text-slate-700"
                        >
                            Dismiss
                        </button>
                    </div>
                    <div className="mt-3 space-y-2">
                        {lastResults.map((item) => (
                            <div
                                key={item.id}
                                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-100 bg-white px-3.5 py-2.5 text-xs"
                            >
                                <div>
                                    <p className="font-semibold text-slate-900">
                                        {item.name} ({item.email})
                                    </p>
                                    <p className="mt-0.5 break-all font-mono text-[11px] text-slate-500">
                                        {item.invitationLink}
                                    </p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            copyText(item.invitationLink, `Link for ${item.name}`)
                                        }
                                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                                    >
                                        <Copy size={12} />
                                        Copy
                                    </button>
                                    <a
                                        href={item.invitationLink}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1 rounded-lg bg-[#23418F] px-2.5 py-1 font-semibold text-white hover:brightness-110"
                                    >
                                        <ExternalLink size={12} />
                                        Open
                                    </a>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Recipients Table */}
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
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Filter recipients by name, email, or company..."
                            className="w-full rounded-xl border border-slate-200 py-2 pl-10 pr-3 text-sm outline-none focus:border-[#0A4FD8]"
                        />
                    </div>

                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#0A4FD8]"
                    >
                        <option value="">All Invitation Statuses</option>
                        <option value="NOT_INVITED">Not Invited</option>
                        <option value="INVITATION_SENT">Invitation Sent</option>
                        <option value="LINK_OPENED">Link Opened</option>
                        <option value="IDEA_SUBMITTED">Idea Submitted</option>
                    </select>
                </div>

                {loading ? (
                    <div className="p-10 text-center text-sm text-slate-500">
                        Loading alumni recipients...
                    </div>
                ) : filteredAlumni.length === 0 ? (
                    <div className="p-10 text-center text-sm text-slate-500">
                        No alumni records match your filters.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                                <tr>
                                    <th className="w-10 px-4 py-3">
                                        <input
                                            type="checkbox"
                                            checked={
                                                filteredAlumni.length > 0 &&
                                                filteredAlumni.every((a) =>
                                                    selectedIds.includes(a.id)
                                                )
                                            }
                                            onChange={toggleSelectAllFiltered}
                                        />
                                    </th>
                                    <th className="px-4 py-3 font-semibold">Alumni</th>
                                    <th className="px-4 py-3 font-semibold">Organization</th>
                                    <th className="px-4 py-3 font-semibold">Year</th>
                                    <th className="px-4 py-3 font-semibold">Status</th>
                                    <th className="px-4 py-3 font-semibold">Ideas</th>
                                    <th className="px-4 py-3 text-right font-semibold">
                                        Active Link
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredAlumni.map((item) => {
                                    const badge =
                                        STATUS_META[item.invitation_status] ||
                                        STATUS_META.NOT_INVITED;
                                    const activeLink = item.invite_token
                                        ? `${window.location.origin}/alumni/invitation?token=${item.invite_token}`
                                        : "";
                                    return (
                                        <tr key={item.id} className="hover:bg-slate-50/70">
                                            <td className="px-4 py-3">
                                                <input
                                                    type="checkbox"
                                                    checked={selectedIds.includes(item.id)}
                                                    onChange={() => toggleSelectOne(item.id)}
                                                />
                                            </td>
                                            <td className="px-4 py-3">
                                                <p className="font-semibold text-slate-900">
                                                    {item.name}
                                                </p>
                                                <p className="text-xs text-slate-500">
                                                    {item.email}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3 text-xs text-slate-700">
                                                <p className="font-medium">
                                                    {item.company || "—"}
                                                </p>
                                                <p className="text-slate-400">
                                                    {item.designation || ""}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3 text-xs text-slate-600">
                                                {item.graduation_year || "—"}
                                            </td>
                                            <td className="px-4 py-3">
                                                <span
                                                    className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.classes}`}
                                                >
                                                    {badge.label}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-xs font-semibold text-slate-700">
                                                {item.ideasCount || 0}
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                {activeLink ? (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            copyText(
                                                                activeLink,
                                                                `Invite link for ${item.name}`
                                                            )
                                                        }
                                                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                                    >
                                                        <Copy size={12} />
                                                        Copy Link
                                                    </button>
                                                ) : (
                                                    <span className="text-xs text-slate-400">
                                                        Not generated
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Email Template Preview Modal */}
            {showPreviewModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
                    <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
                        <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                            <div>
                                <h3 className="text-lg font-bold text-slate-900">
                                    Invitation Email Preview
                                </h3>
                                <p className="text-xs text-slate-500">
                                    Subject: Invitation to Join Project Allocation System Alumni Network
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowPreviewModal(false)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-700">
                            <p className="font-bold text-slate-900">Hello {"<Alumni Name>"},</p>
                            <p>
                                You are invited to join the Project Allocation System Alumni Network.
                            </p>
                            <p>
                                Connect with your institution, share real-world project ideas, and mentor future MCA students.
                            </p>
                            {customMessage.trim() && (
                                <blockquote className="border-l-4 border-[#0A4FD8] bg-white px-3 py-2 text-xs text-slate-600">
                                    {customMessage.trim()}
                                </blockquote>
                            )}
                            <p className="text-xs">
                                This invitation link is valid for{" "}
                                <strong>{durationHours} hours</strong>.
                            </p>
                            <div className="pt-1">
                                <span className="inline-block rounded-lg bg-[#15803d] px-4 py-2 text-xs font-semibold text-white">
                                    Accept Invitation
                                </span>
                            </div>
                            <p className="pt-2 text-xs text-slate-500">
                                Regards,
                                <br />
                                Team Project Allocation System
                            </p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
