import { useEffect, useMemo, useState } from "react";
import {
    X,
    Check,
    CheckCircle2,
    Clock,
    CircleDot,
    Calendar,
    Users,
    UserRound,
    Building2,
    Save,
    ChevronDown,
    ChevronUp,
    Award
} from "lucide-react";
import AllocationStatusBadge from "./AllocationStatusBadge";
import { isSmallMilestone } from "../../utils/formatLabel";
import {
    assignAllocationFaculty,
    bulkUpdateMilestones,
    decidePendingAllocation,
    getAssignmentOptions
} from "../../services/allocationService";

const GRADE_OPTIONS = ["O", "A+", "A", "B+", "B", "C", "P", "F"];

const buildStageDrafts = (allocation) => {
    const defaultMax = Number(allocation?.evaluationConfig?.defaultMaxMarks || 100);
    const members = allocation?.members || [];
    const map = {};

    for (const m of allocation?.milestones || []) {
        const existingMemberMap = new Map(
            (m.memberScores || []).map((ms) => [Number(ms.studentId), ms])
        );
        const memberDrafts = {};
        for (const mem of members) {
            const existing = existingMemberMap.get(Number(mem.id));
            memberDrafts[mem.id] = {
                marksObtained:
                    existing?.marksObtained !== null && existing?.marksObtained !== undefined
                        ? String(existing.marksObtained)
                        : m.marksObtained !== null && m.marksObtained !== undefined
                          ? String(m.marksObtained)
                          : "",
                maxMarks:
                    existing?.maxMarks !== null && existing?.maxMarks !== undefined
                        ? String(existing.maxMarks)
                        : m.maxMarks !== null && m.maxMarks !== undefined
                          ? String(m.maxMarks)
                          : String(defaultMax),
                grade: existing?.grade || m.grade || "",
                remarks: existing?.remarks || ""
            };
        }

        map[m.stageOrder] = {
            stageOrder: m.stageOrder,
            status: m.status,
            dueDate: m.dueDate || "",
            marksObtained:
                m.marksObtained !== null && m.marksObtained !== undefined
                    ? String(m.marksObtained)
                    : "",
            maxMarks:
                m.maxMarks !== null && m.maxMarks !== undefined
                    ? String(m.maxMarks)
                    : String(defaultMax),
            grade: m.grade || "",
            evaluationRemarks: m.evaluationRemarks || "",
            memberDrafts
        };
    }
    return map;
};

