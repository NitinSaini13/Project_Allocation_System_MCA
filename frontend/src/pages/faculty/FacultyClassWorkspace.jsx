import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Award,
    BookOpenCheck,
    CheckCircle2,
    ClipboardList,
    Crown,
    Eye,
    GraduationCap,
    Layers,
    Minus,
    Plus,
    RefreshCw,
    RotateCcw,
    Save,
    Search,
    Settings2,
    Tag,
    Trash2,
    UserCheck,
    UserMinus,
    UserPlus,
    Users,
    UsersRound,
    X
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import AllocationStatusBadge from "../../components/allocations/AllocationStatusBadge";
import AllocationDetailModal from "../../components/allocations/AllocationDetailModal";
import {
    assignAllocationFaculty,
    bulkManageAllocations,
    decidePendingAllocation,
    deleteAllocation,
    getAllocationById
} from "../../services/allocationService";
import {
    getFacultyClassWorkspace,
    manageSectionTeamMember,
    saveFacultyEvaluationSettings,
    saveFacultySectionRules,
    updateTeamSizeLimit
} from "../../services/sectionService";

const TABS = [
    { id: "SELECTIONS", label: "Selected Project Ideas", icon: ClipboardList },
    { id: "STUDENTS_TEAMS", label: "Students & Teams", icon: UsersRound },
    { id: "RULES", label: "Class Rules & Grading", icon: Settings2 }
];

