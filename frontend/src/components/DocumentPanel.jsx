import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { Pencil, Eye, Save, Clock, Loader2 } from "lucide-react";

export default function DocumentPanel({ page, onSave, saving }) {
  const [mode, setMode] = useState("preview"); // 'preview' | 'edit'
  const [draft, setDraft] = useState(page?.content ?? "");
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setDraft(page?.content ?? "");
    setDirty(false);
    setMode("preview");
  }, [page?.slug]);

  if (!page) {
    return (
      <div className="flex flex-1 items-center justify-center text-text-soft">
        Select a page to get started
      </div>
    );
  }

  const path = `flowbase / ${page.section.toLowerCase().replace(/\s+/g, "-")} / ${page.slug}.md`;

  const handleSave = async () => {
    await onSave(page.slug, { content: draft });
    setDirty(false);
    setMode("preview");
  };

  return (
    <div className="flex h-full flex-1 flex-col overflow-hidden bg-paper">
      <header className="flex shrink-0 items-center justify-between border-b border-paper-border px-8 py-3.5">
        <div className="flex items-center gap-2 font-mono text-[12px] text-text-faint">
          <span>{path}</span>
          {page.updated_at && (
            <span className="hidden items-center gap-1 text-text-faint sm:flex">
              <span className="mx-1">·</span>
              <Clock size={11} />
              {new Date(page.updated_at).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
              })}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {mode === "edit" && dirty && (
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-[12.5px] font-medium text-invert transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
              Save
            </button>
          )}
          <div className="flex items-center rounded-md border border-paper-border bg-paper-raised p-0.5">
            <button
              onClick={() => setMode("preview")}
              className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-[12.5px] transition-colors ${
                mode === "preview"
                  ? "bg-paper text-text shadow-sm"
                  : "text-text-soft hover:text-text"
              }`}
            >
              <Eye size={13} />
              Preview
            </button>
            <button
              onClick={() => setMode("edit")}
              className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-[12.5px] transition-colors ${
                mode === "edit"
                  ? "bg-paper text-text shadow-sm"
                  : "text-text-soft hover:text-text"
              }`}
            >
              <Pencil size={13} />
              Edit
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto">
        {mode === "preview" ? (
          <article className="wiki-prose mx-auto max-w-3xl px-8 py-10">
            <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>
              {page.content}
            </ReactMarkdown>
          </article>
        ) : (
          <div className="mx-auto flex h-full max-w-3xl flex-col px-8 py-6">
            <p className="mb-2 font-mono text-[11px] text-text-faint">
              Editing raw markdown — this is what gets stored in the database.
            </p>
            <textarea
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                setDirty(true);
              }}
              spellCheck={false}
              className="min-h-[60vh] flex-1 resize-none rounded-lg border border-paper-border bg-paper-raised p-4 font-mono text-[13px] leading-relaxed text-text focus:border-accent focus:outline-none"
            />
          </div>
        )}
      </div>
    </div>
  );
}
