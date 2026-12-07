import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    ArrowRight,
    CheckCircle2,
    Lightbulb,
    Mail,
    MousePointerClick,
    RefreshCw,
    Send,
    Users,
} from "lucide-react";
import api from "../../services/authService";
import formatStatusLabel from "../../utils/formatLabel";

const STATUS_BADGES = {
    NOT_INVITED: "bg-slate-100 text-slate-700 border-slate-200",
    INVITATION_SENT: "bg-blue-50 text-blue-700 border-blue-200",
    LINK_OPENED: "bg-amber-50 text-amber-700 border-amber-200",
    IDEA_SUBMITTED: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

function AlumniDashboard() {
    const navigate = useNavigate();
    const [stats, setStats] = useState({
        totalAlumni: 0,
        notInvited: 0,
        invitationSent: 0,
        linkOpened: 0,
        ideaSubmitted: 0,
        contactedCount: 0,
        totalSubmittedIdeas: 0,
        responseRate: 0,
        recentActivity: [],
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const reload = async () => {
        setError("");
        try {
            const res = await api.get("/alumni/invitations/stats");
            if (res.data?.stats) {
                setStats(res.data.stats);
            }
        } catch (err) {
            setError(
                err.response?.data?.message ||
                    "Unable to load alumni outreach summary."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let active = true;
        api.get("/alumni/invitations/stats")
            .then((res) => {
                if (!active) return;
                if (res.data?.stats) {
                    setStats(res.data.stats);
                }
            })
            .catch((err) => {
                if (!active) return;
                setError(
                    err.response?.data?.message ||
                        "Unable to load alumni outreach summary."
                );
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, []);

    const cards = [
        {
            label: "Total Alumni",
            value: stats.totalAlumni || 0,
            detail: `${stats.notInvited || 0} not yet invited`,
            icon: Users,
            accent: "bg-[#EDF3FF] text-[#23418F]",
        },
        {
            label: "Invitations Sent",
            value: stats.contactedCount || 0,
            detail: `${stats.invitationSent || 0} awaiting response`,
            icon: Send,
            accent: "bg-blue-50 text-blue-700",
        },
        {
            label: "Links Opened",
            value: stats.linkOpened || 0,
            detail: "Alumni accessed invite portal",
            icon: MousePointerClick,
            accent: "bg-amber-50 text-amber-700",
        },
        {
            label: "Submitted Ideas",
            value: stats.totalSubmittedIdeas || 0,
            detail: `${stats.ideaSubmitted || 0} alumni responded (${stats.responseRate || 0}%)`,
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
                        Alumni Outreach Overview
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Live alumni directory metrics, invitation outreach funnel, and industry project contributions.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <button
                        type="button"
                        onClick={reload}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                        <RefreshCw size={14} />
                        Refresh
                    </button>
                    <button
                        type="button"
                        onClick={() => navigate("/admin/alumni/directory")}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#23418F] px-4 py-2 text-xs font-semibold text-white hover:brightness-110"
                    >
                        Manage Directory
                        <ArrowRight size={14} />
                    </button>
                    <button
                        type="button"
                        onClick={() => navigate("/admin/invitations")}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0A4FD8] px-4 py-2 text-xs font-semibold text-white hover:brightness-110"
                    >
                        <Mail size={14} />
                        Email Invitations
                    </button>
                </div>
            </div>

            {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {/* KPI Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {cards.map((card) => {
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
                                <p className="mt-2 text-3xl font-bold text-slate-900">
                                    {loading ? "—" : card.value}
                                </p>
                                <p className="mt-1 text-xs text-slate-400">
                                    {card.detail}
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

            {/* Quick Navigation Cards + Recent Outreach Activity */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                    <h2 className="text-base font-bold text-slate-900">
                        Quick Actions
                    </h2>
                    <button
                        type="button"
                        onClick={() => navigate("/admin/alumni/directory")}
                        className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4 text-left transition hover:border-[#0A4FD8] hover:bg-[#EDF3FF]/40"
                    >
                        <div>
                            <p className="text-sm font-semibold text-slate-900">
                                Manage Alumni Directory
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                                Add alumni contacts, upload CSV/Excel lists, and filter by batch year.
                            </p>
                        </div>
                        <ArrowRight size={16} className="text-[#23418F]" />
                    </button>

                    <button
                        type="button"
                        onClick={() => navigate("/admin/invitations")}
                        className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4 text-left transition hover:border-[#0A4FD8] hover:bg-[#EDF3FF]/40"
                    >
                        <div>
                            <p className="text-sm font-semibold text-slate-900">
                                Send Email Invitations
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                                Preview templates and send project submission links to alumni.
                            </p>
                        </div>
                        <ArrowRight size={16} className="text-[#23418F]" />
                    </button>

                    <button
                        type="button"
                        onClick={() => navigate("/admin/projects?contributor_type=ALUMNI")}
                        className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4 text-left transition hover:border-[#0A4FD8] hover:bg-[#EDF3FF]/40"
                    >
                        <div>
                            <p className="text-sm font-semibold text-slate-900">
                                Review Submitted Project Ideas
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                                Approve or reject project ideas submitted by alumni.
                            </p>
                        </div>
                        <ArrowRight size={16} className="text-[#23418F]" />
                    </button>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                        <h2 className="text-base font-bold text-slate-900">
                            Recent Alumni Outreach Activity
                        </h2>
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                            <CheckCircle2 size={14} />
                            Live TiDB Data
                        </span>
                    </div>

                    {loading ? (
                        <div className="py-10 text-center text-sm text-slate-500">
                            Loading recent outreach records...
                        </div>
                    ) : (stats.recentActivity || []).length === 0 ? (
                        <div className="py-10 text-center text-sm text-slate-500">
                            No alumni records added yet. Open Alumni Directory to add or import alumni.
                        </div>
                    ) : (
                        <div className="mt-3 overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead>
                                    <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                                        <th className="py-2.5 pr-3 font-semibold">Alumni</th>
                                        <th className="py-2.5 pr-3 font-semibold">Organization</th>
                                        <th className="py-2.5 pr-3 font-semibold">Status</th>
                                        <th className="py-2.5 text-right font-semibold">Ideas</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {(stats.recentActivity || []).map((row) => (
                                        <tr key={row.id} className="hover:bg-slate-50/70">
                                            <td className="py-3 pr-3">
                                                <p className="font-semibold text-slate-900">
                                                    {row.name}
                                                </p>
                                                <p className="text-xs text-slate-500">
                                                    {row.email}
                                                </p>
                                            </td>
                                            <td className="py-3 pr-3 text-xs text-slate-600">
                                                <p className="font-medium">
                                                    {row.company || "—"}
                                                </p>
                                                <p className="text-slate-400">
                                                    {row.graduation_year
                                                        ? `Batch ${row.graduation_year}`
                                                        : ""}
                                                </p>
                                            </td>
                                            <td className="py-3 pr-3">
                                                <span
                                                    className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                                                        STATUS_BADGES[row.invitation_status] ||
                                                        STATUS_BADGES.NOT_INVITED
                                                    }`}
                                                >
                                                    {formatStatusLabel(row.invitation_status, "Not Invited")}
                                                </span>
                                            </td>
                                            <td className="py-3 text-right text-xs font-bold text-slate-800">
                                                {row.ideasCount || 0}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

export default AlumniDashboard;
