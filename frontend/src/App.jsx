import { useEffect, useMemo, useState } from "react";
import { AlertTriangle } from "lucide-react";
import Sidebar from "./components/Sidebar";
import DocumentPanel from "./components/DocumentPanel";
import ChatPanel from "./components/ChatPanel";
import NewPageModal from "./components/NewPageModal";
import { api } from "./api";

export default function App() {
  const [pages, setPages] = useState([]);
  const [activeSlug, setActiveSlug] = useState(null);
  const [activePage, setActivePage] = useState(null);
  const [search, setSearch] = useState("");
  const [showNewPage, setShowNewPage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .listPages()
      .then((list) => {
        setPages(list);
        if (list.length > 0) setActiveSlug(list[0].slug);
      })
      .catch(() =>
        setError(
          "Can't reach the CodeWiki backend at http://127.0.0.1:8123. Make sure it's running (see README)."
        )
      );
  }, []);

  useEffect(() => {
    if (!activeSlug) return;
    api
      .getPage(activeSlug)
      .then(setActivePage)
      .catch(() => setError("Failed to load page."));
  }, [activeSlug]);

  const groups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q ? pages.filter((p) => p.title.toLowerCase().includes(q)) : pages;
    const bySection = new Map();
    for (const p of filtered) {
      if (!bySection.has(p.section)) bySection.set(p.section, []);
      bySection.get(p.section).push(p);
    }
    return Array.from(bySection.entries()).map(([section, ps]) => ({ section, pages: ps }));
  }, [pages, search]);

  const sectionNames = useMemo(
    () => Array.from(new Set(pages.map((p) => p.section))),
    [pages]
  );

  const refreshList = async () => {
    const list = await api.listPages();
    setPages(list);
    return list;
  };

  const handleSave = async (slug, patch) => {
    setSaving(true);
    try {
      const updated = await api.updatePage(slug, patch);
      setActivePage(updated);
      await refreshList();
    } catch {
      setError("Failed to save page.");
    } finally {
      setSaving(false);
    }
  };

  const handleCreate = async (data) => {
    const created = await api.createPage(data);
    await refreshList();
    setShowNewPage(false);
    setActiveSlug(created.slug);
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-paper text-text">
      <Sidebar
        groups={groups}
        activeSlug={activeSlug}
        onSelect={setActiveSlug}
        search={search}
        onSearchChange={setSearch}
        onNewPage={() => setShowNewPage(true)}
      />

      {error && (
        <div className="absolute left-1/2 top-4 z-40 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-[12.5px] text-amber-800 shadow-sm">
          <AlertTriangle size={14} />
          {error}
        </div>
      )}

      <DocumentPanel page={activePage} onSave={handleSave} saving={saving} />
      <ChatPanel page={activePage} />

      {showNewPage && (
        <NewPageModal
          sections={sectionNames.length ? sectionNames : ["General"]}
          onClose={() => setShowNewPage(false)}
          onCreate={handleCreate}
        />
      )}
    </div>
  );
}
