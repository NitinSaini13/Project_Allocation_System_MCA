import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
    Check,
    CheckCircle2,
    FolderOpen,
    Info,
    Search,
    Users,
    UserRound,
    X
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import AllocationStatusBadge from "../../components/allocations/AllocationStatusBadge";
import {
    assignAllocationFaculty,
    facultyAssignProject,
    getAssignmentOptions
} from "../../services/allocationService";
import { updateProjectMultiTeam } from "../../services/projectService";

const todayIso = () => new Date().toISOString().slice(0, 10);

function FacultyProjectAssignment() {
    const { user } = useAuth();
    const [searchParams] = useSearchParams();
    const isAdmin = user?.role === "ADMIN";
    const historyPath = isAdmin ? "/admin/allocations" : "/faculty/history";
    const initialProjectParam = searchParams.get("projectId") || "";

    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [successResult, setSuccessResult] = useState(null);

    const [projects, setProjects] = useState([]);
    const [courses, setCourses] = useState([]);
    const [activeCourseId, setActiveCourseId] = useState(null);
    const [selectedCourseId, setSelectedCourseId] = useState("");
    const [teams, setTeams] = useState([]);
    const [students, setStudents] = useState([]);
    const [facultyList, setFacultyList] = useState([]);
    const [dbBatches, setDbBatches] = useState([]);

    const [selectedProjectId, setSelectedProjectId] = useState("");
    const [selectedFacultyId, setSelectedFacultyId] = useState("");
    const [selectedTargets, setSelectedTargets] = useState([]); // [{ targetType, targetId }]
    const [batch, setBatch] = useState("2025-27");
    const [assignedDate, setAssignedDate] = useState(todayIso());
    const [deadlineDate, setDeadlineDate] = useState("");
    const [remarks, setRemarks] = useState("");

    // Target Picker Modal state
    const [pickerOpen, setPickerOpen] = useState(false);
    const [pickerTab, setPickerTab] = useState("TEAM"); // TEAM | STUDENT
    const [targetSearch, setTargetSearch] = useState("");

    const refreshOptions = async (courseOverride) => {
        const courseParam =
            courseOverride !== undefined
                ? courseOverride
                : selectedCourseId || activeCourseId || null;
        const data = await getAssignmentOptions(courseParam);
        setCourses(data.courses || []);
        setActiveCourseId(data.activeCourseId ?? null);
        setProjects(data.projects || []);
        setTeams(data.teams || []);
        setStudents(data.students || []);
        setFacultyList(data.faculty || []);
        setDbBatches(data.batches || []);
    };

    useEffect(() => {
        let isMounted = true;
        getAssignmentOptions(selectedCourseId || null)
            .then((data) => {
                if (!isMounted) return;
                const loadedProjects = data.projects || [];
                const loadedBatches = data.batches || [];
                setCourses(data.courses || []);
                setActiveCourseId(data.activeCourseId ?? null);
                setProjects(loadedProjects);
                setTeams(data.teams || []);
                setStudents(data.students || []);
                setFacultyList(data.faculty || []);
                setDbBatches(loadedBatches);
                if (loadedBatches.length > 0) {
                    setBatch(loadedBatches[0]);
                }

                if (initialProjectParam) {
                    const matched = loadedProjects.find(
                        (p) => String(p.id) === String(initialProjectParam)
                    );
                    if (matched) {
                        setSelectedProjectId(String(matched.id));
                        if (isAdmin) {
                            const existingSingle =
                                !matched.allowMultipleTeams &&
                                matched.activeAllocations?.length > 0
                                    ? matched.activeAllocations[0]
                                    : null;
                            setSelectedFacultyId(
                                existingSingle
                                    ? existingSingle.facultyId
                                        ? String(existingSingle.facultyId)
                                        : ""
                                    : matched.contributorFacultyId
                                      ? String(matched.contributorFacultyId)
                                      : ""
                            );
                        }
                    }
                }
            })
            .catch((err) => {
                if (!isMounted) return;
                setError(err.response?.data?.message || "Failed to load assignment options.");
            })
            .finally(() => {
                if (isMounted) setLoading(false);
            });
        return () => {
            isMounted = false;
        };
    }, [initialProjectParam, isAdmin, selectedCourseId]);

    const selectedProject = useMemo(
        () => projects.find((p) => String(p.id) === String(selectedProjectId)) || null,
        [projects, selectedProjectId]
    );

    const selectedFaculty = useMemo(
        () => facultyList.find((f) => String(f.id) === String(selectedFacultyId)) || null,
        [facultyList, selectedFacultyId]
    );

    const existingSingleAllocation = useMemo(() => {
        if (!selectedProject || selectedProject.allowMultipleTeams) return null;
        return selectedProject.activeAllocations?.[0] || null;
    }, [selectedProject]);

    const isLockedSingleTarget = Boolean(existingSingleAllocation);

    const availableBatches = useMemo(() => {
        const set = new Set(dbBatches);
        teams.forEach((t) => t.batch && set.add(t.batch));
        students.forEach((s) => s.batch && set.add(s.batch));
        if (batch) set.add(batch);
        return Array.from(set).sort().reverse();
    }, [dbBatches, teams, students, batch]);

    const isTargetSelected = (targetType, targetId) =>
        selectedTargets.some(
            (t) => t.targetType === targetType && Number(t.targetId) === Number(targetId)
        );

    const toggleTarget = (targetType, targetId) => {
        setError("");
        const addingNew = !isTargetSelected(targetType, targetId);
        if (addingNew && selectedTargets.length === 0) {
            const matched =
                targetType === "TEAM"
                    ? teams.find((t) => Number(t.id) === Number(targetId))
                    : students.find((s) => Number(s.id) === Number(targetId));
            if (matched?.batch) {
                setBatch(matched.batch);
            }
        }
        setSelectedTargets((prev) => {
            const exists = prev.some(
                (t) => t.targetType === targetType && Number(t.targetId) === Number(targetId)
            );
            if (exists) {
                return prev.filter(
                    (t) => !(t.targetType === targetType && Number(t.targetId) === Number(targetId))
                );
            }
            if (selectedProject && !selectedProject.allowMultipleTeams && prev.length >= 1) {
                return [{ targetType, targetId: Number(targetId) }];
            }
            return [...prev, { targetType, targetId: Number(targetId) }];
        });
    };

    const resolvedSelectedDetails = useMemo(() => {
        const selectedTeamObjs = selectedTargets
            .filter((t) => t.targetType === "TEAM")
            .map((t) => teams.find((team) => Number(team.id) === Number(t.targetId)))
            .filter(Boolean);

        const selectedStudentObjs = selectedTargets
            .filter((t) => t.targetType === "STUDENT")
            .map((t) => students.find((s) => Number(s.id) === Number(t.targetId)))
            .filter(Boolean);

        const totalStudentsCovered =
            selectedTeamObjs.reduce((acc, t) => acc + (t.memberCount || 0), 0) +
            selectedStudentObjs.length;

        return {
            selectedTeamObjs,
            selectedStudentObjs,
            totalStudentsCovered
        };
    }, [selectedTargets, teams, students]);

    const filteredTeams = useMemo(() => {
        const q = targetSearch.trim().toLowerCase();
        if (!q) return teams;
        return teams.filter(
            (t) =>
                t.teamName.toLowerCase().includes(q) ||
                t.teamCode.toLowerCase().includes(q) ||
                t.leaderName.toLowerCase().includes(q)
        );
    }, [teams, targetSearch]);

    const filteredStudents = useMemo(() => {
        const q = targetSearch.trim().toLowerCase();
        if (!q) return students;
        return students.filter(
            (s) =>
                s.name.toLowerCase().includes(q) ||
                s.collegeId.toLowerCase().includes(q) ||
                s.email.toLowerCase().includes(q)
        );
    }, [students, targetSearch]);

    const handleProjectChange = (newProjectId) => {
        setSelectedProjectId(newProjectId);
        setSuccessResult(null);
        setError("");
        const proj = projects.find((p) => String(p.id) === String(newProjectId));
        if (isAdmin) {
            const existingSingle =
                proj && !proj.allowMultipleTeams && proj.activeAllocations?.length > 0
                    ? proj.activeAllocations[0]
                    : null;
            setSelectedFacultyId(
                existingSingle
                    ? existingSingle.facultyId
                        ? String(existingSingle.facultyId)
                        : ""
                    : proj?.contributorFacultyId
                      ? String(proj.contributorFacultyId)
                      : ""
            );
        }
        if (proj && !proj.allowMultipleTeams && selectedTargets.length > 1) {
            setSelectedTargets(selectedTargets.slice(0, 1));
        }
    };

    const handleToggleSelectedProjectMultiTeam = async (nextAllowMultiple) => {
        if (!selectedProject) return;
        setError("");
        setSuccessResult(null);
        try {
            setSubmitting(true);
            const res = await updateProjectMultiTeam(selectedProject.id, nextAllowMultiple);
            await refreshOptions(selectedCourseId || activeCourseId || null);
            setSuccessResult({
                message:
                    res.message ||
                    (nextAllowMultiple
                        ? "Multi-team assignment enabled for this project."
                        : "Project restricted to a single team."),
                allocations: [],
            });
        } catch (err) {
            setError(err.response?.data?.message || "Failed to update multi-team setting.");
        } finally {
            setSubmitting(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setSuccessResult(null);

        if (!selectedProject) {
            setError("Please select a project idea in Step 1.");
            return;
        }

        if (existingSingleAllocation) {
            if (!isAdmin && existingSingleAllocation.facultyId) {
                setError(
                    `This allocation is already supervised by ${existingSingleAllocation.facultyName}. Contact Admin to reassign the mentor.`
                );
                return;
            }
            try {
                setSubmitting(true);
                const nextFacultyId = isAdmin
                    ? selectedFacultyId
                        ? Number(selectedFacultyId)
                        : null
                    : user?.id;
                const res = await assignAllocationFaculty(existingSingleAllocation.id, nextFacultyId);
                setSuccessResult({
                    message: res.message || "Faculty mentor updated successfully.",
                    allocations: res.allocation ? [res.allocation] : [existingSingleAllocation]
                });
                await refreshOptions();
            } catch (err) {
                setError(err.response?.data?.message || "Failed to update faculty mentor.");
            } finally {
                setSubmitting(false);
            }
            return;
        }

        if (selectedTargets.length === 0) {
            setError("Please select at least one team or individual student in Step 2.");
            return;
        }
        if (selectedProject.courseUnavailable) {
            setError(
                selectedProject.courseUnavailableReason ||
                    `Project ${selectedProject.projectCode} is not available in the selected course.`
            );
            return;
        }
        if (!selectedProject.allowMultipleTeams && selectedProject.activeAllocationsCount > 0) {
            setError(
                `Project ${selectedProject.projectCode} is already assigned and does not allow multiple teams.`
            );
            return;
        }

        const effectiveCourseId = selectedCourseId
            ? Number(selectedCourseId)
            : activeCourseId || null;

        try {
            setSubmitting(true);
            const res = await facultyAssignProject({
                projectId: selectedProject.id,
                courseId: effectiveCourseId,
                targets: selectedTargets,
                facultyId: isAdmin ? (selectedFacultyId ? Number(selectedFacultyId) : null) : user?.id,
                batch,
                assignedDate,
                deadlineDate: deadlineDate || null,
                remarks
            });

            setSuccessResult(res);
            setSelectedTargets([]);
            setRemarks("");
            await refreshOptions(effectiveCourseId);
        } catch (err) {
            setError(err.response?.data?.message || "Failed to assign project.");
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                Loading project ideas and assignment targets...
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-[#0B1B5A]">
                        Project Assignment
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Assign project ideas to one or multiple student teams and individual students.
                    </p>
                </div>

                <Link
                    to={historyPath}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                    {isAdmin ? "View Project Allocations" : "View Allocation History"}
                </Link>
            </div>

            {successResult && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-emerald-900">
                    <div className="flex items-start gap-3">
                        <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-600" size={20} />
                        <div>
                            <p className="text-sm font-bold">{successResult.message}</p>
                            {successResult.allocations?.length > 0 && (
                                <p className="mt-0.5 text-xs text-emerald-700">
                                    Generated Allocation IDs:{" "}
                                    {successResult.allocations.map((a) => a.allocationCode).join(", ")}
                                </p>
                            )}
                        </div>
                    </div>
                    <Link
                        to={historyPath}
                        className="rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800"
                    >
                        {isAdmin ? "Inspect in Ledger" : "Inspect in History"}
                    </Link>
                </div>
            )}

            {error && (
                <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-3.5 text-sm text-red-700">
                    {error}
                </div>
            )}

            <form
                onSubmit={handleSubmit}
                className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]"
            >
                {/* Left Column: 2-Step Wizard */}
                <div className="space-y-6">
                    {/* Step 1: Select Project */}
                    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                        <div className="flex items-center gap-3">
                            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#23418F] text-xs font-bold text-white">
                                1
                            </span>
                            <div>
                                <h2 className="text-base font-bold text-slate-900">
                                    Select Project Idea
                                </h2>
                                <p className="text-xs text-slate-500">
                                    Select a project idea from the directory for assignment.
                                </p>
                            </div>
                        </div>

                        {courses.length > 0 && (
                            <div className="mt-5">
                                <label
                                    htmlFor="assignmentCourseSelect"
                                    className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                                >
                                    Course
                                </label>
                                <select
                                    id="assignmentCourseSelect"
                                    value={selectedCourseId || activeCourseId || ""}
                                    onChange={(e) => {
                                        setSelectedCourseId(e.target.value);
                                        setSelectedTargets([]);
                                        setSuccessResult(null);
                                        setError("");
                                    }}
                                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 outline-none transition focus:border-[#0A4FD8] focus:ring-4 focus:ring-blue-50"
                                >
                                    {courses.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.courseCode} — {c.title}
                                            {c.allowCrossCourseRepick
                                                ? " (Re-pick enabled)"
                                                : " (Unique unassigned only)"}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        <div className="mt-5">
                            <label
                                htmlFor="projectSelect"
                                className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                            >
                                Project Idea
                            </label>
                            <select
                                id="projectSelect"
                                value={selectedProjectId}
                                onChange={(e) => handleProjectChange(e.target.value)}
                                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 outline-none transition focus:border-[#0A4FD8] focus:ring-4 focus:ring-blue-50"
                                required
                            >
                                <option value="">-- Choose a project idea --</option>
                                {projects.map((proj) => (
                                    <option key={proj.id} value={proj.id}>
                                        {proj.projectCode} — {proj.title} ({proj.domain || "General"})
                                        {proj.courseUnavailable ? " [Blocked in course]" : ""}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Step 1 Live Preview Card */}
                        {selectedProject && (
                            <div className="mt-5 rounded-xl border border-blue-100 bg-[#F7F9FE] p-5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="rounded-md bg-[#23418F] px-2.5 py-1 text-xs font-bold text-white">
                                            {selectedProject.projectCode}
                                        </span>
                                        <AllocationStatusBadge value={selectedProject.availabilityStatus} />
                                        <AllocationStatusBadge value={selectedProject.difficulty} />
                                    </div>
                                    <span className="text-xs font-medium text-slate-500">
                                        Active allocations: {selectedProject.activeAllocationsCount}
                                    </span>
                                </div>

                                <h3 className="mt-3 text-base font-bold text-slate-900">
                                    {selectedProject.title}
                                </h3>
                                <p className="mt-1 line-clamp-2 text-sm text-slate-600">
                                    {selectedProject.description}
                                </p>

                                <div className="mt-3 flex flex-wrap gap-2">
                                    {selectedProject.domain && (
                                        <span className="rounded-md border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-medium text-slate-700">
                                            {selectedProject.domain}
                                        </span>
                                    )}
                                    {selectedProject.sdgCode && (
                                        <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                                            {selectedProject.sdgCode}
                                        </span>
                                    )}
                                    {selectedProject.techStack?.map((tech) => (
                                        <span
                                            key={tech}
                                            className="rounded-md border border-blue-100 bg-blue-50 px-2 py-0.5 text-xs font-medium text-[#23418F]"
                                        >
                                            {tech}
                                        </span>
                                    ))}
                                </div>

                                {selectedProject.activeAllocations?.length > 0 && (
                                    <div className="mt-4 rounded-xl border border-slate-200 bg-white p-3.5">
                                        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                                            Currently Allocated Student / Team
                                        </p>
                                        <div className="mt-2 space-y-2">
                                            {selectedProject.activeAllocations.map((alloc) => (
                                                <div
                                                    key={alloc.id}
                                                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                                                >
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        {alloc.targetType === "TEAM" ? (
                                                            <Users size={14} className="text-[#23418F]" />
                                                        ) : (
                                                            <UserRound size={14} className="text-[#23418F]" />
                                                        )}
                                                        <span className="font-bold text-slate-900">
                                                            {alloc.targetName}
                                                        </span>
                                                        <span className="font-mono text-[11px] text-slate-500">
                                                            ({alloc.targetCode})
                                                        </span>
                                                        <span className="rounded bg-[#EDF3FF] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#23418F]">
                                                            {alloc.allocationCode}
                                                        </span>
                                                        <AllocationStatusBadge value={alloc.status} />
                                                    </div>
                                                    <span className="text-xs text-slate-600">
                                                        Mentor:{" "}
                                                        <strong
                                                            className={
                                                                alloc.facultyName
                                                                    ? "text-slate-900"
                                                                    : "text-amber-700"
                                                            }
                                                        >
                                                            {alloc.facultyName || "No faculty assigned"}
                                                        </strong>
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                <div
                                    className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-medium ${
                                        selectedProject.courseUnavailable
                                            ? "bg-red-50 text-red-700"
                                            : selectedProject.allowMultipleTeams
                                            ? "bg-emerald-50 text-emerald-800"
                                            : "bg-amber-50 text-amber-800"
                                    }`}
                                >
                                    <div className="flex items-center gap-2">
                                        <Info size={15} className="shrink-0" />
                                        <span>
                                            {selectedProject.courseUnavailable
                                                ? selectedProject.courseUnavailableReason ||
                                                  "Unavailable in selected course due to re-pick policy."
                                                : selectedProject.allowMultipleTeams
                                                ? "Multi-team eligible: You may assign this project to multiple teams or students simultaneously."
                                                : "Single-target only: This project can only be assigned to one team or student."}
                                        </span>
                                    </div>
                                    <button
                                        type="button"
                                        disabled={submitting}
                                        onClick={() =>
                                            handleToggleSelectedProjectMultiTeam(
                                                !selectedProject.allowMultipleTeams
                                            )
                                        }
                                        className="rounded-lg border border-current/25 bg-white/80 px-2.5 py-1 text-[11px] font-semibold transition hover:bg-white disabled:opacity-50"
                                    >
                                        {selectedProject.allowMultipleTeams
                                            ? "Switch to Single Team Only"
                                            : "Enable 2+ Teams (Multi-Team)"}
                                    </button>
                                </div>
                            </div>
                        )}
                    </section>

                    {/* Step 2: Manage Existing Single Allocation Mentor OR Pick New Targets */}
                    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                        {isLockedSingleTarget && existingSingleAllocation ? (
                            <>
                                <div className="flex items-center gap-3">
                                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#23418F] text-xs font-bold text-white">
                                        2
                                    </span>
                                    <div>
                                        <h2 className="text-base font-bold text-slate-900">
                                            Assign Faculty Mentor to Allocated{" "}
                                            {existingSingleAllocation.targetType === "TEAM"
                                                ? "Team"
                                                : "Student"}
                                        </h2>
                                        <p className="text-xs text-slate-500">
                                            This single-target project is already selected/allocated. Assign or update its faculty mentor below.
                                        </p>
                                    </div>
                                </div>

                                <div className="mt-5 rounded-xl border border-blue-100 bg-[#F7F9FE] p-4">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2.5">
                                            {existingSingleAllocation.targetType === "TEAM" ? (
                                                <Users size={18} className="text-[#23418F]" />
                                            ) : (
                                                <UserRound size={18} className="text-[#23418F]" />
                                            )}
                                            <div>
                                                <p className="text-sm font-bold text-slate-900">
                                                    {existingSingleAllocation.targetName}{" "}
                                                    <span className="font-mono text-xs font-medium text-slate-500">
                                                        ({existingSingleAllocation.targetCode})
                                                    </span>
                                                </p>
                                                <p className="text-xs text-slate-500">
                                                    Allocation {existingSingleAllocation.allocationCode} · Batch{" "}
                                                    {existingSingleAllocation.batch}
                                                </p>
                                            </div>
                                        </div>
                                        <AllocationStatusBadge value={existingSingleAllocation.status} />
                                    </div>
                                    <p className="mt-3 border-t border-blue-100 pt-2.5 text-xs text-slate-600">
                                        Current Faculty Mentor:{" "}
                                        <strong
                                            className={
                                                existingSingleAllocation.facultyName
                                                    ? "text-slate-900"
                                                    : "text-amber-700"
                                            }
                                        >
                                            {existingSingleAllocation.facultyName || "No faculty assigned"}
                                        </strong>
                                    </p>
                                </div>

                                {isAdmin ? (
                                    <div className="mt-5">
                                        <label
                                            htmlFor="existingMentorSelect"
                                            className="mb-1.5 block text-xs font-semibold text-slate-600"
                                        >
                                            Faculty Mentor
                                        </label>
                                        <select
                                            id="existingMentorSelect"
                                            value={selectedFacultyId}
                                            onChange={(e) => setSelectedFacultyId(e.target.value)}
                                            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-[#0A4FD8]"
                                        >
                                            <option value="">-- No faculty assigned --</option>
                                            {facultyList.map((f) => (
                                                <option key={f.id} value={f.id}>
                                                    {f.name} ({f.designation || "Faculty"} · {f.activeSupervisions}/{f.maxSupervisionLimit} active)
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                ) : existingSingleAllocation.facultyId ? (
                                    <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
                                        Currently supervised by{" "}
                                        <strong>{existingSingleAllocation.facultyName}</strong>. Only an administrator can reassign an existing mentor.
                                    </div>
                                ) : (
                                    <div className="mt-5 rounded-xl border border-blue-100 bg-[#EDF3FF] p-3.5 text-xs text-[#23418F]">
                                        No faculty mentor is assigned yet. Click{" "}
                                        <strong>Assign Myself as Mentor</strong> on the right to supervise{" "}
                                        <strong>{existingSingleAllocation.targetName}</strong>.
                                    </div>
                                )}
                            </>
                        ) : (
                            <>
                                <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#23418F] text-xs font-bold text-white">
                                    2
                                </span>
                                <div>
                                    <h2 className="text-base font-bold text-slate-900">
                                        Select Teams or Students & Schedule
                                    </h2>
                                    <p className="text-xs text-slate-500">
                                        Pick teams and/or individual students, then set batch and deadline.
                                    </p>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => setPickerOpen(true)}
                                className="inline-flex items-center gap-2 rounded-xl bg-[#EDF3FF] px-4 py-2.5 text-sm font-semibold text-[#23418F] transition hover:bg-blue-100"
                            >
                                <Users size={16} />
                                {selectedTargets.length > 0
                                    ? `Edit Selection (${selectedTargets.length})`
                                    : "Select Teams or Students"}
                            </button>
                        </div>

                        {/* Selected Targets Summary */}
                        <div className="mt-5">
                            {selectedTargets.length === 0 ? (
                                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center text-xs text-slate-500">
                                    No teams or individual students selected yet. Click{" "}
                                    <strong>Select Teams or Students</strong> above to choose recipients.
                                </div>
                            ) : (
                                <div className="rounded-xl border border-slate-200 bg-[#F7F9FE] p-4">
                                    <p className="text-xs font-semibold text-[#23418F]">
                                        {resolvedSelectedDetails.selectedTeamObjs.length} team(s) and{" "}
                                        {resolvedSelectedDetails.selectedStudentObjs.length} individual student(s) selected
                                    </p>
                                    <div className="mt-2.5 flex flex-wrap gap-2">
                                        {resolvedSelectedDetails.selectedTeamObjs.map((t) => (
                                            <span
                                                key={`TEAM-${t.id}`}
                                                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800"
                                            >
                                                <Users size={13} className="text-[#23418F]" />
                                                {t.teamName} ({t.teamCode})
                                                <button
                                                    type="button"
                                                    onClick={() => toggleTarget("TEAM", t.id)}
                                                    className="ml-1 text-slate-400 hover:text-red-600"
                                                >
                                                    <X size={13} />
                                                </button>
                                            </span>
                                        ))}
                                        {resolvedSelectedDetails.selectedStudentObjs.map((s) => (
                                            <span
                                                key={`STUDENT-${s.id}`}
                                                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800"
                                            >
                                                <UserRound size={13} className="text-[#23418F]" />
                                                {s.name} ({s.collegeId})
                                                <button
                                                    type="button"
                                                    onClick={() => toggleTarget("STUDENT", s.id)}
                                                    className="ml-1 text-slate-400 hover:text-red-600"
                                                >
                                                    <X size={13} />
                                                </button>
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Optional Admin Faculty Mentor Selector */}
                        {isAdmin && (
                            <div className="mt-5">
                                <label
                                    htmlFor="facultyMentorSelect"
                                    className="mb-1.5 block text-xs font-semibold text-slate-600"
                                >
                                    Assign Faculty Mentor (Optional)
                                </label>
                                <select
                                    id="facultyMentorSelect"
                                    value={selectedFacultyId}
                                    onChange={(e) => setSelectedFacultyId(e.target.value)}
                                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-[#0A4FD8]"
                                >
                                    <option value="">-- No faculty assigned yet --</option>
                                    {facultyList.map((f) => (
                                        <option key={f.id} value={f.id}>
                                            {f.name} ({f.designation || "Faculty"} · {f.activeSupervisions}/{f.maxSupervisionLimit} active)
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        {/* Batch, Dates, Remarks */}
                        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <div>
                                <label
                                    htmlFor="academicBatchSelect"
                                    className="mb-1.5 block text-xs font-semibold text-slate-600"
                                >
                                    Academic Batch
                                </label>
                                <select
                                    id="academicBatchSelect"
                                    value={batch}
                                    onChange={(e) => setBatch(e.target.value)}
                                    required
                                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-[#0A4FD8]"
                                >
                                    {availableBatches.map((b) => (
                                        <option key={b} value={b}>
                                            {b}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                                    Assignment Date
                                </label>
                                <input
                                    type="date"
                                    value={assignedDate}
                                    onChange={(e) => setAssignedDate(e.target.value)}
                                    required
                                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-[#0A4FD8]"
                                />
                            </div>
                            <div>
                                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                                    Project Deadline
                                </label>
                                <input
                                    type="date"
                                    value={deadlineDate}
                                    min={assignedDate}
                                    onChange={(e) => setDeadlineDate(e.target.value)}
                                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-[#0A4FD8]"
                                />
                            </div>
                        </div>

                        <div className="mt-4">
                            <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                                Remarks / Instructions (Optional)
                            </label>
                            <textarea
                                rows={3}
                                value={remarks}
                                onChange={(e) => setRemarks(e.target.value)}
                                placeholder="Add scope expectations, review dates, or kickoff notes..."
                                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-[#0A4FD8]"
                            />
                        </div>
                            </>
                        )}
                    </section>
                </div>

                {/* Right Sticky Live Assignment Summary */}
                <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:sticky lg:top-6">
                    <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
                        <FolderOpen size={18} className="text-[#23418F]" />
                        <h3 className="text-base font-bold text-slate-900">
                            Live Assignment Summary
                        </h3>
                    </div>

                    {isLockedSingleTarget && existingSingleAllocation ? (
                        <>
                            <dl className="mt-4 space-y-3.5 text-sm">
                                <div className="flex items-start justify-between gap-3">
                                    <dt className="text-slate-500">Project</dt>
                                    <dd className="text-right font-semibold text-slate-900">
                                        {`${selectedProject.projectCode} · ${selectedProject.title}`}
                                    </dd>
                                </div>
                                <div className="flex items-start justify-between gap-3">
                                    <dt className="text-slate-500">Allocated To</dt>
                                    <dd className="text-right font-semibold text-slate-900">
                                        {existingSingleAllocation.targetName} ({existingSingleAllocation.targetCode})
                                    </dd>
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                    <dt className="text-slate-500">Current Mentor</dt>
                                    <dd className="text-right font-semibold text-slate-700">
                                        {existingSingleAllocation.facultyName || "No faculty assigned"}
                                    </dd>
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                    <dt className="text-slate-500">New Mentor</dt>
                                    <dd className="text-right font-semibold text-[#23418F]">
                                        {isAdmin
                                            ? selectedFaculty
                                                ? selectedFaculty.name
                                                : "No faculty assigned"
                                            : existingSingleAllocation.facultyId
                                              ? existingSingleAllocation.facultyName
                                              : user?.name || "Faculty"}
                                    </dd>
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                    <dt className="text-slate-500">Academic Batch</dt>
                                    <dd className="font-semibold text-slate-900">
                                        {existingSingleAllocation.batch || "—"}
                                    </dd>
                                </div>
                            </dl>

                            <button
                                type="submit"
                                disabled={
                                    submitting ||
                                    (isAdmin
                                        ? String(selectedFacultyId || "") ===
                                          String(existingSingleAllocation.facultyId || "")
                                        : Boolean(existingSingleAllocation.facultyId))
                                }
                                className="mt-6 w-full rounded-xl bg-[#0A4FD8] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {submitting
                                    ? "Saving Mentor..."
                                    : isAdmin
                                      ? "Update Faculty Mentor"
                                      : "Assign Myself as Mentor"}
                            </button>
                        </>
                    ) : (
                        <>
                            <dl className="mt-4 space-y-3.5 text-sm">
                        <div className="flex items-start justify-between gap-3">
                            <dt className="text-slate-500">Project</dt>
                            <dd className="text-right font-semibold text-slate-900">
                                {selectedProject
                                    ? `${selectedProject.projectCode} · ${selectedProject.title}`
                                    : "Not selected"}
                            </dd>
                        </div>
                        {courses.length > 0 && (
                            <div className="flex items-center justify-between gap-3">
                                <dt className="text-slate-500">Course</dt>
                                <dd className="text-right font-semibold text-[#23418F]">
                                    {(() => {
                                        const activeCourse = courses.find(
                                            (c) =>
                                                String(c.id) ===
                                                String(selectedCourseId || activeCourseId)
                                        );
                                        return activeCourse
                                            ? `${activeCourse.courseCode} · ${activeCourse.title}`
                                            : "General";
                                    })()}
                                </dd>
                            </div>
                        )}
                        <div className="flex items-center justify-between gap-3">
                            <dt className="text-slate-500">Faculty Mentor</dt>
                            <dd className="text-right font-semibold text-slate-900">
                                {isAdmin
                                    ? selectedFaculty
                                        ? selectedFaculty.name
                                        : "No faculty assigned"
                                    : user?.name || "Faculty"}
                            </dd>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <dt className="text-slate-500">Assignment Targets</dt>
                            <dd className="font-semibold text-slate-900">
                                {selectedTargets.length} target(s)
                            </dd>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <dt className="text-slate-500">Students Covered</dt>
                            <dd className="font-semibold text-[#23418F]">
                                {resolvedSelectedDetails.totalStudentsCovered} student(s)
                            </dd>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <dt className="text-slate-500">Academic Batch</dt>
                            <dd className="font-semibold text-slate-900">{batch || "—"}</dd>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <dt className="text-slate-500">Deadline</dt>
                            <dd className="font-semibold text-slate-900">
                                {deadlineDate || "Not specified"}
                            </dd>
                        </div>
                    </dl>

                    {selectedTargets.length > 1 && (
                        <div className="mt-5 rounded-xl border border-blue-100 bg-[#EDF3FF] p-3 text-xs text-[#23418F]">
                            <strong>Multiple target assignment:</strong> Separate Allocation IDs (
                            <code>AL-...</code>) and milestone trackers will be generated for each target.
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={
                            submitting ||
                            !selectedProject ||
                            selectedTargets.length === 0 ||
                            Boolean(selectedProject?.courseUnavailable)
                        }
                        className="mt-6 w-full rounded-xl bg-[#0A4FD8] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {submitting ? "Assigning Project..." : "Review & Assign Project"}
                    </button>
                        </>
                    )}
                </aside>
            </form>

            {/* Target Picker Modal */}
            {pickerOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
                    <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
                        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
                            <div>
                                <h3 className="text-base font-bold text-slate-900">
                                    Select Teams or Individual Students
                                </h3>
                                <p className="text-xs text-slate-500">
                                    Targets with an active project allocation cannot be selected again.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPickerOpen(false)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div className="border-b border-slate-200 px-6 py-3">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="inline-flex rounded-xl bg-slate-100 p-1">
                                    <button
                                        type="button"
                                        onClick={() => setPickerTab("TEAM")}
                                        className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                                            pickerTab === "TEAM"
                                                ? "bg-white text-[#23418F] shadow-xs"
                                                : "text-slate-600"
                                        }`}
                                    >
                                        Teams ({teams.length})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setPickerTab("STUDENT")}
                                        className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                                            pickerTab === "STUDENT"
                                                ? "bg-white text-[#23418F] shadow-xs"
                                                : "text-slate-600"
                                        }`}
                                    >
                                        Students ({students.length})
                                    </button>
                                </div>

                                <div className="relative flex-1 sm:max-w-xs">
                                    <Search
                                        size={15}
                                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                                    />
                                    <input
                                        type="text"
                                        value={targetSearch}
                                        onChange={(e) => setTargetSearch(e.target.value)}
                                        placeholder="Search name or code..."
                                        className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs outline-none focus:border-[#0A4FD8]"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex-1 space-y-2 overflow-y-auto px-6 py-4">
                            {pickerTab === "TEAM" ? (
                                filteredTeams.length === 0 ? (
                                    <p className="py-8 text-center text-sm text-slate-500">
                                        No matching teams found.
                                    </p>
                                ) : (
                                    filteredTeams.map((team) => {
                                        const checked = isTargetSelected("TEAM", team.id);
                                        const disabled = team.hasActiveAllocation;
                                        return (
                                            <button
                                                key={team.id}
                                                type="button"
                                                disabled={disabled}
                                                onClick={() => toggleTarget("TEAM", team.id)}
                                                className={`flex w-full items-center justify-between rounded-xl border p-3.5 text-left transition ${
                                                    disabled
                                                        ? "cursor-not-allowed border-slate-100 bg-slate-50 opacity-60"
                                                        : checked
                                                        ? "border-[#0A4FD8] bg-[#EDF3FF]"
                                                        : "border-slate-200 hover:border-blue-200 hover:bg-slate-50"
                                                }`}
                                            >
                                                <div>
                                                    <p className="text-sm font-bold text-slate-900">
                                                        {team.teamName}{" "}
                                                        <span className="text-xs font-medium text-slate-500">
                                                            ({team.teamCode})
                                                        </span>
                                                        {team.courseCode && (
                                                            <span className="ml-1.5 rounded bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#23418F]">
                                                                {team.courseCode}
                                                            </span>
                                                        )}
                                                    </p>
                                                    <p className="text-xs text-slate-500">
                                                        Leader: {team.leaderName} · {team.memberCount} member(s) · Batch{" "}
                                                        {team.batch}
                                                    </p>
                                                </div>

                                                {disabled ? (
                                                    <span className="rounded-md bg-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600">
                                                        Assigned ({team.activeAllocationCode})
                                                    </span>
                                                ) : (
                                                    <span
                                                        className={`flex h-5 w-5 items-center justify-center rounded border ${
                                                            checked
                                                                ? "border-[#0A4FD8] bg-[#0A4FD8] text-white"
                                                                : "border-slate-300 bg-white"
                                                        }`}
                                                    >
                                                        {checked && <Check size={13} />}
                                                    </span>
                                                )}
                                            </button>
                                        );
                                    })
                                )
                            ) : filteredStudents.length === 0 ? (
                                <p className="py-8 text-center text-sm text-slate-500">
                                    No matching students found.
                                </p>
                            ) : (
                                filteredStudents.map((student) => {
                                    const checked = isTargetSelected("STUDENT", student.id);
                                    const disabled = student.hasActiveAllocation;
                                    return (
                                        <button
                                            key={student.id}
                                            type="button"
                                            disabled={disabled}
                                            onClick={() => toggleTarget("STUDENT", student.id)}
                                            className={`flex w-full items-center justify-between rounded-xl border p-3.5 text-left transition ${
                                                disabled
                                                    ? "cursor-not-allowed border-slate-100 bg-slate-50 opacity-60"
                                                    : checked
                                                    ? "border-[#0A4FD8] bg-[#EDF3FF]"
                                                    : "border-slate-200 hover:border-blue-200 hover:bg-slate-50"
                                            }`}
                                        >
                                            <div>
                                                <p className="text-sm font-bold text-slate-900">
                                                    {student.name}{" "}
                                                    <span className="text-xs font-medium text-slate-500">
                                                        ({student.collegeId})
                                                    </span>
                                                </p>
                                                <p className="text-xs text-slate-500">
                                                    {student.email} · Batch {student.batch}
                                                    {student.teamId ? " · In a Team" : ""}
                                                </p>
                                            </div>

                                            {disabled ? (
                                                <span className="rounded-md bg-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600">
                                                    Assigned ({student.activeAllocationCode})
                                                </span>
                                            ) : (
                                                <span
                                                    className={`flex h-5 w-5 items-center justify-center rounded border ${
                                                        checked
                                                            ? "border-[#0A4FD8] bg-[#0A4FD8] text-white"
                                                            : "border-slate-300 bg-white"
                                                    }`}
                                                >
                                                    {checked && <Check size={13} />}
                                                </span>
                                            )}
                                        </button>
                                    );
                                })
                            )}
                        </div>

                        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-3.5">
                            <span className="text-xs font-semibold text-slate-600">
                                {selectedTargets.length} target(s) selected
                            </span>
                            <button
                                type="button"
                                onClick={() => setPickerOpen(false)}
                                className="rounded-xl bg-[#0A4FD8] px-5 py-2 text-xs font-semibold text-white transition hover:brightness-110"
                            >
                                Done
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default FacultyProjectAssignment;
