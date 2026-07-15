import { useState } from "react";
import { X } from "lucide-react";

export default function NewPageModal({ sections, onClose, onCreate }) {
  const [title, setTitle] = useState("");
  const [section, setSection] = useState(sections[0] ?? "General");
  const [customSection, setCustomSection] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const useCustom = section === "__new__";

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    setError("");
    try {
      await onCreate({
        title: title.trim(),
        section: (useCustom ? customSection : section).trim() || "General",
        content: `# ${title.trim()}\n\nStart writing this page in Edit mode.\n`,
      });
    } catch (err) {
      setError(err.message || "Something went wrong");
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 backdrop-blur-[2px]">
      <div className="w-full max-w-sm rounded-xl border border-paper-border bg-paper p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-text">New page</h2>
          <button
            onClick={onClose}
            className="rounded-md p-1 text-text-faint hover:bg-paper-raised hover:text-text"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-medium text-text-soft">Title</span>
            <input
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Testing Guide"
              className="rounded-md border border-paper-border bg-paper-raised px-3 py-2 text-[13.5px] text-text focus:border-accent focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-medium text-text-soft">Section</span>
            <select
              value={section}
              onChange={(e) => setSection(e.target.value)}
              className="rounded-md border border-paper-border bg-paper-raised px-3 py-2 text-[13.5px] text-text focus:border-accent focus:outline-none"
            >
              {sections.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
              <option value="__new__">New section…</option>
            </select>
          </label>

          {useCustom && (
            <input
              value={customSection}
              onChange={(e) => setCustomSection(e.target.value)}
              placeholder="Section name"
              className="rounded-md border border-paper-border bg-paper-raised px-3 py-2 text-[13.5px] text-text focus:border-accent focus:outline-none"
            />
          )}

          {error && <p className="text-[12px] text-red-600">{error}</p>}

          <div className="mt-1 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md px-3 py-1.5 text-[13px] text-text-soft hover:bg-paper-raised"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!title.trim() || submitting}
              className="rounded-md bg-accent px-3.5 py-1.5 text-[13px] font-medium text-invert hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? "Creating…" : "Create page"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
