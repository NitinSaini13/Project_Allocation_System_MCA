import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Crown,
    Plus,
    RefreshCw,
    Search,
    UserMinus,
    UserPlus,
    UsersRound,
    X,
} from "lucide-react";
import api from "../../services/authService";
import { getDirectory, updateTeamFaculty } from "../../services/directoryService";
import { getSystemSettings } from "../../services/adminAnalyticsService";
import { getMyCourses } from "../../services/sectionService";

const fetchTeamsBundle = async () => {
    const [teamsRes, studentsRes, facultyRes, settingsRes, coursesRes] =
        await Promise.all([
            api.get("/users/teams"),
            getDirectory("STUDENT", { limit: 100 }),
            getDirectory("FACULTY", { limit: 100 }),
            getSystemSettings().catch(() => ({ settings: null })),
            getMyCourses().catch(() => ({ courses: [] })),
        ]);

    // Backend /admin/settings returns a singleton object; handle arrays defensively.
    const settings = settingsRes?.settings;
    const rawSize = Array.isArray(settings)
        ? settings.find((s) => s.setting_key === "max_team_size")?.setting_value
        : settings?.max_team_size;
    const parsedSize = Number(rawSize);

    return {
        teams: teamsRes.data?.teams || [],
        students: studentsRes.users || [],
        faculty: facultyRes.users || [],
        courses: coursesRes?.courses || [],
        maxTeamSize: Number.isFinite(parsedSize) && parsedSize > 0 ? parsedSize : null,
    };
};