function AllocationDetailModal({
    allocation,
    currentUser,
    onClose,
    onUpdated
}) {
    const [savingKey, setSavingKey] = useState(null);
    const [error, setError] = useState("");
    const [successMsg, setSuccessMsg] = useState("");
    const [facultyOptions, setFacultyOptions] = useState([]);
    const [mentorOverride, setMentorOverride] = useState(null);
    const [evalModeOverride, setEvalModeOverride] = useState(null);
    const [draftOverride, setDraftOverride] = useState(null);
    const [expandedStages, setExpandedStages] = useState({});

    const isAdmin = currentUser?.role === "ADMIN";
    const allocationId = allocation?.id;
    const allocationFacultyId = allocation?.facultyId;
    const selectedMentorId =
        mentorOverride && mentorOverride.allocationId === allocationId
            ? mentorOverride.value
            : allocationFacultyId
              ? String(allocationFacultyId)
              : "";

    const activeEvalMode =
        evalModeOverride && evalModeOverride.allocationId === allocationId
            ? evalModeOverride.value
            : allocation?.evaluationConfig?.evaluationMode || "MARKS";

    const stageDrafts = useMemo(() => {
        if (draftOverride && draftOverride.allocationId === allocationId) {
            return draftOverride.drafts;
        }
        return buildStageDrafts(allocation);
    }, [draftOverride, allocation, allocationId]);

    const hasUnsavedStageEdits =
        Boolean(draftOverride && draftOverride.allocationId === allocationId);

    useEffect(() => {
        if (!isAdmin || !allocationId) return;
        let active = true;
        getAssignmentOptions()
            .then((data) => {
                if (!active) return;
                setFacultyOptions(data.faculty || []);
            })
            .catch(() => {});
        return () => {
            active = false;
        };
    }, [isAdmin, allocationId]);

    if (!allocation) return null;

    const isSupervisorOrAdmin =
        currentUser?.role === "ADMIN" ||
        Boolean(allocation.canManage) ||
        (currentUser?.role === "FACULTY" &&
            Number(allocation.facultyId) === Number(currentUser?.id));

    const canEditMilestones =
        isSupervisorOrAdmin &&
        allocation.status !== "CHANGED" &&
        allocation.status !== "PENDING_APPROVAL";

    const isTeamAllocation =
        allocation.targetType === "TEAM" && (allocation.members || []).length > 0;

    const updateDraftStage = (stageOrder, patch, syncTeamScore = false) => {
        setSuccessMsg("");
        setError("");
        setDraftOverride((prev) => {
            const base =
                prev && prev.allocationId === allocationId
                    ? prev.drafts
                    : buildStageDrafts(allocation);
            const currentStage = base[stageOrder];
            if (!currentStage) return prev;

            const nextStage = { ...currentStage, ...patch };
            if (syncTeamScore && isTeamAllocation) {
                const updatedMembers = { ...currentStage.memberDrafts };
                for (const mem of allocation.members) {
                    const prevMem = updatedMembers[mem.id] || {};
                    updatedMembers[mem.id] = {
                        ...prevMem,
                        marksObtained:
                            patch.marksObtained !== undefined
                                ? patch.marksObtained
                                : prevMem.marksObtained,
                        maxMarks:
                            patch.maxMarks !== undefined ? patch.maxMarks : prevMem.maxMarks,
                        grade: patch.grade !== undefined ? patch.grade : prevMem.grade
                    };
                }
                nextStage.memberDrafts = updatedMembers;
            }

            return {
                allocationId,
                drafts: {
                    ...base,
                    [stageOrder]: nextStage
                }
            };
        });
    };

    const updateMemberDraft = (stageOrder, memberId, patch) => {
        setSuccessMsg("");
        setError("");
        setDraftOverride((prev) => {
            const base =
                prev && prev.allocationId === allocationId
                    ? prev.drafts
                    : buildStageDrafts(allocation);
            const currentStage = base[stageOrder];
            if (!currentStage) return prev;

            return {
                allocationId,
                drafts: {
                    ...base,
                    [stageOrder]: {
                        ...currentStage,
                        memberDrafts: {
                            ...currentStage.memberDrafts,
                            [memberId]: {
                                ...(currentStage.memberDrafts?.[memberId] || {}),
                                ...patch
                            }
                        }
                    }
                }
            };
        });
    };

    const handleSaveAllMilestones = async () => {
        try {
            setError("");
            setSuccessMsg("");
            setSavingKey("bulk-milestones");

            const stagesPayload = (allocation.milestones || []).map((m) => {
                const draft = stageDrafts[m.stageOrder] || {};
                const memberScores = isTeamAllocation
                    ? (allocation.members || []).map((mem) => {
                          const md = draft.memberDrafts?.[mem.id] || {};
                          return {
                              studentId: mem.id,
                              marksObtained: md.marksObtained === "" ? null : Number(md.marksObtained),
                              maxMarks: md.maxMarks === "" ? null : Number(md.maxMarks),
                              grade: md.grade || null,
                              remarks: md.remarks || null
                          };
                      })
                    : [];

                return {
                    stageOrder: m.stageOrder,
                    status: draft.status || m.status,
                    dueDate: draft.dueDate || null,
                    marksObtained:
                        draft.marksObtained === "" || draft.marksObtained === undefined
                            ? null
                            : Number(draft.marksObtained),
                    maxMarks:
                        draft.maxMarks === "" || draft.maxMarks === undefined
                            ? null
                            : Number(draft.maxMarks),
                    grade: draft.grade || null,
                    evaluationRemarks: draft.evaluationRemarks || null,
                    memberScores
                };
            });

            const res = await bulkUpdateMilestones(allocation.id, stagesPayload);
            setDraftOverride(null);
            setSuccessMsg("Milestones and team evaluation saved successfully.");
            onUpdated?.(res.allocation);
        } catch (err) {
            setError(err.response?.data?.message || "Failed to save milestone evaluation.");
        } finally {
            setSavingKey(null);
        }
    };

    const handleDecision = async (decision) => {
        try {
            setError("");
            setSavingKey(`decision-${decision}`);
            const res = await decidePendingAllocation(allocation.id, { decision });
            onUpdated?.(res.allocation);
        } catch (err) {
            setError(err.response?.data?.message || "Failed to process decision.");
        } finally {
            setSavingKey(null);
        }
    };

    const handleSaveMentor = async () => {
        try {
            setError("");
            setSavingKey("faculty");
            const res = await assignAllocationFaculty(
                allocation.id,
                selectedMentorId ? Number(selectedMentorId) : null
            );
            setMentorOverride(null);
            onUpdated?.(res.allocation);
        } catch (err) {
            setError(err.response?.data?.message || "Failed to assign faculty mentor.");
        } finally {
            setSavingKey(null);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
            <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
                {/* Modal Header */}
                <div className="flex items-start justify-between border-b border-slate-200 px-6 py-5">
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-md bg-[#EDF3FF] px-2.5 py-1 text-xs font-bold text-[#23418F]">
                                {allocation.allocationCode}
                            </span>
                            <AllocationStatusBadge value={allocation.status} />
                            <AllocationStatusBadge value={allocation.allocationType} />
                        </div>
                        <h2 className="mt-2 text-lg font-bold text-slate-900">
                            {allocation.projectTitle}
                        </h2>
                        <p className="text-xs font-medium text-slate-500">
                            Project ID: {allocation.projectCode}
                            {allocation.domain ? ` · ${allocation.domain}` : ""}
                            {allocation.sdgCode ? ` · ${allocation.sdgCode}` : ""}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close modal"
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Modal Body */}
                <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
                    {error && (
                        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                            {error}
                        </div>
                    )}
                    {successMsg && (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                            {successMsg}
                        </div>
                    )}

                    {/* Pending Approval Controls */}
                    {allocation.status === "PENDING_APPROVAL" && isSupervisorOrAdmin && (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                            <div>
                                <p className="text-sm font-semibold text-amber-900">
                                    Student Self-Selection Awaiting Approval
                                </p>
                                <p className="text-xs text-amber-700">
                                    Approve this allocation to unlock milestone tracking or decline to release the project back to the marketplace.
                                </p>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    disabled={savingKey !== null}
                                    onClick={() => handleDecision("REJECT")}
                                    className="rounded-lg border border-red-300 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                                >
                                    {savingKey === "decision-REJECT" ? "Declining..." : "Decline"}
                                </button>
                                <button
                                    type="button"
                                    disabled={savingKey !== null}
                                    onClick={() => handleDecision("APPROVE")}
                                    className="rounded-lg bg-[#0A4FD8] px-4 py-2 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
                                >
                                    {savingKey === "decision-APPROVE" ? "Approving..." : "Approve Selection"}
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Summary Metadata Grid */}
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="rounded-xl border border-slate-200 bg-[#F7F9FE] p-4">
                            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                {allocation.targetType === "TEAM" ? (
                                    <Users size={14} />
                                ) : (
                                    <UserRound size={14} />
                                )}
                                <span>
                                    {allocation.targetType === "TEAM" ? "Assigned Team" : "Assigned Student"}
                                </span>
                            </div>
                            <p className="mt-1.5 text-sm font-bold text-slate-900">
                                {allocation.targetName}
                            </p>
                            <p className="text-xs text-slate-500">
                                Code / ID: {allocation.targetCode} · Batch {allocation.batch}
                            </p>

                            {allocation.members?.length > 0 && (
                                <div className="mt-3 flex flex-wrap gap-1.5">
                                    {allocation.members.map((m) => (
                                        <span
                                            key={m.id}
                                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-700"
                                        >
                                            {m.name}
                                            {m.isLeader && (
                                                <span className="font-semibold text-[#23418F]">
                                                    (Leader)
                                                </span>
                                            )}
                                        </span>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="rounded-xl border border-slate-200 bg-[#F7F9FE] p-4">
                            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                <Building2 size={14} />
                                <span>Faculty Supervisor & Timeline</span>
                            </div>
                            <p className="mt-1.5 text-sm font-bold text-slate-900">
                                {allocation.facultyName || "No faculty assigned"}
                            </p>
                            <p className="text-xs text-slate-500">
                                {allocation.facultyName ? (
                                    <>
                                        {allocation.facultyDesignation || "Faculty Mentor"}
                                        {allocation.facultyRoomNo ? ` · ${allocation.facultyRoomNo}` : ""}
                                        {allocation.facultyExtensionNo
                                            ? ` · Ext. ${allocation.facultyExtensionNo}`
                                            : ""}
                                    </>
                                ) : (
                                    "No faculty mentor assigned to this allocation yet."
                                )}
                            </p>

                            {isAdmin && allocation.status !== "CHANGED" && (
                                <div className="mt-3 flex flex-wrap items-center gap-2">
                                    <select
                                        value={selectedMentorId}
                                        disabled={savingKey !== null}
                                        onChange={(e) =>
                                            setMentorOverride({
                                                allocationId,
                                                value: e.target.value
                                            })
                                        }
                                        aria-label="Assign faculty mentor"
                                        className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-[#0A4FD8]"
                                    >
                                        <option value="">No faculty assigned</option>
                                        {facultyOptions.map((f) => (
                                            <option key={f.id} value={f.id}>
                                                {f.name} ({f.activeSupervisions}/{f.maxSupervisionLimit})
                                            </option>
                                        ))}
                                    </select>
                                    <button
                                        type="button"
                                        disabled={
                                            savingKey !== null ||
                                            String(selectedMentorId || "") ===
                                                String(allocation.facultyId || "")
                                        }
                                        onClick={handleSaveMentor}
                                        className="rounded-lg bg-[#23418F] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1b3473] disabled:opacity-45"
                                    >
                                        {savingKey === "faculty" ? "Saving..." : "Assign Mentor"}
                                    </button>
                                </div>
                            )}

                            <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-600">
                                <span className="inline-flex items-center gap-1">
                                    <Calendar size={13} className="text-slate-400" />
                                    Assigned: <strong>{allocation.assignedDate}</strong>
                                </span>
                                <span className="inline-flex items-center gap-1">
                                    <Clock size={13} className="text-slate-400" />
                                    Deadline: <strong>{allocation.deadlineDate || "Not set"}</strong>
                                </span>
                            </div>
                        </div>
                    </div>

                    {allocation.remarks && (
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700">
                            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                Remarks:{" "}
                            </span>
                            {allocation.remarks}
                        </div>
                    )}

                    {/* Milestones & Evaluation */}
                    <div>
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h3 className="text-sm font-bold text-slate-900">
                                    Milestone Progress &amp; Evaluation ({allocation.progressPercent}%)
                                </h3>
                                {canEditMilestones && (
                                    <p className="text-xs text-slate-500">
                                        {isTeamAllocation
                                            ? "Update all stages, enter team marks or grades (auto-syncs to members or customize per student), then save."
                                            : "Update milestone stages, dates, and marks or grades below."}
                                    </p>
                                )}
                            </div>

                            {canEditMilestones && (
                                <div className="flex flex-wrap items-center gap-2">
                                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setEvalModeOverride({
                                                    allocationId,
                                                    value: "MARKS"
                                                })
                                            }
                                            className={`rounded-md px-2.5 py-1 font-semibold transition ${
                                                activeEvalMode === "MARKS"
                                                    ? "bg-[#23418F] text-white"
                                                    : "text-slate-600"
                                            }`}
                                        >
                                            Marks
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setEvalModeOverride({
                                                    allocationId,
                                                    value: "GRADES"
                                                })
                                            }
                                            className={`rounded-md px-2.5 py-1 font-semibold transition ${
                                                activeEvalMode === "GRADES"
                                                    ? "bg-[#23418F] text-white"
                                                    : "text-slate-600"
                                            }`}
                                        >
                                            Grades
                                        </button>
                                    </div>

                                    {hasUnsavedStageEdits && (
                                        <button
                                            type="button"
                                            onClick={() => setDraftOverride(null)}
                                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                                        >
                                            Discard
                                        </button>
                                    )}

                                    <button
                                        type="button"
                                        disabled={savingKey !== null}
                                        onClick={handleSaveAllMilestones}
                                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A4FD8] px-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:brightness-110 disabled:opacity-50"
                                    >
                                        <Save size={13} />
                                        {savingKey === "bulk-milestones"
                                            ? "Saving..."
                                            : isTeamAllocation
                                              ? "Save Full Team Evaluation"
                                              : "Save Evaluation"}
                                    </button>
                                </div>
                            )}
                        </div>

                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                                className="h-full rounded-full bg-[#0A4FD8] transition-all duration-300"
                                style={{ width: `${allocation.progressPercent}%` }}
                            />
                        </div>

                        <div className="mt-4 space-y-2.5">
                            {allocation.milestones?.map((m) => {
                                const isMinor = isSmallMilestone(m);
                                const draft = stageDrafts[m.stageOrder] || {};
                                const displayStatus = canEditMilestones
                                    ? draft.status || m.status
                                    : m.status;
                                const isCompleted = displayStatus === "COMPLETED";
                                const isCurrent = displayStatus === "CURRENT";
                                const isExpanded = Boolean(expandedStages[m.stageOrder]);

                                return (
                                    <div
                                        key={m.id || m.stageOrder}
                                        className={`rounded-xl border ${
                                            isMinor
                                                ? "ml-4 border-slate-200/80 bg-slate-50/75 px-3.5 py-2.5"
                                                : "border-slate-200 bg-white px-4 py-3.5 shadow-2xs"
                                        }`}
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-3">
                                            <div className="flex items-center gap-3">
                                                <div
                                                    className={`flex shrink-0 items-center justify-center rounded-full ${
                                                        isMinor
                                                            ? `h-7 w-7 border ${
                                                                  isCompleted
                                                                      ? "border-emerald-600 bg-emerald-600 text-white"
                                                                      : isCurrent
                                                                        ? "border-[#0A4FD8] bg-[#EDF3FF] text-[#0A4FD8]"
                                                                        : "border-slate-300 bg-white text-slate-400"
                                                              }`
                                                            : `h-10 w-10 border-2 ${
                                                                  isCompleted
                                                                      ? "border-emerald-600 bg-emerald-600 text-white"
                                                                      : isCurrent
                                                                        ? "border-[#0A4FD8] bg-[#EDF3FF] text-[#0A4FD8]"
                                                                        : "border-slate-200 bg-white text-slate-400"
                                                              }`
                                                    }`}
                                                >
                                                    {isCompleted ? (
                                                        isMinor ? (
                                                            <Check size={13} strokeWidth={2.5} />
                                                        ) : (
                                                            <CheckCircle2 size={19} />
                                                        )
                                                    ) : isCurrent ? (
                                                        <CircleDot size={isMinor ? 14 : 19} />
                                                    ) : (
                                                        <Clock size={isMinor ? 12 : 18} />
                                                    )}
                                                </div>

                                                <div>
                                                    <p
                                                        className={
                                                            isMinor
                                                                ? "text-xs font-semibold text-slate-700"
                                                                : "text-sm font-bold text-slate-900"
                                                        }
                                                    >
                                                        {m.stageOrder}. {m.title}
                                                    </p>
                                                    <p className="text-xs text-slate-500">
                                                        Due: {m.dueDate || "TBD"}
                                                        {m.completedAt ? ` · Completed: ${m.completedAt}` : ""}
                                                        {!canEditMilestones &&
                                                            m.marksObtained !== null &&
                                                            ` · Marks: ${m.marksObtained}/${m.maxMarks || 100}`}
                                                        {!canEditMilestones &&
                                                            m.grade &&
                                                            ` · Grade: ${m.grade}`}
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="flex flex-wrap items-center gap-2">
                                                {canEditMilestones ? (
                                                    <>
                                                        <input
                                                            type="date"
                                                            value={draft.dueDate || ""}
                                                            disabled={savingKey !== null}
                                                            onChange={(e) =>
                                                                updateDraftStage(m.stageOrder, {
                                                                    dueDate: e.target.value
                                                                })
                                                            }
                                                            className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-700 outline-none focus:border-[#0A4FD8]"
                                                        />
                                                        <select
                                                            value={displayStatus}
                                                            disabled={savingKey !== null}
                                                            onChange={(e) =>
                                                                updateDraftStage(m.stageOrder, {
                                                                    status: e.target.value
                                                                })
                                                            }
                                                            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 outline-none focus:border-[#0A4FD8]"
                                                        >
                                                            <option value="UPCOMING">Upcoming</option>
                                                            <option value="CURRENT">Current</option>
                                                            <option value="COMPLETED">Completed</option>
                                                        </select>

                                                        {activeEvalMode === "MARKS" ? (
                                                            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs">
                                                                <Award size={12} className="text-[#23418F]" />
                                                                <input
                                                                    type="number"
                                                                    min={0}
                                                                    max={Number(draft.maxMarks || 100)}
                                                                    step="0.5"
                                                                    placeholder="Marks"
                                                                    value={draft.marksObtained ?? ""}
                                                                    onChange={(e) =>
                                                                        updateDraftStage(
                                                                            m.stageOrder,
                                                                            { marksObtained: e.target.value },
                                                                            true
                                                                        )
                                                                    }
                                                                    className="w-14 bg-white px-1.5 py-0.5 text-center font-semibold text-slate-800 outline-none"
                                                                />
                                                                <span className="text-slate-400">/</span>
                                                                <input
                                                                    type="number"
                                                                    min={1}
                                                                    max={1000}
                                                                    value={draft.maxMarks ?? "100"}
                                                                    onChange={(e) =>
                                                                        updateDraftStage(
                                                                            m.stageOrder,
                                                                            { maxMarks: e.target.value },
                                                                            true
                                                                        )
                                                                    }
                                                                    className="w-12 bg-white px-1 py-0.5 text-center text-slate-600 outline-none"
                                                                    title="Maximum marks"
                                                                />
                                                            </div>
                                                        ) : (
                                                            <select
                                                                value={draft.grade || ""}
                                                                onChange={(e) =>
                                                                    updateDraftStage(
                                                                        m.stageOrder,
                                                                        { grade: e.target.value },
                                                                        true
                                                                    )
                                                                }
                                                                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-[#23418F] outline-none focus:border-[#0A4FD8]"
                                                            >
                                                                <option value="">-- Grade --</option>
                                                                {GRADE_OPTIONS.map((g) => (
                                                                    <option key={g} value={g}>
                                                                        Grade {g}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        )}

                                                        {isTeamAllocation && (
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setExpandedStages((prev) => ({
                                                                        ...prev,
                                                                        [m.stageOrder]: !isExpanded
                                                                    }))
                                                                }
                                                                className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-[#EDF3FF] px-2.5 py-1 text-[11px] font-semibold text-[#23418F] hover:bg-blue-100"
                                                            >
                                                                <Users size={12} />
                                                                Team ({allocation.members.length})
                                                                {isExpanded ? (
                                                                    <ChevronUp size={12} />
                                                                ) : (
                                                                    <ChevronDown size={12} />
                                                                )}
                                                            </button>
                                                        )}
                                                    </>
                                                ) : (
                                                    <AllocationStatusBadge value={m.status} />
                                                )}
                                            </div>
                                        </div>

                                        {canEditMilestones && (
                                            <div className="mt-2">
                                                <input
                                                    type="text"
                                                    value={draft.evaluationRemarks || ""}
                                                    onChange={(e) =>
                                                        updateDraftStage(m.stageOrder, {
                                                            evaluationRemarks: e.target.value
                                                        })
                                                    }
                                                    placeholder="Evaluation remarks / feedback (optional)..."
                                                    className="w-full rounded-lg border border-slate-200/80 bg-white px-2.5 py-1 text-xs text-slate-700 outline-none focus:border-[#0A4FD8]"
                                                />
                                            </div>
                                        )}

                                        {!canEditMilestones && m.evaluationRemarks && (
                                            <p className="mt-1.5 text-xs text-slate-600">
                                                <strong>Remarks:</strong> {m.evaluationRemarks}
                                            </p>
                                        )}

                                        {/* Expandable Full-Team Member Marks/Grades Grid */}
                                        {canEditMilestones && isTeamAllocation && isExpanded && (
                                            <div className="mt-3 rounded-lg border border-blue-100 bg-[#F7F9FE] p-3">
                                                <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[#23418F]">
                                                    Individual Team Member {activeEvalMode === "MARKS" ? "Marks" : "Grades"} — Stage {m.stageOrder}
                                                </p>
                                                <div className="space-y-1.5">
                                                    {allocation.members.map((mem) => {
                                                        const md = draft.memberDrafts?.[mem.id] || {};
                                                        return (
                                                            <div
                                                                key={mem.id}
                                                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-white px-3 py-1.5 text-xs"
                                                            >
                                                                <span className="font-semibold text-slate-800">
                                                                    {mem.name}{" "}
                                                                    <span className="font-mono text-[11px] font-normal text-slate-400">
                                                                        ({mem.collegeId})
                                                                    </span>
                                                                    {mem.isLeader && (
                                                                        <span className="ml-1.5 text-[10px] font-semibold text-amber-700">
                                                                            Leader
                                                                        </span>
                                                                    )}
                                                                </span>

                                                                <div className="flex items-center gap-2">
                                                                    {activeEvalMode === "MARKS" ? (
                                                                        <div className="flex items-center gap-1">
                                                                            <input
                                                                                type="number"
                                                                                min={0}
                                                                                max={Number(
                                                                                    md.maxMarks ||
                                                                                        draft.maxMarks ||
                                                                                        100
                                                                                )}
                                                                                step="0.5"
                                                                                value={md.marksObtained ?? ""}
                                                                                onChange={(e) =>
                                                                                    updateMemberDraft(
                                                                                        m.stageOrder,
                                                                                        mem.id,
                                                                                        {
                                                                                            marksObtained:
                                                                                                e.target.value,
                                                                                            maxMarks:
                                                                                                md.maxMarks ||
                                                                                                draft.maxMarks ||
                                                                                                "100"
                                                                                        }
                                                                                    )
                                                                                }
                                                                                placeholder="Marks"
                                                                                className="w-16 rounded border border-slate-200 px-2 py-0.5 text-center font-semibold text-slate-800 outline-none focus:border-[#0A4FD8]"
                                                                            />
                                                                            <span className="text-slate-400">
                                                                                / {md.maxMarks || draft.maxMarks || 100}
                                                                            </span>
                                                                        </div>
                                                                    ) : (
                                                                        <select
                                                                            value={md.grade || ""}
                                                                            onChange={(e) =>
                                                                                updateMemberDraft(
                                                                                    m.stageOrder,
                                                                                    mem.id,
                                                                                    { grade: e.target.value }
                                                                                )
                                                                            }
                                                                            className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-semibold text-[#23418F] outline-none"
                                                                        >
                                                                            <option value="">-- Grade --</option>
                                                                            {GRADE_OPTIONS.map((g) => (
                                                                                <option key={g} value={g}>
                                                                                    {g}
                                                                                </option>
                                                                            ))}
                                                                        </select>
                                                                    )}

                                                                    <input
                                                                        type="text"
                                                                        value={md.remarks || ""}
                                                                        onChange={(e) =>
                                                                            updateMemberDraft(
                                                                                m.stageOrder,
                                                                                mem.id,
                                                                                { remarks: e.target.value }
                                                                            )
                                                                        }
                                                                        placeholder="Member note..."
                                                                        className="w-36 rounded border border-slate-200 px-2 py-0.5 text-xs outline-none focus:border-[#0A4FD8]"
                                                                    />
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Modal Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
                    {canEditMilestones ? (
                        <span className="text-xs text-slate-500">
                            {hasUnsavedStageEdits
                                ? "Unsaved milestone / evaluation changes"
                                : "Changes are saved together cleanly via Save Evaluation"}
                        </span>
                    ) : (
                        <span />
                    )}
                    <div className="flex items-center gap-2.5">
                        {canEditMilestones && (
                            <button
                                type="button"
                                disabled={savingKey !== null}
                                onClick={handleSaveAllMilestones}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0A4FD8] px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
                            >
                                <Save size={15} />
                                {savingKey === "bulk-milestones"
                                    ? "Saving..."
                                    : isTeamAllocation
                                      ? "Save Full Team Evaluation"
                                      : "Save Evaluation"}
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={onClose}
                            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
                        >
                            Close
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default AllocationDetailModal;
