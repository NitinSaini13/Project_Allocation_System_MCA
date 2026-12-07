import { useState } from "react";
import { X } from "lucide-react";

import TagInput from "./TagInput";

const inputClass =
    "h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-[13px] text-slate-700 outline-none transition focus:border-[#23418F] focus:ring-2 focus:ring-blue-100";

const textareaClass =
    "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-700 outline-none transition focus:border-[#23418F] focus:ring-2 focus:ring-blue-100";

const labelClass =
    "mb-1.5 block text-[12px] font-semibold text-slate-700";

const DIFFICULTIES = [
    { value: "EASY", label: "Easy" },
    { value: "INTERMEDIATE", label: "Intermediate" },
    { value: "ADVANCED", label: "Advanced" },
];
const DIFFICULTY_VALUES = DIFFICULTIES.map((d) => d.value);

const toFormState = (project) => ({
    title: project?.title || "",
    description: project?.description || "",
    category_id: project?.category_id ? String(project.category_id) : "",
    sdg_id: project?.sdg_id ? String(project.sdg_id) : "",
    domain_id: project?.domain_id ? String(project.domain_id) : "",
    custom_domain: "",
    difficulty: project?.difficulty || "INTERMEDIATE",
    tags: Array.isArray(project?.tags) ? [...project.tags] : [],
    allow_multiple_teams: project
        ? Boolean(project.allow_multiple_teams ?? project.multi_team_eligible)
        : false,
});

function ProjectFormModal({ open, project = null, lookups, onSubmit, onClose, loading = false }) {
    // Inner body mounts fresh every time the modal opens, so form state
    // always starts from `project` (edit) or empty (create) — no reset
    // effect needed.
    if (!open) return null;

    return (
        <ProjectFormBody
            initial={toFormState(project)}
            isEdit={Boolean(project)}
            lookups={lookups}
            onSubmit={onSubmit}
            onClose={onClose}
            loading={loading}
        />
    );
}

