import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Eye, Lightbulb, Pencil, Plus, Save, X } from "lucide-react";
import TagInput from "../project-ideas/TagInput";
import { submitStudentIdea, updateStudentIdea } from "../../services/studentIdeaService";

const EMPTY_FORM = {
    title: "",
    description: "",
    problemStatement: "",
    proposedSolution: "",
    technologyStack: [],
    expectedOutcome: "",
};

const formatSubmittedDate = (value) => {
    if (!value) return "—";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return "—";
    return parsed.toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

export default function StudentIdeaSection({
    ideas = [],
    onIdeasChange,
    onToast,
}) {
    const [showForm, setShowForm] = useState(ideas.length === 0);
    const [editingIdea, setEditingIdea] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [submitting, setSubmitting] = useState(false);
    const [viewingIdea, setViewingIdea] = useState(null);

    const openCreateForm = () => {
        setEditingIdea(null);
        setForm(EMPTY_FORM);
        setShowForm(true);
    };

    const openEditForm = (idea) => {
        setEditingIdea(idea);
        setForm({
            title: idea.title || "",
            description: idea.description || "",
            problemStatement: idea.problemStatement || "",
            proposedSolution: idea.proposedSolution || "",
            technologyStack: Array.isArray(idea.technologyStack)
                ? [...idea.technologyStack]
                : [],
            expectedOutcome: idea.expectedOutcome || "",
        });
        setShowForm(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.title.trim()) {
            onToast("Project Title is required.", "error");
            return;
        }
        if (form.technologyStack.length === 0) {
            onToast("Add at least one technology tag in Technology Stack.", "error");
            return;
        }

        const payload = {
            title: form.title.trim(),
            description: form.description.trim(),
            problemStatement: form.problemStatement.trim(),
            proposedSolution: form.proposedSolution.trim(),
            technologyStack: form.technologyStack,
            expectedOutcome: form.expectedOutcome.trim(),
        };

        try {
            setSubmitting(true);
            if (editingIdea) {
                const res = await updateStudentIdea(editingIdea.id, payload);
                const updated = res.idea;
                onIdeasChange?.((prev) =>
                    prev.map((item) => (item.id === updated.id ? updated : item))
                );
                onToast(res.message || "Project idea updated successfully.");
            } else {
                const res = await submitStudentIdea(payload);
                const created = res.idea;
                onIdeasChange?.((prev) => [created, ...prev]);
                onToast(res.message || "Project idea submitted successfully.");
            }
            setForm(EMPTY_FORM);
            setEditingIdea(null);
            setShowForm(false);
        } catch (err) {
            onToast(
                err.response?.data?.message || "Unable to save project idea.",
                "error"
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
                <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EDF3FF] text-[#1E3A8A]">
                        <Lightbulb size={20} />
                    </div>
                    <div>
                        <h2 className="text-base font-bold text-slate-900">
                            Submit Project Idea
                        </h2>
                        <p className="text-xs text-slate-500">
                            Submit and update your independent project ideas directly—they appear immediately in Browse Projects without approval.
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Link
                        to="/student/projects"
                        className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-[#EDF3FF] px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] hover:bg-blue-100"
                    >
                        Browse Projects
                        <ArrowRight size={13} />
                    </Link>
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">
                        Submitted Ideas: {ideas.length}
                    </span>
                    <button
                        type="button"
                        onClick={() => {
                            if (showForm && !editingIdea) {
                                setShowForm(false);
                            } else {
                                openCreateForm();
                            }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#172f73]"
                    >
                        {showForm && !editingIdea ? <X size={14} /> : <Plus size={14} />}
                        {showForm && !editingIdea ? "Hide Form" : "New Idea"}
                    </button>
                </div>
            </div>

            <div className="space-y-6 p-6">
                {/* Submit / Edit Idea Form */}
                {showForm && (
                    <form
                        onSubmit={handleSubmit}
                        className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-5"
                    >
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-slate-900">
                                    {editingIdea
                                        ? `Update Idea (${editingIdea.ideaCode})`
                                        : "Submit a Project Idea"}
                                </h3>
                                <p className="text-xs text-slate-500">
                                    Independent of team formation or project selection. Students may submit or update ideas anytime.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setShowForm(false);
                                    setEditingIdea(null);
                                    setForm(EMPTY_FORM);
                                }}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-600"
                                aria-label="Close idea form"
                            >
                                <X size={17} />
                            </button>
                        </div>

                        <div>
                            <label
                                htmlFor="si-title"
                                className="mb-1 block text-xs font-semibold text-slate-700"
                            >
                                Project Title *
                            </label>
                            <input
                                id="si-title"
                                type="text"
                                required
                                maxLength={200}
                                value={form.title}
                                onChange={(e) =>
                                    setForm((prev) => ({ ...prev, title: e.target.value }))
                                }
                                placeholder="e.g. Smart Campus Energy Optimization Platform"
                                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-800 outline-none focus:border-[#1E3A8A]"
                            />
                        </div>

                        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                            <div>
                                <label
                                    htmlFor="si-description"
                                    className="mb-1 block text-xs font-semibold text-slate-700"
                                >
                                    Project Description *
                                </label>
                                <textarea
                                    id="si-description"
                                    required
                                    rows={3}
                                    value={form.description}
                                    onChange={(e) =>
                                        setForm((prev) => ({
                                            ...prev,
                                            description: e.target.value,
                                        }))
                                    }
                                    placeholder="Summarize the scope, users, and core functionality..."
                                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-800 outline-none focus:border-[#1E3A8A]"
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="si-problem"
                                    className="mb-1 block text-xs font-semibold text-slate-700"
                                >
                                    Problem Statement *
                                </label>
                                <textarea
                                    id="si-problem"
                                    required
                                    rows={3}
                                    value={form.problemStatement}
                                    onChange={(e) =>
                                        setForm((prev) => ({
                                            ...prev,
                                            problemStatement: e.target.value,
                                        }))
                                    }
                                    placeholder="Describe the real-world gap or inefficiency being addressed..."
                                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-800 outline-none focus:border-[#1E3A8A]"
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="si-solution"
                                    className="mb-1 block text-xs font-semibold text-slate-700"
                                >
                                    Proposed Solution *
                                </label>
                                <textarea
                                    id="si-solution"
                                    required
                                    rows={3}
                                    value={form.proposedSolution}
                                    onChange={(e) =>
                                        setForm((prev) => ({
                                            ...prev,
                                            proposedSolution: e.target.value,
                                        }))
                                    }
                                    placeholder="Outline the architecture, workflow, or technical approach..."
                                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-800 outline-none focus:border-[#1E3A8A]"
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="si-outcome"
                                    className="mb-1 block text-xs font-semibold text-slate-700"
                                >
                                    Expected Outcome *
                                </label>
                                <textarea
                                    id="si-outcome"
                                    required
                                    rows={3}
                                    value={form.expectedOutcome}
                                    onChange={(e) =>
                                        setForm((prev) => ({
                                            ...prev,
                                            expectedOutcome: e.target.value,
                                        }))
                                    }
                                    placeholder="List deliverables, measurable impact, or deployment goal..."
                                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-800 outline-none focus:border-[#1E3A8A]"
                                />
                            </div>
                        </div>

                        <div>
                            <span className="mb-1 block text-xs font-semibold text-slate-700">
                                Technology Stack *
                            </span>
                            <TagInput
                                tags={form.technologyStack}
                                onChange={(nextTags) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        technologyStack: nextTags,
                                    }))
                                }
                                placeholder="Type React, Node.js, Python, MySQL and press Enter"
                            />
                        </div>

                        <div className="flex flex-wrap justify-end gap-2.5 pt-1">
                            <button
                                type="button"
                                onClick={() => {
                                    setShowForm(false);
                                    setEditingIdea(null);
                                    setForm(EMPTY_FORM);
                                }}
                                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={submitting}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E3A8A] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#172f73] disabled:opacity-60"
                            >
                                <Save size={14} />
                                {submitting
                                    ? "Saving..."
                                    : editingIdea
                                      ? "Update Idea"
                                      : "Submit Project Idea"}
                            </button>
                        </div>
                    </form>
                )}

                {/* Submitted Ideas Listing */}
                {ideas.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/40 p-8 text-center">
                        <p className="text-sm font-semibold text-slate-700">
                            No project ideas submitted yet
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                            Submit your own project idea above. Faculty and Admin can view your submissions directly.
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        {ideas.map((idea) => (
                            <article
                                key={idea.id}
                                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300"
                            >
                                <div>
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="rounded-md bg-[#EDF3FF] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1E3A8A]">
                                            {idea.ideaCode}
                                        </span>
                                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                                            Submitted
                                        </span>
                                    </div>

                                    <h3 className="mt-2.5 text-sm font-bold text-slate-900">
                                        {idea.title}
                                    </h3>
                                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">
                                        {idea.description}
                                    </p>

                                    {idea.technologyStack?.length > 0 && (
                                        <div className="mt-3 flex flex-wrap gap-1.5">
                                            {idea.technologyStack.map((tech) => (
                                                <span
                                                    key={tech}
                                                    className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                                                >
                                                    {tech}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                                    <span className="text-[11px] text-slate-400">
                                        Submitted {formatSubmittedDate(idea.submittedAt)}
                                    </span>

                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setViewingIdea(idea)}
                                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11.5px] font-semibold text-slate-700 hover:bg-slate-50"
                                        >
                                            <Eye size={13} />
                                            View
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => openEditForm(idea)}
                                            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-[#EDF3FF] px-2.5 py-1 text-[11.5px] font-semibold text-[#1E3A8A] hover:bg-blue-100"
                                        >
                                            <Pencil size={13} />
                                            Edit
                                        </button>
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </div>

            {/* View Idea Details Modal */}
            {viewingIdea && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setViewingIdea(null);
                    }}
                >
                    <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
                        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-4">
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="rounded-md bg-[#EDF3FF] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1E3A8A]">
                                        {viewingIdea.ideaCode}
                                    </span>
                                    <span className="text-xs text-slate-500">
                                        Submitted {formatSubmittedDate(viewingIdea.submittedAt)}
                                    </span>
                                </div>
                                <h3 className="mt-2 text-lg font-bold text-slate-900">
                                    {viewingIdea.title}
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setViewingIdea(null)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                                aria-label="Close idea details"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 text-sm">
                            <div>
                                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                                    Project Description
                                </h4>
                                <p className="mt-1 whitespace-pre-wrap text-slate-700">
                                    {viewingIdea.description}
                                </p>
                            </div>
                            <div>
                                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                                    Problem Statement
                                </h4>
                                <p className="mt-1 whitespace-pre-wrap text-slate-700">
                                    {viewingIdea.problemStatement}
                                </p>
                            </div>
                            <div>
                                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                                    Proposed Solution
                                </h4>
                                <p className="mt-1 whitespace-pre-wrap text-slate-700">
                                    {viewingIdea.proposedSolution}
                                </p>
                            </div>
                            <div>
                                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                                    Technology Stack
                                </h4>
                                <div className="mt-1.5 flex flex-wrap gap-1.5">
                                    {viewingIdea.technologyStack?.map((tech) => (
                                        <span
                                            key={tech}
                                            className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
                                        >
                                            {tech}
                                        </span>
                                    ))}
                                </div>
                            </div>
                            <div>
                                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                                    Expected Outcome
                                </h4>
                                <p className="mt-1 whitespace-pre-wrap text-slate-700">
                                    {viewingIdea.expectedOutcome}
                                </p>
                            </div>
                        </div>

                        <div className="flex justify-end gap-2 border-t border-slate-100 px-6 py-4">
                            <button
                                type="button"
                                onClick={() => setViewingIdea(null)}
                                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                                Close
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    const target = viewingIdea;
                                    setViewingIdea(null);
                                    openEditForm(target);
                                }}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#172f73]"
                            >
                                <Pencil size={13} />
                                Edit Idea
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
}
