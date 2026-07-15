import { Search, Plus, FileText, BookOpen } from "lucide-react";

export default function Sidebar({
  groups,
  activeSlug,
  onSelect,
  search,
  onSearchChange,
  onNewPage,
}) {
  return (
    <aside className="ink-scroll flex h-full w-64 shrink-0 flex-col overflow-y-auto bg-ink text-invert">
      <div className="flex items-center gap-2 px-5 pt-6 pb-4">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-accent text-invert">
          <BookOpen size={16} strokeWidth={2.25} />
        </div>
        <div className="leading-tight">
          <div className="font-display text-[15px] font-semibold tracking-tight">
            Flowbase
          </div>
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-invert-soft">
            code wiki
          </div>
        </div>
      </div>

      <div className="px-4 pb-3">
        <div className="flex items-center gap-2 rounded-md border border-ink-border bg-ink-soft px-2.5 py-1.5">
          <Search size={13} className="shrink-0 text-invert-soft" />
          <input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search pages…"
            className="w-full bg-transparent text-[13px] text-invert placeholder:text-invert-soft focus:outline-none"
          />
        </div>
      </div>

      <nav className="flex-1 px-2 pb-4">
        {groups.map((group) => (
          <div key={group.section} className="mb-1">
            <div className="px-3 pb-1.5 pt-3 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-invert-soft">
              {group.section}
            </div>
            {group.pages.map((page) => {
              const active = page.slug === activeSlug;
              return (
                <button
                  key={page.slug}
                  onClick={() => onSelect(page.slug)}
                  className={`group relative flex w-full items-center gap-2 rounded-md px-3 py-1.5 text-left text-[13.5px] transition-colors ${
                    active
                      ? "bg-ink-softer text-invert"
                      : "text-invert-soft hover:bg-ink-soft hover:text-invert"
                  }`}
                >
                  {active && (
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-accent" />
                  )}
                  <FileText
                    size={13}
                    className={active ? "text-accent" : "text-invert-soft group-hover:text-invert-soft"}
                  />
                  <span className="truncate">{page.title}</span>
                </button>
              );
            })}
          </div>
        ))}
        {groups.length === 0 && (
          <div className="px-3 py-6 text-center text-[12.5px] text-invert-soft">
            No pages match “{search}”
          </div>
        )}
      </nav>

      <div className="border-t border-ink-border px-3 py-3">
        <button
          onClick={onNewPage}
          className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-[13px] text-invert-soft transition-colors hover:bg-ink-soft hover:text-invert"
        >
          <Plus size={14} />
          New page
        </button>
      </div>
    </aside>
  );
}
