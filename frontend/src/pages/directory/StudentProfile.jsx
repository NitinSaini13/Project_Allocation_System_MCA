import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
    AlertTriangle,
    ArrowRight,
    CheckCircle2,
    CheckSquare,
    ImagePlus,
    Save,
    Trash2,
    Upload,
    X,
} from "lucide-react";
import api from "../../services/authService";
import { getMyProfile, updateMyProfile, uploadMyAvatar } from "../../services/directoryService";
import formatStatusLabel from "../../utils/formatLabel";

const BACKEND_ORIGIN = (api.defaults.baseURL || "http://localhost:5000/api").replace(/\/api\/?$/, "");

const resolveAvatarSrc = (avatarUrl) => {
    if (!avatarUrl) return "";
    if (/^(https?:|blob:|data:)/i.test(avatarUrl)) return avatarUrl;
    return `${BACKEND_ORIGIN}${avatarUrl.startsWith("/") ? "" : "/"}${avatarUrl}`;
};

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = new Set(["image/png", "image/jpeg", "image/jpg", "image/webp"]);
const ALLOWED_AVATAR_EXTS = [".png", ".jpg", ".jpeg", ".webp"];

const PROJECT_STATUS_META = {
    IN_PROGRESS: {
        label: "In Progress",
        dot: "bg-emerald-600",
        pill: "bg-emerald-50 text-emerald-700",
    },
    ASSIGNED: {
        label: "Assigned",
        dot: "bg-blue-600",
        pill: "bg-blue-50 text-blue-700",
    },
    PENDING_APPROVAL: {
        label: "Pending Approval",
        dot: "bg-amber-500",
        pill: "bg-amber-50 text-amber-700",
    },
    COMPLETED: {
        label: "Completed",
        dot: "bg-emerald-600",
        pill: "bg-emerald-50 text-emerald-700",
    },
};

const formatSyncDate = (value) => {
    if (!value) return "Not synchronized yet";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return "Not synchronized yet";
    return `Last synchronized ${parsed.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "long",
        year: "numeric",
    })}`;
};

const formatCourseName = (course) => {
    if (!course || course.toUpperCase() === "MCA") {
        return "Master of Computer Applications";
    }
    return course;
};

const formatAllocationType = (value) => {
    if (!value) return "—";
    return formatStatusLabel(value, "—");
};

function InfoRow({ label, children }) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-2 py-3.5 text-[13px]">
            <span className="text-slate-500">{label}</span>
            <div className="text-right font-semibold text-slate-900">{children}</div>
        </div>
    );
}

