import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Loader2 } from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import {
    getLookupTags,
    getProjectById,
    selectProjectForStudent,
    updateProject,
    updateProjectAvailability,
    updateProjectMultiTeam,
    deleteProject,
} from "../../services/projectService";
import { getMyProject } from "../../services/allocationService";
import { getMyProfile } from "../../services/directoryService";
import { emitNotificationsUpdated } from "../../services/studentTeamService";
import { ProjectDetailsCard } from "../../components/project-ideas/ProjectDetailsModal";
import ProjectFormModal from "../../components/project-ideas/ProjectFormModal";
import ConfirmModal from "../../components/project-ideas/ConfirmModal";
import Toast from "../../components/project-ideas/Toast";

function ProjectDetails() {
    const { id } = useParams();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const { user, portalRules } = useAuth();

    const courseId = searchParams.get("courseId") || "";
    const role = user?.role || "STUDENT";
    const basePath = `/${role.toLowerCase()}/projects`;
    const backTarget =
        role === "STUDENT" && courseId
            ? `${basePath}?courseId=${courseId}`
            : basePath;

    const [project, setProject] = useState(null);
    const [lookups, setLookups] = useState({ categories: [], sdgs: [], domains: [] });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [selectOpen, setSelectOpen] = useState(false);
    const [editOpen, setEditOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [formLoading, setFormLoading] = useState(false);
    const [actionLoading, setActionLoading] = useState(false);
    const [toast, setToast] = useState(null);
    const [reloadKey, setReloadKey] = useState(0);
    const [studentBlockInfo, setStudentBlockInfo] = useState({ reason: "", label: "" });
    const [teamSummary, setTeamSummary] = useState(null);

    const showToast = (message, type = "success") => setToast({ message, type });

    useEffect(() => {
        let cancelled = false;

        const load = async () => {
            try {
                const response = await getProjectById(id, courseId || null);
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
                getMyProject(courseId || null).catch(() => ({ allocation: null })),
                getMyProfile(courseId || null).catch(() => ({ profile: null })),
            ]).then(([allocRes, profRes]) => {
                if (cancelled) return;
                const alloc = allocRes?.allocation;
                const prof = profRes?.profile;
                setTeamSummary(
                    prof?.teamId
                        ? { teamName: prof.teamName, isLeader: Boolean(prof.isTeamLeader) }
                        : null
                );
                if (alloc && alloc.status !== "CHANGED") {
                    setStudentBlockInfo({
                        reason: `Already allocated (${alloc.projectCode || alloc.allocationCode})`,
                        label: "Already Allocated",
                    });
                } else if (
                    portalRules?.allocationMode !== "INDIVIDUAL" &&
                    prof?.teamId &&
                    !prof?.isTeamLeader
                ) {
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
    }, [id, reloadKey, role, portalRules?.allocationMode, courseId]);

    useEffect(() => {
        if (role === "ADMIN" || role === "FACULTY") {
            getLookupTags()
                .then((res) => setLookups(res.data || { categories: [], sdgs: [], domains: [] }))
                .catch(() => setLookups({ categories: [], sdgs: [], domains: [] }));
        }
    }, [role]);

    const handleSelectConfirm = async () => {
        if (!project) return;

        const isMulti = Boolean(
            project.allow_multiple_teams ?? project.multi_team_eligible
        );
        try {
            setActionLoading(true);
            const response = await selectProjectForStudent(
                project.id,
                courseId || null
            );
            showToast(response.message || "Project selection request submitted.");
            emitNotificationsUpdated();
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

    const handleEditSubmit = async (payload) => {
        if (!project) return;

        try {
            setFormLoading(true);
            await updateProject(project.id, payload);
            showToast("Project updated successfully.");
            setEditOpen(false);
            setReloadKey((k) => k + 1);
        } catch (err) {
            showToast(err.response?.data?.message || err.message || "Unable to save project.", "error");
        } finally {
            setFormLoading(false);
        }
    };

    const handleMultiTeamToggle = async (targetProject, allowMultipleTeams) => {
        if (!targetProject) return;
        try {
            setActionLoading(true);
            const res = await updateProjectMultiTeam(targetProject.id, allowMultipleTeams);
            setProject(
                res?.data || {
                    ...targetProject,
                    allow_multiple_teams: allowMultipleTeams,
                }
            );
            showToast(
                allowMultipleTeams
                    ? "Multi-team assignment enabled for this project."
                    : "Project restricted to a single team."
            );
        } catch (err) {
            showToast(
                err.response?.data?.message || err.message || "Unable to update multi-team setting.",
                "error"
            );
        } finally {
            setActionLoading(false);
        }
    };

    const handleAvailabilityChange = async (targetProject, availabilityStatus) => {
        if (!targetProject) return;
        try {
            setActionLoading(true);
            const res = await updateProjectAvailability(targetProject.id, availabilityStatus);
            setProject(
                res?.data || {
                    ...targetProject,
                    availability_status: availabilityStatus,
                }
            );
            showToast("Project availability updated successfully.");
        } catch (err) {
            showToast(
                err.response?.data?.message || err.message || "Unable to update availability.",
                "error"
            );
        } finally {
            setActionLoading(false);
        }
    };

    const handleDeleteConfirm = async () => {
        if (!project) return;
        try {
            setActionLoading(true);
            await deleteProject(project.id);
            navigate(backTarget, { replace: true });
        } catch (err) {
            showToast(
                err.response?.data?.message || err.message || "Unable to delete project.",
                "error"
            );
        } finally {
            setActionLoading(false);
            setDeleteOpen(false);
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

    if (error || !project) {
        return (
            <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
                <p className="text-[14px] font-semibold text-slate-700">
                    {error || "Project not found."}
                </p>
                <button
                    type="button"
                    onClick={() => navigate(backTarget)}
                    className="mt-3 rounded-lg border border-slate-200 px-4 py-2 text-[12.5px] font-semibold text-[#1E3A8A] transition hover:bg-slate-50"
                >
                    Back to projects
                </button>
            </div>
        );
    }

    const courseBlocked = project.course_selectable === false;
    const selectDisabled = Boolean(studentBlockInfo.reason || courseBlocked);
    const selectLabel = studentBlockInfo.reason
        ? studentBlockInfo.label || "Unavailable"
        : courseBlocked
            ? project.course_block_label || "Unavailable"
            : "Select Project";

    const hasAssignedSection =
        role === "ADMIN" || Boolean(portalRules?.assignedSections?.length);

    return (
        <div className="mx-auto max-w-4xl">
            <ProjectDetailsCard
                project={project}
                role={role}
                currentUserId={user?.id}
                hasAssignedSection={hasAssignedSection}
                onClose={() => navigate(backTarget)}
                onEdit={() => setEditOpen(true)}
                onDelete={
                    role === "ADMIN" || role === "FACULTY"
                        ? () => setDeleteOpen(true)
                        : undefined
                }
                onSelect={() => setSelectOpen(true)}
                onAssign={
                    role === "ADMIN" || role === "FACULTY"
                        ? (proj) => navigate(`/${role.toLowerCase()}/assignments?projectId=${proj.id}`)
                        : undefined
                }
                onMultiTeamToggle={
                    role === "ADMIN" || role === "FACULTY" ? handleMultiTeamToggle : undefined
                }
                onAvailabilityChange={role === "ADMIN" ? handleAvailabilityChange : undefined}
                selectDisabled={selectDisabled}
                selectLabel={selectLabel}
                actionLoading={actionLoading}
            />

            <ProjectFormModal
                open={editOpen}
                project={project}
                lookups={lookups}
                onSubmit={handleEditSubmit}
                onClose={() => setEditOpen(false)}
                loading={formLoading}
            />

            <ConfirmModal
                open={selectOpen}
                title={teamSummary?.isLeader ? "Select project for your team?" : "Select this project?"}
                message={
                    teamSummary?.isLeader
                        ? `You are selecting "${project.title}" (${project.project_code}) as Team Leader of "${teamSummary.teamName}". All accepted team members will be assigned this project.`
                        : `You are about to select "${project.title}" (${project.project_code}). Your selection request will be sent to the allocation module for processing.`
                }
                confirmLabel="Select Project"
                loading={actionLoading}
                onConfirm={handleSelectConfirm}
                onCancel={() => setSelectOpen(false)}
            />

            <ConfirmModal
                open={deleteOpen}
                title="Delete project idea?"
                message={`Are you sure you want to delete "${project.title}" (${project.project_code})? This action will be logged for administrators.`}
                confirmLabel="Delete Project"
                loading={actionLoading}
                onConfirm={handleDeleteConfirm}
                onCancel={() => setDeleteOpen(false)}
            />

            <Toast toast={toast} onClose={() => setToast(null)} />
        </div>
    );
}

export default ProjectDetails;
