import { useState } from "react";
import { X, Plus } from "lucide-react";

const MAX_TAGS = 15;
const MAX_TAG_LENGTH = 50;

function TagInput({ tags = [], onChange, placeholder = "Add a tech tag and press Enter" }) {
    const [value, setValue] = useState("");

    const addTag = () => {
        const tag = value.trim();
        if (!tag) return;
        if (tags.length >= MAX_TAGS) return;
        if (tags.some((t) => t.toLowerCase() === tag.toLowerCase())) {
            setValue("");
            return;
        }
        onChange([...tags, tag.slice(0, MAX_TAG_LENGTH)]);
        setValue("");
    };

    const removeTag = (index) => {
        onChange(tags.filter((_, i) => i !== index));
    };

    const handleKeyDown = (e) => {
        if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            addTag();
        } else if (e.key === "Backspace" && !value && tags.length > 0) {
            removeTag(tags.length - 1);
        }
    };

    return (
        <div>
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 transition focus-within:border-[#23418F] focus-within:ring-2 focus-within:ring-blue-100">
                {tags.map((tag, index) => (
                    <span
                        key={`${tag}-${index}`}
                        className="inline-flex items-center gap-1 rounded-md bg-[#EDF3FF] px-2 py-1 text-[11px] font-semibold text-[#23418F]"
                    >
                        {tag}
                        <button
                            type="button"
                            onClick={() => removeTag(index)}
                            className="text-[#23418F]/60 transition hover:text-red-600"
                            aria-label={`Remove tag ${tag}`}
                        >
                            <X size={12} />
                        </button>
                    </span>
                ))}

                {tags.length < MAX_TAGS && (
                    <>
                        <input
                            type="text"
                            value={value}
                            onChange={(e) => setValue(e.target.value)}
                            onKeyDown={handleKeyDown}
                            onBlur={addTag}
                            placeholder={tags.length === 0 ? placeholder : ""}
                            className="h-6 min-w-[140px] flex-1 bg-transparent text-[13px] text-slate-700 outline-none placeholder:text-slate-400"
                        />
                        <button
                            type="button"
                            onClick={addTag}
                            className="text-slate-400 transition hover:text-[#23418F]"
                            aria-label="Add tag"
                        >
                            <Plus size={16} />
                        </button>
                    </>
                )}
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
                {tags.length}/{MAX_TAGS} tags · Press Enter or comma to add
            </p>
        </div>
    );
}

export default TagInput;
