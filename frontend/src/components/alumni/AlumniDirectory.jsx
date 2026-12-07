import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
    ArrowLeft,
    CheckCircle2,
    Copy,
    Mail,
    Pencil,
    Plus,
    RefreshCw,
    Search,
    Send,
    Trash2,
    Upload,
    Users,
    X,
} from "lucide-react";
import api from "../../services/authService";

const STATUS_META = {
    NOT_INVITED: {
        label: "Not Invited",
        classes: "bg-slate-100 text-slate-700",
    },
    INVITATION_SENT: {
        label: "Invitation Sent",
        classes: "bg-blue-50 text-blue-700",
    },
    LINK_OPENED: {
        label: "Link Opened",
        classes: "bg-amber-50 text-amber-700",
    },
    IDEA_SUBMITTED: {
        label: "Idea Submitted",
        classes: "bg-emerald-50 text-emerald-700",
    },
};

const DURATION_OPTIONS = [
    { value: 24, label: "24 Hours" },
    { value: 48, label: "2 Days" },
    { value: 72, label: "3 Days" },
    { value: 120, label: "5 Days" },
    { value: 168, label: "7 Days" },
    { value: 360, label: "15 Days" },
];

const INITIAL_FORM = {
    name: "",
    email: "",
    graduationYear: "",
    company: "",
    designation: "",
};

