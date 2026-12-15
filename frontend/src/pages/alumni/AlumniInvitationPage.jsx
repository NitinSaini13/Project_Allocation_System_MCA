import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CheckCircle2, AlertCircle } from "lucide-react";

import api from "../../services/authService";
import TagInput from "../../components/project-ideas/TagInput";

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

function AlumniInvitationPage() {
    const [searchParams] = useSearchParams();
    const token = searchParams.get("token");

    const [alumni, setAlumni] = useState(null);

    const [lookups, setLookups] = useState({
        categories: [],
        sdgs: [],
        domains: [],
    });

    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [form, setForm] = useState({
        title: "",
        description: "",
        category_id: "",
        sdg_id: "",
        domain_id: "",
        custom_domain: "",
        difficulty: "INTERMEDIATE",
        tags: [],
    });

    const [errors, setErrors] = useState({});

    useEffect(() => {
        const initializePage = async () => {
            if (!token) {
                setError("Invitation token is missing.");
                setLoading(false);
                return;
            }

            try {
                const [verifyResponse, lookupResponse] = await Promise.all([
                    api.get("/alumni/invitation/verify", {
                        params: { token },
                    }),
                    api.get("/alumni/invitation/lookups"),
                ]);

                setAlumni(verifyResponse.data.alumni);
                setLookups(lookupResponse.data.data);
            } catch (err) {
                setError(
                    err.response?.data?.message ||
                    "Unable to verify your invitation."
                );
            } finally {
                setLoading(false);
            }
        };

        initializePage();
    }, [token]);

    const setField = (field, value) => {
        setForm((prev) => ({
            ...prev,
            [field]: value,
        }));

        setErrors((prev) => ({
            ...prev,
            [field]: undefined,
        }));
    };

    const validate = () => {
        const next = {};

        if (!form.title.trim()) {
            next.title = "Title is required.";
        }

        if (!form.description.trim()) {
            next.description = "Description is required.";
        }

        if (!form.category_id) {
            next.category_id = "Category is required.";
        }

        if (!form.sdg_id) {
            next.sdg_id = "SDG is required.";
        }

        if (!form.domain_id) {
            next.domain_id = "Domain is required.";
        } else if (form.domain_id === "OTHER" && !form.custom_domain.trim()) {
            next.custom_domain = "Please specify the custom domain.";
        }

        if (!DIFFICULTY_VALUES.includes(form.difficulty)) {
            next.difficulty = "Invalid difficulty.";
        }

        setErrors(next);
        return Object.keys(next).length === 0;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (submitting || !validate()) return;

        setSubmitting(true);
        setError("");

        try {
            const payload = {
                title: form.title.trim(),
                description: form.description.trim(),
                category_id: Number(form.category_id),
                sdg_id: Number(form.sdg_id),
                domain_id:
                    form.domain_id === "OTHER"
                        ? "OTHER"
                        : Number(form.domain_id),
                custom_domain:
                    form.domain_id === "OTHER"
                        ? form.custom_domain.trim()
                        : undefined,
                difficulty: form.difficulty,
                tags: form.tags,
            };

            const response = await api.post(
                `/alumni/invitation/${token}/submit`,
                payload
            );

            setSuccess(
                response.data.message ||
                "Your project idea has been submitted successfully."
            );
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to submit your project idea."
            );
        } finally {
            setSubmitting(false);
        }
    };

    const selectOptions = (items) =>
        (items || []).map((item) => (
            <option key={item.id} value={item.id}>
                {item.name}
            </option>
        ));

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-slate-50">
                <p className="text-sm font-medium text-slate-500">
                    Verifying your invitation...
                </p>
            </div>
        );
    }

    if (success) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
                <div className="w-full max-w-lg rounded-2xl bg-white p-8 text-center shadow-lg">
                    <CheckCircle2
                        size={54}
                        className="mx-auto mb-4 text-green-600"
                    />

                    <h2 className="text-xl font-bold text-slate-900">
                        Submission Successful!
                    </h2>

                    <p className="mt-3 text-sm text-slate-600">
                        {success}
                    </p>

                    <p className="mt-2 text-xs text-slate-500">
                        Your project idea has been saved directly to the Project Allocation System directory.
                    </p>
                </div>
            </div>
        );
    }

    if (!alumni) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
                <div className="w-full max-w-md rounded-2xl bg-white p-7 text-center shadow-lg">
                    <AlertCircle
                        size={42}
                        className="mx-auto mb-3 text-red-500"
                    />

                    <h2 className="text-lg font-bold text-slate-900">
                        Invitation Error
                    </h2>

                    <p className="mt-2 text-sm text-red-600">
                        {error || "Your invitation could not be verified."}
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 px-4 py-8 sm:py-12">
            <div className="mx-auto w-full max-w-3xl">

                {/* Header */}
                <div className="mb-6 text-center">
                    <h1 className="text-2xl font-bold text-[#23418F]">
                        Project Allocation System Alumni Portal
                    </h1>

                    <p className="mt-2 text-sm text-slate-500">
                        Welcome back! Share your experience and project ideas
                        with your institution.
                    </p>
                </div>

                {/* Alumni Profile */}
                <div className="mb-5 rounded-xl border border-blue-100 bg-blue-50 px-5 py-4">
                    <p className="text-sm font-semibold text-slate-800">
                        Welcome, {alumni.name}!
                    </p>

                    <div className="mt-2 grid grid-cols-1 gap-2 text-xs text-slate-600 sm:grid-cols-2">
                        <p>
                            <span className="font-semibold">Name:</span>{" "}
                            {alumni.name}
                        </p>

                        <p>
                            <span className="font-semibold">Email:</span>{" "}
                            {alumni.email}
                        </p>
                    </div>
                </div>

                {/* Project Form */}
                <div className="overflow-hidden rounded-2xl bg-white shadow-lg">

                    <div className="border-b border-slate-100 px-6 py-5">
                        <h2 className="text-[17px] font-bold text-slate-900">
                            Submit Your Project Idea
                        </h2>

                        <p className="mt-1 text-xs text-slate-500">
                            Fill in the details below. Your submission will
                            be sent to the admin for approval.
                        </p>
                    </div>

                    <form onSubmit={handleSubmit}>
                        <div className="space-y-5 px-6 py-6">

                            {error && (
                                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-600">
                                    {error}
                                </div>
                            )}

                            {/* Title */}
                            <div>
                                <label htmlFor="alumni-title" className={labelClass}>
                                    Project Title <span className="text-red-500">*</span>
                                </label>

                                <input
                                    id="alumni-title"
                                    type="text"
                                    value={form.title}
                                    onChange={(e) =>
                                        setField("title", e.target.value)
                                    }
                                    placeholder="e.g. AI-Powered Attendance System"
                                    className={inputClass}
                                    maxLength={200}
                                />

                                {errors.title && (
                                    <p className="mt-1 text-[11px] text-red-600">
                                        {errors.title}
                                    </p>
                                )}
                            </div>

                            {/* Description */}
                            <div>
                                <label htmlFor="alumni-description" className={labelClass}>
                                    Description <span className="text-red-500">*</span>
                                </label>

                                <textarea
                                    id="alumni-description"
                                    value={form.description}
                                    onChange={(e) =>
                                        setField("description", e.target.value)
                                    }
                                    placeholder="Describe the project idea, goals and expected outcome..."
                                    rows={4}
                                    className={textareaClass}
                                />

                                {errors.description && (
                                    <p className="mt-1 text-[11px] text-red-600">
                                        {errors.description}
                                    </p>
                                )}
                            </div>

                            {/* Category, SDG, Domain */}
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

                                <div>
                                    <label htmlFor="alumni-category" className={labelClass}>
                                        Category <span className="text-red-500">*</span>
                                    </label>

                                    <select
                                        id="alumni-category"
                                        value={form.category_id}
                                        onChange={(e) =>
                                            setField("category_id", e.target.value)
                                        }
                                        className={inputClass}
                                    >
                                        <option value="">Select category</option>
                                        {selectOptions(lookups.categories)}
                                    </select>

                                    {errors.category_id && (
                                        <p className="mt-1 text-[11px] text-red-600">
                                            {errors.category_id}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label htmlFor="alumni-sdg" className={labelClass}>
                                        SDG <span className="text-red-500">*</span>
                                    </label>

                                    <select
                                        id="alumni-sdg"
                                        value={form.sdg_id}
                                        onChange={(e) =>
                                            setField("sdg_id", e.target.value)
                                        }
                                        className={inputClass}
                                    >
                                        <option value="">Select SDG</option>
                                        {selectOptions(lookups.sdgs)}
                                    </select>

                                    {errors.sdg_id && (
                                        <p className="mt-1 text-[11px] text-red-600">
                                            {errors.sdg_id}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label htmlFor="alumni-domain" className={labelClass}>
                                        Domain <span className="text-red-500">*</span>
                                    </label>

                                    <select
                                        id="alumni-domain"
                                        value={form.domain_id}
                                        onChange={(e) =>
                                            setField("domain_id", e.target.value)
                                        }
                                        className={inputClass}
                                    >
                                        <option value="">Select domain</option>
                                        {selectOptions(lookups.domains)}
                                        <option value="OTHER">Other</option>
                                    </select>

                                    {errors.domain_id && (
                                        <p className="mt-1 text-[11px] text-red-600">
                                            {errors.domain_id}
                                        </p>
                                    )}
                                </div>
                            </div>

                            {form.domain_id === "OTHER" && (
                                <div>
                                    <label htmlFor="alumni-custom-domain" className={labelClass}>
                                        Custom Domain <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        id="alumni-custom-domain"
                                        type="text"
                                        maxLength={100}
                                        value={form.custom_domain}
                                        onChange={(e) =>
                                            setField("custom_domain", e.target.value)
                                        }
                                        placeholder="Enter custom domain (e.g. Cybersecurity)"
                                        className={inputClass}
                                    />
                                    {errors.custom_domain && (
                                        <p className="mt-1 text-[11px] text-red-600">
                                            {errors.custom_domain}
                                        </p>
                                    )}
                                </div>
                            )}

                            {/* Difficulty */}
                            <div>
                                <label htmlFor="alumni-difficulty" className={labelClass}>
                                    Difficulty <span className="text-red-500">*</span>
                                </label>

                                <select
                                    id="alumni-difficulty"
                                    value={form.difficulty}
                                    onChange={(e) =>
                                        setField("difficulty", e.target.value)
                                    }
                                    className={inputClass}
                                >
                                    {DIFFICULTIES.map((d) => (
                                        <option key={d.value} value={d.value}>
                                            {d.label}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Tech Stack Tags */}
                            <div>
                                <span className={labelClass}>
                                    Tech Stack Tags
                                </span>

                                <TagInput
                                    tags={form.tags}
                                    onChange={(tags) => setField("tags", tags)}
                                />
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="flex justify-end border-t border-slate-100 px-6 py-4">
                            <button
                                type="submit"
                                disabled={submitting}
                                className="rounded-lg bg-[#23418F] px-6 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#1b3577] disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {submitting ? "Submitting..." : "Submit Project"}
                            </button>
                        </div>
                    </form>
                </div>

                <p className="mt-4 text-center text-[11px] text-slate-400">
                    Project Allocation System Alumni Engagement Portal
                </p>
            </div>
        </div>
    );
}

export default AlumniInvitationPage;