export default function TeamManagement() {
    const [teams, setTeams] = useState([]);
    const [students, setStudents] = useState([]);
    const [faculty, setFaculty] = useState([]);
    const [courses, setCourses] = useState([]);
    const [maxTeamSize, setMaxTeamSize] = useState(4);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const [search, setSearch] = useState("");
    const [batchFilter, setBatchFilter] = useState("");
    const [courseFilter, setCourseFilter] = useState("");

    // Create Team Modal state
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [createForm, setCreateForm] = useState({
        teamName: "",
        teamCode: "",
        batch: "2025-27",
        courseId: "",
        leaderStudentId: "",
        assignedFacultyId: "",
        memberIds: [],
    });

    // Add Members Modal state
    const [addMembersTarget, setAddMembersTarget] = useState(null);
    const [selectedAdditionalIds, setSelectedAdditionalIds] = useState([]);

    const reloadData = useCallback(async () => {
        setError("");
        try {
            const bundle = await fetchTeamsBundle();
            setTeams(bundle.teams);
            setStudents(bundle.students);
            setFaculty(bundle.faculty);
            setCourses(bundle.courses);
            if (bundle.maxTeamSize) {
                setMaxTeamSize(bundle.maxTeamSize);
            }
        } catch (err) {
            setError(err.response?.data?.message || "Unable to load teams data.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        let active = true;
        fetchTeamsBundle()
            .then((bundle) => {
                if (!active) return;
                setTeams(bundle.teams);
                setStudents(bundle.students);
                setFaculty(bundle.faculty);
                setCourses(bundle.courses);
                if (bundle.maxTeamSize) {
                    setMaxTeamSize(bundle.maxTeamSize);
                }
            })
            .catch((err) => {
                if (!active) return;
                setError(err.response?.data?.message || "Unable to load teams data.");
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, []);

    const assignedStudentIds = useMemo(() => {
        const set = new Set();
        const scopedTeams = courseFilter
            ? teams.filter((t) => String(t.courseId || "") === String(courseFilter))
            : teams;
        for (const team of scopedTeams) {
            set.add(Number(team.leaderStudentId));
            for (const m of team.members || []) {
                set.add(Number(m.studentId));
            }
        }
        return set;
    }, [teams, courseFilter]);

    const getAssignedIdsForCourse = useCallback(
        (targetCourseId) => {
            const scopeNum = Number(targetCourseId || 0);
            const set = new Set();
            for (const team of teams) {
                if (Number(team.courseId || 0) !== scopeNum) continue;
                set.add(Number(team.leaderStudentId));
                for (const m of team.members || []) {
                    set.add(Number(m.studentId));
                }
            }
            return set;
        },
        [teams]
    );

    const availableBatches = useMemo(() => {
        const set = new Set();
        teams.forEach((t) => t.batch && set.add(t.batch));
        students.forEach((s) => s.batch && set.add(s.batch));
        if (set.size === 0) set.add("2025-27");
        return Array.from(set).sort().reverse();
    }, [teams, students]);

    const filteredTeams = useMemo(() => {
        const q = search.trim().toLowerCase();
        return teams.filter((team) => {
            if (batchFilter && team.batch !== batchFilter) return false;
            if (
                courseFilter &&
                String(team.courseId || "") !== String(courseFilter)
            ) {
                return false;
            }
            if (!q) return true;
            return (
                (team.teamName || "").toLowerCase().includes(q) ||
                (team.teamCode || "").toLowerCase().includes(q) ||
                (team.leaderName || "").toLowerCase().includes(q) ||
                (team.facultyName || "").toLowerCase().includes(q) ||
                (team.courseCode || "").toLowerCase().includes(q)
            );
        });
    }, [teams, search, batchFilter, courseFilter]);

    const unassignedForCreate = useMemo(() => {
        const assignedInCourse = getAssignedIdsForCourse(createForm.courseId);
        return students.filter(
            (s) =>
                !assignedInCourse.has(Number(s.id)) &&
                (!createForm.batch || s.batch === createForm.batch)
        );
    }, [students, getAssignedIdsForCourse, createForm.courseId, createForm.batch]);

    const unassignedForAddModal = useMemo(() => {
        if (!addMembersTarget) return [];
        const assignedInCourse = getAssignedIdsForCourse(
            addMembersTarget.courseId
        );
        return students.filter(
            (s) =>
                !assignedInCourse.has(Number(s.id)) &&
                (!addMembersTarget.batch || s.batch === addMembersTarget.batch)
        );
    }, [students, getAssignedIdsForCourse, addMembersTarget]);

    const openCreateModal = () => {
        const nextNum = teams.length + 1;
        setCreateForm({
            teamName: "",
            teamCode: `MCA-T${String(nextNum).padStart(2, "0")}`,
            batch: availableBatches[0] || "2025-27",
            courseId: courseFilter || (courses[0]?.id ? String(courses[0].id) : ""),
            leaderStudentId: "",
            assignedFacultyId: "",
            memberIds: [],
        });
        setShowCreateModal(true);
    };

    const toggleCreateMember = (studentId) => {
        const idNum = Number(studentId);
        setCreateForm((prev) => {
            const exists = prev.memberIds.includes(idNum);
            if (exists) {
                return { ...prev, memberIds: prev.memberIds.filter((id) => id !== idNum) };
            }
            if (1 + prev.memberIds.length >= maxTeamSize) {
                return prev;
            }
            return { ...prev, memberIds: [...prev.memberIds, idNum] };
        });
    };

    const handleCreateTeam = async (e) => {
        e.preventDefault();
        setError("");
        setNotice("");

        if (!createForm.leaderStudentId) {
            setError("Select a student to serve as the team leader.");
            return;
        }

        try {
            setSaving(true);
            await api.post("/users/teams", {
                teamName: createForm.teamName.trim(),
                teamCode: createForm.teamCode.trim(),
                batch: createForm.batch.trim(),
                courseId: createForm.courseId ? Number(createForm.courseId) : null,
                leaderStudentId: Number(createForm.leaderStudentId),
                memberIds: createForm.memberIds.filter(
                    (id) => id !== Number(createForm.leaderStudentId)
                ),
                assignedFacultyId: createForm.assignedFacultyId
                    ? Number(createForm.assignedFacultyId)
                    : null,
            });
            setShowCreateModal(false);
            setNotice(`Team "${createForm.teamName.trim()}" created successfully.`);
            await reloadData();
        } catch (err) {
            setError(err.response?.data?.message || "Unable to create team.");
        } finally {
            setSaving(false);
        }
    };

    const openAddMembersModal = (team) => {
        setAddMembersTarget(team);
        setSelectedAdditionalIds([]);
    };

    const toggleAdditionalMember = (studentId) => {
        if (!addMembersTarget) return;
        const idNum = Number(studentId);
        const effectiveCap = Number(addMembersTarget.effectiveMaxSize || maxTeamSize);
        const remainingSlots = Math.max(
            0,
            effectiveCap - Number(addMembersTarget.memberCount || 0)
        );
        setSelectedAdditionalIds((prev) => {
            if (prev.includes(idNum)) return prev.filter((id) => id !== idNum);
            if (prev.length >= remainingSlots) return prev;
            return [...prev, idNum];
        });
    };

    const handleAddMembersSubmit = async (e) => {
        e.preventDefault();
        if (!addMembersTarget || selectedAdditionalIds.length === 0) return;

        try {
            setSaving(true);
            setError("");
            setNotice("");
            await api.post(`/users/teams/${addMembersTarget.id}/members`, {
                memberIds: selectedAdditionalIds,
            });
            setAddMembersTarget(null);
            setNotice("Team members added successfully.");
            await reloadData();
        } catch (err) {
            setError(err.response?.data?.message || "Unable to add team members.");
        } finally {
            setSaving(false);
        }
    };

    const handleRemoveMember = async (team, member) => {
        if (Number(member.studentId) === Number(team.leaderStudentId)) {
            setError("Cannot remove the team leader directly.");
            return;
        }
        if (
            !window.confirm(
                `Remove ${member.name} from team ${team.teamName} (${team.teamCode})?`
            )
        ) {
            return;
        }
        try {
            setError("");
            setNotice("");
            await api.delete(`/users/teams/${team.id}/members/${member.studentId}`);
            setNotice(`${member.name} removed from ${team.teamCode}.`);
            await reloadData();
        } catch (err) {
            setError(err.response?.data?.message || "Unable to remove team member.");
        }
    };

    const handleTeamFacultyChange = async (team, nextFacultyId) => {
        try {
            setSaving(true);
            setError("");
            setNotice("");
            const res = await updateTeamFaculty(
                team.id,
                nextFacultyId ? Number(nextFacultyId) : null
            );
            setNotice(res.message || "Team faculty mentor updated.");
            await reloadData();
        } catch (err) {
            setError(err.response?.data?.message || "Unable to update team faculty mentor.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-3">
                        <h1 className="text-2xl font-bold text-[#0B1B5A]">
                            Team Management
                        </h1>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-[#EDF3FF] px-3 py-0.5 text-xs font-semibold text-[#23418F]">
                            Max Team Size: {maxTeamSize} · 1 Team / Student / Course
                        </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-500">
                        Form student project teams, designate team leaders, and assign faculty mentors.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={openCreateModal}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#0A4FD8] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:brightness-110"
                >
                    <Plus size={16} />
                    Create Team
                </button>
            </div>

            {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {notice && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                    {notice}
                </div>
            )}

            {/* KPI Strip */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <p className="text-xs font-semibold uppercase text-slate-500">
                        Total Teams
                    </p>
                    <p className="mt-2 text-3xl font-bold text-slate-900">
                        {teams.length}
                    </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <p className="text-xs font-semibold uppercase text-slate-500">
                        Assigned to Teams
                    </p>
                    <p className="mt-2 text-3xl font-bold text-[#23418F]">
                        {assignedStudentIds.size}
                    </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <p className="text-xs font-semibold uppercase text-slate-500">
                        Unassigned Students
                    </p>
                    <p className="mt-2 text-3xl font-bold text-amber-600">
                        {Math.max(0, students.length - assignedStudentIds.size)}
                    </p>
                </div>
            </div>

            {/* Filter & Teams Table */}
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
                            placeholder="Search team code, name, leader, or mentor..."
                            className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-[#0A4FD8]"
                        />
                    </div>

                    <select
                        value={batchFilter}
                        onChange={(e) => setBatchFilter(e.target.value)}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-[#0A4FD8]"
                    >
                        <option value="">All Batches</option>
                        {availableBatches.map((b) => (
                            <option key={b} value={b}>
                                Batch {b}
                            </option>
                        ))}
                    </select>

                    {courses.length > 0 && (
                        <select
                            aria-label="Filter teams by course"
                            value={courseFilter}
                            onChange={(e) => setCourseFilter(e.target.value)}
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-[#0A4FD8]"
                        >
                            <option value="">All Courses</option>
                            {courses.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.courseCode} — {c.title}
                                </option>
                            ))}
                        </select>
                    )}

                    <button
                        type="button"
                        onClick={reloadData}
                        className="rounded-xl border border-slate-200 p-2.5 text-slate-600 hover:bg-slate-50"
                        title="Refresh"
                    >
                        <RefreshCw size={16} />
                    </button>
                </div>

                {loading ? (
                    <div className="p-10 text-center text-sm text-slate-500">
                        Loading teams...
                    </div>
                ) : filteredTeams.length === 0 ? (
                    <div className="p-12 text-center">
                        <UsersRound size={28} className="mx-auto text-slate-300" />
                        <p className="mt-2 text-sm font-medium text-slate-600">
                            No project teams found.
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                            Create a new team to group students for MCA project supervision.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                                <tr>
                                    <th className="px-4 py-3 font-semibold">Team</th>
                                    <th className="px-4 py-3 font-semibold">Batch</th>
                                    <th className="px-4 py-3 font-semibold">Faculty Mentor</th>
                                    <th className="px-4 py-3 font-semibold">Members</th>
                                    <th className="px-4 py-3 text-right font-semibold">
                                        Actions
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredTeams.map((team) => {
                                    const teamCap = Number(team.effectiveMaxSize || maxTeamSize);
                                    const canAddMore =
                                        Number(team.memberCount || 0) < teamCap;
                                    return (
                                        <tr key={team.id} className="align-top hover:bg-slate-50/70">
                                            <td className="px-4 py-3.5">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span className="inline-block rounded-md bg-[#EDF3FF] px-2 py-0.5 font-mono text-xs font-semibold text-[#23418F]">
                                                        {team.teamCode}
                                                    </span>
                                                    {team.courseCode && (
                                                        <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                                            {team.courseCode}
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="mt-1 font-semibold text-slate-900">
                                                    {team.teamName}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3.5 text-xs font-medium text-slate-600">
                                                {team.batch}
                                            </td>
                                            <td className="px-4 py-3.5 text-xs text-slate-700">
                                                <select
                                                    value={team.assignedFacultyId || ""}
                                                    disabled={saving}
                                                    onChange={(e) =>
                                                        handleTeamFacultyChange(team, e.target.value)
                                                    }
                                                    aria-label={`Faculty mentor for ${team.teamCode}`}
                                                    className={`w-full min-w-[180px] rounded-lg border px-2.5 py-1.5 text-xs font-medium outline-none focus:border-[#0A4FD8] disabled:opacity-60 ${
                                                        team.assignedFacultyId
                                                            ? "border-slate-200 bg-white text-slate-700"
                                                            : "border-amber-200 bg-amber-50 text-amber-800"
                                                    }`}
                                                >
                                                    <option value="">No faculty assigned</option>
                                                    {faculty.map((f) => (
                                                        <option key={f.id} value={f.id}>
                                                            {f.name}
                                                        </option>
                                                    ))}
                                                </select>
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <p className="mb-1.5 text-xs font-semibold text-slate-500">
                                                    {team.memberCount} / {teamCap} Members
                                                    {team.maxMembersOverride ? (
                                                        <span className="ml-1.5 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                                                            Custom Limit
                                                        </span>
                                                    ) : null}
                                                </p>
                                                <div className="flex flex-wrap gap-1.5">
                                                    {(team.members || []).map((member) => {
                                                        const isLeader =
                                                            Number(member.studentId) ===
                                                            Number(team.leaderStudentId);
                                                        return (
                                                            <span
                                                                key={member.studentId}
                                                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                                                                    isLeader
                                                                        ? "border-amber-200 bg-amber-50 text-amber-800"
                                                                        : "border-slate-200 bg-slate-50 text-slate-700"
                                                                }`}
                                                            >
                                                                {isLeader && (
                                                                    <Crown
                                                                        size={11}
                                                                        className="text-amber-600"
                                                                    />
                                                                )}
                                                                <span>{member.name}</span>
                                                                {!isLeader && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            handleRemoveMember(
                                                                                team,
                                                                                member
                                                                            )
                                                                        }
                                                                        title="Remove member"
                                                                        className="ml-0.5 text-slate-400 hover:text-red-600"
                                                                    >
                                                                        <UserMinus size={11} />
                                                                    </button>
                                                                )}
                                                            </span>
                                                        );
                                                    })}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3.5 text-right">
                                                <button
                                                    type="button"
                                                    disabled={!canAddMore}
                                                    onClick={() => openAddMembersModal(team)}
                                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#23418F] hover:bg-[#EDF3FF] disabled:cursor-not-allowed disabled:opacity-45"
                                                >
                                                    <UserPlus size={13} />
                                                    Add Members
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Create Team Modal */}
            {showCreateModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
                    <form
                        onSubmit={handleCreateTeam}
                        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
                    >
                        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                            <div>
                                <h2 className="text-lg font-bold text-slate-900">
                                    Create Student Team
                                </h2>
                                <p className="mt-0.5 text-xs text-slate-500">
                                    All members must belong to the same batch and not belong to another team in the same course (Max {maxTeamSize} members).
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowCreateModal(false)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="mt-4 space-y-4">
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                <div className="sm:col-span-2">
                                    <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                                        Team Name *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={createForm.teamName}
                                        onChange={(e) =>
                                            setCreateForm((p) => ({
                                                ...p,
                                                teamName: e.target.value,
                                            }))
                                        }
                                        placeholder="e.g. Cloud Innovators"
                                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#0A4FD8]"
                                    />
                                </div>

                                <div>
                                    <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                                        Team Code *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={createForm.teamCode}
                                        onChange={(e) =>
                                            setCreateForm((p) => ({
                                                ...p,
                                                teamCode: e.target.value,
                                            }))
                                        }
                                        placeholder="MCA-T03"
                                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm uppercase outline-none focus:border-[#0A4FD8]"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                {courses.length > 0 && (
                                    <div className="sm:col-span-2">
                                        <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                                            Course
                                        </label>
                                        <select
                                            value={createForm.courseId}
                                            onChange={(e) =>
                                                setCreateForm((p) => ({
                                                    ...p,
                                                    courseId: e.target.value,
                                                    leaderStudentId: "",
                                                    memberIds: [],
                                                }))
                                            }
                                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#0A4FD8]"
                                        >
                                            <option value="">General (No specific course)</option>
                                            {courses.map((c) => (
                                                <option key={c.id} value={c.id}>
                                                    {c.courseCode} — {c.title}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                <div>
                                    <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                                        Batch *
                                    </label>
                                    <select
                                        required
                                        value={createForm.batch}
                                        onChange={(e) =>
                                            setCreateForm((p) => ({
                                                ...p,
                                                batch: e.target.value,
                                                leaderStudentId: "",
                                                memberIds: [],
                                            }))
                                        }
                                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#0A4FD8]"
                                    >
                                        {availableBatches.map((b) => (
                                            <option key={b} value={b}>
                                                {b}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                                        Faculty Mentor (Optional)
                                    </label>
                                    <select
                                        value={createForm.assignedFacultyId}
                                        onChange={(e) =>
                                            setCreateForm((p) => ({
                                                ...p,
                                                assignedFacultyId: e.target.value,
                                            }))
                                        }
                                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#0A4FD8]"
                                    >
                                        <option value="">-- Optional Faculty Mentor --</option>
                                        {faculty.map((f) => (
                                            <option key={f.id} value={f.id}>
                                                {f.name} ({f.designation || "Faculty"})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                                    Team Leader ({unassignedForCreate.length} available in {createForm.batch}) *
                                </label>
                                <select
                                    required
                                    value={createForm.leaderStudentId}
                                    onChange={(e) => {
                                        const leaderId = e.target.value;
                                        setCreateForm((p) => ({
                                            ...p,
                                            leaderStudentId: leaderId,
                                            memberIds: p.memberIds.filter(
                                                (id) => id !== Number(leaderId)
                                            ),
                                        }));
                                    }}
                                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#0A4FD8]"
                                >
                                    <option value="">-- Select Team Leader --</option>
                                    {unassignedForCreate.map((s) => (
                                        <option key={s.id} value={s.id}>
                                            {s.name} ({s.collegeId || s.email})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <p className="mb-1.5 text-xs font-semibold uppercase text-slate-600">
                                    Additional Team Members ({createForm.memberIds.length} selected · max {Math.max(0, maxTeamSize - 1)})
                                </p>
                                {unassignedForCreate.filter(
                                    (s) => String(s.id) !== String(createForm.leaderStudentId)
                                ).length === 0 ? (
                                    <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
                                        No other unassigned students available in batch {createForm.batch}.
                                    </p>
                                ) : (
                                    <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 p-2.5">
                                        {unassignedForCreate
                                            .filter(
                                                (s) =>
                                                    String(s.id) !==
                                                    String(createForm.leaderStudentId)
                                            )
                                            .map((student) => {
                                                const checked = createForm.memberIds.includes(
                                                    Number(student.id)
                                                );
                                                const disabled =
                                                    !checked &&
                                                    1 + createForm.memberIds.length >= maxTeamSize;
                                                return (
                                                    <label
                                                        key={student.id}
                                                        className={`flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-xs ${
                                                            checked
                                                                ? "bg-[#EDF3FF] text-[#23418F]"
                                                                : "hover:bg-slate-50 text-slate-700"
                                                        } ${disabled ? "opacity-50" : ""}`}
                                                    >
                                                        <span className="flex items-center gap-2">
                                                            <input
                                                                type="checkbox"
                                                                checked={checked}
                                                                disabled={disabled}
                                                                onChange={() =>
                                                                    toggleCreateMember(student.id)
                                                                }
                                                            />
                                                            <span className="font-semibold">
                                                                {student.name}
                                                            </span>
                                                        </span>
                                                        <span className="text-slate-400">
                                                            {student.collegeId}
                                                        </span>
                                                    </label>
                                                );
                                            })}
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="mt-6 flex justify-end gap-2.5">
                            <button
                                type="button"
                                onClick={() => setShowCreateModal(false)}
                                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={saving}
                                className="rounded-xl bg-[#0A4FD8] px-4 py-2 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50"
                            >
                                {saving ? "Creating..." : "Create Team"}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Add Members Modal */}
            {addMembersTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
                    <form
                        onSubmit={handleAddMembersSubmit}
                        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
                    >
                        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                            <div>
                                <h2 className="text-lg font-bold text-slate-900">
                                    Add Members to {addMembersTarget.teamCode}
                                </h2>
                                <p className="mt-0.5 text-xs text-slate-500">
                                    {addMembersTarget.teamName} · Batch {addMembersTarget.batch} ·{" "}
                                    {Math.max(
                                        0,
                                        Number(addMembersTarget.effectiveMaxSize ?? maxTeamSize) -
                                            Number(addMembersTarget.memberCount || 0)
                                    )}{" "}
                                    slot(s) left
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setAddMembersTarget(null)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="mt-4">
                            {unassignedForAddModal.length === 0 ? (
                                <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
                                    No unassigned students found in batch {addMembersTarget.batch}.
                                </p>
                            ) : (
                                <div className="max-h-56 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 p-2.5">
                                    {unassignedForAddModal.map((student) => {
                                        const checked = selectedAdditionalIds.includes(
                                            Number(student.id)
                                        );
                                        const remainingSlots = Math.max(
                                            0,
                                            Number(addMembersTarget.effectiveMaxSize ?? maxTeamSize) -
                                                Number(addMembersTarget.memberCount || 0)
                                        );
                                        const disabled =
                                            !checked &&
                                            selectedAdditionalIds.length >= remainingSlots;
                                        return (
                                            <label
                                                key={student.id}
                                                className={`flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-xs ${
                                                    checked
                                                        ? "bg-[#EDF3FF] text-[#23418F]"
                                                        : "hover:bg-slate-50 text-slate-700"
                                                } ${disabled ? "opacity-50" : ""}`}
                                            >
                                                <span className="flex items-center gap-2">
                                                    <input
                                                        type="checkbox"
                                                        checked={checked}
                                                        disabled={disabled}
                                                        onChange={() =>
                                                            toggleAdditionalMember(student.id)
                                                        }
                                                    />
                                                    <span className="font-semibold">
                                                        {student.name}
                                                    </span>
                                                </span>
                                                <span className="text-slate-400">
                                                    {student.collegeId}
                                                </span>
                                            </label>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        <div className="mt-6 flex justify-end gap-2.5">
                            <button
                                type="button"
                                onClick={() => setAddMembersTarget(null)}
                                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={saving || selectedAdditionalIds.length === 0}
                                className="rounded-xl bg-[#0A4FD8] px-4 py-2 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50"
                            >
                                {saving
                                    ? "Adding..."
                                    : `Add Selected (${selectedAdditionalIds.length})`}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}