function ProjectFormBody({ initial, isEdit, lookups, onSubmit, onClose, loading = false }) {
    const [form, setForm] = useState(initial);
    const [errors, setErrors] = useState({});

    const setField = (field, value) => {
        setForm((prev) => ({ ...prev, [field]: value }));
        setErrors((prev) => ({ ...prev, [field]: undefined }));
    };

    const validate = () => {
        const next = {};
        if (!form.title.trim()) next.title = "Title is required.";
        if (!form.description.trim()) next.description = "Description is required.";
        if (!form.category_id) next.category_id = "Category is required.";
        if (!form.sdg_id) next.sdg_id = "SDG is required.";
        if (!form.domain_id) next.domain_id = "Domain is required.";
        else if (form.domain_id === "OTHER" && !form.custom_domain.trim()) {
            next.custom_domain = "Please enter a custom domain.";
        }
        if (!DIFFICULTY_VALUES.includes(form.difficulty)) next.difficulty = "Invalid difficulty.";
        setErrors(next);
        return Object.keys(next).length === 0;
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!validate()) return;

        onSubmit({
            title: form.title.trim(),
            description: form.description.trim(),
            category_id: Number(form.category_id),
            sdg_id: Number(form.sdg_id),
            domain_id: form.domain_id === "OTHER" ? "OTHER" : Number(form.domain_id),
            custom_domain: form.domain_id === "OTHER" ? form.custom_domain.trim() : undefined,
            difficulty: form.difficulty,
            tags: form.tags,
            allow_multiple_teams: isEdit ? form.allow_multiple_teams : false,
        });
    };

    const selectOptions = (items) =>
        (items || []).map((item) => (
            <option key={item.id} value={item.id}>
                {item.name}
            </option>
        ));

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-xl">
                <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                    <div>
                        <h3 className="text-[16px] font-bold text-slate-900">
                            {isEdit ? "Edit Project" : "Add New Project"}
                        </h3>
                        <p className="text-[12px] text-slate-500">
                            {isEdit
                                ? "Changes are saved immediately; approval status is unchanged."
                                : "The project will be submitted for admin approval."}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                        aria-label="Close form"
                    >
                        <X size={18} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5">
                    <div className="space-y-4">
                        <div>
                            <label htmlFor="pf-title" className={labelClass}>
                                Project Title <span className="text-red-500">*</span>
                            </label>
                            <input
                                id="pf-title"
                                type="text"
                                value={form.title}
                                onChange={(e) => setField("title", e.target.value)}
                                placeholder="e.g. AI-Powered Attendance System"
                                className={inputClass}
                                maxLength={200}
                            />
                            {errors.title && (
                                <p className="mt-1 text-[11px] text-red-600">{errors.title}</p>
                            )}
                        </div>

                        <div>
                            <label htmlFor="pf-description" className={labelClass}>
                                Description <span className="text-red-500">*</span>
                            </label>
                            <textarea
                                id="pf-description"
                                value={form.description}
                                onChange={(e) => setField("description", e.target.value)}
                                placeholder="Describe the project idea, goals and expected outcome..."
                                rows={4}
                                className={textareaClass}
                            />
                            {errors.description && (
                                <p className="mt-1 text-[11px] text-red-600">{errors.description}</p>
                            )}
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <div>
                                <label htmlFor="pf-category" className={labelClass}>
                                    Category <span className="text-red-500">*</span>
                                </label>
                                <select
                                    id="pf-category"
                                    value={form.category_id}
                                    onChange={(e) => setField("category_id", e.target.value)}
                                    className={inputClass}
                                >
                                    <option value="">Select category</option>
                                    {selectOptions(lookups.categories)}
                                </select>
                                {errors.category_id && (
                                    <p className="mt-1 text-[11px] text-red-600">{errors.category_id}</p>
                                )}
                            </div>

                            <div>
                                <label htmlFor="pf-sdg" className={labelClass}>
                                    SDG <span className="text-red-500">*</span>
                                </label>
                                <select
                                    id="pf-sdg"
                                    value={form.sdg_id}
                                    onChange={(e) => setField("sdg_id", e.target.value)}
                                    className={inputClass}
                                >
                                    <option value="">Select SDG</option>
                                    {selectOptions(lookups.sdgs)}
                                </select>
                                {errors.sdg_id && (
                                    <p className="mt-1 text-[11px] text-red-600">{errors.sdg_id}</p>
                                )}
                            </div>

                            <div>
                                <label htmlFor="pf-domain" className={labelClass}>
                                    Domain <span className="text-red-500">*</span>
                                </label>
                                <select
                                    id="pf-domain"
                                    value={form.domain_id}
                                    onChange={(e) => setField("domain_id", e.target.value)}
                                    className={inputClass}
                                >
                                    <option value="">Select domain</option>
                                    {selectOptions(lookups.domains)}
                                    <option value="OTHER">Other</option>
                                </select>
                                {errors.domain_id && (
                                    <p className="mt-1 text-[11px] text-red-600">{errors.domain_id}</p>
                                )}
                            </div>
                        </div>

                        {form.domain_id === "OTHER" && (
                            <div>
                                <label htmlFor="pf-custom-domain" className={labelClass}>
                                    Custom Domain <span className="text-red-500">*</span>
                                </label>
                                <input
                                    id="pf-custom-domain"
                                    type="text"
                                    maxLength={100}
                                    value={form.custom_domain}
                                    onChange={(e) => setField("custom_domain", e.target.value)}
                                    placeholder="Enter custom domain (e.g. Cybersecurity)"
                                    className={inputClass}
                                />
                                {errors.custom_domain && (
                                    <p className="mt-1 text-[11px] text-red-600">{errors.custom_domain}</p>
                                )}
                            </div>
                        )}

                        <div>
                            <label htmlFor="pf-difficulty" className={labelClass}>
                                Difficulty <span className="text-red-500">*</span>
                            </label>
                            <select
                                id="pf-difficulty"
                                value={form.difficulty}
                                onChange={(e) => setField("difficulty", e.target.value)}
                                className={inputClass}
                            >
                                {DIFFICULTIES.map((d) => (
                                    <option key={d.value} value={d.value}>
                                        {d.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <span className={labelClass}>Tech Stack Tags</span>
                            <TagInput
                                tags={form.tags}
                                onChange={(tags) => setField("tags", tags)}
                            />
                        </div>

                        {isEdit && (
                            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                                <span>
                                    <span className="block text-[13px] font-semibold text-slate-800">
                                        Multi-team eligible
                                    </span>
                                    <span className="block text-[11px] text-slate-500">
                                        Allow more than one team to work on this project.
                                    </span>
                                </span>
                                <input
                                    type="checkbox"
                                    checked={form.allow_multiple_teams}
                                    onChange={(e) => setField("allow_multiple_teams", e.target.checked)}
                                    className="h-5 w-5 cursor-pointer accent-[#23418F]"
                                />
                            </label>
                        )}
                    </div>
                </form>

                <div className="flex justify-end gap-3 border-t border-slate-100 px-6 py-4">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={loading}
                        className="rounded-lg border border-slate-200 px-4 py-2 text-[13px] font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={loading}
                        className="rounded-lg bg-[#23418F] px-5 py-2 text-[13px] font-semibold text-white transition hover:bg-[#1b3577] disabled:opacity-60"
                    >
                        {loading ? "Saving..." : isEdit ? "Save Changes" : "Submit Project"}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default ProjectFormModal;
