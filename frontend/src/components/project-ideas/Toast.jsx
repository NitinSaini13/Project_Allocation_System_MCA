import { CheckCircle2, AlertCircle, X } from "lucide-react";

function Toast({ toast, onClose }) {
    if (!toast) return null;

    const isError = toast.type === "error";
    const Icon = isError ? AlertCircle : CheckCircle2;

    return (
        <div
            className={`fixed bottom-6 right-6 z-50 flex max-w-sm items-start gap-3 rounded-xl border px-4 py-3 shadow-lg ${
                isError
                    ? "border-red-200 bg-red-50 text-red-700"
                    : "border-emerald-200 bg-emerald-50 text-emerald-700"
            }`}
            role="status"
        >
            <Icon size={18} className="mt-0.5 shrink-0" />
            <p className="flex-1 text-[13px] font-medium">{toast.message}</p>
            <button
                type="button"
                onClick={onClose}
                className="text-slate-400 transition hover:text-slate-600"
                aria-label="Dismiss notification"
            >
                <X size={16} />
            </button>
        </div>
    );
}

export default Toast;