export default function StudentProfile() {
    const [profile, setProfile] = useState(null);
    const [form, setForm] = useState({ name: "", mobile: "", alternateEmail: "" });
    const [editing, setEditing] = useState(false);
    const [showPhotoModal, setShowPhotoModal] = useState(false);
    const [selectedPhotoFile, setSelectedPhotoFile] = useState(null);
    const [photoPreviewUrl, setPhotoPreviewUrl] = useState("");
    const [photoError, setPhotoError] = useState("");
    const photoInputRef = useRef(null);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const loadProfile = useCallback(async () => {
        try {
            const data = await getMyProfile();
            const p = data.profile;
            setProfile(p);
            setForm({
                name: p.name || "",
                mobile: p.mobile || "",
                alternateEmail: p.alternateEmail || "",
            });
            setError("");
        } catch (e) {
            setError(e.response?.data?.message || "Unable to load your profile.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        let cancelled = false;

        const init = async () => {
            try {
                const data = await getMyProfile();
                if (cancelled) return;
                const p = data.profile;
                setProfile(p);
                setForm({
                    name: p.name || "",
                    mobile: p.mobile || "",
                    alternateEmail: p.alternateEmail || "",
                });
                setError("");
            } catch (e) {
                if (!cancelled) {
                    setError(e.response?.data?.message || "Unable to load your profile.");
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        init();
        return () => {
            cancelled = true;
        };
    }, []);

    const handleSaveDetails = async (e) => {
        e.preventDefault();
        setSaving(true);
        setError("");
        setNotice("");
        try {
            await updateMyProfile(form);
            setNotice("Your personal information has been updated.");
            setEditing(false);
            await loadProfile();
        } catch (e) {
            setError(e.response?.data?.message || "Unable to update profile.");
        } finally {
            setSaving(false);
        }
    };

    useEffect(() => {
        return () => {
            if (photoPreviewUrl && photoPreviewUrl.startsWith("blob:")) {
                URL.revokeObjectURL(photoPreviewUrl);
            }
        };
    }, [photoPreviewUrl]);

    const openPhotoPickerModal = () => {
        setPhotoError("");
        setSelectedPhotoFile(null);
        setPhotoPreviewUrl("");
        if (photoInputRef.current) photoInputRef.current.value = "";
        setShowPhotoModal(true);
    };

    const closePhotoModal = () => {
        if (photoPreviewUrl && photoPreviewUrl.startsWith("blob:")) {
            URL.revokeObjectURL(photoPreviewUrl);
        }
        setSelectedPhotoFile(null);
        setPhotoPreviewUrl("");
        setPhotoError("");
        setShowPhotoModal(false);
    };

    const handlePhotoFileChange = (file) => {
        setPhotoError("");
        if (!file) {
            setSelectedPhotoFile(null);
            setPhotoPreviewUrl("");
            return;
        }

        const lower = file.name.toLowerCase();
        const extValid = ALLOWED_AVATAR_EXTS.some((ext) => lower.endsWith(ext));
        const mimeValid = !file.type || ALLOWED_AVATAR_TYPES.has(file.type.toLowerCase());

        if (!extValid || !mimeValid) {
            setSelectedPhotoFile(null);
            setPhotoPreviewUrl("");
            setPhotoError("Only PNG, JPG, JPEG, or WEBP image files are allowed.");
            return;
        }

        if (file.size > MAX_AVATAR_BYTES) {
            setSelectedPhotoFile(null);
            setPhotoPreviewUrl("");
            setPhotoError("Image exceeds the maximum allowed size of 5 MB.");
            return;
        }

        if (photoPreviewUrl && photoPreviewUrl.startsWith("blob:")) {
            URL.revokeObjectURL(photoPreviewUrl);
        }
        setSelectedPhotoFile(file);
        setPhotoPreviewUrl(URL.createObjectURL(file));
    };

    const handleSavePhoto = async (e) => {
        e.preventDefault();
        if (!selectedPhotoFile) {
            setPhotoError("Please choose a photo from your gallery or folder.");
            return;
        }
        setSaving(true);
        setPhotoError("");
        setError("");
        setNotice("");
        try {
            await uploadMyAvatar(selectedPhotoFile);
            setNotice("Profile photo updated successfully.");
            closePhotoModal();
            await loadProfile();
        } catch (err) {
            setPhotoError(
                err.response?.data?.message || "Unable to upload profile photo."
            );
        } finally {
            setSaving(false);
        }
    };

    const handleRemovePhoto = async () => {
        setSaving(true);
        setPhotoError("");
        setError("");
        setNotice("");
        try {
            await updateMyProfile({
                name: profile.name,
                mobile: profile.mobile || "",
                alternateEmail: profile.alternateEmail || "",
                avatarUrl: null,
            });
            setNotice("Profile photo removed.");
            closePhotoModal();
            await loadProfile();
        } catch (err) {
            setPhotoError(
                err.response?.data?.message || "Unable to remove profile photo."
            );
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
                Loading your profile...
            </div>
        );
    }

    if (!profile) {
        return (
            <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
                {error || "Profile unavailable."}
            </div>
        );
    }

    const initials = (profile.name || "S")
        .split(" ")
        .filter(Boolean)
        .map((w) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();

    const isActive = (profile.accountStatus || "ACTIVE") === "ACTIVE";
    const projectStatusInfo =
        PROJECT_STATUS_META[profile.project?.projectStatus] || null;

    const teamMemberNames =
        profile.teamMembers?.length > 0
            ? profile.teamMembers.map((m) => (m.isLeader ? `${m.name} (Leader)` : m.name)).join(", ")
            : "—";

    const assignedFacultyLabel =
        profile.assignedFacultyName || (profile.teamId ? "No faculty assigned" : "Not assigned");

    return (
        <div className="space-y-5">
            {/* Top Context Subtitle */}
            <p className="text-sm text-slate-500">
                Information synchronized from your {profile.department || "MCA Department"} student record.
            </p>

            {notice && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                    <div className="flex items-center gap-2">
                        <CheckCircle2 size={16} className="shrink-0" />
                        <span>{notice}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setNotice("")}
                        className="rounded p-0.5 text-emerald-600 hover:bg-emerald-100"
                    >
                        <X size={15} />
                    </button>
                </div>
            )}

            {error && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    <div className="flex items-center gap-2">
                        <AlertTriangle size={16} className="shrink-0" />
                        <span>{error}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setError("")}
                        className="rounded p-0.5 text-red-500 hover:bg-red-100"
                    >
                        <X size={15} />
                    </button>
                </div>
            )}

            {/* Hero Profile Card */}
            <section className="flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <div className="flex flex-wrap items-center gap-5">
                    {/* Avatar + Change photo pill */}
                    <div className="relative flex flex-col items-center">
                        <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-[#E8EEFC] text-xl font-bold text-[#1E3A8A]">
                            {profile.avatarUrl ? (
                                <img
                                    src={resolveAvatarSrc(profile.avatarUrl)}
                                    alt={profile.name}
                                    className="h-full w-full object-cover"
                                />
                            ) : (
                                initials
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={openPhotoPickerModal}
                            className="-mt-3 rounded-full bg-[#1E3A8A] px-3 py-0.5 text-[11px] font-semibold text-white shadow-xs transition hover:bg-[#172f73]"
                        >
                            Change photo
                        </button>
                    </div>

                    <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#1E3A8A]">
                            MCA STUDENT PROFILE
                        </p>
                        <h1 className="mt-0.5 text-2xl font-bold text-slate-900">
                            {profile.name}
                        </h1>
                        <p className="mt-0.5 text-xs text-slate-500">
                            {profile.collegeId} · {formatCourseName(profile.course)}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                            <span
                                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                    isActive
                                        ? "bg-emerald-50 text-emerald-700"
                                        : "bg-amber-50 text-amber-700"
                                }`}
                            >
                                <span
                                    className={`h-1.5 w-1.5 rounded-full ${
                                        isActive ? "bg-emerald-600" : "bg-amber-500"
                                    }`}
                                />
                                {isActive ? "Active" : profile.accountStatus}
                            </span>

                            {profile.semester && (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                                    <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                                    {profile.semester}
                                </span>
                            )}

                            {profile.batch && (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                                    <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                                    {profile.batch}
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                {/* Excel Sync Status Box */}
                <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
                    <CheckSquare size={18} className="shrink-0 text-[#1E3A8A]" />
                    <div>
                        <p className="text-xs font-semibold text-slate-800">
                            Excel student record
                        </p>
                        <p className="text-[11px] text-slate-500">
                            {formatSyncDate(profile.excelSyncedAt)}
                        </p>
                    </div>
                </div>
            </section>

            {/* 2x2 Grid: Personal, Academic, Team, Project */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {/* Personal Information */}
                <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
                    <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-6 py-4">
                        <div>
                            <h2 className="text-base font-semibold text-slate-900">
                                Personal Information
                            </h2>
                            <p className="mt-0.5 text-xs text-slate-500">
                                Contact details you can keep up to date.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                setEditing((prev) => !prev);
                                setNotice("");
                                setError("");
                            }}
                            className="text-xs font-semibold text-[#1E3A8A] hover:underline"
                        >
                            {editing ? "Cancel" : "Edit details"}
                        </button>
                    </div>

                    <div className="px-6 py-2">
                        {editing ? (
                            <form onSubmit={handleSaveDetails} className="space-y-4 py-4">
                                <div>
                                    <label
                                        htmlFor="sp-name"
                                        className="mb-1 block text-xs font-semibold text-slate-700"
                                    >
                                        Student Name *
                                    </label>
                                    <input
                                        id="sp-name"
                                        type="text"
                                        required
                                        value={form.name}
                                        onChange={(e) =>
                                            setForm((prev) => ({
                                                ...prev,
                                                name: e.target.value,
                                            }))
                                        }
                                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-800 outline-none focus:border-[#1E3A8A]"
                                    />
                                </div>

                                <div>
                                    <label
                                        htmlFor="sp-mobile"
                                        className="mb-1 block text-xs font-semibold text-slate-700"
                                    >
                                        Mobile Number
                                    </label>
                                    <input
                                        id="sp-mobile"
                                        type="text"
                                        value={form.mobile}
                                        onChange={(e) =>
                                            setForm((prev) => ({
                                                ...prev,
                                                mobile: e.target.value,
                                            }))
                                        }
                                        placeholder="+91 98765 43210"
                                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-800 outline-none focus:border-[#1E3A8A]"
                                    />
                                </div>

                                <div>
                                    <label
                                        htmlFor="sp-alt-email"
                                        className="mb-1 block text-xs font-semibold text-slate-700"
                                    >
                                        Alternate Email
                                    </label>
                                    <input
                                        id="sp-alt-email"
                                        type="email"
                                        value={form.alternateEmail}
                                        onChange={(e) =>
                                            setForm((prev) => ({
                                                ...prev,
                                                alternateEmail: e.target.value,
                                            }))
                                        }
                                        placeholder="personal@gmail.com"
                                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-800 outline-none focus:border-[#1E3A8A]"
                                    />
                                </div>

                                <div className="flex justify-end gap-2 pt-1">
                                    <button
                                        type="button"
                                        onClick={() => setEditing(false)}
                                        className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={saving}
                                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#172f73] disabled:opacity-60"
                                    >
                                        <Save size={14} />
                                        {saving ? "Saving..." : "Save changes"}
                                    </button>
                                </div>
                            </form>
                        ) : (
                            <div className="divide-y divide-slate-100">
                                <InfoRow label="Student Name">{profile.name}</InfoRow>
                                <InfoRow label="College Email ID">{profile.email}</InfoRow>
                                <InfoRow label="Mobile Number">
                                    {profile.mobile || "Not provided"}
                                </InfoRow>
                                <InfoRow label="Alternate Email">
                                    {profile.alternateEmail || "Not provided"}
                                </InfoRow>
                            </div>
                        )}
                    </div>
                </section>

                {/* Academic Information */}
                <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
                    <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-6 py-4">
                        <div>
                            <h2 className="text-base font-semibold text-slate-900">
                                Academic Information
                            </h2>
                            <p className="mt-0.5 text-xs text-slate-500">
                                Read-only details from the department record.
                            </p>
                        </div>

                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                            READ ONLY
                        </span>
                    </div>

                    <div className="divide-y divide-slate-100 px-6 py-2">
                        <InfoRow label="College ID / Enrollment Number">
                            {profile.collegeId}
                        </InfoRow>
                        <InfoRow label="Department">
                            {profile.department || "MCA Department"}
                        </InfoRow>
                        <InfoRow label="Course">
                            {formatCourseName(profile.course)}
                        </InfoRow>
                        <InfoRow label="Academic Batch">
                            {profile.batch || "—"}
                        </InfoRow>
                        <InfoRow label="Current Semester">
                            {profile.semester || "—"}
                        </InfoRow>
                    </div>
                </section>

                {/* Team Information */}
                <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
                    <div className="border-b border-slate-100 px-6 py-4">
                        <h2 className="text-base font-semibold text-slate-900">
                            Team Information
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-500">
                            Your current academic project team.
                        </p>
                    </div>

                    <div className="divide-y divide-slate-100 px-6 py-2">
                        <InfoRow label="Team Name">
                            {profile.teamName || "Not assigned"}
                        </InfoRow>
                        <InfoRow label="Team Leader Status">
                            {profile.teamId ? (
                                <span
                                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                        profile.isTeamLeader
                                            ? "bg-slate-100 text-slate-700"
                                            : "bg-slate-100 text-slate-600"
                                    }`}
                                >
                                    <span className="h-1.5 w-1.5 rounded-full bg-slate-500" />
                                    {profile.isTeamLeader ? "Team Leader" : "Team Member"}
                                </span>
                            ) : (
                                "Not assigned"
                            )}
                        </InfoRow>
                        <InfoRow label="Team Members">
                            <span className="inline-block max-w-[300px] text-right">
                                {teamMemberNames}
                            </span>
                        </InfoRow>
                        <InfoRow label="Assigned Faculty">
                            {assignedFacultyLabel}
                        </InfoRow>
                    </div>
                </section>

                {/* Project Information */}
                <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-6 py-4">
                        <div>
                            <h2 className="text-base font-semibold text-slate-900">
                                Project Information
                            </h2>
                            <p className="mt-0.5 text-xs text-slate-500">
                                Your active project allocation.
                            </p>
                        </div>

                        {!profile.project && (
                            <Link
                                to="/student/projects"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:underline"
                            >
                                Browse &amp; Select Project
                                <ArrowRight size={13} />
                            </Link>
                        )}
                    </div>

                    <div className="divide-y divide-slate-100 px-6 py-2">
                        <InfoRow label="Current Project Title">
                            {profile.project?.projectTitle || "No active project"}
                        </InfoRow>
                        <InfoRow label="Project ID">
                            {profile.project?.projectId || "—"}
                        </InfoRow>
                        <InfoRow label="Assigned Faculty">
                            {profile.project ? (profile.assignedFacultyName || "No faculty assigned") : "—"}
                        </InfoRow>
                        <InfoRow label="Project Status">
                            {projectStatusInfo ? (
                                <span
                                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${projectStatusInfo.pill}`}
                                >
                                    <span
                                        className={`h-1.5 w-1.5 rounded-full ${projectStatusInfo.dot}`}
                                    />
                                    {projectStatusInfo.label}
                                </span>
                            ) : (
                                formatStatusLabel(profile.project?.projectStatus, "—")
                            )}
                        </InfoRow>
                        <InfoRow label="Project Allocation Type">
                            {formatAllocationType(profile.project?.allocationType)}
                        </InfoRow>
                    </div>
                </section>
            </div>

            {/* Change Photo Modal (Gallery / Folder Upload) */}
            {showPhotoModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
                    <form
                        onSubmit={handleSavePhoto}
                        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <div>
                                <h3 className="text-base font-bold text-slate-900">
                                    Change Profile Photo
                                </h3>
                                <p className="text-xs text-slate-500">
                                    Choose an image from your gallery or computer folder.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={closePhotoModal}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="mt-5 flex flex-col items-center gap-4">
                            {/* Live Circular Preview */}
                            <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 border-blue-100 bg-[#E8EEFC] text-2xl font-bold text-[#1E3A8A]">
                                {photoPreviewUrl ? (
                                    <img
                                        src={photoPreviewUrl}
                                        alt="Selected preview"
                                        className="h-full w-full object-cover"
                                    />
                                ) : profile.avatarUrl ? (
                                    <img
                                        src={resolveAvatarSrc(profile.avatarUrl)}
                                        alt={profile.name}
                                        className="h-full w-full object-cover"
                                    />
                                ) : (
                                    initials
                                )}
                            </div>

                            {/* Gallery / Folder File Picker */}
                            <label className="flex w-full cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/70 px-4 py-5 text-center transition hover:border-[#1E3A8A] hover:bg-[#EDF3FF]/40">
                                <Upload size={20} className="text-[#1E3A8A]" />
                                <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                                    <ImagePlus size={14} className="text-[#1E3A8A]" />
                                    {selectedPhotoFile
                                        ? selectedPhotoFile.name
                                        : "Choose photo from gallery or folder"}
                                </span>
                                <span className="mt-1 text-[11px] text-slate-400">
                                    {selectedPhotoFile
                                        ? `${(selectedPhotoFile.size / 1024).toFixed(1)} KB selected`
                                        : "PNG, JPG, JPEG, or WEBP · Max 5 MB"}
                                </span>
                                <input
                                    ref={photoInputRef}
                                    type="file"
                                    accept="image/png,image/jpeg,image/webp,image/*"
                                    className="hidden"
                                    onChange={(e) =>
                                        handlePhotoFileChange(e.target.files?.[0] || null)
                                    }
                                />
                            </label>

                            {photoError && (
                                <p className="w-full rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                                    {photoError}
                                </p>
                            )}
                        </div>

                        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                            {profile.avatarUrl ? (
                                <button
                                    type="button"
                                    onClick={handleRemovePhoto}
                                    disabled={saving}
                                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
                                >
                                    <Trash2 size={13} />
                                    Remove Photo
                                </button>
                            ) : (
                                <span />
                            )}

                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={closePhotoModal}
                                    disabled={saving}
                                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving || !selectedPhotoFile}
                                    className="rounded-xl bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#172f73] disabled:opacity-50"
                                >
                                    {saving ? "Uploading..." : "Save Photo"}
                                </button>
                            </div>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}