export default function FacultyClassWorkspace() {
    const { user, refreshPortalRules } = useAuth();
    const isFaculty = user?.role === "FACULTY";

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const [activeTab, setActiveTab] = useState("SELECTIONS");
    const [selectedSection, setSelectedSection] = useState("");
    const [selectedCourseId, setSelectedCourseId] = useState("");
    const [workspace, setWorkspace] = useState({
        assignedSections: [],
        activeSection: null,
        courses: [],
        activeCourseId: null,
        rules: null,
        evaluationSettings: { evaluationMode: "MARKS", defaultMaxMarks: 100 },
        students: [],
        teams: [],
        studentSelections: []
    });

    const [evalForm, setEvalForm] = useState({
        evaluationMode: "MARKS",
        defaultMaxMarks: 100
    });
    const [rulesForm, setRulesForm] = useState({
        allocationMode: "TEAM",
        maxTeamSize: 4,
        evaluationMode: "MARKS",
        defaultMaxMarks: 100
    });

    const [selectionSearch, setSelectionSearch] = useState("");
    const [selectedAllocationIds, setSelectedAllocationIds] = useState([]);
    const [selectedSelectionId, setSelectedSelectionId] = useState(null);
    const [studentSearch, setStudentSearch] = useState("");
    const [studentFilter, setStudentFilter] = useState("ALL");

    const [detailModalAllocation, setDetailModalAllocation] = useState(null);
    const [loadingAllocId, setLoadingAllocId] = useState(null);

    const [addMemberModalTeam, setAddMemberModalTeam] = useState(null);
    const [addMemberStudentId, setAddMemberStudentId] = useState("");

    const applyWorkspaceData = useCallback((data, requested = "") => {
        setWorkspace(data);
        if (!requested && data.activeSection) {
            setSelectedSection(data.activeSection);
        }
        if (data.evaluationSettings) {
            setEvalForm({
                evaluationMode: data.evaluationSettings.evaluationMode || "MARKS",
                defaultMaxMarks: Number(data.evaluationSettings.defaultMaxMarks || 100)
            });
        }
        if (data.rules) {
            setRulesForm({
                allocationMode: data.rules.allocationMode || "TEAM",
                maxTeamSize: Number(data.rules.maxTeamSize || 4),
                evaluationMode: data.rules.evaluationMode || "MARKS",
                defaultMaxMarks: Number(data.rules.defaultMaxMarks || 100)
            });
        }
    }, []);

    const loadWorkspace = useCallback(
        async (
            sectionToLoad = selectedSection,
            courseToLoad = selectedCourseId
        ) => {
            try {
                setError("");
                const data = await getFacultyClassWorkspace(
                    sectionToLoad,
                    courseToLoad
                );
                applyWorkspaceData(data, sectionToLoad);
            } catch (err) {
                setError(
                    err.response?.data?.message ||
                        "Unable to load class workspace."
                );
            } finally {
                setLoading(false);
            }
        },
        [selectedSection, selectedCourseId, applyWorkspaceData]
    );

    useEffect(() => {
        let cancelled = false;
        getFacultyClassWorkspace(selectedSection, selectedCourseId)
            .then((data) => {
                if (cancelled) return;
                setError("");
                applyWorkspaceData(data, selectedSection);
            })
            .catch((err) => {
                if (!cancelled) {
                    setError(
                        err.response?.data?.message ||
                            "Unable to load class workspace."
                    );
                }
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [selectedSection, selectedCourseId, applyWorkspaceData]);

    const handleSaveEvalPreference = async (e) => {
        e.preventDefault();
        try {
            setSaving(true);
            setError("");
            setNotice("");
            const res = await saveFacultyEvaluationSettings({
                evaluationMode: evalForm.evaluationMode,
                defaultMaxMarks: Number(evalForm.defaultMaxMarks || 100),
                syncAssignedSections: true
            });
            setNotice(res.message || "Milestone evaluation preference saved.");
            await Promise.all([loadWorkspace(selectedSection), refreshPortalRules()]);
        } catch (err) {
            setError(err.response?.data?.message || "Failed to save evaluation settings.");
        } finally {
            setSaving(false);
        }
    };

    const handleSaveClassRules = async (e) => {
        e.preventDefault();
        if (!workspace.activeSection) return;
        try {
            setSaving(true);
            setError("");
            setNotice("");
            const res = await saveFacultySectionRules(workspace.activeSection, {
                allocationMode: rulesForm.allocationMode,
                maxTeamSize:
                    rulesForm.allocationMode === "INDIVIDUAL"
                        ? 1
                        : Number(rulesForm.maxTeamSize || 4),
                evaluationMode: rulesForm.evaluationMode,
                defaultMaxMarks: Number(rulesForm.defaultMaxMarks || 100)
            });
            if (isFaculty) {
                await saveFacultyEvaluationSettings({
                    evaluationMode: rulesForm.evaluationMode,
                    defaultMaxMarks: Number(rulesForm.defaultMaxMarks || 100),
                    syncAssignedSections: false
                });
            }
            setNotice(res.message || `Class rules updated for Section ${workspace.activeSection}.`);
            await Promise.all([loadWorkspace(workspace.activeSection), refreshPortalRules()]);
        } catch (err) {
            setError(err.response?.data?.message || "Failed to save class rules.");
        } finally {
            setSaving(false);
        }
    };

    const handleAdjustTeamSize = async (team, nextSize) => {
        try {
            setSaving(true);
            setError("");
            setNotice("");
            const res = await updateTeamSizeLimit(team.id, nextSize);
            setNotice(res.message || `Updated ${team.teamName} capacity.`);
            await loadWorkspace(workspace.activeSection);
        } catch (err) {
            setError(err.response?.data?.message || "Unable to update team size limit.");
        } finally {
            setSaving(false);
        }
    };

    const handleTeamMemberAction = async (teamId, action, studentId) => {
        try {
            setSaving(true);
            setError("");
            setNotice("");
            const res = await manageSectionTeamMember(teamId, { action, studentId });
            setNotice(res.message || "Team membership updated.");
            setAddMemberModalTeam(null);
            setAddMemberStudentId("");
            await loadWorkspace(workspace.activeSection);
        } catch (err) {
            setError(err.response?.data?.message || "Unable to update team member.");
        } finally {
            setSaving(false);
        }
    };

    const handleOpenAllocationModal = async (allocationId) => {
        try {
            setLoadingAllocId(allocationId);
            setError("");
            const res = await getAllocationById(allocationId);
            setDetailModalAllocation(res.allocation);
        } catch (err) {
            setError(err.response?.data?.message || "Unable to open allocation modal.");
        } finally {
            setLoadingAllocId(null);
        }
    };

    const handleClaimMentor = async (allocationId) => {
        if (!user?.id) return;
        try {
            setSaving(true);
            setError("");
            setNotice("");
            const res = await assignAllocationFaculty(allocationId, user.id);
            setNotice(res.message || "Assigned as faculty mentor.");
            await loadWorkspace(workspace.activeSection);
        } catch (err) {
            setError(err.response?.data?.message || "Unable to claim mentorship.");
        } finally {
            setSaving(false);
        }
    };

    const handleApproveSelection = async (sel) => {
        try {
            setSaving(true);
            setError("");
            setNotice("");
            const res = await decidePendingAllocation(sel.id, { decision: "APPROVE" });
            setNotice(res.message || `Approved project allocation ${sel.allocationCode}.`);
            await loadWorkspace(workspace.activeSection);
        } catch (err) {
            setError(err.response?.data?.message || "Unable to approve selected project.");
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteSelection = async (sel) => {
        const confirmed = window.confirm(
            `Delete selected project "${sel.projectTitle}" (${sel.allocationCode})? This frees the student/team to choose again.`
        );
        if (!confirmed) return;

        try {
            setSaving(true);
            setError("");
            setNotice("");
            const res = await deleteAllocation(sel.id);
            setNotice(res.message || `Deleted allocation ${sel.allocationCode}.`);
            setSelectedAllocationIds((prev) => prev.filter((id) => id !== sel.id));
            if (Number(selectedSelectionId) === Number(sel.id)) {
                setSelectedSelectionId(null);
            }
            await loadWorkspace(workspace.activeSection);
        } catch (err) {
            setError(err.response?.data?.message || "Unable to delete selected project.");
        } finally {
            setSaving(false);
        }
    };

    const filteredSelections = useMemo(() => {
        const q = selectionSearch.trim().toLowerCase();
        const rows = workspace.studentSelections || [];
        if (!q) return rows;
        return rows.filter(
            (r) =>
                (r.projectTitle || "").toLowerCase().includes(q) ||
                (r.projectCode || "").toLowerCase().includes(q) ||
                (r.targetName || "").toLowerCase().includes(q) ||
                (r.targetCode || "").toLowerCase().includes(q) ||
                (r.teamName || "").toLowerCase().includes(q) ||
                (r.teamCode || "").toLowerCase().includes(q) ||
                (r.leaderName || "").toLowerCase().includes(q) ||
                (r.studentName || "").toLowerCase().includes(q) ||
                (r.allocationCode || "").toLowerCase().includes(q) ||
                (r.tags || []).some((tag) => String(tag).toLowerCase().includes(q))
        );
    }, [workspace.studentSelections, selectionSearch]);

    const filteredSelectionIds = useMemo(
        () => filteredSelections.map((s) => s.id),
        [filteredSelections]
    );

    const activeSelectedIds = useMemo(() => {
        const visibleSet = new Set(filteredSelectionIds);
        return selectedAllocationIds.filter((id) => visibleSet.has(id));
    }, [selectedAllocationIds, filteredSelectionIds]);

    const allFilteredSelected =
        filteredSelectionIds.length > 0 &&
        filteredSelectionIds.every((id) => activeSelectedIds.includes(id));

    const selectedRowDetail = useMemo(
        () =>
            (workspace.studentSelections || []).find(
                (s) => Number(s.id) === Number(selectedSelectionId)
            ) || null,
        [workspace.studentSelections, selectedSelectionId]
    );

    const handleToggleSelectAll = () => {
        if (allFilteredSelected) {
            setSelectedAllocationIds((prev) =>
                prev.filter((id) => !filteredSelectionIds.includes(id))
            );
        } else {
            setSelectedAllocationIds((prev) => [
                ...new Set([...prev, ...filteredSelectionIds])
            ]);
        }
    };

    const handleToggleSelectRow = (id) => {
        setSelectedAllocationIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    const handleBulkSelectionsAction = async (action) => {
        if (activeSelectedIds.length === 0) return;
        if (action === "DELETE") {
            const confirmed = window.confirm(
                `Delete ${activeSelectedIds.length} selected project allocation(s)? This cannot be undone and frees those students/teams to select again.`
            );
            if (!confirmed) return;
        }

        try {
            setSaving(true);
            setError("");
            setNotice("");
            const res = await bulkManageAllocations({
                allocationIds: activeSelectedIds,
                action
            });
            setNotice(res.message || "Bulk update completed.");
            const deletedSet = action === "DELETE" ? new Set(res.processedIds || []) : null;
            if (deletedSet && deletedSet.has(Number(selectedSelectionId))) {
                setSelectedSelectionId(null);
            }
            setSelectedAllocationIds([]);
            await loadWorkspace(workspace.activeSection);
        } catch (err) {
            setError(err.response?.data?.message || "Unable to run bulk action.");
        } finally {
            setSaving(false);
        }
    };

    const filteredStudents = useMemo(() => {
        const q = studentSearch.trim().toLowerCase();
        return (workspace.students || []).filter((s) => {
            if (studentFilter === "IN_TEAM" && !s.teamId) return false;
            if (studentFilter === "NO_TEAM" && s.teamId) return false;
            if (studentFilter === "HAS_PROJECT" && !s.allocationId) return false;
            if (studentFilter === "NO_PROJECT" && s.allocationId) return false;
            if (!q) return true;
            return (
                (s.name || "").toLowerCase().includes(q) ||
                (s.collegeId || "").toLowerCase().includes(q) ||
                (s.email || "").toLowerCase().includes(q) ||
                (s.teamName || "").toLowerCase().includes(q)
            );
        });
    }, [workspace.students, studentSearch, studentFilter]);

    const eligibleUngroupedStudents = useMemo(
        () =>
            (workspace.students || []).filter(
                (s) => !s.teamId && !s.allocationId && s.accountStatus !== "INACTIVE"
            ),
        [workspace.students]
    );

    if (loading) {
        return (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
                Loading your class section workspace...
            </div>
        );
    }

    const assignedSections = workspace.assignedSections || [];
    const activeSection = workspace.activeSection;
    const activeRules = workspace.rules;

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-[.16em] text-blue-700">
                        Section Coordination &amp; Evaluation
                    </p>
                    <h1 className="mt-1 text-2xl font-bold text-[#0B1B5A]">
                        Class &amp; Team Control
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Manage your assigned section rules, adjust per-team student limits, track selections, and grade team milestones.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    {assignedSections.length > 0 && (
                        <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1">
                            {assignedSections.map((sec) => (
                                <button
                                    key={sec}
                                    type="button"
                                    onClick={() => setSelectedSection(sec)}
                                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                                        sec === activeSection
                                            ? "bg-[#23418F] text-white shadow-2xs"
                                            : "text-slate-600 hover:bg-slate-50"
                                    }`}
                                >
                                    Section {sec}
                                </button>
                            ))}
                        </div>
                    )}

                    {(workspace.courses || []).length > 0 && (
                        <select
                            aria-label="Filter by course"
                            value={selectedCourseId}
                            onChange={(e) => {
                                setLoading(true);
                                setSelectedCourseId(e.target.value);
                            }}
                            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-[#0A4FD8]"
                        >
                            <option value="">All Courses</option>
                            {(workspace.courses || []).map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.courseCode} — {c.title}
                                </option>
                            ))}
                        </select>
                    )}

                    <button
                        type="button"
                        onClick={() =>
                            loadWorkspace(activeSection || "", selectedCourseId)
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                        <RefreshCw size={14} />
                        Refresh
                    </button>
                </div>
            </div>

            {notice && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                    {notice}
                </div>
            )}
            {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {/* Quick Milestone Evaluation Preference Bar (Always accessible in Faculty Portal) */}
            <form
                onSubmit={handleSaveEvalPreference}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-100 bg-[#F7F9FE] px-5 py-4"
            >
                <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#23418F] text-white">
                        <Award size={19} />
                    </div>
                    <div>
                        <h2 className="text-sm font-bold text-slate-900">
                            Milestone Grading Preference
                        </h2>
                        <p className="text-xs text-slate-600">
                            Choose whether updating project milestones uses numeric <strong>Marks</strong> or letter <strong>Grades</strong>.
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <select
                        aria-label="Evaluation format"
                        value={evalForm.evaluationMode}
                        onChange={(e) =>
                            setEvalForm((p) => ({ ...p, evaluationMode: e.target.value }))
                        }
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-[#0A4FD8]"
                    >
                        <option value="MARKS">Marks (Score / Max Marks)</option>
                        <option value="GRADES">Grades (O, A+, A, B+...)</option>
                    </select>

                    {evalForm.evaluationMode === "MARKS" && (
                        <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5">
                            <span className="text-xs font-medium text-slate-500">Max:</span>
                            <input
                                type="number"
                                min={1}
                                max={1000}
                                value={evalForm.defaultMaxMarks}
                                onChange={(e) =>
                                    setEvalForm((p) => ({
                                        ...p,
                                        defaultMaxMarks: Number(e.target.value)
                                    }))
                                }
                                className="w-16 text-xs font-bold text-slate-900 outline-none"
                            />
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={saving}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0A4FD8] px-4 py-2 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
                    >
                        <Save size={13} />
                        Save Preference
                    </button>
                </div>
            </form>

            {assignedSections.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-xs">
                    <GraduationCap size={34} className="mx-auto text-slate-300" />
                    <h2 className="mt-3 text-base font-bold text-slate-800">
                        No Class Section Assigned Yet
                    </h2>
                    <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
                        Once an administrator assigns a class section (such as Section A or B) to you in <strong>Section Control</strong>, all students, teams, project selections, and class rules for that section will appear here.
                    </p>
                </div>
            ) : (
                <>
                    {/* Section KPI Summary */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="rounded-2xl border border-slate-200 bg-white p-5">
                            <p className="text-xs font-semibold uppercase text-slate-500">
                                Section {activeSection} Students
                            </p>
                            <p className="mt-2 text-3xl font-bold text-slate-900">
                                {workspace.students.length}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                                {workspace.students.filter((s) => s.allocationId).length} allocated to projects
                            </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-white p-5">
                            <p className="text-xs font-semibold uppercase text-slate-500">
                                Section Teams
                            </p>
                            <p className="mt-2 text-3xl font-bold text-[#23418F]">
                                {workspace.teams.length}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                                Default limit: {activeRules?.maxTeamSize || 4} per team
                            </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-white p-5">
                            <p className="text-xs font-semibold uppercase text-slate-500">
                                Selected Project Ideas
                            </p>
                            <p className="mt-2 text-3xl font-bold text-emerald-700">
                                {workspace.studentSelections.length}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                                Active allocations in Section {activeSection}
                            </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-white p-5">
                            <p className="text-xs font-semibold uppercase text-slate-500">
                                Active Class Rule
                            </p>
                            <p className="mt-2 text-lg font-bold text-slate-900">
                                {activeRules?.allocationMode === "INDIVIDUAL"
                                    ? "Single Person"
                                    : `Teams (Max ${activeRules?.maxTeamSize || 4})`}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                                Grading:{" "}
                                {activeRules?.evaluationMode === "GRADES"
                                    ? "Grades"
                                    : `Marks (/${activeRules?.defaultMaxMarks || 100})`}
                            </p>
                        </div>
                    </div>

                    {/* Tab Navigation */}
                    <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
                        {TABS.map((tab) => {
                            const Icon = tab.icon;
                            const active = activeTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                                        active
                                            ? "bg-[#23418F] text-white shadow-xs"
                                            : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                    }`}
                                >
                                    <Icon size={15} />
                                    {tab.label}
                                </button>
                            );
                        })}
                    </div>

                    {/* Tab 1: Student Project Selections */}
                    {activeTab === "SELECTIONS" && (
                        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
                                <div>
                                    <h2 className="text-sm font-bold text-slate-900">
                                        Project Ideas Selected by Section {activeSection} Students
                                    </h2>
                                    <p className="text-xs text-slate-500">
                                        Click any row to inspect full team &amp; project details and adjust allowed team size, or select rows to bulk approve/delete.
                                    </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    {filteredSelections.length > 0 && (
                                        <button
                                            type="button"
                                            onClick={handleToggleSelectAll}
                                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                        >
                                            <input
                                                type="checkbox"
                                                readOnly
                                                checked={allFilteredSelected}
                                                className="h-3.5 w-3.5 rounded border-slate-300 text-[#23418F]"
                                            />
                                            {allFilteredSelected
                                                ? "Deselect All"
                                                : `Select All (${filteredSelections.length})`}
                                        </button>
                                    )}
                                    <div className="relative min-w-[240px]">
                                        <Search
                                            size={15}
                                            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                                        />
                                        <input
                                            type="text"
                                            value={selectionSearch}
                                            onChange={(e) => setSelectionSearch(e.target.value)}
                                            placeholder="Search team, leader, project, tech..."
                                            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs outline-none focus:border-[#0A4FD8]"
                                        />
                                    </div>
                                </div>
                            </div>

                            {activeSelectedIds.length > 0 && (
                                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-blue-100 bg-[#EDF3FF]/80 px-4 py-2.5">
                                    <div className="flex items-center gap-2 text-xs font-semibold text-[#0B1B5A]">
                                        <span>{activeSelectedIds.length} selected</span>
                                        <button
                                            type="button"
                                            onClick={() => setSelectedAllocationIds([])}
                                            className="text-[11px] font-medium text-[#23418F] hover:underline"
                                        >
                                            Clear
                                        </button>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <button
                                            type="button"
                                            disabled={saving}
                                            onClick={() => handleBulkSelectionsAction("APPROVE")}
                                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                                        >
                                            <CheckCircle2 size={14} />
                                            Approve Selected
                                        </button>
                                        <button
                                            type="button"
                                            disabled={saving}
                                            onClick={() => handleBulkSelectionsAction("DELETE")}
                                            className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                                        >
                                            <Trash2 size={14} />
                                            Delete Selected
                                        </button>
                                    </div>
                                </div>
                            )}

                            {filteredSelections.length === 0 ? (
                                <div className="p-12 text-center text-sm text-slate-500">
                                    No project selections found in Section {activeSection} yet.
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[1060px] text-left text-xs">
                                        <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
                                            <tr>
                                                <th className="w-10 px-4 py-3">
                                                    <input
                                                        type="checkbox"
                                                        aria-label="Select all entries"
                                                        checked={allFilteredSelected}
                                                        onChange={handleToggleSelectAll}
                                                        className="h-4 w-4 rounded border-slate-300 text-[#23418F] focus:ring-[#0A4FD8]"
                                                    />
                                                </th>
                                                <th className="px-4 py-3">Team / Student</th>
                                                <th className="px-4 py-3">Team Leader</th>
                                                <th className="px-4 py-3">Project Idea</th>
                                                <th className="px-4 py-3">Tech Stack</th>
                                                <th className="px-4 py-3">Status &amp; Mentor</th>
                                                <th className="px-4 py-3 text-right">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {filteredSelections.map((sel) => {
                                                const isChecked = activeSelectedIds.includes(sel.id);
                                                const canApprove = ["PENDING_APPROVAL", "ASSIGNED"].includes(
                                                    sel.status
                                                );
                                                const visibleTags = (sel.tags || []).slice(0, 3);
                                                const extraTagCount = Math.max(
                                                    0,
                                                    (sel.tags || []).length - visibleTags.length
                                                );

                                                return (
                                                    <tr
                                                        key={sel.id}
                                                        onClick={() => setSelectedSelectionId(sel.id)}
                                                        className={`cursor-pointer transition hover:bg-blue-50/40 ${
                                                            isChecked ? "bg-blue-50/60" : ""
                                                        }`}
                                                    >
                                                        <td
                                                            className="px-4 py-3.5"
                                                            onClick={(e) => e.stopPropagation()}
                                                        >
                                                            <input
                                                                type="checkbox"
                                                                aria-label={`Select ${sel.allocationCode}`}
                                                                checked={isChecked}
                                                                onChange={() => handleToggleSelectRow(sel.id)}
                                                                className="h-4 w-4 rounded border-slate-300 text-[#23418F] focus:ring-[#0A4FD8]"
                                                            />
                                                        </td>
                                                        <td className="px-4 py-3.5">
                                                            {sel.targetType === "TEAM" ? (
                                                                <div>
                                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                                        <span className="font-semibold text-slate-900">
                                                                            {sel.teamName || sel.targetName}
                                                                        </span>
                                                                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                                                                            {sel.teamCode || sel.targetCode}
                                                                        </span>
                                                                        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-[#23418F]">
                                                                            {sel.memberCount} / {sel.effectiveMaxSize}
                                                                        </span>
                                                                    </div>
                                                                    {sel.members?.length > 0 && (
                                                                        <p className="mt-1 line-clamp-1 text-[11px] text-slate-500">
                                                                            {sel.members
                                                                                .map((m) => m.name)
                                                                                .join(", ")}
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            ) : (
                                                                <div>
                                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                                        <span className="font-semibold text-slate-900">
                                                                            {sel.studentName || sel.targetName}
                                                                        </span>
                                                                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                                                                            Individual
                                                                        </span>
                                                                    </div>
                                                                    <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                                                                        {sel.studentCollegeId || sel.targetCode}
                                                                    </p>
                                                                </div>
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-3.5">
                                                            {sel.targetType === "TEAM" ? (
                                                                <div>
                                                                    <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                                                                        <Crown
                                                                            size={12}
                                                                            className="text-amber-500"
                                                                        />
                                                                        {sel.leaderName || "—"}
                                                                    </span>
                                                                    {sel.leaderCollegeId && (
                                                                        <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                                                                            {sel.leaderCollegeId}
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            ) : (
                                                                <span className="text-slate-500">
                                                                    {sel.studentName || sel.targetName} (Self)
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-3.5">
                                                            <p className="font-semibold text-slate-900">
                                                                {sel.projectTitle}
                                                            </p>
                                                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                                                <span className="font-mono text-[11px] text-[#23418F]">
                                                                    {sel.projectCode}
                                                                </span>
                                                                <span className="font-mono text-[10px] text-slate-400">
                                                                    {sel.allocationCode}
                                                                </span>
                                                                {sel.courseCode && (
                                                                    <span className="rounded bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#23418F]">
                                                                        {sel.courseCode}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-3.5">
                                                            {visibleTags.length > 0 ? (
                                                                <div className="flex max-w-[220px] flex-wrap gap-1">
                                                                    {visibleTags.map((tag) => (
                                                                        <span
                                                                            key={tag}
                                                                            className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                                                                        >
                                                                            {tag}
                                                                        </span>
                                                                    ))}
                                                                    {extraTagCount > 0 && (
                                                                        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                                                                            +{extraTagCount}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            ) : (
                                                                <span className="text-slate-400">—</span>
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-3.5">
                                                            <div className="flex flex-col items-start gap-1">
                                                                <div className="flex items-center gap-2">
                                                                    <AllocationStatusBadge value={sel.status} />
                                                                    <span className="text-[11px] font-semibold text-slate-600">
                                                                        {sel.progressPercent}%
                                                                    </span>
                                                                </div>
                                                                {sel.facultyName ? (
                                                                    <span className="text-[11px] text-slate-500">
                                                                        Mentor: {sel.facultyName}
                                                                    </span>
                                                                ) : (
                                                                    <span className="inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                                                                        No faculty assigned
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </td>
                                                        <td
                                                            className="px-4 py-3.5 text-right"
                                                            onClick={(e) => e.stopPropagation()}
                                                        >
                                                            <div className="flex items-center justify-end gap-1.5">
                                                                {canApprove && (
                                                                    <button
                                                                        type="button"
                                                                        disabled={saving}
                                                                        onClick={() => handleApproveSelection(sel)}
                                                                        title="Approve selected project"
                                                                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                                                                    >
                                                                        <CheckCircle2 size={13} />
                                                                        Approve
                                                                    </button>
                                                                )}
                                                                {isFaculty && !sel.facultyId && (
                                                                    <button
                                                                        type="button"
                                                                        disabled={saving}
                                                                        onClick={() => handleClaimMentor(sel.id)}
                                                                        title="Claim as faculty mentor"
                                                                        className="inline-flex items-center gap-1 rounded-lg bg-[#EDF3FF] px-2.5 py-1.5 text-[11px] font-semibold text-[#23418F] hover:bg-blue-100 disabled:opacity-50"
                                                                    >
                                                                        <UserCheck size={13} />
                                                                        Claim
                                                                    </button>
                                                                )}
                                                                <button
                                                                    type="button"
                                                                    disabled={loadingAllocId === sel.id}
                                                                    onClick={() => handleOpenAllocationModal(sel.id)}
                                                                    title="Open milestones & marks"
                                                                    className="inline-flex items-center gap-1 rounded-lg bg-[#23418F] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#1b3473] disabled:opacity-50"
                                                                >
                                                                    <Eye size={13} />
                                                                    Marks
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    disabled={saving}
                                                                    onClick={() => handleDeleteSelection(sel)}
                                                                    title="Delete entry"
                                                                    className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-100 disabled:opacity-50"
                                                                >
                                                                    <Trash2 size={13} />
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
                    )}

                    {/* Tab 2: Teams Capacity Control + Complete Students List */}
                    {activeTab === "STUDENTS_TEAMS" && (
                        <div className="space-y-6">
                            {/* Teams in Section */}
                            <section className="space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <h2 className="text-base font-bold text-slate-900">
                                            Section {activeSection} Teams &amp; Member Capacity
                                        </h2>
                                        <p className="text-xs text-slate-500">
                                            Increase or decrease allowed student slots for any individual team so its Team Leader can add students accordingly.
                                        </p>
                                    </div>
                                    {activeRules?.allocationMode === "INDIVIDUAL" && (
                                        <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                                            Class is in Single-Person mode (new teams disabled)
                                        </span>
                                    )}
                                </div>

                                {workspace.teams.length === 0 ? (
                                    <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                                        No student teams formed in Section {activeSection} yet.
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                                        {workspace.teams.map((team) => {
                                            const minAllowed = Math.max(team.memberCount, 1);
                                            const canDecrease = team.effectiveMaxSize > minAllowed;
                                            const canIncrease = team.effectiveMaxSize < 12;
                                            const canAddStudent =
                                                team.memberCount < team.effectiveMaxSize &&
                                                eligibleUngroupedStudents.length > 0;

                                            return (
                                                <div
                                                    key={team.id}
                                                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                                                >
                                                    <div>
                                                        <div className="flex flex-wrap items-start justify-between gap-3">
                                                            <div>
                                                                <div className="flex flex-wrap items-center gap-1.5">
                                                                    <span className="inline-block rounded bg-[#EDF3FF] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#23418F]">
                                                                        {team.teamCode}
                                                                    </span>
                                                                    {team.courseCode && (
                                                                        <span className="inline-block rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                                                            {team.courseCode}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <h3 className="mt-1 text-base font-bold text-slate-900">
                                                                    {team.teamName}
                                                                </h3>
                                                                <p className="text-xs text-slate-500">
                                                                    Leader: <strong>{team.leaderName}</strong> ({team.leaderCollegeId}) · Batch {team.batch}
                                                                </p>
                                                            </div>

                                                            {/* Capacity Adjuster (- / +) */}
                                                            <div className="flex flex-col items-end gap-1">
                                                                <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
                                                                    <button
                                                                        type="button"
                                                                        disabled={saving || !canDecrease}
                                                                        onClick={() =>
                                                                            handleAdjustTeamSize(
                                                                                team,
                                                                                team.effectiveMaxSize - 1
                                                                            )
                                                                        }
                                                                        title="Decrease max students in this team"
                                                                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-slate-700 shadow-2xs transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
                                                                    >
                                                                        <Minus size={13} />
                                                                    </button>

                                                                    <span className="px-2 text-xs font-bold text-slate-900">
                                                                        {team.memberCount} / {team.effectiveMaxSize}
                                                                    </span>

                                                                    <button
                                                                        type="button"
                                                                        disabled={saving || !canIncrease}
                                                                        onClick={() =>
                                                                            handleAdjustTeamSize(
                                                                                team,
                                                                                team.effectiveMaxSize + 1
                                                                            )
                                                                        }
                                                                        title="Increase max students in this team"
                                                                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-slate-700 shadow-2xs transition hover:bg-blue-50 hover:text-[#0A4FD8] disabled:cursor-not-allowed disabled:opacity-40"
                                                                    >
                                                                        <Plus size={13} />
                                                                    </button>
                                                                </div>
                                                                {team.maxMembersOverride !== null && (
                                                                    <button
                                                                        type="button"
                                                                        disabled={saving}
                                                                        onClick={() => handleAdjustTeamSize(team, null)}
                                                                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#23418F] hover:underline"
                                                                    >
                                                                        <RotateCcw size={10} />
                                                                        Reset to class default ({activeRules?.maxTeamSize || 4})
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>

                                                        {/* Members chips */}
                                                        <div className="mt-3 flex flex-wrap gap-1.5">
                                                            {(team.members || []).map((m) => (
                                                                <span
                                                                    key={m.studentId}
                                                                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                                                                        m.isLeader
                                                                            ? "border-amber-200 bg-amber-50 text-amber-900"
                                                                            : "border-slate-200 bg-slate-50 text-slate-700"
                                                                    }`}
                                                                >
                                                                    {m.isLeader && (
                                                                        <Crown size={11} className="text-amber-600" />
                                                                    )}
                                                                    <span>{m.name}</span>
                                                                    {!m.isLeader && (
                                                                        <button
                                                                            type="button"
                                                                            disabled={saving}
                                                                            onClick={() =>
                                                                                handleTeamMemberAction(
                                                                                    team.id,
                                                                                    "REMOVE",
                                                                                    m.studentId
                                                                                )
                                                                            }
                                                                            title={`Remove ${m.name}`}
                                                                            className="text-slate-400 hover:text-red-600"
                                                                        >
                                                                            <UserMinus size={11} />
                                                                        </button>
                                                                    )}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    </div>

                                                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
                                                        {team.activeAllocation ? (
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    handleOpenAllocationModal(team.activeAllocation.id)
                                                                }
                                                                className="font-semibold text-[#23418F] hover:underline"
                                                            >
                                                                {team.activeAllocation.projectCode}: {team.activeAllocation.projectTitle} ({team.activeAllocation.progressPercent}%)
                                                            </button>
                                                        ) : (
                                                            <span className="text-slate-400">
                                                                No project selected yet
                                                            </span>
                                                        )}

                                                        <button
                                                            type="button"
                                                            disabled={!canAddStudent || saving}
                                                            onClick={() => {
                                                                setAddMemberModalTeam(team);
                                                                setAddMemberStudentId("");
                                                            }}
                                                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#23418F] hover:bg-[#EDF3FF] disabled:cursor-not-allowed disabled:opacity-45"
                                                        >
                                                            <UserPlus size={12} />
                                                            Add Student
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </section>

                            {/* Complete List of Students in Section */}
                            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
                                    <div>
                                        <h2 className="text-base font-bold text-slate-900">
                                            Complete Student List — Section {activeSection} ({filteredStudents.length})
                                        </h2>
                                        <p className="text-xs text-slate-500">
                                            All students enrolled in Section {activeSection} with team and project allocation status.
                                        </p>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                        <div className="relative min-w-[210px]">
                                            <Search
                                                size={15}
                                                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                                            />
                                            <input
                                                type="text"
                                                value={studentSearch}
                                                onChange={(e) => setStudentSearch(e.target.value)}
                                                placeholder="Search name, ID, team..."
                                                className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs outline-none focus:border-[#0A4FD8]"
                                            />
                                        </div>

                                        <select
                                            value={studentFilter}
                                            onChange={(e) => setStudentFilter(e.target.value)}
                                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-[#0A4FD8]"
                                        >
                                            <option value="ALL">All Students</option>
                                            <option value="IN_TEAM">In a Team</option>
                                            <option value="NO_TEAM">Not in a Team</option>
                                            <option value="HAS_PROJECT">Has Project</option>
                                            <option value="NO_PROJECT">No Project Yet</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[860px] text-left text-xs">
                                        <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
                                            <tr>
                                                <th className="px-4 py-3">Student</th>
                                                <th className="px-4 py-3">Contact</th>
                                                <th className="px-4 py-3">Batch / Sem</th>
                                                <th className="px-4 py-3">Team</th>
                                                <th className="px-4 py-3">Selected Project</th>
                                                <th className="px-4 py-3">Mentor</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {filteredStudents.length === 0 ? (
                                                <tr>
                                                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                                                        No students match your filters.
                                                    </td>
                                                </tr>
                                            ) : (
                                                filteredStudents.map((stu) => (
                                                    <tr key={stu.id} className="hover:bg-slate-50/70">
                                                        <td className="px-4 py-3">
                                                            <p className="font-semibold text-slate-900">
                                                                {stu.name}
                                                            </p>
                                                            <p className="font-mono text-[11px] text-slate-500">
                                                                {stu.collegeId}
                                                            </p>
                                                        </td>
                                                        <td className="px-4 py-3 text-slate-600">
                                                            <p>{stu.email}</p>
                                                            {stu.mobile && (
                                                                <p className="text-[11px] text-slate-400">
                                                                    {stu.mobile}
                                                                </p>
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-3 text-slate-600">
                                                            {stu.batch}
                                                            {stu.semester ? ` · Sem ${stu.semester}` : ""}
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            {stu.teamId ? (
                                                                <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-[#EDF3FF] px-2.5 py-0.5 font-semibold text-[#23418F]">
                                                                    {stu.isTeamLeader && (
                                                                        <Crown size={11} className="text-amber-600" />
                                                                    )}
                                                                    {stu.teamName}
                                                                </span>
                                                            ) : (
                                                                <span className="text-slate-400">No team</span>
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            {stu.allocationId ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        handleOpenAllocationModal(stu.allocationId)
                                                                    }
                                                                    className="text-left font-semibold text-[#0A4FD8] hover:underline"
                                                                >
                                                                    {stu.courseCode ? `[${stu.courseCode}] ` : ""}
                                                                    {stu.projectCode}: {stu.projectTitle}
                                                                    {stu.progressPercent !== null
                                                                        ? ` (${stu.progressPercent}%)`
                                                                        : ""}
                                                                </button>
                                                            ) : (
                                                                <span className="text-slate-400">Not selected</span>
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-3 text-slate-600">
                                                            {stu.facultyName || "—"}
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </section>
                        </div>
                    )}

                    {/* Tab 3: Class Rules & Grading */}
                    {activeTab === "RULES" && (
                        <form
                            onSubmit={handleSaveClassRules}
                            className="max-w-3xl space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
                        >
                            <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EDF3FF] text-[#23418F]">
                                    <BookOpenCheck size={20} />
                                </div>
                                <div>
                                    <h2 className="text-base font-bold text-slate-900">
                                        Class Rules for Section {activeSection}
                                    </h2>
                                    <p className="text-xs text-slate-500">
                                        Switch between team projects and single-person projects, set team sizes, and choose grading format.
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                                        Project Allocation Format
                                    </label>
                                    <select
                                        value={rulesForm.allocationMode}
                                        onChange={(e) =>
                                            setRulesForm((p) => ({
                                                ...p,
                                                allocationMode: e.target.value,
                                                maxTeamSize:
                                                    e.target.value === "INDIVIDUAL"
                                                        ? 1
                                                        : Math.max(Number(p.maxTeamSize || 4), 2)
                                            }))
                                        }
                                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-[#0A4FD8]"
                                    >
                                        <option value="TEAM">In Teams (Team Formation &amp; Leaders Active)</option>
                                        <option value="INDIVIDUAL">Single Person (No Team Leader Allowed)</option>
                                    </select>
                                    <p className="mt-1 text-[11px] text-slate-500">
                                        {rulesForm.allocationMode === "INDIVIDUAL"
                                            ? "Students work individually. Team creation and Team Leader roles are hidden and blocked."
                                            : "Students can form teams up to the configured team size limit."}
                                    </p>
                                </div>

                                <div>
                                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                                        Default Students per Team
                                    </label>
                                    <input
                                        type="number"
                                        min={rulesForm.allocationMode === "INDIVIDUAL" ? 1 : 2}
                                        max={10}
                                        disabled={rulesForm.allocationMode === "INDIVIDUAL"}
                                        value={
                                            rulesForm.allocationMode === "INDIVIDUAL"
                                                ? 1
                                                : rulesForm.maxTeamSize
                                        }
                                        onChange={(e) =>
                                            setRulesForm((p) => ({
                                                ...p,
                                                maxTeamSize: Number(e.target.value)
                                            }))
                                        }
                                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-[#0A4FD8] disabled:bg-slate-100 disabled:text-slate-400"
                                        required
                                    />
                                    <p className="mt-1 text-[11px] text-slate-500">
                                        You can still adjust individual team caps under Students &amp; Teams.
                                    </p>
                                </div>

                                <div>
                                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                                        Milestone Evaluation Mode
                                    </label>
                                    <select
                                        value={rulesForm.evaluationMode}
                                        onChange={(e) =>
                                            setRulesForm((p) => ({
                                                ...p,
                                                evaluationMode: e.target.value
                                            }))
                                        }
                                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-[#0A4FD8]"
                                    >
                                        <option value="MARKS">Marks (e.g. out of 100)</option>
                                        <option value="GRADES">Grades (O, A+, A, B+, B, C, P, F)</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                                        Default Maximum Marks
                                    </label>
                                    <input
                                        type="number"
                                        min={1}
                                        max={1000}
                                        disabled={rulesForm.evaluationMode !== "MARKS"}
                                        value={rulesForm.defaultMaxMarks}
                                        onChange={(e) =>
                                            setRulesForm((p) => ({
                                                ...p,
                                                defaultMaxMarks: Number(e.target.value)
                                            }))
                                        }
                                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-[#0A4FD8] disabled:bg-slate-100 disabled:text-slate-400"
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end pt-2">
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="inline-flex items-center gap-2 rounded-xl bg-[#23418F] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1b3473] disabled:opacity-50"
                                >
                                    <Save size={15} />
                                    {saving ? "Saving Rules..." : `Save Rules for Section ${activeSection}`}
                                </button>
                            </div>
                        </form>
                    )}
                </>
            )}

            {/* Add Student to Team Modal */}
            {addMemberModalTeam && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
                    <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <div>
                                <h3 className="text-base font-bold text-slate-900">
                                    Add Student to {addMemberModalTeam.teamName}
                                </h3>
                                <p className="text-xs text-slate-500">
                                    Slots: {addMemberModalTeam.memberCount} / {addMemberModalTeam.effectiveMaxSize}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setAddMemberModalTeam(null)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="mt-4 space-y-4">
                            <div>
                                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                                    Eligible Ungrouped Student (Section {activeSection})
                                </label>
                                <select
                                    value={addMemberStudentId}
                                    onChange={(e) => setAddMemberStudentId(e.target.value)}
                                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#0A4FD8]"
                                >
                                    <option value="">-- Choose a student --</option>
                                    {eligibleUngroupedStudents.map((s) => (
                                        <option key={s.id} value={s.id}>
                                            {s.name} ({s.collegeId})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="flex justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setAddMemberModalTeam(null)}
                                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    disabled={saving || !addMemberStudentId}
                                    onClick={() =>
                                        handleTeamMemberAction(
                                            addMemberModalTeam.id,
                                            "ADD",
                                            addMemberStudentId
                                        )
                                    }
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0A4FD8] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
                                >
                                    <Users size={14} />
                                    Add to Team
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Comprehensive Row-Click Modal: Team Details, Allowed Size Control & Project Idea Details */}
            {selectedRowDetail && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
                    onClick={() => setSelectedSelectionId(null)}
                >
                    <div
                        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="rounded bg-[#EDF3FF] px-2 py-0.5 font-mono text-xs font-semibold text-[#23418F]">
                                        {selectedRowDetail.allocationCode}
                                    </span>
                                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                                        {selectedRowDetail.projectCode}
                                    </span>
                                    {selectedRowDetail.courseCode && (
                                        <span className="rounded bg-blue-50 px-2 py-0.5 font-mono text-xs font-semibold text-[#23418F]">
                                            {selectedRowDetail.courseCode}
                                        </span>
                                    )}
                                    <AllocationStatusBadge value={selectedRowDetail.status} />
                                    <span className="text-xs font-semibold text-slate-500">
                                        Progress: {selectedRowDetail.progressPercent}%
                                    </span>
                                </div>
                                <h3 className="mt-1.5 text-lg font-bold text-slate-900">
                                    {selectedRowDetail.projectTitle}
                                </h3>
                                <p className="mt-0.5 text-xs text-slate-500">
                                    Mentor:{" "}
                                    <span className="font-medium text-slate-700">
                                        {selectedRowDetail.facultyName || "No faculty assigned"}
                                    </span>
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedSelectionId(null)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-sm">
                            {/* Team / Student Details & Allowed Members Control */}
                            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                                <div className="flex flex-wrap items-start justify-between gap-4">
                                    <div>
                                        <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                                            <UsersRound size={13} />
                                            {selectedRowDetail.targetType === "TEAM"
                                                ? "Team Details"
                                                : "Student Allocation Details"}
                                        </p>
                                        <h4 className="mt-1 text-base font-bold text-slate-900">
                                            {selectedRowDetail.targetType === "TEAM"
                                                ? selectedRowDetail.teamName || selectedRowDetail.targetName
                                                : selectedRowDetail.studentName || selectedRowDetail.targetName}
                                        </h4>
                                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                                            <span className="rounded bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200">
                                                {selectedRowDetail.targetType === "TEAM"
                                                    ? selectedRowDetail.teamCode || selectedRowDetail.targetCode
                                                    : selectedRowDetail.studentCollegeId ||
                                                      selectedRowDetail.targetCode}
                                            </span>
                                            {selectedRowDetail.targetType === "TEAM" ? (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-900 ring-1 ring-amber-200">
                                                    <Crown size={12} className="text-amber-600" />
                                                    Leader: {selectedRowDetail.leaderName || "—"}
                                                    {selectedRowDetail.leaderCollegeId
                                                        ? ` (${selectedRowDetail.leaderCollegeId})`
                                                        : ""}
                                                </span>
                                            ) : (
                                                <span className="text-slate-500">
                                                    {selectedRowDetail.studentEmail || ""}
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    {selectedRowDetail.targetType === "TEAM" &&
                                        selectedRowDetail.teamId && (
                                            <div className="flex flex-col items-end gap-1.5 rounded-xl border border-slate-200 bg-white p-3">
                                                <span className="text-[11px] font-semibold uppercase text-slate-500">
                                                    Allowed Members in Team
                                                </span>
                                                <div className="flex items-center gap-2">
                                                    <button
                                                        type="button"
                                                        disabled={
                                                            saving ||
                                                            selectedRowDetail.effectiveMaxSize <=
                                                                Math.max(
                                                                    1,
                                                                    selectedRowDetail.memberCount || 1
                                                                )
                                                        }
                                                        onClick={() =>
                                                            handleAdjustTeamSize(
                                                                {
                                                                    id: selectedRowDetail.teamId,
                                                                    teamName:
                                                                        selectedRowDetail.teamName ||
                                                                        selectedRowDetail.targetName
                                                                },
                                                                selectedRowDetail.effectiveMaxSize - 1
                                                            )
                                                        }
                                                        title="Decrease allowed members"
                                                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
                                                    >
                                                        <Minus size={13} />
                                                    </button>
                                                    <span className="min-w-[68px] text-center text-xs font-bold text-slate-900">
                                                        {selectedRowDetail.memberCount} /{" "}
                                                        {selectedRowDetail.effectiveMaxSize}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        disabled={
                                                            saving ||
                                                            selectedRowDetail.effectiveMaxSize >= 12
                                                        }
                                                        onClick={() =>
                                                            handleAdjustTeamSize(
                                                                {
                                                                    id: selectedRowDetail.teamId,
                                                                    teamName:
                                                                        selectedRowDetail.teamName ||
                                                                        selectedRowDetail.targetName
                                                                },
                                                                selectedRowDetail.effectiveMaxSize + 1
                                                            )
                                                        }
                                                        title="Increase allowed members"
                                                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-blue-50 hover:text-[#0A4FD8] disabled:cursor-not-allowed disabled:opacity-40"
                                                    >
                                                        <Plus size={13} />
                                                    </button>
                                                </div>
                                                {selectedRowDetail.maxMembersOverride !== null && (
                                                    <button
                                                        type="button"
                                                        disabled={saving}
                                                        onClick={() =>
                                                            handleAdjustTeamSize(
                                                                {
                                                                    id: selectedRowDetail.teamId,
                                                                    teamName:
                                                                        selectedRowDetail.teamName ||
                                                                        selectedRowDetail.targetName
                                                                },
                                                                null
                                                            )
                                                        }
                                                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#23418F] hover:underline"
                                                    >
                                                        <RotateCcw size={10} />
                                                        Reset to default ({activeRules?.maxTeamSize || 4})
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                </div>

                                {selectedRowDetail.targetType === "TEAM" && (
                                    <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
                                        <div className="border-b border-slate-100 bg-slate-50/70 px-3.5 py-2 text-[11px] font-semibold uppercase text-slate-500">
                                            Team Members ({selectedRowDetail.memberCount})
                                        </div>
                                        {(selectedRowDetail.members || []).length === 0 ? (
                                            <p className="px-3.5 py-3 text-xs text-slate-500">
                                                No team members found.
                                            </p>
                                        ) : (
                                            <div className="divide-y divide-slate-100">
                                                {(selectedRowDetail.members || []).map((member) => (
                                                    <div
                                                        key={member.studentId}
                                                        className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                                                    >
                                                        <div className="flex items-center gap-2.5">
                                                            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EDF3FF] text-[11px] font-bold text-[#23418F]">
                                                                {(member.name || "S").charAt(0).toUpperCase()}
                                                            </div>
                                                            <div>
                                                                <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                                                                    <span>{member.name}</span>
                                                                    {member.isLeader && (
                                                                        <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                                                            <Crown size={10} />
                                                                            Leader
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <p className="text-[11px] text-slate-500">
                                                                    {member.email || "—"}
                                                                </p>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-2 font-mono text-[11px] text-slate-600">
                                                            <span>{member.collegeId}</span>
                                                            {member.section && (
                                                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold">
                                                                    Sec {member.section}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Project Idea Full Details */}
                            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
                                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                                    <Layers size={13} />
                                    Project Idea Details
                                </p>

                                <div className="grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-3.5 text-xs sm:grid-cols-2 lg:grid-cols-4">
                                    <div>
                                        <span className="block text-[10px] font-semibold uppercase text-slate-400">
                                            Contributor
                                        </span>
                                        <span className="font-semibold text-slate-800">
                                            {selectedRowDetail.contributorName ||
                                                selectedRowDetail.contributorType ||
                                                "—"}
                                        </span>
                                    </div>
                                    <div>
                                        <span className="block text-[10px] font-semibold uppercase text-slate-400">
                                            Category / Domain
                                        </span>
                                        <span className="font-semibold text-slate-800">
                                            {selectedRowDetail.categoryName || "—"}
                                            {selectedRowDetail.domainName
                                                ? ` • ${selectedRowDetail.domainName}`
                                                : ""}
                                        </span>
                                    </div>
                                    <div>
                                        <span className="block text-[10px] font-semibold uppercase text-slate-400">
                                            UN SDG
                                        </span>
                                        <span className="font-semibold text-slate-800">
                                            {selectedRowDetail.sdgCode
                                                ? `${selectedRowDetail.sdgCode}${
                                                      selectedRowDetail.sdgName
                                                          ? ` — ${selectedRowDetail.sdgName}`
                                                          : ""
                                                  }`
                                                : "—"}
                                        </span>
                                    </div>
                                    <div>
                                        <span className="block text-[10px] font-semibold uppercase text-slate-400">
                                            Difficulty
                                        </span>
                                        <span className="font-semibold text-slate-800">
                                            {selectedRowDetail.difficulty || "INTERMEDIATE"}
                                        </span>
                                    </div>
                                </div>

                                {(selectedRowDetail.tags || []).length > 0 && (
                                    <div>
                                        <span className="mb-1.5 inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
                                            <Tag size={12} />
                                            Tech Stack
                                        </span>
                                        <div className="flex flex-wrap gap-1.5">
                                            {selectedRowDetail.tags.map((tag) => (
                                                <span
                                                    key={tag}
                                                    className="rounded-lg border border-blue-100 bg-blue-50/60 px-2.5 py-1 text-xs font-medium text-[#23418F]"
                                                >
                                                    {tag}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {selectedRowDetail.description && (
                                    <div>
                                        <h5 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                                            Project Description
                                        </h5>
                                        <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-700">
                                            {selectedRowDetail.description}
                                        </p>
                                    </div>
                                )}

                                {selectedRowDetail.problemStatement && (
                                    <div>
                                        <h5 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                                            Problem Statement
                                        </h5>
                                        <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-700">
                                            {selectedRowDetail.problemStatement}
                                        </p>
                                    </div>
                                )}

                                {selectedRowDetail.proposedSolution && (
                                    <div>
                                        <h5 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                                            Proposed Solution
                                        </h5>
                                        <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-700">
                                            {selectedRowDetail.proposedSolution}
                                        </p>
                                    </div>
                                )}

                                {selectedRowDetail.expectedOutcome && (
                                    <div>
                                        <h5 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                                            Expected Outcome
                                        </h5>
                                        <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-700">
                                            {selectedRowDetail.expectedOutcome}
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-6 py-3.5">
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() => handleDeleteSelection(selectedRowDetail)}
                                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                                >
                                    <Trash2 size={14} />
                                    Delete Entry
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const allocId = selectedRowDetail.id;
                                        setSelectedSelectionId(null);
                                        handleOpenAllocationModal(allocId);
                                    }}
                                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                >
                                    <Eye size={14} />
                                    Milestones &amp; Marks
                                </button>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                {["PENDING_APPROVAL", "ASSIGNED"].includes(
                                    selectedRowDetail.status
                                ) && (
                                    <button
                                        type="button"
                                        disabled={saving}
                                        onClick={() => handleApproveSelection(selectedRowDetail)}
                                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                                    >
                                        <CheckCircle2 size={14} />
                                        Approve Selected Project
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setSelectedSelectionId(null)}
                                    className="rounded-xl bg-[#23418F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1b3473]"
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Shared Full-Team Milestones & Marks Modal */}
            {detailModalAllocation && (
                <AllocationDetailModal
                    allocation={detailModalAllocation}
                    currentUser={user}
                    onClose={() => setDetailModalAllocation(null)}
                    onUpdated={(updated) => {
                        setDetailModalAllocation(updated);
                        loadWorkspace(activeSection || "");
                    }}
                />
            )}
        </div>
    );
}
