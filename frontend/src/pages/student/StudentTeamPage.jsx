import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, BookOpen, Compass, UsersRound } from "lucide-react";
import Toast from "../../components/project-ideas/Toast";
import StudentTeamSection from "../../components/student-dashboard/StudentTeamSection";
import {
    emitNotificationsUpdated,
    getMyTeamState,
} from "../../services/studentTeamService";

function StudentTeamPage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const initialCourseId = searchParams.get("courseId") || "";
    const [selectedCourseId, setSelectedCourseId] = useState(initialCourseId);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [teamState, setTeamState] = useState(null);
    const [toast, setToast] = useState(null);

    const showToast = useCallback((message, type = "success") => {
        setToast({ message, type });
    }, []);

    const loadTeamState = useCallback(
        async (courseIdOverride) => {
            const targetCourse =
                courseIdOverride !== undefined
                    ? courseIdOverride
                    : selectedCourseId;
            try {
                const res = await getMyTeamState(targetCourse || null);
                setTeamState(res || null);
                setError("");
            } catch (err) {
                setError(
                    err.response?.data?.message ||
                        "Unable to load your team details."
                );
            } finally {
                setLoading(false);
            }
        },
        [selectedCourseId]
    );

    useEffect(() => {
        let cancelled = false;

        getMyTeamState(selectedCourseId || null)
            .then((res) => {
                if (cancelled) return;
                setTeamState(res || null);
                setError("");
            })
            .catch((err) => {
                if (!cancelled) {
                    setError(
                        err.response?.data?.message ||
                            "Unable to load your team details."
                    );
                }
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [selectedCourseId]);

    useEffect(() => {
        const handleSync = () => {
            getMyTeamState(selectedCourseId || null)
                .then((res) => setTeamState(res || null))
                .catch(() => {});
        };

        window.addEventListener("projecthub:notifications-updated", handleSync);
        return () =>
            window.removeEventListener("projecthub:notifications-updated", handleSync);
    }, [selectedCourseId]);

    const handleSelectCourse = (courseId) => {
        const next = courseId ? String(courseId) : "";
        setLoading(true);
        setSelectedCourseId(next);
        if (next) {
            setSearchParams({ courseId: next }, { replace: true });
        } else {
            setSearchParams({}, { replace: true });
        }
    };

    const handleStateChange = async (nextState) => {
        if (nextState) {
            setTeamState(nextState);
        }
        emitNotificationsUpdated();
        await loadTeamState(selectedCourseId);
    };

    if (loading) {
        return (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
                Loading your team formation workspace...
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
    const isLeader = teamState?.role === "LEADER";
    const courses = teamState?.courses || [];
    const activeCourseId =
        teamState?.activeCourseId ||
        (selectedCourseId ? Number(selectedCourseId) : null) ||
        courses[0]?.id ||
        null;
    const activeCourse =
        teamState?.activeCourse ||
        courses.find((c) => Number(c.id) === Number(activeCourseId)) ||
        null;
    const browsePath = activeCourseId
        ? `/student/projects?courseId=${activeCourseId}`
        : "/student/projects";
    const maxTeamSize = Number(teamState?.settings?.maxTeamSize || 4);
    const allocationMode = teamState?.settings?.allocationMode || "TEAM";
    const canFormTeams = teamState?.settings?.canFormTeams !== false && allocationMode !== "INDIVIDUAL";

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EDF3FF] text-[#1E3A8A]">
                        <UsersRound size={22} />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-[#0B1B5A]">
                            Team Formation
                        </h1>
                        <p className="mt-0.5 text-sm text-slate-500">
                            {activeCourse
                                ? `${activeCourse.courseCode || activeCourse.code} · ${activeCourse.title} — `
                                : ""}
                            {!canFormTeams
                                ? "Single-person project mode is currently active for your class."
                                : team
                                    ? `Managing "${team.teamName}" (${team.memberCount}/${maxTeamSize} members).`
                                    : `Create your team (up to ${maxTeamSize} members) or respond to incoming team invitations.`}
                        </p>
                    </div>
                </div>

                {(!canFormTeams || !team || isLeader) && !team?.hasActiveAllocation && (
                    <Link
                        to={browsePath}
                        className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-[#EDF3FF] px-4 py-2 text-xs font-semibold text-[#1E3A8A] transition hover:bg-blue-100"
                    >
                        <Compass size={15} />
                        Browse Projects
                        <ArrowRight size={13} />
                    </Link>
                )}
            </div>

            {/* Course Switcher */}
            {courses.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                            <BookOpen size={14} className="text-[#1E3A8A]" />
                            Select Course for Team Formation
                        </div>
                        <span className="text-xs text-slate-500">
                            Teams can differ independently across each course.
                        </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                        {courses.map((course) => {
                            const active =
                                Number(course.id) === Number(activeCourseId);
                            return (
                                <button
                                    key={course.id}
                                    type="button"
                                    onClick={() => handleSelectCourse(course.id)}
                                    className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                                        active
                                            ? "border-[#1E3A8A] bg-[#1E3A8A] text-white shadow-xs"
                                            : "border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-200 hover:bg-[#EDF3FF] hover:text-[#1E3A8A]"
                                    }`}
                                >
                                    <span className="font-mono">{course.courseCode}</span>
                                    <span>{course.title}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            {!canFormTeams ? (
                <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-6 text-slate-700 shadow-sm">
                    <h2 className="text-base font-bold text-[#0B1B5A]">
                        Single-Person Project Mode Active
                    </h2>
                    <p className="mt-1.5 text-sm text-slate-600">
                        Your class or portal is configured for individual project allocations. Team creation, team leader roles, and team invitations are disabled — you can directly select and work on a project individually.
                    </p>
                    <div className="mt-4">
                        <Link
                            to={browsePath}
                            className="inline-flex items-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#172554]"
                        >
                            <Compass size={15} />
                            Browse & Select Project
                            <ArrowRight size={13} />
                        </Link>
                    </div>
                </div>
            ) : (
                <StudentTeamSection
                    teamState={teamState}
                    activeCourseId={activeCourseId}
                    onStateChange={handleStateChange}
                    onToast={showToast}
                />
            )}

            <Toast toast={toast} onClose={() => setToast(null)} />
        </div>
    );
}

export default StudentTeamPage;
