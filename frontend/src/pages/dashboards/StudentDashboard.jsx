import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    AlertTriangle,
    ArrowRight,
    Bell,
    Building2,
    Calendar,
    CheckCheck,
    CheckCircle2,
    CircleDot,
    Clock,
    Compass,
    Crown,
    FolderOpen,
    Lightbulb,
    Mail,
    MapPin,
    Phone,
    UserRound,
    Users,
    X,
} from "lucide-react";
import AllocationStatusBadge from "../../components/allocations/AllocationStatusBadge";
import CircularProgress from "../../components/allocations/CircularProgress";
import Toast from "../../components/project-ideas/Toast";
import StudentIdeaSection from "../../components/student-dashboard/StudentIdeaSection";
import StudentTeamSection from "../../components/student-dashboard/StudentTeamSection";
import { getMyProject } from "../../services/allocationService";
import { getMyProfile } from "../../services/directoryService";
import {
    getMyNotifications,
    markAllNotificationsAsRead,
    markNotificationAsRead,
} from "../../services/notificationService";
import { getStudentIdeas } from "../../services/studentIdeaService";
import { emitNotificationsUpdated, getMyTeamState } from "../../services/studentTeamService";

const VIEW_TABS = [
    { id: "ALL", label: "All Overview" },
    { id: "PROJECT", label: "Selected Project" },
    { id: "TEAM", label: "Team & Invitations" },
    { id: "IDEAS", label: "Submit Project Idea" },
    { id: "NOTIFICATIONS", label: "Notifications" },
];

