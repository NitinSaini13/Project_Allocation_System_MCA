import { useCallback, useEffect, useState } from "react";
import {
    BookOpen,
    Building2,
    CheckCircle2,
    ClipboardList,
    GraduationCap,
    Pencil,
    Plus,
    RefreshCw,
    Save,
    Settings2,
    Trash2,
    UserMinus,
    UserPlus,
    Users,
    UsersRound,
    X
} from "lucide-react";
import {
    assignSectionFaculty,
    createAdminCourse,
    createAdminSection,
    deleteAdminCourse,
    deleteAdminSection,
    getAdminSections,
    saveAdminSectionRules,
    unassignSectionFaculty,
    updateAdminCourse
} from "../../services/sectionService";
import { useAuth } from "../../context/AuthContext";

const INITIAL_COURSE_FORM = {
    courseCode: "",
    title: "",
    academicYear: "2025-26",
    semester: "",
    description: "",
    appliesToAllSections: true,
    sections: [],
    allowCrossCourseRepick: true,
    isActive: true
};

function SectionCard({
    item,
    facultyList,
    saving,
    onAssign,
    onUnassign,
    onSaveRules,
    onDeleteSection
}) {
    const [selectedFacultyId, setSelectedFacultyId] = useState("");
    const [ruleForm, setRuleForm] = useState({
        allocationMode: item.rules?.allocationMode || "TEAM",
        maxTeamSize: item.rules?.maxTeamSize || 4,
        evaluationMode: item.rules?.evaluationMode || "MARKS",
        defaultMaxMarks: item.rules?.defaultMaxMarks || 100
    });

    const assignedIds = new Set((item.assignedFaculty || []).map((f) => Number(f.facultyId)));
    const availableFaculty = facultyList.filter((f) => !assignedIds.has(Number(f.id)));

    const handleAssignClick = () => {
        if (!selectedFacultyId) return;
        onAssign(item.section, Number(selectedFacultyId));
        setSelectedFacultyId("");
    };

    return (
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="space-y-5">
                {/* Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EDF3FF] font-bold text-[#23418F]">
                            {item.section}
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-slate-900">
                                Section {item.section}
                            </h2>
                            <p className="text-xs text-slate-500">
                                {item.studentCount} student{item.studentCount === 1 ? "" : "s"} ({item.activeStudentCount} active) ·{" "}
                                {item.teamCount} team{item.teamCount === 1 ? "" : "s"} ·{" "}
                                {item.assignedCourseCount || 0} course{item.assignedCourseCount === 1 ? "" : "s"} ·{" "}
                                {item.activeAllocationCount} active allocation{item.activeAllocationCount === 1 ? "" : "s"}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <span
                            className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                                ruleForm.allocationMode === "INDIVIDUAL"
                                    ? "border-amber-200 bg-amber-50 text-amber-800"
                                    : "border-blue-200 bg-[#EDF3FF] text-[#23418F]"
                            }`}
                        >
                            {ruleForm.allocationMode === "INDIVIDUAL"
                                ? "Single-Person"
                                : `Teams (Max ${ruleForm.maxTeamSize})`}
                        </span>

                        <button
                            type="button"
                            disabled={saving}
                            onClick={() => onDeleteSection(item)}
                            title={
                                item.canDelete
                                    ? `Delete empty Section ${item.section}`
                                    : `Reassign ${item.studentCount} student(s) before deleting`
                            }
                            className={`rounded-lg border p-2 text-xs transition ${
                                item.canDelete
                                    ? "border-red-200 bg-red-50 text-red-600 hover:bg-red-100"
                                    : "border-slate-200 bg-slate-50 text-slate-400 hover:bg-slate-100"
                            }`}
                        >
                            <Trash2 size={14} />
                        </button>
                    </div>
                </div>

                {/* Assigned Faculty */}
                <div>
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        <GraduationCap size={14} />
                        Assigned Faculty Coordinator(s)
                    </p>

                    <div className="flex flex-wrap gap-2">
                        {(item.assignedFaculty || []).length === 0 ? (
                            <span className="rounded-lg border border-dashed border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800">
                                No faculty assigned to Section {item.section} yet
                            </span>
                        ) : (
                            item.assignedFaculty.map((fac) => (
                                <span
                                    key={fac.facultyId}
                                    className="inline-flex items-center gap-2 rounded-xl border border-blue-100 bg-[#F7F9FE] px-3 py-1.5 text-xs font-semibold text-slate-800"
                                >
                                    <span>{fac.facultyName}</span>
                                    <span className="text-[11px] font-normal text-slate-500">
                                        ({fac.designation || "Faculty"})
                                    </span>
                                    <button
                                        type="button"
                                        disabled={saving}
                                        onClick={() => onUnassign(item.section, fac.facultyId)}
                                        title={`Remove ${fac.facultyName} from Section ${item.section}`}
                                        className="rounded p-0.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                                    >
                                        <UserMinus size={13} />
                                    </button>
                                </span>
                            ))
                        )}
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                        <select
                            value={selectedFacultyId}
                            disabled={saving || availableFaculty.length === 0}
                            onChange={(e) => setSelectedFacultyId(e.target.value)}
                            className="min-w-[200px] flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 outline-none focus:border-[#0A4FD8]"
                        >
                            <option value="">
                                {availableFaculty.length === 0
                                    ? "All active faculty already assigned"
                                    : "-- Select faculty to assign --"}
                            </option>
                            {availableFaculty.map((f) => (
                                <option key={f.id} value={f.id}>
                                    {f.name} ({f.designation || "Faculty"} · {f.collegeId})
                                </option>
                            ))}
                        </select>
                        <button
                            type="button"
                            disabled={saving || !selectedFacultyId}
                            onClick={handleAssignClick}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#23418F] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#1b3473] disabled:opacity-50"
                        >
                            <UserPlus size={14} />
                            Assign Faculty
                        </button>
                    </div>
                </div>

                {/* Section Rules */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                    <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
                        <Settings2 size={14} />
                        Class Rules for Section {item.section}
                    </p>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">
                                Project Allocation Mode
                            </label>
                            <select
                                value={ruleForm.allocationMode}
                                onChange={(e) =>
                                    setRuleForm((prev) => ({
                                        ...prev,
                                        allocationMode: e.target.value,
                                        maxTeamSize:
                                            e.target.value === "INDIVIDUAL"
                                                ? 1
                                                : Math.max(Number(prev.maxTeamSize || 4), 2)
                                    }))
                                }
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-[#0A4FD8]"
                            >
                                <option value="TEAM">In Teams (Team Leaders Enabled)</option>
                                <option value="INDIVIDUAL">Single Person (No Teams / No Leader)</option>
                            </select>
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">
                                Default Team Size
                            </label>
                            <input
                                type="number"
                                min={ruleForm.allocationMode === "INDIVIDUAL" ? 1 : 2}
                                max={10}
                                disabled={ruleForm.allocationMode === "INDIVIDUAL"}
                                value={ruleForm.allocationMode === "INDIVIDUAL" ? 1 : ruleForm.maxTeamSize}
                                onChange={(e) =>
                                    setRuleForm((prev) => ({
                                        ...prev,
                                        maxTeamSize: Number(e.target.value)
                                    }))
                                }
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-[#0A4FD8] disabled:bg-slate-100 disabled:text-slate-400"
                            />
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">
                                Milestone Evaluation Format
                            </label>
                            <select
                                value={ruleForm.evaluationMode}
                                onChange={(e) =>
                                    setRuleForm((prev) => ({ ...prev, evaluationMode: e.target.value }))
                                }
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-[#0A4FD8]"
                            >
                                <option value="MARKS">Marks (Numeric Score)</option>
                                <option value="GRADES">Grades (O, A+, A, B+...)</option>
                            </select>
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">
                                Default Max Marks
                            </label>
                            <input
                                type="number"
                                min={1}
                                max={1000}
                                disabled={ruleForm.evaluationMode !== "MARKS"}
                                value={ruleForm.defaultMaxMarks}
                                onChange={(e) =>
                                    setRuleForm((prev) => ({
                                        ...prev,
                                        defaultMaxMarks: Number(e.target.value)
                                    }))
                                }
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-[#0A4FD8] disabled:bg-slate-100 disabled:text-slate-400"
                            />
                        </div>
                    </div>

                    <div className="mt-3 flex justify-end">
                        <button
                            type="button"
                            disabled={saving}
                            onClick={() => onSaveRules(item.section, ruleForm)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0A4FD8] px-4 py-2 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
                        >
                            <Save size={13} />
                            Save Section {item.section} Rules
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default function SectionManagement() {
    const { refreshPortalRules } = useAuth();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const [sections, setSections] = useState([]);
    const [faculty, setFaculty] = useState([]);
    const [courses, setCourses] = useState([]);

    const [newSectionName, setNewSectionName] = useState("");
    const [quickAssignSection, setQuickAssignSection] = useState("");
    const [quickAssignFacultyId, setQuickAssignFacultyId] = useState("");

    // Unified Course Create/Edit Modal
    const [courseModalOpen, setCourseModalOpen] = useState(false);
    const [editingCourseId, setEditingCourseId] = useState(null);
    const [courseForm, setCourseForm] = useState(INITIAL_COURSE_FORM);

    // Delete Confirm Modal
    const [deleteConfirm, setDeleteConfirm] = useState(null); // { type: "section" | "course", target }

    const applyOverview = useCallback((data) => {
        setSections(data.sections || []);
        setFaculty(data.faculty || []);
        setCourses(data.courses || []);
    }, []);

    const loadOverview = useCallback(async () => {
        try {
            setError("");
            const data = await getAdminSections();
            applyOverview(data);
        } catch (err) {
            setError(err.response?.data?.message || "Unable to load courses and sections.");
        } finally {
            setLoading(false);
        }
    }, [applyOverview]);

    useEffect(() => {
        let cancelled = false;
        getAdminSections()
            .then((data) => {
                if (cancelled) return;
                setError("");
                applyOverview(data);
            })
            .catch((err) => {
                if (!cancelled) {
                    setError(err.response?.data?.message || "Unable to load courses and sections.");
                }
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [applyOverview]);

    const handleCreateSection = async (e) => {
        e.preventDefault();
        if (!newSectionName.trim()) return;
        try {
            setSaving(true);
            setError("");
            setNotice("");
            const res = await createAdminSection(newSectionName.trim());
            applyOverview(res);
            setNotice(res.message || "Section created.");
            setNewSectionName("");
            await refreshPortalRules();
        } catch (err) {
            setError(err.response?.data?.message || "Failed to create section.");
        } finally {
            setSaving(false);
        }
    };

    const handleAssign = async (section, facultyId) => {
        try {
            setSaving(true);
            setError("");
            setNotice("");
            const res = await assignSectionFaculty({ section, facultyId });
            applyOverview(res);
            setNotice(res.message || "Faculty assigned to section.");
        } catch (err) {
            setError(err.response?.data?.message || "Failed to assign faculty.");
        } finally {
            setSaving(false);
        }
    };

    const handleUnassign = async (section, facultyId) => {
        try {
            setSaving(true);
            setError("");
            setNotice("");
            const res = await unassignSectionFaculty({ section, facultyId });
            applyOverview(res);
            setNotice(res.message || "Faculty removed from section.");
        } catch (err) {
            setError(err.response?.data?.message || "Failed to remove faculty.");
        } finally {
            setSaving(false);
        }
    };

    const handleSaveRules = async (section, rules) => {
        try {
            setSaving(true);
            setError("");
            setNotice("");
            const res = await saveAdminSectionRules(section, rules);
            setNotice(res.message || `Rules saved for Section ${section}.`);
            await Promise.all([loadOverview(), refreshPortalRules()]);
        } catch (err) {
            setError(err.response?.data?.message || "Failed to update section rules.");
        } finally {
            setSaving(false);
        }
    };

    const handleQuickAssign = async (e) => {
        e.preventDefault();
        if (!quickAssignSection.trim() || !quickAssignFacultyId) return;
        await handleAssign(quickAssignSection.trim(), Number(quickAssignFacultyId));
        setQuickAssignSection("");
        setQuickAssignFacultyId("");
    };

    const openCreateCourse = () => {
        setEditingCourseId(null);
        setCourseForm({
            ...INITIAL_COURSE_FORM,
            sections: sections.slice(0, 1).map((s) => s.section)
        });
        setCourseModalOpen(true);
    };

    const openEditCourse = (course) => {
        setEditingCourseId(course.id);
        setCourseForm({
            courseCode: course.courseCode || "",
            title: course.title || "",
            academicYear: course.academicYear || "",
            semester: course.semester || "",
            description: course.description || "",
            appliesToAllSections: Boolean(course.appliesToAllSections),
            sections: course.sections || [],
            allowCrossCourseRepick: Boolean(course.allowCrossCourseRepick),
            isActive: Boolean(course.isActive)
        });
        setCourseModalOpen(true);
    };

    const toggleCourseSection = (secName) => {
        setCourseForm((prev) => {
            const exists = prev.sections.some((s) => s.toLowerCase() === secName.toLowerCase());
            return {
                ...prev,
                sections: exists
                    ? prev.sections.filter((s) => s.toLowerCase() !== secName.toLowerCase())
                    : [...prev.sections, secName]
            };
        });
    };

    const handleCourseSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setNotice("");
        try {
            setSaving(true);
            const res = editingCourseId
                ? await updateAdminCourse(editingCourseId, courseForm)
                : await createAdminCourse(courseForm);
            applyOverview(res);
            setCourseModalOpen(false);
            setEditingCourseId(null);
            setNotice(res.message || "Course saved successfully.");
            await refreshPortalRules();
        } catch (err) {
            setError(err.response?.data?.message || "Failed to save course.");
        } finally {
            setSaving(false);
        }
    };

    const handleToggleCourseActive = async (course) => {
        try {
            setSaving(true);
            setError("");
            setNotice("");
            const res = await updateAdminCourse(course.id, {
                courseCode: course.courseCode,
                title: course.title,
                academicYear: course.academicYear,
                semester: course.semester,
                description: course.description,
                appliesToAllSections: Boolean(course.appliesToAllSections),
                sections: course.sections || [],
                allowCrossCourseRepick: Boolean(course.allowCrossCourseRepick),
                isActive: !course.isActive
            });
            applyOverview(res);
            setNotice(
                `Course "${course.courseCode}" marked ${!course.isActive ? "Active" : "Inactive"}.`
            );
            await refreshPortalRules();
        } catch (err) {
            setError(err.response?.data?.message || "Unable to update course status.");
        } finally {
            setSaving(false);
        }
    };

    const handleConfirmDelete = async () => {
        if (!deleteConfirm) return;
        try {
            setSaving(true);
            setError("");
            setNotice("");
            const res =
                deleteConfirm.type === "section"
                    ? await deleteAdminSection(deleteConfirm.target.section)
                    : await deleteAdminCourse(deleteConfirm.target.id);
            applyOverview(res);
            setNotice(res.message || "Deleted successfully.");
            setDeleteConfirm(null);
            await refreshPortalRules();
        } catch (err) {
            setError(err.response?.data?.message || "Unable to delete item.");
            setDeleteConfirm(null);
        } finally {
            setSaving(false);
        }
    };

    const totalStudents = sections.reduce((acc, s) => acc + Number(s.studentCount || 0), 0);
    const activeCoursesCount = courses.filter((c) => c.isActive).length;
    const assignedSectionsCount = sections.filter((s) => (s.assignedFaculty || []).length > 0).length;

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-[.16em] text-blue-700">
                        Class &amp; Curriculum Governance
                    </p>
                    <h1 className="mt-1 text-2xl font-bold text-[#0B1B5A]">
                        Courses &amp; Section Control
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Create and manage project courses, section assignments, faculty coordinators, and cross-course project re-pick rules.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                    <button
                        type="button"
                        onClick={() => {
                            setLoading(true);
                            loadOverview();
                        }}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                        <RefreshCw size={15} />
                        Refresh
                    </button>
                    <button
                        type="button"
                        onClick={openCreateCourse}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#0A4FD8] px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:brightness-110"
                    >
                        <Plus size={16} />
                        Create Course
                    </button>
                </div>
            </div>

            {notice && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                    <span>{notice}</span>
                    <button
                        type="button"
                        onClick={() => setNotice("")}
                        className="rounded p-1 hover:bg-emerald-100"
                    >
                        <X size={15} />
                    </button>
                </div>
            )}
            {error && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    <span>{error}</span>
                    <button
                        type="button"
                        onClick={() => setError("")}
                        className="rounded p-1 hover:bg-red-100"
                    >
                        <X size={15} />
                    </button>
                </div>
            )}

            {/* KPIs */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase text-slate-500">
                            Class Sections
                        </span>
                        <Building2 size={18} className="text-[#23418F]" />
                    </div>
                    <p className="mt-2 text-3xl font-bold text-slate-900">{sections.length}</p>
                    <p className="mt-1 text-xs text-slate-500">
                        {assignedSectionsCount} with faculty assigned
                    </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase text-slate-500">
                            Active Courses
                        </span>
                        <BookOpen size={18} className="text-[#0A4FD8]" />
                    </div>
                    <p className="mt-2 text-3xl font-bold text-slate-900">{activeCoursesCount}</p>
                    <p className="mt-1 text-xs text-slate-500">
                        {courses.length} total configured
                    </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase text-slate-500">
                            Students Covered
                        </span>
                        <Users size={18} className="text-emerald-600" />
                    </div>
                    <p className="mt-2 text-3xl font-bold text-slate-900">{totalStudents}</p>
                    <p className="mt-1 text-xs text-slate-500">Across all listed sections</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase text-slate-500">
                            Eligible Faculty
                        </span>
                        <ClipboardList size={18} className="text-indigo-600" />
                    </div>
                    <p className="mt-2 text-3xl font-bold text-slate-900">{faculty.length}</p>
                    <p className="mt-1 text-xs text-slate-500">Active faculty coordinators</p>
                </div>
            </div>

            {/* Merged Quick Controls: Create Section + Quick Assign Coordinator */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <form
                    onSubmit={handleCreateSection}
                    className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                    <div className="min-w-[180px] flex-1">
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                            Create New Section
                        </label>
                        <input
                            type="text"
                            placeholder="e.g. C, MCA-C, Evening-1"
                            value={newSectionName}
                            onChange={(e) => setNewSectionName(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#0A4FD8]"
                            required
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={saving || !newSectionName.trim()}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#23418F] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#1b3473] disabled:opacity-50"
                    >
                        <Plus size={16} />
                        Create Section
                    </button>
                </form>

                <form
                    onSubmit={handleQuickAssign}
                    className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                    <div className="min-w-[140px] flex-1">
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                            Quick Assign Section
                        </label>
                        <input
                            type="text"
                            placeholder="Section (e.g. A, C)"
                            value={quickAssignSection}
                            onChange={(e) => setQuickAssignSection(e.target.value)}
                            list="known-sections-datalist"
                            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#0A4FD8]"
                            required
                        />
                        <datalist id="known-sections-datalist">
                            {sections.map((s) => (
                                <option key={s.section} value={s.section} />
                            ))}
                        </datalist>
                    </div>
                    <div className="min-w-[180px] flex-1">
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                            Faculty Coordinator
                        </label>
                        <select
                            value={quickAssignFacultyId}
                            onChange={(e) => setQuickAssignFacultyId(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-[#0A4FD8]"
                            required
                        >
                            <option value="">-- Choose faculty --</option>
                            {faculty.map((f) => (
                                <option key={f.id} value={f.id}>
                                    {f.name} ({f.collegeId})
                                </option>
                            ))}
                        </select>
                    </div>
                    <button
                        type="submit"
                        disabled={saving || !quickAssignSection.trim() || !quickAssignFacultyId}
                        className="inline-flex items-center gap-2 rounded-xl border border-[#23418F] bg-[#EDF3FF] px-4 py-2 text-sm font-semibold text-[#23418F] transition hover:bg-blue-100 disabled:opacity-50"
                    >
                        <UserPlus size={15} />
                        Assign
                    </button>
                </form>
            </div>

            {/* Project Courses Section */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                        <h2 className="text-lg font-bold text-[#0B1B5A]">
                            Project Courses &amp; Project Re-Pick Rules
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-500">
                            Assign courses to all sections or specific sections, and choose per course whether projects already chosen in other courses can be re-picked.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={openCreateCourse}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#0A4FD8] bg-[#EDF3FF] px-3.5 py-2 text-xs font-semibold text-[#0A4FD8] transition hover:bg-blue-100"
                    >
                        <Plus size={14} />
                        New Course
                    </button>
                </div>

                {loading ? (
                    <div className="py-8 text-center text-xs text-slate-500">
                        Loading courses...
                    </div>
                ) : courses.length === 0 ? (
                    <div className="py-10 text-center">
                        <BookOpen size={28} className="mx-auto text-slate-300" />
                        <p className="mt-2 text-sm font-semibold text-slate-700">
                            No courses configured yet
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                            Create courses (e.g., Mini Project, Minor Project, Major Project) to enable multi-course team formation and project selection.
                        </p>
                    </div>
                ) : (
                    <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
                        {courses.map((course) => (
                            <div
                                key={course.id}
                                className={`flex flex-col justify-between rounded-xl border p-4 transition ${
                                    course.isActive
                                        ? "border-slate-200 bg-white"
                                        : "border-slate-200 bg-slate-50/70 opacity-75"
                                }`}
                            >
                                <div>
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="rounded-md bg-[#EEF4FF] px-2 py-0.5 font-mono text-xs font-bold text-[#1E3A8A]">
                                                    {course.courseCode}
                                                </span>
                                                <span
                                                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                                        course.isActive
                                                            ? "bg-emerald-50 text-emerald-700"
                                                            : "bg-slate-200 text-slate-600"
                                                    }`}
                                                >
                                                    {course.isActive ? "Active" : "Inactive"}
                                                </span>
                                            </div>
                                            <h3 className="mt-1.5 text-base font-bold text-slate-900">
                                                {course.title}
                                            </h3>
                                            {(course.academicYear || course.semester) && (
                                                <p className="text-xs text-slate-500">
                                                    {course.academicYear ? `Batch ${course.academicYear}` : ""}
                                                    {course.academicYear && course.semester ? " · " : ""}
                                                    {course.semester ? `Sem ${course.semester}` : ""}
                                                </p>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                disabled={saving}
                                                onClick={() => openEditCourse(course)}
                                                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                                                title="Edit course"
                                            >
                                                <Pencil size={14} />
                                            </button>
                                            <button
                                                type="button"
                                                disabled={saving}
                                                onClick={() =>
                                                    setDeleteConfirm({ type: "course", target: course })
                                                }
                                                className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                                                title="Delete course"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    </div>

                                    {course.description && (
                                        <p className="mt-2 line-clamp-2 text-xs text-slate-600">
                                            {course.description}
                                        </p>
                                    )}

                                    <div className="mt-3 flex flex-wrap gap-2">
                                        <span className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-[#1E3A8A]">
                                            {course.appliesToAllSections
                                                ? "Applies to: All Sections"
                                                : `Sections: ${course.sections.join(", ") || "None"}`}
                                        </span>
                                        <span
                                            className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                                                course.allowCrossCourseRepick
                                                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                                    : "border-amber-200 bg-amber-50 text-amber-800"
                                            }`}
                                        >
                                            {course.allowCrossCourseRepick
                                                ? "Allows Re-Pick Across Other Courses"
                                                : "Unique Unassigned Projects Only"}
                                        </span>
                                    </div>
                                </div>

                                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                                    <span>
                                        {course.activeAllocationCount} active allocation
                                        {course.activeAllocationCount === 1 ? "" : "s"} ·{" "}
                                        {course.teamCount} team{course.teamCount === 1 ? "" : "s"}
                                    </span>

                                    <button
                                        type="button"
                                        disabled={saving}
                                        onClick={() => handleToggleCourseActive(course)}
                                        className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                                    >
                                        {course.isActive ? "Deactivate" : "Activate"}
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </section>

            {/* Section Cards Grid */}
            <div>
                <h2 className="mb-3 text-base font-bold text-[#0B1B5A]">
                    Class Sections ({sections.length})
                </h2>
                {loading ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
                        Loading class sections...
                    </div>
                ) : sections.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
                        <UsersRound size={32} className="mx-auto text-slate-300" />
                        <p className="mt-3 text-sm font-semibold text-slate-700">
                            No sections found yet
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                            Use the Create New Section bar above to add a section.
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                        {sections.map((sec) => (
                            <SectionCard
                                key={`${sec.section}-${sec.rules?.updatedAt || "default"}`}
                                item={sec}
                                facultyList={faculty}
                                saving={saving}
                                onAssign={handleAssign}
                                onUnassign={handleUnassign}
                                onSaveRules={handleSaveRules}
                                onDeleteSection={(target) =>
                                    setDeleteConfirm({ type: "section", target })
                                }
                            />
                        ))}
                    </div>
                )}
            </div>

            {/* Create / Edit Course Modal */}
            {courseModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
                    <form
                        onSubmit={handleCourseSubmit}
                        className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-2xl"
                    >
                        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-4">
                            <div>
                                <h2 className="text-lg font-bold text-slate-900">
                                    {editingCourseId ? "Edit Course" : "Create Course"}
                                </h2>
                                <p className="mt-0.5 text-xs text-slate-500">
                                    Configure course visibility across sections and cross-course project re-pick rules.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setCourseModalOpen(false)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                                        Course Code *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. MCA-301"
                                        value={courseForm.courseCode}
                                        onChange={(e) =>
                                            setCourseForm((prev) => ({
                                                ...prev,
                                                courseCode: e.target.value
                                            }))
                                        }
                                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#0A4FD8]"
                                    />
                                </div>

                                <div>
                                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                                        Course Title *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Minor Project I"
                                        value={courseForm.title}
                                        onChange={(e) =>
                                            setCourseForm((prev) => ({
                                                ...prev,
                                                title: e.target.value
                                            }))
                                        }
                                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#0A4FD8]"
                                    />
                                </div>

                                <div>
                                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                                        Academic Year / Batch
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="e.g. 2025-26"
                                        value={courseForm.academicYear}
                                        onChange={(e) =>
                                            setCourseForm((prev) => ({
                                                ...prev,
                                                academicYear: e.target.value
                                            }))
                                        }
                                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#0A4FD8]"
                                    />
                                </div>

                                <div>
                                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                                        Semester
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="e.g. 3"
                                        value={courseForm.semester}
                                        onChange={(e) =>
                                            setCourseForm((prev) => ({
                                                ...prev,
                                                semester: e.target.value
                                            }))
                                        }
                                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#0A4FD8]"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-slate-700">
                                    Description (Optional)
                                </label>
                                <textarea
                                    rows={2}
                                    placeholder="Short overview or scope for this course..."
                                    value={courseForm.description}
                                    onChange={(e) =>
                                        setCourseForm((prev) => ({
                                            ...prev,
                                            description: e.target.value
                                        }))
                                    }
                                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#0A4FD8]"
                                />
                            </div>

                            {/* Section Scope */}
                            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                                <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
                                    Section Assignment
                                </p>
                                <div className="flex flex-wrap gap-3">
                                    <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800">
                                        <input
                                            type="radio"
                                            name="section-scope"
                                            checked={courseForm.appliesToAllSections}
                                            onChange={() =>
                                                setCourseForm((prev) => ({
                                                    ...prev,
                                                    appliesToAllSections: true
                                                }))
                                            }
                                        />
                                        Assign to All Sections
                                    </label>
                                    <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800">
                                        <input
                                            type="radio"
                                            name="section-scope"
                                            checked={!courseForm.appliesToAllSections}
                                            onChange={() =>
                                                setCourseForm((prev) => ({
                                                    ...prev,
                                                    appliesToAllSections: false
                                                }))
                                            }
                                        />
                                        Select Specific Sections
                                    </label>
                                </div>

                                {!courseForm.appliesToAllSections && (
                                    <div className="mt-3 flex flex-wrap gap-2">
                                        {sections.length === 0 ? (
                                            <p className="text-xs text-amber-700">
                                                Create a section first to map specific sections.
                                            </p>
                                        ) : (
                                            sections.map((s) => {
                                                const checked = courseForm.sections.some(
                                                    (cs) => cs.toLowerCase() === s.section.toLowerCase()
                                                );
                                                return (
                                                    <label
                                                        key={s.section}
                                                        className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                                                            checked
                                                                ? "border-[#0A4FD8] bg-[#EDF3FF] text-[#1E3A8A]"
                                                                : "border-slate-200 bg-white text-slate-600"
                                                        }`}
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={() =>
                                                                toggleCourseSection(s.section)
                                                            }
                                                        />
                                                        Section {s.section}
                                                    </label>
                                                );
                                            })
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Cross-Course Project Rule */}
                            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                                <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
                                    Project Selection &amp; Re-Pick Policy
                                </p>
                                <div className="space-y-2">
                                    <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3 text-xs">
                                        <input
                                            type="radio"
                                            name="repick-policy"
                                            className="mt-0.5"
                                            checked={courseForm.allowCrossCourseRepick}
                                            onChange={() =>
                                                setCourseForm((prev) => ({
                                                    ...prev,
                                                    allowCrossCourseRepick: true
                                                }))
                                            }
                                        />
                                        <span>
                                            <strong className="block text-slate-900">
                                                Allow Re-Pick of Projects Chosen in Different Courses
                                            </strong>
                                            <span className="text-slate-500">
                                                Projects already selected in other courses remain available here (same student is still blocked from picking the same project twice).
                                            </span>
                                        </span>
                                    </label>

                                    <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3 text-xs">
                                        <input
                                            type="radio"
                                            name="repick-policy"
                                            className="mt-0.5"
                                            checked={!courseForm.allowCrossCourseRepick}
                                            onChange={() =>
                                                setCourseForm((prev) => ({
                                                    ...prev,
                                                    allowCrossCourseRepick: false
                                                }))
                                            }
                                        />
                                        <span>
                                            <strong className="block text-slate-900">
                                                Unique Unassigned Projects Only
                                            </strong>
                                            <span className="text-slate-500">
                                                Any project already selected or assigned in another course cannot be picked in this course.
                                            </span>
                                        </span>
                                    </label>
                                </div>
                            </div>

                            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                                <input
                                    type="checkbox"
                                    checked={courseForm.isActive}
                                    onChange={(e) =>
                                        setCourseForm((prev) => ({
                                            ...prev,
                                            isActive: e.target.checked
                                        }))
                                    }
                                />
                                Course is Active (visible for student selection and faculty tracking)
                            </label>
                        </div>

                        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 px-6 py-4">
                            <button
                                type="button"
                                onClick={() => setCourseModalOpen(false)}
                                disabled={saving}
                                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={saving}
                                className="inline-flex items-center gap-2 rounded-xl bg-[#0A4FD8] px-5 py-2 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60"
                            >
                                <CheckCircle2 size={15} />
                                {saving
                                    ? "Saving..."
                                    : editingCourseId
                                      ? "Update Course"
                                      : "Create Course"}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Delete Section / Course Confirmation Modal */}
            {deleteConfirm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
                    <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
                        <h3 className="text-lg font-bold text-slate-900">
                            Delete{" "}
                            {deleteConfirm.type === "section"
                                ? `Section "${deleteConfirm.target.section}"`
                                : `Course "${deleteConfirm.target.courseCode}"`}
                            ?
                        </h3>
                        <p className="mt-2 text-sm text-slate-600">
                            {deleteConfirm.type === "section"
                                ? "This will remove the section, any faculty assignments on it, and its section rules. Deletion is blocked if students or teams currently belong to the section."
                                : `Are you sure you want to delete "${deleteConfirm.target.title}"? Deletion is blocked if allocations or teams reference it (you can deactivate it instead).`}
                        </p>
                        <div className="mt-6 flex justify-end gap-2.5">
                            <button
                                type="button"
                                disabled={saving}
                                onClick={() => setDeleteConfirm(null)}
                                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={saving}
                                onClick={handleConfirmDelete}
                                className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                            >
                                {saving ? "Deleting..." : "Confirm Delete"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
