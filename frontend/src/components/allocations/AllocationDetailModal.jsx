import { useEffect, useState } from "react";
import {
    X,
    Check,
    CheckCircle2,
    Clock,
    CircleDot,
    Calendar,
    Users,
    UserRound,
    Building2
} from "lucide-react";
import AllocationStatusBadge from "./AllocationStatusBadge";
import { isSmallMilestone } from "../../utils/formatLabel";
import {
    assignAllocationFaculty,
    decidePendingAllocation,
    getAssignmentOptions,
    updateMilestoneStage
} from "../../services/allocationService";

function AllocationDetailModal({
    allocation,
    currentUser,
    onClose,
    onUpdated
}) {
    const [savingKey, setSavingKey] = useState(null);
    const [error, setError] = useState("");
    const [facultyOptions, setFacultyOptions] = useState([]);
    const [mentorOverride, setMentorOverride] = useState(null);

    const isAdmin = currentUser?.role === "ADMIN";
    const allocationId = allocation?.id;
    const allocationFacultyId = allocation?.facultyId;
    const selectedMentorId =
        mentorOverride && mentorOverride.allocationId === allocationId
            ? mentorOverride.value
            : allocationFacultyId
              ? String(allocationFacultyId)
              : "";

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
        (currentUser?.role === "FACULTY" &&
            Number(allocation.facultyId) === Number(currentUser?.id));

    const canEditMilestones =
        isSupervisorOrAdmin &&
        allocation.status !== "CHANGED" &&
        allocation.status !== "PENDING_APPROVAL";

    const handleMilestoneUpdate = async (stageOrder, nextStatus, dueDate) => {
        try {
            setError("");
            setSavingKey(`stage-${stageOrder}`);
            const res = await updateMilestoneStage(allocation.id, stageOrder, {
                status: nextStatus,
                dueDate
            });
            onUpdated?.(res.allocation);
        } catch (err) {
            setError(err.response?.data?.message || "Failed to update milestone.");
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

                    {/* Milestones */}
                    <div>
                        <div className="mb-3 flex items-center justify-between">
                            <h3 className="text-sm font-bold text-slate-900">
                                Milestone Progress ({allocation.progressPercent}%)
                            </h3>
                            {canEditMilestones && (
                                <span className="text-xs text-slate-500">
                                    Update stage status or due date below
                                </span>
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
                                const isCompleted = m.status === "COMPLETED";
                                const isCurrent = m.status === "CURRENT";
                                return (
                                    <div
                                        key={m.id || m.stageOrder}
                                        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border ${
                                            isMinor
                                                ? "ml-4 border-slate-200/80 bg-slate-50/75 px-3.5 py-2.5"
                                                : "border-slate-200 bg-white px-4 py-3.5 shadow-2xs"
                                        }`}
                                    >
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
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            {canEditMilestones ? (
                                                <>
                                                    <input
                                                        type="date"
                                                        defaultValue={m.dueDate || ""}
                                                        disabled={savingKey !== null}
                                                        onBlur={(e) => {
                                                            const val = e.target.value || null;
                                                            if (val !== (m.dueDate || null)) {
                                                                handleMilestoneUpdate(m.stageOrder, m.status, val);
                                                            }
                                                        }}
                                                        className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-700 outline-none focus:border-[#0A4FD8]"
                                                    />
                                                    <select
                                                        value={m.status}
                                                        disabled={savingKey !== null}
                                                        onChange={(e) =>
                                                            handleMilestoneUpdate(
                                                                m.stageOrder,
                                                                e.target.value,
                                                                m.dueDate
                                                            )
                                                        }
                                                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 outline-none focus:border-[#0A4FD8]"
                                                    >
                                                        <option value="UPCOMING">Upcoming</option>
                                                        <option value="CURRENT">Current</option>
                                                        <option value="COMPLETED">Completed</option>
                                                    </select>
                                                </>
                                            ) : (
                                                <AllocationStatusBadge value={m.status} />
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Modal Footer */}
                <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-6 py-3.5">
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
    );
}

export default AllocationDetailModal;