const formatRelativeTime = (dateInput) => {
    if (!dateInput) return "";
    const parsed = new Date(dateInput);
    if (Number.isNaN(parsed.getTime())) return "";
    const mins = Math.floor((Date.now() - parsed.getTime()) / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
};

function StudentDashboard() {
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [activeSection, setActiveSection] = useState("ALL");

    const [profile, setProfile] = useState(null);
    const [allocation, setAllocation] = useState(null);
    const [teamState, setTeamState] = useState(null);
    const [ideas, setIdeas] = useState([]);
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);

    const [showFacultyModal, setShowFacultyModal] = useState(false);
    const [toast, setToast] = useState(null);

    const showToast = useCallback((message, type = "success") => {
        setToast({ message, type });
    }, []);

    const loadAllDashboardData = useCallback(async () => {
        try {
            const [profileRes, projectRes, teamRes, ideasRes, notifRes] = await Promise.all([
                getMyProfile(),
                getMyProject(),
                getMyTeamState(),
                getStudentIdeas(),
                getMyNotifications({ limit: 12 }),
            ]);

            setProfile(profileRes.profile || null);
            setAllocation(projectRes.allocation || null);
            setTeamState(teamRes || null);
            setIdeas(ideasRes.ideas || []);
            setNotifications(notifRes.notifications || []);
            setUnreadCount(Number(notifRes.unreadCount || 0));
            setError("");
        } catch (err) {
            setError(
                err.response?.data?.message || "Unable to load your student dashboard."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        let cancelled = false;

        const initDashboard = async () => {
            try {
                const [profileRes, projectRes, teamRes, ideasRes, notifRes] = await Promise.all([
                    getMyProfile(),
                    getMyProject(),
                    getMyTeamState(),
                    getStudentIdeas(),
                    getMyNotifications({ limit: 12 }),
                ]);
                if (cancelled) return;
                setProfile(profileRes.profile || null);
                setAllocation(projectRes.allocation || null);
                setTeamState(teamRes || null);
                setIdeas(ideasRes.ideas || []);
                setNotifications(notifRes.notifications || []);
                setUnreadCount(Number(notifRes.unreadCount || 0));
                setError("");
            } catch (err) {
                if (!cancelled) {
                    setError(
                        err.response?.data?.message ||
                            "Unable to load your student dashboard."
                    );
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        initDashboard();
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        const handleRefreshNotifs = () => {
            getMyNotifications({ limit: 12 })
                .then((res) => {
                    setNotifications(res.notifications || []);
                    setUnreadCount(Number(res.unreadCount || 0));
                })
                .catch(() => {});
        };

        window.addEventListener("projecthub:notifications-updated", handleRefreshNotifs);
        return () =>
            window.removeEventListener("projecthub:notifications-updated", handleRefreshNotifs);
    }, []);

    const handleTeamStateChange = async (nextState) => {
        if (nextState) {
            setTeamState(nextState);
        }
        // Re-sync project allocation & profile because joining/forming a team or leader actions update allocation and faculty info
        await loadAllDashboardData();
    };

    const handleMarkRead = async (notif) => {
        if (notif.is_read) return;
        try {
            await markNotificationAsRead(notif.id);
            setNotifications((prev) =>
                prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n))
            );
            setUnreadCount((prev) => Math.max(0, prev - 1));
            emitNotificationsUpdated();
        } catch {
            // non-fatal UI update
        }
    };

    const handleMarkAllRead = async () => {
        try {
            await markAllNotificationsAsRead();
            setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
            setUnreadCount(0);
            emitNotificationsUpdated();
            showToast("All notifications marked as read.");
        } catch (err) {
            showToast(
                err.response?.data?.message || "Unable to update notifications.",
                "error"
            );
        }
    };

    if (loading) {
        return (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
                Loading your student dashboard, team workspace, and project tracker...
            </div>
        );
    }

    if (error) {
        return (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
                {error}
            </div>
        );
    }

    const team = teamState?.team || null;
    const teamRole = teamState?.role || null;
    const maxTeamSize = Number(teamState?.settings?.maxTeamSize || 4);
    const pendingReceivedInvites = (teamState?.receivedInvitations || []).filter(
        (inv) => inv.status === "PENDING"
    );
    const isTeamMemberNonLeader = Boolean(team && teamRole !== "LEADER");

    const milestones = allocation?.milestones || [];
    const nextMilestone =
        milestones.find((m) => m.status === "CURRENT") ||
        milestones.find((m) => m.status === "UPCOMING") ||
        milestones[milestones.length - 1];

    const facultyInitials = (allocation?.facultyName || "F")
        .split(" ")
        .filter((part) => !part.endsWith("."))
        .map((word) => word[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();

    const showProjectBlock = activeSection === "ALL" || activeSection === "PROJECT";
    const showTeamBlock = activeSection === "ALL" || activeSection === "TEAM";
    const showIdeasBlock = activeSection === "ALL" || activeSection === "IDEAS";
    const showNotifBlock = activeSection === "ALL" || activeSection === "NOTIFICATIONS";

    return (
        <div className="space-y-6">
            {/* Page Heading + Navigation Filter */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-[#0B1B5A]">
                        Student Dashboard
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        {profile?.name || "Student"} · {profile?.collegeId || "KIET"} ·{" "}
                        {profile?.course || "MCA"} {profile?.batch ? `(${profile.batch})` : ""}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {VIEW_TABS.map((tab) => {
                        const isActive = activeSection === tab.id;
                        const badgeCount =
                            tab.id === "TEAM" && pendingReceivedInvites.length > 0
                                ? pendingReceivedInvites.length
                                : tab.id === "NOTIFICATIONS" && unreadCount > 0
                                  ? unreadCount
                                  : null;

                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveSection(tab.id)}
                                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                                    isActive
                                        ? "border-[#1E3A8A] bg-[#1E3A8A] text-white shadow-xs"
                                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-[#1E3A8A]"
                                }`}
                            >
                                <span>{tab.label}</span>
                                {badgeCount !== null && (
                                    <span
                                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                                            isActive
                                                ? "bg-white/20 text-white"
                                                : "bg-red-50 text-red-600"
                                        }`}
                                    >
                                        {badgeCount}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* 4 Dynamic Overview Summary Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {/* 1. Student Profile Info */}
                <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                    <div>
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                Student Profile
                            </span>
                            <UserRound size={16} className="text-[#1E3A8A]" />
                        </div>
                        <p className="mt-2 truncate text-base font-bold text-slate-900">
                            {profile?.name || "Student"}
                        </p>
                        <p className="mt-0.5 truncate text-xs font-mono text-slate-500">
                            {profile?.collegeId} · {profile?.semester || "MCA"}
                        </p>
                        <p className="mt-1 truncate text-xs text-slate-500">{profile?.email}</p>
                    </div>
                    <div className="mt-3 border-t border-slate-100 pt-2.5">
                        <Link
                            to="/student/profile"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:underline"
                        >
                            View Full Profile
                            <ArrowRight size={13} />
                        </Link>
                    </div>
                </div>

                {/* 2. Team Summary */}
                <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                    <div>
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                Team Status
                            </span>
                            <Users size={16} className="text-[#1E3A8A]" />
                        </div>
                        {team ? (
                            <>
                                <p className="mt-2 truncate text-base font-bold text-slate-900">
                                    {team.teamName}
                                </p>
                                <p className="mt-0.5 text-xs text-slate-600">
                                    Leader: <strong>{team.leaderName}</strong>
                                </p>
                                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                    <span className="inline-flex items-center gap-1 rounded-full bg-[#EDF3FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#1E3A8A]">
                                        {teamRole === "LEADER" && <Crown size={11} />}
                                        {teamRole === "LEADER" ? "Team Leader" : "Team Member"}
                                    </span>
                                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                                        {team.memberCount}/{maxTeamSize} Members
                                    </span>
                                </div>
                            </>
                        ) : (
                            <>
                                <p className="mt-2 text-base font-bold text-slate-900">
                                    No Active Team
                                </p>
                                <p className="mt-1 text-xs text-slate-500">
                                    Create a team (up to {maxTeamSize} members) or accept a pending invitation.
                                </p>
                            </>
                        )}
                    </div>
                    <div className="mt-3 border-t border-slate-100 pt-2.5">
                        <button
                            type="button"
                            onClick={() => setActiveSection("TEAM")}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:underline"
                        >
                            {team ? "Manage Team" : "Create or Join Team"}
                            <ArrowRight size={13} />
                        </button>
                    </div>
                </div>

                {/* 3. Selected Project & Allocation Status */}
                <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                    <div>
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                Selected Project
                            </span>
                            <FolderOpen size={16} className="text-[#1E3A8A]" />
                        </div>
                        {allocation ? (
                            <>
                                <p className="mt-2 line-clamp-1 text-base font-bold text-slate-900" title={allocation.projectTitle}>
                                    {allocation.projectTitle}
                                </p>
                                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                    <AllocationStatusBadge value={allocation.status} />
                                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                        {allocation.projectCode}
                                    </span>
                                </div>
                            </>
                        ) : (
                            <>
                                <p className="mt-2 text-base font-bold text-slate-900">
                                    Not Selected Yet
                                </p>
                                <p className="mt-1 text-xs text-slate-500">
                                    {isTeamMemberNonLeader
                                        ? `Team Leader (${team?.leaderName}) selects the team project.`
                                        : "Browse approved ideas to select a project."}
                                </p>
                            </>
                        )}
                    </div>
                    <div className="mt-3 border-t border-slate-100 pt-2.5">
                        {allocation ? (
                            <button
                                type="button"
                                onClick={() => setActiveSection("PROJECT")}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:underline"
                            >
                                View Project &amp; Milestones
                                <ArrowRight size={13} />
                            </button>
                        ) : isTeamMemberNonLeader ? (
                            <span className="text-xs font-medium text-slate-400">
                                Leader-only selection
                            </span>
                        ) : (
                            <Link
                                to="/student/projects"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:underline"
                            >
                                Browse &amp; Select Project
                                <ArrowRight size={13} />
                            </Link>
                        )}
                    </div>
                </div>

                {/* 4. Invitations & Idea Submissions */}
                <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                    <div>
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                Invites &amp; Ideas
                            </span>
                            <Lightbulb size={16} className="text-[#1E3A8A]" />
                        </div>
                        <div className="mt-2 space-y-1.5 text-xs">
                            <div className="flex items-center justify-between">
                                <span className="text-slate-600">Pending Invitations</span>
                                <span
                                    className={`rounded-full px-2 py-0.5 font-bold ${
                                        pendingReceivedInvites.length > 0
                                            ? "bg-amber-50 text-amber-700"
                                            : "bg-slate-100 text-slate-600"
                                    }`}
                                >
                                    {pendingReceivedInvites.length}
                                </span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-slate-600">Idea Submission Status</span>
                                <span
                                    className={`rounded-full px-2 py-0.5 font-bold ${
                                        ideas.length > 0
                                            ? "bg-emerald-50 text-emerald-700"
                                            : "bg-slate-100 text-slate-600"
                                    }`}
                                >
                                    {ideas.length > 0 ? `Submitted (${ideas.length})` : "Not Submitted"}
                                </span>
                            </div>
                        </div>
                    </div>
                    <div className="mt-3 border-t border-slate-100 pt-2.5">
                        <button
                            type="button"
                            onClick={() => setActiveSection("IDEAS")}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:underline"
                        >
                            Submit or Update Idea
                            <ArrowRight size={13} />
                        </button>
                    </div>
                </div>
            </div>

            {/* Section 1: Team Invitations & Team Management (prominent when pending invites exist or on TEAM/ALL view) */}
            {showTeamBlock && (
                <StudentTeamSection
                    teamState={teamState}
                    onStateChange={handleTeamStateChange}
                    onToast={showToast}
                />
            )}

            {/* Section 2: Active Project & Milestone Tracker (or Role-Aware Guidance Card) */}
            {showProjectBlock && (
                <>
                    {!allocation ? (
                        <section className="rounded-2xl border border-slate-200 bg-white p-7 shadow-xs">
                            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                                <div className="flex items-start gap-4">
                                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EDF3FF] text-[#23418F]">
                                        <Compass size={24} />
                                    </div>
                                    <div>
                                        <h2 className="text-lg font-bold text-[#0B1B5A]">
                                            No Active Project Allocated Yet
                                        </h2>
                                        <p className="mt-1 max-w-2xl text-sm text-slate-500">
                                            {isTeamMemberNonLeader
                                                ? `You are a member of "${team.teamName}". Only your Team Leader (${team.leaderName}) can browse and select a project. Once selected, it will automatically appear here for all team members.`
                                                : team
                                                  ? `As Team Leader of "${team.teamName}" (${team.memberCount}/${maxTeamSize} members), selecting an approved project automatically assigns it to every accepted team member.`
                                                  : "Form a team above or browse the approved project marketplace to select your project and unlock your 5-stage milestone tracker."}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex shrink-0 flex-wrap gap-2.5">
                                    {isTeamMemberNonLeader ? (
                                        <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-600">
                                            Team Leader Selects Project
                                        </span>
                                    ) : (
                                        <Link
                                            to="/student/projects"
                                            className="inline-flex items-center gap-2 rounded-xl bg-[#0A4FD8] px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:brightness-110"
                                        >
                                            Browse Approved Projects
                                            <ArrowRight size={15} />
                                        </Link>
                                    )}
                                </div>
                            </div>
                        </section>
                    ) : (
                        <div className="space-y-6">
                            {/* Hero Progress Card + Right Metadata Card */}
                            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B1B5A] via-[#1C3C94] to-[#0A4FD8] p-6 text-white shadow-md lg:col-span-2">
                                    <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                                        <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="rounded-md bg-white/15 px-2.5 py-1 text-xs font-bold tracking-wide text-white">
                                                    {allocation.projectCode}
                                                </span>
                                                <AllocationStatusBadge
                                                    value={allocation.status}
                                                    className="!border-white/25 !bg-white/15 !text-white"
                                                />
                                                <AllocationStatusBadge
                                                    value={allocation.allocationType}
                                                    className="!border-white/25 !bg-white/15 !text-white"
                                                />
                                                {allocation.sdgCode && (
                                                    <span className="rounded-full border border-emerald-300/40 bg-emerald-400/20 px-2.5 py-0.5 text-xs font-semibold text-emerald-100">
                                                        {allocation.sdgCode}
                                                    </span>
                                                )}
                                            </div>

                                            <h2 className="mt-4 text-xl font-extrabold leading-snug sm:text-2xl">
                                                {allocation.projectTitle}
                                            </h2>

                                            <p className="mt-2 line-clamp-2 text-sm text-blue-100">
                                                {allocation.projectDescription}
                                            </p>

                                            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                                                {allocation.domain && (
                                                    <span className="rounded-lg bg-white/10 px-2.5 py-1 font-medium text-blue-50">
                                                        Domain: {allocation.domain}
                                                    </span>
                                                )}
                                                {allocation.difficulty && (
                                                    <span className="rounded-lg bg-white/10 px-2.5 py-1 font-medium text-blue-50">
                                                        {allocation.difficulty.charAt(0).toUpperCase() +
                                                            allocation.difficulty.slice(1).toLowerCase()}
                                                    </span>
                                                )}
                                                {allocation.techStack?.map((tech) => (
                                                    <span
                                                        key={tech}
                                                        className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 font-medium text-white"
                                                    >
                                                        {tech}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="flex justify-center sm:justify-end">
                                            <CircularProgress percentage={allocation.progressPercent} />
                                        </div>
                                    </div>
                                </div>

                                <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                                    <div className="space-y-4">
                                        <div>
                                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                                                Assigned Faculty Mentor
                                            </p>
                                            <p className="mt-1 text-base font-bold text-slate-900">
                                                {allocation.facultyName || "No faculty assigned"}
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                {allocation.facultyName
                                                    ? allocation.facultyDesignation || "Faculty Supervisor"
                                                    : "Awaiting department mentor assignment"}
                                            </p>
                                        </div>

                                        <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-xs">
                                            <div>
                                                <p className="text-slate-400">Allocation ID</p>
                                                <p className="mt-0.5 font-mono font-semibold text-[#1E3A8A]">
                                                    {allocation.allocationCode}
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-slate-400">Selection Date</p>
                                                <p className="mt-0.5 font-semibold text-slate-800">
                                                    {allocation.assignedDate}
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    {nextMilestone && (
                                        <div className="mt-5 rounded-xl border border-blue-100 bg-[#EDF3FF] p-4">
                                            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#23418F]">
                                                <Calendar size={13} />
                                                <span>
                                                    {allocation.status === "COMPLETED"
                                                        ? "Final Milestone"
                                                        : "Next Milestone"}
                                                </span>
                                            </div>
                                            <p className="mt-1 text-sm font-bold text-slate-900">
                                                {nextMilestone.stageOrder}. {nextMilestone.title}
                                            </p>
                                            <p className="mt-0.5 text-xs font-medium text-[#23418F]">
                                                {nextMilestone.completedAt
                                                    ? `Completed ${nextMilestone.completedAt}`
                                                    : nextMilestone.dueDate
                                                      ? `Due ${nextMilestone.dueDate}`
                                                      : "Schedule pending"}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* 5-Stage Horizontal Project Timeline */}
                            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <h3 className="text-base font-bold text-slate-900">
                                            Project Lifecycle &amp; Milestone Tracker
                                        </h3>
                                        <p className="text-xs text-slate-500">
                                            5 sequential evaluation stages from proposal approval through final evaluation.
                                        </p>
                                    </div>
                                    <span className="text-xs font-semibold text-[#23418F]">
                                        {milestones.filter((m) => m.status === "COMPLETED").length} of{" "}
                                        {milestones.length} stages completed
                                    </span>
                                </div>

                                <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-5 md:gap-3">
                                    {milestones.map((m, idx) => {
                                        const isCompleted = m.status === "COMPLETED";
                                        const isCurrent = m.status === "CURRENT";
                                        const prevCompleted =
                                            idx > 0 && milestones[idx - 1].status === "COMPLETED";

                                        return (
                                            <div key={m.stageOrder} className="relative flex md:flex-col">
                                                {idx > 0 && (
                                                    <div
                                                        className={`hidden md:block absolute right-1/2 top-5 h-0.5 w-full -translate-y-1/2 ${
                                                            isCompleted || isCurrent || prevCompleted
                                                                ? "bg-[#0A4FD8]"
                                                                : "bg-slate-200"
                                                        }`}
                                                    />
                                                )}

                                                <div className="relative z-10 flex items-start gap-3 md:flex-col md:items-center md:text-center">
                                                    <div
                                                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 transition ${
                                                            isCompleted
                                                                ? "border-emerald-600 bg-emerald-600 text-white"
                                                                : isCurrent
                                                                  ? "border-[#0A4FD8] bg-[#EDF3FF] text-[#0A4FD8] ring-4 ring-blue-100"
                                                                  : "border-slate-200 bg-white text-slate-400"
                                                        }`}
                                                    >
                                                        {isCompleted ? (
                                                            <CheckCircle2 size={20} />
                                                        ) : isCurrent ? (
                                                            <CircleDot size={20} />
                                                        ) : (
                                                            <Clock size={18} />
                                                        )}
                                                    </div>

                                                    <div className="md:mt-2">
                                                        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                                                            Stage {m.stageOrder}
                                                        </p>
                                                        <p
                                                            className={`mt-0.5 text-sm font-bold leading-snug ${
                                                                isCompleted || isCurrent
                                                                    ? "text-slate-900"
                                                                    : "text-slate-500"
                                                            }`}
                                                        >
                                                            {m.title}
                                                        </p>
                                                        <p className="mt-1 text-xs text-slate-500">
                                                            {isCompleted && m.completedAt
                                                                ? `Completed ${m.completedAt}`
                                                                : m.dueDate
                                                                  ? `Due ${m.dueDate}`
                                                                  : "Upcoming"}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </section>

                            {/* Faculty Information + Allocation Details */}
                            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                                <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                                    {allocation.facultyName ? (
                                        <div>
                                            <div className="flex items-center justify-between gap-3">
                                                <h3 className="text-base font-bold text-slate-900">
                                                    Faculty Mentor Information
                                                </h3>
                                                <button
                                                    type="button"
                                                    onClick={() => setShowFacultyModal(true)}
                                                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#23418F] transition hover:bg-[#EDF3FF]"
                                                >
                                                    View Profile
                                                </button>
                                            </div>

                                            <div className="mt-5 flex items-start gap-4">
                                                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#23418F] text-lg font-bold text-white">
                                                    {facultyInitials || "F"}
                                                </div>

                                                <div className="min-w-0 space-y-1">
                                                    <p className="text-base font-bold text-slate-900">
                                                        {allocation.facultyName}
                                                    </p>
                                                    <p className="text-xs font-medium text-slate-500">
                                                        {allocation.facultyDesignation || "Faculty Mentor"} ·{" "}
                                                        {allocation.facultyDepartment || "MCA Department"}
                                                    </p>
                                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-2 text-xs text-slate-600">
                                                        <span className="inline-flex items-center gap-1.5">
                                                            <Mail size={14} className="text-slate-400" />
                                                            {allocation.facultyEmail}
                                                        </span>
                                                        {(allocation.facultyRoomNo ||
                                                            allocation.facultyExtensionNo) && (
                                                            <span className="inline-flex items-center gap-1.5">
                                                                <MapPin size={14} className="text-slate-400" />
                                                                {allocation.facultyRoomNo || "Office TBD"}
                                                                {allocation.facultyExtensionNo
                                                                    ? ` · Ext. ${allocation.facultyExtensionNo}`
                                                                    : ""}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        <div>
                                            <h3 className="text-base font-bold text-slate-900">
                                                Faculty Mentor Information
                                            </h3>
                                            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                                                <p className="font-semibold">No faculty assigned</p>
                                                <p className="mt-1 text-xs text-amber-800">
                                                    A faculty mentor has not been assigned to this project yet. The department coordinator will assign one shortly.
                                                </p>
                                            </div>
                                        </div>
                                    )}
                                </section>

                                <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                                    <div>
                                        <div className="flex items-center justify-between gap-2">
                                            <h3 className="text-base font-bold text-slate-900">
                                                {allocation.targetType === "TEAM"
                                                    ? "Team & Allocation Details"
                                                    : "Allocation Details"}
                                            </h3>
                                            <span className="rounded-md bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700">
                                                {allocation.targetCode}
                                            </span>
                                        </div>

                                        <div className="mt-4 flex items-center gap-2 text-sm font-semibold text-slate-800">
                                            {allocation.targetType === "TEAM" ? (
                                                <Users size={16} className="text-[#23418F]" />
                                            ) : (
                                                <UserRound size={16} className="text-[#23418F]" />
                                            )}
                                            <span>{allocation.targetName}</span>
                                            <span className="text-xs font-normal text-slate-500">
                                                · Batch {allocation.batch}
                                            </span>
                                        </div>

                                        {allocation.members?.length > 0 && (
                                            <div className="mt-3 flex flex-wrap gap-2">
                                                {allocation.members.map((member) => (
                                                    <span
                                                        key={member.id}
                                                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-[#F7F9FE] px-3 py-1 text-xs font-medium text-slate-700"
                                                    >
                                                        {member.name}
                                                        {member.isLeader && (
                                                            <span className="rounded bg-[#23418F] px-1.5 py-0.5 text-[10px] font-bold text-white">
                                                                Leader
                                                            </span>
                                                        )}
                                                    </span>
                                                ))}
                                            </div>
                                        )}

                                        {allocation.remarks && (
                                            <p className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                                                <strong>Mentor Remarks:</strong> {allocation.remarks}
                                            </p>
                                        )}
                                    </div>

                                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                                        <span className="text-xs text-slate-500">
                                            Facing difficulty or mismatch?
                                        </span>
                                        <Link
                                            to="/student/concerns"
                                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A4FD8] hover:underline"
                                        >
                                            <AlertTriangle size={14} />
                                            Raise Concern
                                        </Link>
                                    </div>
                                </section>
                            </div>
                        </div>
                    )}
                </>
            )}

            {/* Section 3: Independent Student Project Idea Submission */}
            {showIdeasBlock && (
                <StudentIdeaSection
                    ideas={ideas}
                    onIdeasChange={setIdeas}
                    onToast={showToast}
                />
            )}

            {/* Section 4: Notifications */}
            {showNotifBlock && (
                <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EDF3FF] text-[#1E3A8A]">
                                <Bell size={20} />
                            </div>
                            <div>
                                <h2 className="text-base font-bold text-slate-900">
                                    Notifications
                                </h2>
                                <p className="text-xs text-slate-500">
                                    Live updates on team invitations, membership, project selection, and feedback.
                                </p>
                            </div>
                        </div>

                        {unreadCount > 0 && (
                            <button
                                type="button"
                                onClick={handleMarkAllRead}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-[#EDF3FF] px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] hover:bg-blue-100"
                            >
                                <CheckCheck size={14} />
                                Mark all read ({unreadCount})
                            </button>
                        )}
                    </div>

                    {notifications.length === 0 ? (
                        <div className="p-8 text-center text-xs text-slate-500">
                            No notifications yet. Activity updates for invitations and projects will appear here and in the topbar bell.
                        </div>
                    ) : (
                        <div className="divide-y divide-slate-100">
                            {notifications.map((notif) => (
                                <div
                                    key={notif.id}
                                    onClick={() => handleMarkRead(notif)}
                                    className={`flex cursor-pointer items-start justify-between gap-3 px-6 py-3.5 transition hover:bg-slate-50 ${
                                        !notif.is_read ? "bg-[#F7F9FE]" : "bg-white"
                                    }`}
                                >
                                    <div className="flex items-start gap-2.5">
                                        {!notif.is_read && (
                                            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#1E3A8A]" />
                                        )}
                                        <div>
                                            <p className="text-xs font-bold text-slate-900">
                                                {notif.title}
                                            </p>
                                            <p className="mt-0.5 text-xs text-slate-600">
                                                {notif.message}
                                            </p>
                                        </div>
                                    </div>
                                    <span className="shrink-0 text-[11px] text-slate-400">
                                        {formatRelativeTime(notif.created_at)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            )}

            {/* Faculty Profile Quick Modal */}
            {showFacultyModal && allocation && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
                    <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
                        <div className="flex items-start justify-between">
                            <div className="flex items-center gap-3">
                                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#23418F] font-bold text-white">
                                    {facultyInitials || "F"}
                                </div>
                                <div>
                                    <h4 className="text-base font-bold text-slate-900">
                                        {allocation.facultyName}
                                    </h4>
                                    <p className="text-xs text-slate-500">
                                        {allocation.facultyDesignation || "Faculty Mentor"}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowFacultyModal(false)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="mt-5 space-y-3 rounded-xl border border-slate-200 bg-[#F7F9FE] p-4 text-sm text-slate-700">
                            <div className="flex items-center gap-2.5">
                                <Building2 size={16} className="text-[#23418F]" />
                                <span>{allocation.facultyDepartment || "MCA Department"}</span>
                            </div>
                            <div className="flex items-center gap-2.5">
                                <Mail size={16} className="text-[#23418F]" />
                                <span>{allocation.facultyEmail}</span>
                            </div>
                            <div className="flex items-center gap-2.5">
                                <MapPin size={16} className="text-[#23418F]" />
                                <span>{allocation.facultyRoomNo || "Room not updated"}</span>
                            </div>
                            <div className="flex items-center gap-2.5">
                                <Phone size={16} className="text-[#23418F]" />
                                <span>
                                    {allocation.facultyExtensionNo
                                        ? `Extension ${allocation.facultyExtensionNo}`
                                        : "Extension not updated"}
                                </span>
                            </div>
                        </div>

                        <div className="mt-5 flex justify-end">
                            <button
                                type="button"
                                onClick={() => setShowFacultyModal(false)}
                                className="rounded-xl bg-[#0A4FD8] px-4 py-2 text-xs font-semibold text-white"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <Toast toast={toast} onClose={() => setToast(null)} />
        </div>
    );
}

export default StudentDashboard;
