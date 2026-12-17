import { useEffect, useRef, useState } from "react";
import { ChevronDown, X } from "lucide-react";

import TagInput from "./TagInput";
import { formatSdgLabel } from "../../utils/formatLabel";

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
    // Multi-SDG: prefill from project.sdgs (new API shape) or fall back to
    // the legacy single sdg_id so old payloads still edit correctly.
    sdg_ids: Array.isArray(project?.sdgs) && project.sdgs.length > 0
        ? project.sdgs.map((s) => Number(s.id))
        : project?.sdg_id
          ? [Number(project.sdg_id)]
          : [],
    domain_id: project?.domain_id ? String(project.domain_id) : "",
    custom_domain: "",
    difficulty: project?.difficulty || "INTERMEDIATE",
    tags: Array.isArray(project?.tags) ? [...project.tags] : [],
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
    const [sdgOpen, setSdgOpen] = useState(false);
    const sdgPickerRef = useRef(null);

    // Close the SDG picker on outside click.
    useEffect(() => {
        if (!sdgOpen) return undefined;
        const onDocMouseDown = (e) => {
            if (sdgPickerRef.current && !sdgPickerRef.current.contains(e.target)) {
                setSdgOpen(false);
            }
        };
        document.addEventListener("mousedown", onDocMouseDown);
        return () => document.removeEventListener("mousedown", onDocMouseDown);
    }, [sdgOpen]);

    const setField = (field, value) => {
        setForm((prev) => ({ ...prev, [field]: value }));
        setErrors((prev) => ({ ...prev, [field]: undefined }));
    };

    const toggleSdg = (sdgId) => {
        setField(
            "sdg_ids",
            form.sdg_ids.includes(sdgId)
                ? form.sdg_ids.filter((id) => id !== sdgId)
                : [...form.sdg_ids, sdgId]
        );
    };

    const validate = () => {
        const next = {};
        if (!form.title.trim()) next.title = "Title is required.";
        if (!form.description.trim()) next.description = "Description is required.";
        if (!form.category_id) next.category_id = "Category is required.";
        if (!form.sdg_ids || form.sdg_ids.length === 0) next.sdg_ids = "At least one SDG is required.";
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
            sdg_id: form.sdg_ids[0],
            sdg_ids: form.sdg_ids,
            domain_id: form.domain_id === "OTHER" ? "OTHER" : Number(form.domain_id),
            custom_domain: form.domain_id === "OTHER" ? form.custom_domain.trim() : undefined,
            difficulty: form.difficulty,
            tags: form.tags,
        });
    };

    const selectOptions = (items, formatLabel = (item) => item.name) =>
        (items || []).map((item) => (
            <option key={item.id} value={item.id}>
                {formatLabel(item)}
            </option>
        ));

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div
                className="flex resize overflow-auto rounded-2xl bg-white shadow-xl"
                style={{
                    flexDirection: "column",
                    width: "min(900px, 95vw)",
                    height: "max(560px, 85vh)",
                    minWidth: "560px",
                    minHeight: "480px",
                    maxWidth: "95vw",
                    maxHeight: "95vh",
                }}
            >
                <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                    <div>
                        <h3 className="text-[16px] font-bold text-slate-900">
                            {isEdit ? "Edit Project" : "Add New Project"}
                        </h3>
                        <p className="text-[12px] text-slate-500">
                            {isEdit
                                ? "Changes are saved immediately."
                                : "The project will be published to the project directory immediately."}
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

                <form onSubmit={handleSubmit} className="min-h-0 flex-1 overflow-y-auto px-6 pb-20 pt-5">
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
                                <span className={labelClass}>
                                    SDG <span className="text-red-500">*</span>
                                </span>
                                <div className="relative" ref={sdgPickerRef}>
                                    <button
                                        type="button"
                                        onClick={() => setSdgOpen((open) => !open)}
                                        className="flex min-h-10 w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-left text-[13px] text-slate-700 outline-none transition focus:border-[#23418F] focus:ring-2 focus:ring-blue-100"
                                    >
                                        <span className="flex min-w-0 flex-1 flex-wrap gap-1">
                                            {form.sdg_ids.length === 0 ? (
                                                <span className="text-slate-400">Select SDGs</span>
                                            ) : (
                                                form.sdg_ids.map((id) => {
                                                    const opt = (lookups.sdgs || []).find(
                                                        (o) => Number(o.id) === id
                                                    );
                                                    return opt ? (
                                                        <span
                                                            key={id}
                                                            className="rounded-md bg-[#EEF4FF] px-1.5 py-0.5 text-[11px] font-medium text-[#1E40AF]"
                                                        >
                                                            {opt.code || formatSdgLabel(opt)}
                                                        </span>
                                                    ) : null;
                                                })
                                            )}
                                        </span>
                                        <ChevronDown
                                            size={16}
                                            className={`shrink-0 text-slate-400 transition ${sdgOpen ? "rotate-180" : ""}`}
                                        />
                                    </button>
                                    {sdgOpen && (
                                        <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-60 overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                                            {(lookups.sdgs || []).map((opt) => {
                                                const checked = form.sdg_ids.includes(Number(opt.id));
                                                return (
                                                    <label
                                                        key={opt.id}
                                                        className="flex cursor-pointer items-center gap-2 px-3 py-2 text-[13px] text-slate-700 hover:bg-slate-50"
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={() => toggleSdg(Number(opt.id))}
                                                            className="h-4 w-4 shrink-0 accent-[#23418F]"
                                                        />
                                                        <span className="truncate">
                                                            {formatSdgLabel(opt)}
                                                        </span>
                                                    </label>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                                {errors.sdg_ids && (
                                    <p className="mt-1 text-[11px] text-red-600">{errors.sdg_ids}</p>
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