function AlumniDirectory() {
    const [alumni, setAlumni] = useState([]);
    const [search, setSearch] = useState("");
    const [graduationYearFilter, setGraduationYearFilter] = useState("");
    const [invitationStatusFilter, setInvitationStatusFilter] = useState("");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [importing, setImporting] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [generatedLink, setGeneratedLink] = useState("");
    const [sendingId, setSendingId] = useState(null);

    const [durations, setDurations] = useState({});
    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [form, setForm] = useState(INITIAL_FORM);

    const fetchAlumni = useCallback(async () => {
        try {
            setError("");
            const response = await api.get("/alumni", {
                params: {
                    search: search || undefined,
                    graduationYear: graduationYearFilter || undefined,
                    invitationStatus: invitationStatusFilter || undefined,
                },
            });
            setAlumni(response.data.alumni || []);
        } catch (err) {
            setError(
                err.response?.data?.message || "Unable to load alumni records."
            );
        } finally {
            setLoading(false);
        }
    }, [search, graduationYearFilter, invitationStatusFilter]);

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchAlumni();
        }, 250);
        return () => clearTimeout(timer);
    }, [fetchAlumni]);

    const summary = useMemo(() => {
        const total = alumni.length;
        const contacted = alumni.filter(
            (item) => item.invitation_status && item.invitation_status !== "NOT_INVITED"
        ).length;
        const totalIdeas = alumni.reduce(
            (sum, item) => sum + Number(item.ideasCount || 0),
            0
        );
        return { total, contacted, totalIdeas };
    }, [alumni]);

    const handleChange = (e) => {
        setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const handleAdd = () => {
        setEditingId(null);
        setForm(INITIAL_FORM);
        setError("");
        setShowForm(true);
    };

    const handleEdit = (item) => {
        setEditingId(item.id);
        setForm({
            name: item.name || "",
            email: item.email || "",
            graduationYear: item.graduation_year || "",
            company: item.company || "",
            designation: item.designation || "",
        });
        setError("");
        setShowForm(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setNotice("");
        setGeneratedLink("");
        try {
            setSaving(true);
            const payload = {
                ...form,
                graduationYear: form.graduationYear
                    ? Number(form.graduationYear)
                    : null,
            };

            if (editingId) {
                await api.put(`/alumni/${editingId}`, payload);
                setNotice("Alumni record updated successfully.");
            } else {
                await api.post("/alumni", payload);
                setNotice("Alumni record added successfully.");
            }

            setShowForm(false);
            setForm(INITIAL_FORM);
            setEditingId(null);
            await fetchAlumni();
        } catch (err) {
            setError(err.response?.data?.message || "Unable to save alumni.");
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (item) => {
        if (!window.confirm(`Delete alumni record for "${item.name}"?`)) return;
        setError("");
        setNotice("");
        setGeneratedLink("");
        try {
            await api.delete(`/alumni/${item.id}`);
            setNotice(`Deleted ${item.name} from the directory.`);
            await fetchAlumni();
        } catch (err) {
            setError(err.response?.data?.message || "Unable to delete alumni.");
        }
    };

    const handleBulkImport = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setError("");
        setNotice("");
        setGeneratedLink("");
        try {
            setImporting(true);
            const formData = new FormData();
            formData.append("file", file);
            const res = await api.post("/alumni/import", formData, {
                headers: { "Content-Type": "multipart/form-data" },
            });
            setNotice(res.data?.message || "Alumni spreadsheet imported successfully.");
            await fetchAlumni();
        } catch (err) {
            setError(
                err.response?.data?.message || "Failed to import alumni file."
            );
        } finally {
            setImporting(false);
            e.target.value = "";
        }
    };

    const handleSendInvitation = async (item) => {
        const durationHours = Number(durations[item.id] || 48);
        try {
            setSendingId(item.id);
            setError("");
            setNotice("");
            setGeneratedLink("");

            const response = await api.post(`/alumni/${item.id}/invite`, {
                durationHours,
            });

            setNotice(response.data?.message || `Invitation generated for ${item.name}.`);
            if (response.data?.invitationLink) {
                setGeneratedLink(response.data.invitationLink);
            }
            await fetchAlumni();
        } catch (err) {
            setError(
                err.response?.data?.message || "Unable to send invitation."
            );
        } finally {
            setSendingId(null);
        }
    };

    const copyLink = async (link) => {
        try {
            await navigator.clipboard.writeText(link);
            setNotice("Invitation link copied to clipboard.");
        } catch {
            setNotice(`Share this invitation link: ${link}`);
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-[.16em] text-blue-700">
                        Alumni management
                    </p>
                    <h1 className="mt-1 text-2xl font-bold text-[#0B1B5A]">
                        Alumni Directory
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Manage alumni contacts, bulk import records, and send timed project invitation links.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Link
                        to="/admin/alumni"
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                        <ArrowLeft size={16} />
                        Overview
                    </Link>

                    <Link
                        to="/admin/invitations"
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                        <Mail size={16} />
                        Batch Invites
                    </Link>

                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                        <Upload size={16} />
                        {importing ? "Importing..." : "Import CSV / Excel"}
                        <input
                            type="file"
                            accept=".xlsx,.csv"
                            disabled={importing}
                            onChange={handleBulkImport}
                            className="hidden"
                        />
                    </label>

                    <button
                        type="button"
                        onClick={handleAdd}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#23418F] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1b3475]"
                    >
                        <Plus size={16} />
                        Add Alumni
                    </button>
                </div>
            </div>

            {notice && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                    <div className="flex items-center gap-2">
                        <CheckCircle2 size={16} className="shrink-0" />
                        <span>{notice}</span>
                    </div>
                    {generatedLink && (
                        <button
                            type="button"
                            onClick={() => copyLink(generatedLink)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                        >
                            <Copy size={13} />
                            Copy Invite Link
                        </button>
                    )}
                </div>
            )}

            {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {/* KPI Summary Cards */}
            <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <p className="text-sm text-slate-500">Total alumni</p>
                    <p className="mt-2 text-3xl font-bold text-slate-900">
                        {summary.total}
                    </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <p className="text-sm text-slate-500">Invitations active / sent</p>
                    <p className="mt-2 text-3xl font-bold text-[#23418F]">
                        {summary.contacted}
                    </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <p className="text-sm text-slate-500">Submitted project ideas</p>
                    <p className="mt-2 text-3xl font-bold text-emerald-700">
                        {summary.totalIdeas}
                    </p>
                </div>
            </div>

            {/* Directory Card */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
                    <div className="relative min-w-[220px] flex-1">
                        <Search
                            size={17}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search name, email or company..."
                            className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-blue-400"
                        />
                    </div>

                    <input
                        type="number"
                        placeholder="Grad year (e.g. 2023)"
                        value={graduationYearFilter}
                        onChange={(e) => setGraduationYearFilter(e.target.value)}
                        className="w-44 rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-400"
                    />

                    <select
                        value={invitationStatusFilter}
                        onChange={(e) => setInvitationStatusFilter(e.target.value)}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-400"
                    >
                        <option value="">All statuses</option>
                        <option value="NOT_INVITED">Not Invited</option>
                        <option value="INVITATION_SENT">Invitation Sent</option>
                        <option value="LINK_OPENED">Link Opened</option>
                        <option value="IDEA_SUBMITTED">Idea Submitted</option>
                    </select>

                    <button
                        type="button"
                        onClick={fetchAlumni}
                        className="rounded-xl border border-slate-200 p-2.5 text-slate-600 hover:bg-slate-50"
                        title="Refresh"
                    >
                        <RefreshCw size={17} />
                    </button>
                </div>

                {loading ? (
                    <div className="p-12 text-center text-sm text-slate-500">
                        Loading alumni directory…
                    </div>
                ) : alumni.length === 0 ? (
                    <div className="p-12 text-center">
                        <Users className="mx-auto text-slate-300" size={30} />
                        <p className="mt-3 font-semibold text-slate-700">
                            No alumni records found
                        </p>
                        <p className="mt-1 text-sm text-slate-500">
                            Add an alumnus or import a spreadsheet to get started.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[900px] text-left text-sm">
                            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                                <tr>
                                    <th className="px-5 py-3 font-semibold">Alumni</th>
                                    <th className="px-5 py-3 font-semibold">Organization</th>
                                    <th className="px-5 py-3 font-semibold">Grad Year</th>
                                    <th className="px-5 py-3 font-semibold">Status</th>
                                    <th className="px-5 py-3 text-center font-semibold">
                                        Ideas
                                    </th>
                                    <th className="px-5 py-3 font-semibold">
                                        Validity & Invite
                                    </th>
                                    <th className="px-5 py-3 text-right font-semibold">
                                        Actions
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {alumni.map((item) => {
                                    const badge =
                                        STATUS_META[item.invitation_status] ||
                                        STATUS_META.NOT_INVITED;
                                    const isSent =
                                        item.invitation_status === "INVITATION_SENT" ||
                                        item.invitation_status === "LINK_OPENED";
                                    return (
                                        <tr
                                            key={item.id}
                                            className="align-middle hover:bg-slate-50/70"
                                        >
                                            <td className="px-5 py-4">
                                                <p className="font-semibold text-slate-900">
                                                    {item.name}
                                                </p>
                                                <p className="mt-0.5 text-xs text-slate-500">
                                                    {item.email}
                                                </p>
                                            </td>
                                            <td className="px-5 py-4 text-slate-700">
                                                <p className="font-medium">
                                                    {item.company || "—"}
                                                </p>
                                                <p className="mt-0.5 text-xs text-slate-400">
                                                    {item.designation || "Designation not set"}
                                                </p>
                                            </td>
                                            <td className="px-5 py-4 text-slate-600">
                                                {item.graduation_year || "—"}
                                            </td>
                                            <td className="px-5 py-4 whitespace-nowrap">
                                                <span
                                                    className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${badge.classes}`}
                                                >
                                                    {badge.label}
                                                </span>
                                            </td>
                                            <td className="px-5 py-4 text-center font-semibold text-slate-700">
                                                {item.ideasCount || 0}
                                            </td>
                                            <td className="px-5 py-4 whitespace-nowrap">
                                                <div className="flex items-center gap-2">
                                                    <select
                                                        value={durations[item.id] || 48}
                                                        onChange={(e) =>
                                                            setDurations((prev) => ({
                                                                ...prev,
                                                                [item.id]: Number(
                                                                    e.target.value
                                                                ),
                                                            }))
                                                        }
                                                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-blue-400"
                                                    >
                                                        {DURATION_OPTIONS.map((opt) => (
                                                            <option
                                                                key={opt.value}
                                                                value={opt.value}
                                                            >
                                                                {opt.label}
                                                            </option>
                                                        ))}
                                                    </select>

                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            handleSendInvitation(item)
                                                        }
                                                        disabled={sendingId === item.id}
                                                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                                                            isSent
                                                                ? "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                                                : "bg-[#0A4FD8] text-white hover:brightness-110"
                                                        }`}
                                                    >
                                                        <Send size={12} />
                                                        {sendingId === item.id
                                                            ? "Sending..."
                                                            : isSent
                                                              ? "Resend"
                                                              : "Send Invite"}
                                                    </button>
                                                </div>
                                            </td>
                                            <td className="px-5 py-4 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-3">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleEdit(item)}
                                                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                                                    >
                                                        <Pencil size={13} />
                                                        Edit
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(item)}
                                                        className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline"
                                                    >
                                                        <Trash2 size={13} />
                                                        Delete
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {/* Add / Edit Modal */}
            {showForm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-[1px]">
                    <form
                        onSubmit={handleSubmit}
                        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
                    >
                        <div className="mb-5 flex items-center justify-between">
                            <div>
                                <h2 className="text-xl font-bold text-slate-900">
                                    {editingId ? "Edit Alumni" : "Add Alumni"}
                                </h2>
                                <p className="text-sm text-slate-500">
                                    Fields marked with * are required.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowForm(false)}
                                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            >
                                <X size={19} />
                            </button>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <label className="text-sm font-medium text-slate-700">
                                Full Name *
                                <input
                                    name="name"
                                    value={form.name}
                                    onChange={handleChange}
                                    required
                                    placeholder="e.g. Ananya Sharma"
                                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-blue-400"
                                />
                            </label>

                            <label className="text-sm font-medium text-slate-700">
                                Email Address *
                                <input
                                    type="email"
                                    name="email"
                                    value={form.email}
                                    onChange={handleChange}
                                    required
                                    placeholder="e.g. ananya@company.com"
                                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-blue-400"
                                />
                            </label>

                            <label className="text-sm font-medium text-slate-700">
                                Graduation Year
                                <input
                                    type="number"
                                    name="graduationYear"
                                    value={form.graduationYear}
                                    onChange={handleChange}
                                    min="1900"
                                    max="2100"
                                    placeholder="e.g. 2023"
                                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-blue-400"
                                />
                            </label>

                            <label className="text-sm font-medium text-slate-700">
                                Company
                                <input
                                    name="company"
                                    value={form.company}
                                    onChange={handleChange}
                                    placeholder="e.g. Infosys"
                                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-blue-400"
                                />
                            </label>

                            <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                                Designation
                                <input
                                    name="designation"
                                    value={form.designation}
                                    onChange={handleChange}
                                    placeholder="e.g. Senior Software Engineer"
                                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-blue-400"
                                />
                            </label>
                        </div>

                        <div className="mt-6 flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setShowForm(false)}
                                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={saving}
                                className="rounded-xl bg-[#23418F] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1b3475] disabled:opacity-60"
                            >
                                {saving
                                    ? "Saving…"
                                    : editingId
                                      ? "Update Alumni"
                                      : "Save Alumni"}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}

export default AlumniDirectory;
