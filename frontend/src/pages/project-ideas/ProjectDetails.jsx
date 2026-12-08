import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, XCircle, Loader2, Users, CalendarDays, ClipboardList } from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import {
    getProjectById,
    updateProjectStatus,
    selectProjectForStudent,
} from "../../services/projectService";
import { getMyProject } from "../../services/allocationService";
import { getMyProfile } from "../../services/directoryService";
import {
    ApprovalBadge,
    AvailabilityPill,
    DifficultyBadge,
    ContributorBadge,
    LookupBadge,
} from "../../components/project-ideas/Badges";
import ConfirmModal from "../../components/project-ideas/ConfirmModal";
import Toast from "../../components/project-ideas/Toast";
import formatStatusLabel from "../../utils/formatLabel";

const roleLabels = { ADMIN: "Admin", FACULTY: "Faculty", STUDENT: "Student" };

function DetailRow({ label, children }) {
    return (
        <div className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                {label}
            </span>
            <div className="text-[13.5px] font-medium text-slate-800">{children}</div>
        </div>
    );
}

function ProjectDetails() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();

    const role = user?.role || "STUDENT";
    const basePath = `/${role.toLowerCase()}/projects`;
    const canModerate = role === "ADMIN" || role === "FACULTY";

    const [project, setProject] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [statusAction, setStatusAction] = useState(null);
    const [selectOpen, setSelectOpen] = useState(false);
    const [actionLoading, setActionLoading] = useState(false);
    const [toast, setToast] = useState(null);
    const [reloadKey, setReloadKey] = useState(0);
    const [studentBlockInfo, setStudentBlockInfo] = useState({ reason: "", label: "" });

    const showToast = (message, type = "success") => setToast({ message, type });

    useEffect(() => {
        let cancelled = false;

        const load = async () => {
            try {
                const response = await getProjectById(id);
                if (cancelled) return;
                setProject(response.data);
                setError("");
            } catch (err) {
                if (!cancelled) {
                    setError(err.response?.data?.message || err.message || "Unable to load project.");
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        load();
        if (role === "STUDENT") {
            Promise.all([
                getMyProject().catch(() => ({ allocation: null })),
                getMyProfile().catch(() => ({ profile: null })),
            ]).then(([allocRes, profRes]) => {
                if (cancelled) return;
                const alloc = allocRes?.allocation;
                const prof = profRes?.profile;
                if (alloc && alloc.status !== "CHANGED") {
                    setStudentBlockInfo({
                        reason: `Already allocated (${alloc.projectCode || alloc.allocationCode})`,
                        label: "Already Allocated",
                    });
                } else if (prof?.teamId && !prof?.isTeamLeader) {
                    setStudentBlockInfo({
                        reason: "Only your team leader can select a project",
                        label: "Leader Only",
                    });
                } else {
                    setStudentBlockInfo({ reason: "", label: "" });
                }
            });
        }
        return () => {
            cancelled = true;
        };
    }, [id, reloadKey, role]);

    const handleStatusConfirm = async () => {
        if (!statusAction || !project) return;

        try {
            setActionLoading(true);
            await updateProjectStatus(project.id, statusAction);
            showToast(
                statusAction === "APPROVED"
                    ? "Project approved successfully."
                    : "Project rejected successfully."
            );
            setStatusAction(null);
            setReloadKey((k) => k + 1);
        } catch (err) {
            showToast(err.response?.data?.message || err.message || "Unable to update status.", "error");
        } finally {
            setActionLoading(false);
        }
    };

    const handleSelectConfirm = async () => {
        if (!project) return;

        const isMulti = Boolean(
            project.allow_multiple_teams ?? project.multi_team_eligible
        );
        try {
            setActionLoading(true);
            const response = await selectProjectForStudent(project.id);
            showToast(response.message || "Project selection request submitted.");
            setProject((prev) =>
                prev
                    ? { ...prev, availability_status: isMulti ? "AVAILABLE" : "SELECTED" }
                    : prev
            );
            setStudentBlockInfo({
                reason: "Project already selected",
                label: "Already Allocated",
            });
            setSelectOpen(false);
        } catch (err) {
            showToast(err.response?.data?.message || err.message || "Unable to select project.", "error");
        } finally {
            setActionLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-6 py-24 text-slate-500 shadow-sm">
                <Loader2 size={18} className="animate-spin" />
                <span className="text-[13px]">Loading project details...</span>
            </div>
        );
    }

    if (
        error ||
        !project ||
        (role === "STUDENT" && project.approval_status !== "APPROVED")
    ) {
        return (
            <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
                <p className="text-[14px] font-semibold text-slate-700">
                    {error || "Project not found."}
                </p>
                <button
                    type="button"
                    onClick={() => navigate(basePath)}
                    className="mt-3 rounded-lg border border-slate-200 px-4 py-2 text-[12.5px] font-semibold text-[#23418F] transition hover:bg-slate-50"
                >
                    Back to projects
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-5">
            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <button
                        type="button"
                        onClick={() => navigate(basePath)}
                        className="mb-2 flex items-center gap-1.5 text-[12.5px] font-semibold text-slate-500 transition hover:text-[#23418F]"
                    >
                        <ArrowLeft size={15} />
                        Back to {roleLabels[role] || formatStatusLabel(role)} Projects
                    </button>
                    <p className="font-mono text-[12px] font-semibold text-[#23418F]">
                        {project.project_code}
                    </p>
                    <h1 className="mt-1 text-[20px] font-bold tracking-tight text-slate-900">
                        {project.title}
                    </h1>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                        <ApprovalBadge status={project.approval_status} />
                        <AvailabilityPill status={project.availability_status} />
                        <DifficultyBadge difficulty={project.difficulty} />
                        {(project.allow_multiple_teams ?? project.multi_team_eligible) && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#EDF3FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#23418F] ring-1 ring-inset ring-blue-200">
                                <Users size={11} />
                                Multi-team eligible
                            </span>
                        )}
                    </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2">
                    {canModerate && project.approval_status === "PENDING_REVIEW" && (
                        <>
                            <button
                                type="button"
                                onClick={() => setStatusAction("APPROVED")}
                                className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-emerald-700"
                            >
                                <CheckCircle2 size={15} />
                                Approve
                            </button>
                            <button
                                type="button"
                                onClick={() => setStatusAction("REJECTED")}
                                className="flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-red-700"
                            >
                                <XCircle size={15} />
                                Reject
                            </button>
                        </>
                    )}
                    {canModerate &&
                        project.approval_status === "APPROVED" &&
                        (project.availability_status === "AVAILABLE" ||
                            Boolean(
                                project.allow_multiple_teams ?? project.multi_team_eligible
                            )) && (
                            <button
                                type="button"
                                onClick={() =>
                                    navigate(`/${role.toLowerCase()}/assignments?projectId=${project.id}`)
                                }
                                className="flex items-center gap-1.5 rounded-lg bg-[#23418F] px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-[#1b3577]"
                            >
                                <ClipboardList size={15} />
                                Assign Project
                            </button>
                        )}
                    {role === "STUDENT" &&
                        project.approval_status === "APPROVED" &&
                        (project.availability_status === "AVAILABLE" ||
                            (Boolean(
                                project.allow_multiple_teams ?? project.multi_team_eligible
                            ) &&
                                project.availability_status === "SELECTED")) && (
                            <button
                                type="button"
                                disabled={Boolean(studentBlockInfo.reason)}
                                title={studentBlockInfo.reason || ""}
                                onClick={() => setSelectOpen(true)}
                                className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-4 text-[12.5px] font-semibold transition ${
                                    studentBlockInfo.reason
                                        ? "cursor-not-allowed bg-slate-100 text-slate-400"
                                        : "bg-[#23418F] text-white hover:bg-[#1b3577]"
                                }`}
                            >
                                <CheckCircle2 size={15} className="shrink-0" />
                                <span>{studentBlockInfo.label || "Select Project"}</span>
                            </button>
                        )}
                </div>
            </div>

            {/* Body */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                {/* Main card */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
                    <h2 className="text-[13px] font-bold uppercase tracking-wide text-slate-500">
                        Description
                    </h2>
                    <p className="mt-3 whitespace-pre-wrap text-[13.5px] leading-relaxed text-slate-700">
                        {project.description}
                    </p>

                    <h2 className="mt-6 text-[13px] font-bold uppercase tracking-wide text-slate-500">
                        Tech Stack
                    </h2>
                    {project.tags?.length > 0 ? (
                        <div className="mt-3 flex flex-wrap gap-2">
                            {project.tags.map((tag) => (
                                <span
                                    key={tag}
                                    className="rounded-lg bg-[#EDF3FF] px-3 py-1.5 text-[12px] font-semibold text-[#23418F]"
                                >
                                    {tag}
                                </span>
                            ))}
                        </div>
                    ) : (
                        <p className="mt-2 text-[12.5px] text-slate-400">No tags added.</p>
                    )}
                </div>

                {/* Sidebar metadata */}
                <div className="space-y-5">
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <h2 className="text-[13px] font-bold uppercase tracking-wide text-slate-500">
                            Classification
                        </h2>
                        <div className="mt-4 space-y-4">
                            <DetailRow label="Category">
                                <LookupBadge label={project.category_name} />
                            </DetailRow>
                            <DetailRow label="SDG">
                                <LookupBadge label={project.sdg_name} />
                            </DetailRow>
                            <DetailRow label="Domain">
                                <LookupBadge label={project.domain_name} />
                            </DetailRow>
                            <DetailRow label="Difficulty">
                                <DifficultyBadge difficulty={project.difficulty} />
                            </DetailRow>
                        </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <h2 className="text-[13px] font-bold uppercase tracking-wide text-slate-500">
                            Contributor
                        </h2>
                        <div className="mt-4 space-y-4">
                            <DetailRow label="Name">{project.contributor_name || "—"}</DetailRow>
                            <DetailRow label="Type">
                                <ContributorBadge type={project.contributor_type} />
                            </DetailRow>
                            {project.created_at && (
                                <DetailRow label="Submitted">
                                    <span className="flex items-center gap-1.5">
                                        <CalendarDays size={14} className="text-slate-400" />
                                        {new Date(project.created_at).toLocaleDateString("en-IN", {
                                            day: "numeric",
                                            month: "short",
                                            year: "numeric",
                                        })}
                                    </span>
                                </DetailRow>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Modals & Toast */}
            <ConfirmModal
                open={Boolean(statusAction)}
                title={statusAction === "APPROVED" ? "Approve project?" : "Reject project?"}
                message={
                    statusAction === "APPROVED"
                        ? `"${project.title}" will become visible to students for selection.`
                        : `"${project.title}" will be marked as rejected and hidden from students.`
                }
                confirmLabel={statusAction === "APPROVED" ? "Approve" : "Reject"}
                confirmStyle={
                    statusAction === "APPROVED"
                        ? "bg-emerald-600 hover:bg-emerald-700"
                        : "bg-red-600 hover:bg-red-700"
                }
                loading={actionLoading}
                onConfirm={handleStatusConfirm}
                onCancel={() => setStatusAction(null)}
            />

            <ConfirmModal
                open={selectOpen}
                title="Select this project?"
                message={`You are about to select "${project.title}" (${project.project_code}). Your selection request will be sent to the allocation module for processing.`}
                confirmLabel="Select Project"
                loading={actionLoading}
                onConfirm={handleSelectConfirm}
                onCancel={() => setSelectOpen(false)}
            />

            <Toast toast={toast} onClose={() => setToast(null)} />
        </div>
    );
}

export default ProjectDetails;
