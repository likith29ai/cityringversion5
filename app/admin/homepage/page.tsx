"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

const SHOWCASE_SLUG = "hero-showcase";

type Group = {
  id: string;
  title: string;
  city: string;
  interest: string;
  area?: string | null;
  poster_url?: string | null;
  is_active?: boolean | null;
};

type Section = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  sort_order: number;
  is_active: boolean | null;
};

type SectionItem = {
  id: string;
  section_id: string;
  group_id: string;
  sort_order: number;
  group?: Group | null;
};

export default function AdminHomepagePage() {
  const [loading, setLoading] = useState(true);
  const [showcaseSection, setShowcaseSection] = useState<Section | null>(null);
  const [showcaseItems, setShowcaseItems] = useState<SectionItem[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [itemsBySection, setItemsBySection] = useState<Record<string, SectionItem[]>>({});
  const [groups, setGroups] = useState<Group[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [showcaseSearch, setShowcaseSearch] = useState("");

  // New section form
  const [newTitle, setNewTitle] = useState("");
  const [newSubtitle, setNewSubtitle] = useState("");
  const [creating, setCreating] = useState(false);

  // Edit section header
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editSubtitle, setEditSubtitle] = useState("");

  // Delete confirm
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  function showSaved(message: string) {
    setNotice(message);
  }

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const { data: sec, error: secErr } = await supabase
        .from("homepage_sections")
        .select("id,slug,title,subtitle,sort_order,is_active")
        .order("sort_order", { ascending: true });
      if (secErr) throw secErr;

      const { data: it, error: itErr } = await supabase
        .from("homepage_section_items")
        .select("id,section_id,group_id,sort_order")
        .order("sort_order", { ascending: true });
      if (itErr) throw itErr;

      const { data: g, error: gErr } = await supabase
        .from("groups")
        .select("*")
        .order("created_at", { ascending: false });
      if (gErr) throw gErr;

      const secArr = (sec ?? []) as Section[];
      const itemsArr = (it ?? []) as SectionItem[];
      const groupsArr = (g ?? []) as Group[];

      const groupMap: Record<string, Group> = {};
      for (const gr of groupsArr) {
        groupMap[gr.id] = gr;
      }

      const showcase = secArr.find((s) => s.slug === SHOWCASE_SLUG) ?? null;
      const regularSections = secArr
        .filter((s) => s.slug !== SHOWCASE_SLUG)
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

      const map: Record<string, SectionItem[]> = {};
      for (const s of regularSections) map[s.id] = [];

      const showcaseList: SectionItem[] = [];

      for (const row of itemsArr) {
        const item: SectionItem = {
          id: row.id,
          section_id: row.section_id,
          group_id: row.group_id,
          sort_order: row.sort_order,
          group: groupMap[row.group_id] ?? null,
        };
        if (showcase && item.section_id === showcase.id) {
          showcaseList.push(item);
        } else {
          if (!map[item.section_id]) map[item.section_id] = [];
          map[item.section_id].push(item);
        }
      }

      showcaseList.sort((a, b) => a.sort_order - b.sort_order);
      for (const k of Object.keys(map)) {
        map[k].sort((a, b) => a.sort_order - b.sort_order);
      }

      setShowcaseSection(showcase);
      setShowcaseItems(showcaseList);
      setSections(regularSections);
      setItemsBySection(map);
      setGroups(groupsArr);
    } catch (e: any) {
      setError(e?.message ?? "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function ensureShowcaseSection(): Promise<Section> {
    if (showcaseSection) return showcaseSection;

    const { data: existing, error: fetchErr } = await supabase
      .from("homepage_sections")
      .select("id,slug,title,subtitle,sort_order,is_active")
      .eq("slug", SHOWCASE_SLUG)
      .maybeSingle();

    if (fetchErr) throw fetchErr;
    if (existing) {
      const sec = existing as Section;
      setShowcaseSection(sec);
      return sec;
    }

    const { data: inserted, error: insErr } = await supabase
      .from("homepage_sections")
      .insert({
        slug: SHOWCASE_SLUG,
        title: "Hero Rotating Showcase",
        subtitle: "Homepage 3D rotating showcase carousel",
        sort_order: 999999,
        is_active: true,
      })
      .select("id,slug,title,subtitle,sort_order,is_active")
      .single();

    if (insErr) throw insErr;
    const sec = inserted as Section;
    setShowcaseSection(sec);
    return sec;
  }

  async function persistItemsOrder(ordered: SectionItem[]) {
    for (let idx = 0; idx < ordered.length; idx++) {
      const { error: err1 } = await supabase
        .from("homepage_section_items")
        .update({ sort_order: 500000 + idx })
        .eq("id", ordered[idx].id);
      if (err1) throw err1;
    }
    for (let idx = 0; idx < ordered.length; idx++) {
      const { error: err2 } = await supabase
        .from("homepage_section_items")
        .update({ sort_order: idx })
        .eq("id", ordered[idx].id);
      if (err2) throw err2;
    }
  }

  async function persistSectionsOrder(ordered: Section[]) {
    for (let idx = 0; idx < ordered.length; idx++) {
      const { error: err1 } = await supabase
        .from("homepage_sections")
        .update({ sort_order: 500000 + idx })
        .eq("id", ordered[idx].id);
      if (err1) throw err1;
    }
    for (let idx = 0; idx < ordered.length; idx++) {
      const { error: err2 } = await supabase
        .from("homepage_sections")
        .update({ sort_order: idx })
        .eq("id", ordered[idx].id);
      if (err2) throw err2;
    }
  }

  async function addToShowcase(groupId: string) {
    if (!groupId || busyKey) return;
    setBusyKey("showcase-add");
    setError(null);
    setNotice(null);
    try {
      const sec = await ensureShowcaseSection();
      const nextOrder = showcaseItems.length
        ? Math.max(...showcaseItems.map((x) => x.sort_order)) + 1
        : 0;

      const { data, error: insErr } = await supabase
        .from("homepage_section_items")
        .insert({ section_id: sec.id, group_id: groupId, sort_order: nextOrder })
        .select("id,section_id,group_id,sort_order")
        .single();
      if (insErr) throw insErr;

      const newItem: SectionItem = {
        ...(data as any),
        group: groups.find((g) => g.id === groupId) ?? null,
      };
      setShowcaseItems((prev) =>
        [...prev, newItem].sort((a, b) => a.sort_order - b.sort_order)
      );
      showSaved("Added Ring to homepage showcase.");
    } catch (e: any) {
      setError(e?.message ?? "Failed to add Ring to showcase.");
    } finally {
      setBusyKey(null);
    }
  }

  async function removeFromShowcase(itemId: string) {
    if (busyKey) return;
    setBusyKey(`showcase-remove-${itemId}`);
    setError(null);
    setNotice(null);
    try {
      const { error: delErr } = await supabase
        .from("homepage_section_items")
        .delete()
        .eq("id", itemId);
      if (delErr) throw delErr;

      const remaining = showcaseItems
        .filter((x) => x.id !== itemId)
        .map((x, idx) => ({ ...x, sort_order: idx }));
      if (remaining.length > 0) {
        await persistItemsOrder(remaining);
      }
      setShowcaseItems(remaining);
      showSaved("Removed Ring from showcase (Ring data preserved).");
    } catch (e: any) {
      setError(e?.message ?? "Failed to remove Ring from showcase.");
      await loadAll();
    } finally {
      setBusyKey(null);
    }
  }

  async function reorderShowcase(fromIndex: number, toIndex: number) {
    if (
      busyKey ||
      toIndex < 0 ||
      toIndex >= showcaseItems.length ||
      fromIndex === toIndex
    ) {
      return;
    }
    setBusyKey("showcase-reorder");
    setError(null);
    setNotice(null);
    try {
      const copy = [...showcaseItems].sort((a, b) => a.sort_order - b.sort_order);
      const [moved] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, moved);
      const normalized = copy.map((item, idx) => ({ ...item, sort_order: idx }));

      setShowcaseItems(normalized);
      await persistItemsOrder(normalized);
      showSaved("Showcase card order saved.");
    } catch (e: any) {
      setError(e?.message ?? "Failed to reorder showcase cards.");
      await loadAll();
    } finally {
      setBusyKey(null);
    }
  }

  async function saveShowcaseOrderExplicit() {
    if (busyKey) return;
    setBusyKey("showcase-save");
    setError(null);
    setNotice(null);
    try {
      await ensureShowcaseSection();
      const normalized = showcaseItems
        .slice()
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((item, idx) => ({ ...item, sort_order: idx }));
      if (normalized.length > 0) {
        await persistItemsOrder(normalized);
      }
      setShowcaseItems(normalized);
      showSaved("Showcase settings saved to Supabase.");
    } catch (e: any) {
      setError(e?.message ?? "Failed to save showcase settings.");
      await loadAll();
    } finally {
      setBusyKey(null);
    }
  }

  async function toggleShowcaseActive() {
    if (busyKey) return;
    setBusyKey("showcase-toggle");
    setError(null);
    setNotice(null);
    try {
      const sec = await ensureShowcaseSection();
      const nextActive = sec.is_active === false ? true : false;
      const { error: updErr } = await supabase
        .from("homepage_sections")
        .update({ is_active: nextActive })
        .eq("id", sec.id);
      if (updErr) throw updErr;

      setShowcaseSection({ ...sec, is_active: nextActive });
      showSaved(nextActive ? "Homepage showcase enabled." : "Homepage showcase hidden.");
    } catch (e: any) {
      setError(e?.message ?? "Failed to update showcase visibility.");
    } finally {
      setBusyKey(null);
    }
  }

  async function createSection() {
    if (!newTitle.trim() || creating) return;
    setCreating(true);
    setError(null);
    setNotice(null);
    try {
      const slug =
        newTitle
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") +
        "-" +
        Date.now();
      const nextOrder = sections.length
        ? Math.max(...sections.map((s) => s.sort_order)) + 1
        : 0;

      const { data, error: insErr } = await supabase
        .from("homepage_sections")
        .insert({
          slug,
          title: newTitle.trim(),
          subtitle: newSubtitle.trim() || null,
          sort_order: nextOrder,
          is_active: true,
        })
        .select("id,slug,title,subtitle,sort_order,is_active")
        .single();

      if (insErr) throw insErr;

      const newSec = data as Section;
      setSections((prev) =>
        [...prev, newSec].sort((a, b) => a.sort_order - b.sort_order)
      );
      setItemsBySection((prev) => ({ ...prev, [newSec.id]: [] }));
      setNewTitle("");
      setNewSubtitle("");
      showSaved(`Created row "${newSec.title}".`);
    } catch (e: any) {
      setError(e?.message ?? "Failed to create section");
    } finally {
      setCreating(false);
    }
  }

  async function saveSectionEdit(sectionId: string) {
    if (!editTitle.trim() || busyKey) return;
    setBusyKey(`edit-${sectionId}`);
    setError(null);
    setNotice(null);
    try {
      const cleanTitle = editTitle.trim();
      const cleanSub = editSubtitle.trim() || null;
      const { error: updErr } = await supabase
        .from("homepage_sections")
        .update({ title: cleanTitle, subtitle: cleanSub })
        .eq("id", sectionId);
      if (updErr) throw updErr;

      setSections((prev) =>
        prev.map((s) =>
          s.id === sectionId ? { ...s, title: cleanTitle, subtitle: cleanSub } : s
        )
      );
      setEditingSectionId(null);
      showSaved("Row heading updated.");
    } catch (e: any) {
      setError(e?.message ?? "Failed to update row.");
    } finally {
      setBusyKey(null);
    }
  }

  async function toggleSectionActive(section: Section) {
    if (busyKey) return;
    setBusyKey(`toggle-${section.id}`);
    setError(null);
    setNotice(null);
    try {
      const nextActive = section.is_active === false ? true : false;
      const { error: updErr } = await supabase
        .from("homepage_sections")
        .update({ is_active: nextActive })
        .eq("id", section.id);
      if (updErr) throw updErr;

      setSections((prev) =>
        prev.map((s) => (s.id === section.id ? { ...s, is_active: nextActive } : s))
      );
      showSaved(
        nextActive
          ? `Row "${section.title}" enabled.`
          : `Row "${section.title}" disabled (hidden from homepage).`
      );
    } catch (e: any) {
      setError(e?.message ?? "Failed to toggle row visibility.");
    } finally {
      setBusyKey(null);
    }
  }

  async function reorderSections(fromIndex: number, toIndex: number) {
    if (
      busyKey ||
      toIndex < 0 ||
      toIndex >= sections.length ||
      fromIndex === toIndex
    ) {
      return;
    }
    setBusyKey("sections-reorder");
    setError(null);
    setNotice(null);
    try {
      const copy = [...sections].sort((a, b) => a.sort_order - b.sort_order);
      const [moved] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, moved);
      const normalized = copy.map((sec, idx) => ({ ...sec, sort_order: idx }));

      setSections(normalized);
      await persistSectionsOrder(normalized);
      showSaved("Homepage row order saved.");
    } catch (e: any) {
      setError(e?.message ?? "Failed to reorder rows.");
      await loadAll();
    } finally {
      setBusyKey(null);
    }
  }

  async function deleteSection(sectionId: string) {
    setDeleting(true);
    setError(null);
    setNotice(null);
    try {
      const { error: delErr } = await supabase
        .from("homepage_sections")
        .delete()
        .eq("id", sectionId);
      if (delErr) throw delErr;

      const remaining = sections
        .filter((s) => s.id !== sectionId)
        .map((s, idx) => ({ ...s, sort_order: idx }));
      if (remaining.length > 0) {
        await persistSectionsOrder(remaining);
      }
      setSections(remaining);
      setItemsBySection((prev) => {
        const next = { ...prev };
        delete next[sectionId];
        return next;
      });
      setConfirmDeleteId(null);
      showSaved("Row deleted.");
    } catch (e: any) {
      setError(e?.message ?? "Failed to delete section");
    } finally {
      setDeleting(false);
    }
  }

  async function addGroupToSection(sectionId: string, groupId: string) {
    if (!groupId || busyKey) return;
    setBusyKey(`add-item-${sectionId}`);
    setError(null);
    setNotice(null);
    try {
      const current = itemsBySection[sectionId] ?? [];
      const nextOrder = current.length
        ? Math.max(...current.map((x) => x.sort_order)) + 1
        : 0;
      const { data, error: insErr } = await supabase
        .from("homepage_section_items")
        .insert({ section_id: sectionId, group_id: groupId, sort_order: nextOrder })
        .select("id,section_id,group_id,sort_order")
        .single();
      if (insErr) throw insErr;

      const newItem: SectionItem = {
        ...(data as any),
        group: groups.find((g) => g.id === groupId) ?? null,
      };
      setItemsBySection((prev) => {
        const next = { ...prev };
        next[sectionId] = [...(next[sectionId] ?? []), newItem].sort(
          (a, b) => a.sort_order - b.sort_order
        );
        return next;
      });
      showSaved("Ring added to row.");
    } catch (e: any) {
      setError(e?.message ?? "Failed to add Ring to row.");
    } finally {
      setBusyKey(null);
    }
  }

  async function removeItem(itemId: string, sectionId: string) {
    if (busyKey) return;
    setBusyKey(`remove-item-${itemId}`);
    setError(null);
    setNotice(null);
    try {
      const { error: delErr } = await supabase
        .from("homepage_section_items")
        .delete()
        .eq("id", itemId);
      if (delErr) throw delErr;

      const remaining = (itemsBySection[sectionId] ?? [])
        .filter((x) => x.id !== itemId)
        .map((x, idx) => ({ ...x, sort_order: idx }));
      if (remaining.length > 0) {
        await persistItemsOrder(remaining);
      }
      setItemsBySection((prev) => ({ ...prev, [sectionId]: remaining }));
      showSaved("Ring removed from row (Ring data preserved).");
    } catch (e: any) {
      setError(e?.message ?? "Failed to remove Ring.");
      await loadAll();
    } finally {
      setBusyKey(null);
    }
  }

  async function reorderRowItem(
    sectionId: string,
    fromIndex: number,
    toIndex: number
  ) {
    const current = (itemsBySection[sectionId] ?? [])
      .slice()
      .sort((a, b) => a.sort_order - b.sort_order);
    if (
      busyKey ||
      toIndex < 0 ||
      toIndex >= current.length ||
      fromIndex === toIndex
    ) {
      return;
    }
    setBusyKey(`reorder-item-${sectionId}`);
    setError(null);
    setNotice(null);
    try {
      const [moved] = current.splice(fromIndex, 1);
      current.splice(toIndex, 0, moved);
      const normalized = current.map((item, idx) => ({ ...item, sort_order: idx }));

      setItemsBySection((prev) => ({ ...prev, [sectionId]: normalized }));
      await persistItemsOrder(normalized);
      showSaved("Row ring priority saved.");
    } catch (e: any) {
      setError(e?.message ?? "Failed to reorder row items.");
      await loadAll();
    } finally {
      setBusyKey(null);
    }
  }

  const showcaseAddedIds = useMemo(
    () => new Set(showcaseItems.map((i) => i.group_id)),
    [showcaseItems]
  );

  const availableShowcaseGroups = useMemo(() => {
    const q = showcaseSearch.trim().toLowerCase();
    return groups.filter((g) => {
      if (showcaseAddedIds.has(g.id)) return false;
      if (!q) return true;
      return [g.title, g.city, g.interest, g.area]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [groups, showcaseAddedIds, showcaseSearch]);

  if (loading) return <div className="p-6 text-zinc-500">Loading…</div>;

  const showcaseActive = showcaseSection ? showcaseSection.is_active !== false : true;

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Homepage Management</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Control which Rings appear in the Hero 3D Showcase, and manage homepage rows, visibility, and priority ordering.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={!!busyKey}
          className="px-3.5 py-2 rounded-xl border border-zinc-300 bg-white text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 transition"
        >
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 flex items-center justify-between gap-3">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs text-emerald-700 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 1. HERO ROTATING 3D SHOWCASE CONTROL */}
      <div className="rounded-2xl border border-blue-200 bg-white overflow-hidden shadow-sm">
        <div className="px-5 py-4 border-b border-blue-100 bg-blue-50/60 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-bold text-zinc-900">
                Hero Rotating 3D Showcase
              </h2>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                  !showcaseSection
                    ? "bg-zinc-100 text-zinc-600 border-zinc-200"
                    : showcaseActive
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-amber-50 text-amber-700 border-amber-200"
                }`}
              >
                {!showcaseSection
                  ? "Default Auto"
                  : showcaseActive
                  ? "Active"
                  : "Hidden"}
              </span>
            </div>
            <p className="text-xs text-zinc-500 mt-1">
              Select which Rings rotate in the homepage hero carousel. Card #1 appears front-and-center first.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {showcaseSection && (
              <button
                type="button"
                onClick={() => void toggleShowcaseActive()}
                disabled={!!busyKey}
                className={`px-3 py-2 rounded-lg text-xs font-semibold border transition ${
                  showcaseActive
                    ? "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                    : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                }`}
              >
                {showcaseActive ? "Hide Showcase" : "Show Showcase"}
              </button>
            )}
            <button
              type="button"
              onClick={() => void saveShowcaseOrderExplicit()}
              disabled={!!busyKey}
              className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50 transition"
            >
              {busyKey === "showcase-save" ? "Saving…" : "Save Showcase"}
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              value={showcaseSearch}
              onChange={(e) => setShowcaseSearch(e.target.value)}
              placeholder="Filter Rings by title, city, or interest…"
              className="sm:w-64 rounded-xl border border-zinc-300 bg-zinc-50 px-3.5 py-2 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/40"
            />
            <select
              defaultValue=""
              onChange={(e) => {
                const gid = e.target.value;
                if (!gid) return;
                void addToShowcase(gid);
                e.currentTarget.value = "";
              }}
              disabled={!!busyKey}
              className="flex-1 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500/40"
            >
              <option value="" disabled>
                + Select a Ring to add to Hero Showcase…
              </option>
              {availableShowcaseGroups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title} — {g.city} ({g.interest})
                </option>
              ))}
            </select>
          </div>

          {!showcaseSection && showcaseItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50 px-4 py-5 text-center text-xs text-zinc-500">
              No custom showcase list configured yet — the homepage automatically displays recent Rings with posters. Select any Ring above to take manual control.
            </div>
          ) : showcaseItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50 px-4 py-5 text-center text-xs text-zinc-500">
              No Rings currently in the showcase. Select Rings above to display them in the rotating carousel.
            </div>
          ) : (
            <div className="space-y-2">
              {showcaseItems.map((it, idx) => {
                const thumb = it.group?.poster_url || "/poster-fallback.png";
                return (
                  <div
                    key={it.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
                      idx === 0
                        ? "border-blue-200 bg-blue-50/40"
                        : "border-zinc-100 bg-zinc-50"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`px-2 py-0.5 rounded-md text-xs font-bold shrink-0 ${
                          idx === 0
                            ? "bg-blue-600 text-white"
                            : "bg-zinc-200 text-zinc-700"
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <img
                        src={thumb}
                        alt={it.group?.title ?? "Ring"}
                        className="w-9 h-12 rounded-lg object-cover bg-zinc-200 shrink-0"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = "/poster-fallback.png";
                        }}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-zinc-900 truncate">
                            {it.group?.title ?? it.group_id}
                          </span>
                          {idx === 0 && (
                            <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 shrink-0">
                              First Priority
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-zinc-500 mt-0.5 truncate">
                          {it.group ? `${it.group.city} • ${it.group.interest}` : ""}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void reorderShowcase(idx, 0)}
                        disabled={idx === 0 || !!busyKey}
                        title="Make first card in showcase"
                        className="px-2.5 py-1.5 rounded-lg border border-blue-200 bg-white text-blue-600 text-xs font-medium hover:bg-blue-50 disabled:opacity-30 transition"
                      >
                        Set #1
                      </button>
                      <button
                        type="button"
                        onClick={() => void reorderShowcase(idx, idx - 1)}
                        disabled={idx === 0 || !!busyKey}
                        className="px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-zinc-600 text-xs hover:bg-zinc-100 disabled:opacity-30 transition"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => void reorderShowcase(idx, idx + 1)}
                        disabled={idx === showcaseItems.length - 1 || !!busyKey}
                        className="px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-zinc-600 text-xs hover:bg-zinc-100 disabled:opacity-30 transition"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeFromShowcase(it.id)}
                        disabled={!!busyKey}
                        className="px-2.5 py-1.5 rounded-lg border border-red-200 bg-white text-red-500 text-xs hover:bg-red-50 disabled:opacity-40 transition"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 2. CREATE NEW HOMEPAGE ROW / SECTION */}
      <div className="rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 p-5">
        <h2 className="text-sm font-semibold text-zinc-700 mb-3">+ Create New Homepage Row</h2>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Heading — e.g. From Bengaluru, Fitness, Books"
            className="flex-1 rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500/40"
            onKeyDown={(e) => e.key === "Enter" && createSection()}
          />
          <input
            value={newSubtitle}
            onChange={(e) => setNewSubtitle(e.target.value)}
            placeholder="Subtitle (optional)"
            className="flex-1 rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500/40"
            onKeyDown={(e) => e.key === "Enter" && createSection()}
          />
          <button
            type="button"
            onClick={createSection}
            disabled={!newTitle.trim() || creating}
            className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 transition whitespace-nowrap"
          >
            {creating ? "Creating…" : "Create Row"}
          </button>
        </div>
      </div>

      {/* 3. HOMEPAGE ROWS & RING ORDERING */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-zinc-900">
            Homepage Rows ({sections.length})
          </h2>
          <span className="text-xs text-zinc-500">
            Row #1 appears first below the Hero Showcase.
          </span>
        </div>

        {sections.length === 0 && (
          <div className="rounded-xl border border-zinc-200 bg-white px-5 py-8 text-center text-sm text-zinc-400">
            No rows yet. Create your first one above.
          </div>
        )}

        <div className="space-y-5">
          {sections.map((s, sIdx) => {
            const items = (itemsBySection[s.id] ?? [])
              .slice()
              .sort((a, b) => a.sort_order - b.sort_order);
            const alreadyAdded = new Set(items.map((i) => i.group_id));
            const rowActive = s.is_active !== false;
            const isEditingHeader = editingSectionId === s.id;

            return (
              <div
                key={s.id}
                className={`rounded-2xl border bg-white overflow-hidden shadow-sm ${
                  rowActive ? "border-zinc-200" : "border-zinc-200/80 opacity-80"
                }`}
              >
                <div className="flex flex-col gap-3 px-5 py-4 border-b border-zinc-100 bg-zinc-50">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      {isEditingHeader ? (
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            placeholder="Row title"
                            className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-blue-500/40"
                          />
                          <input
                            value={editSubtitle}
                            onChange={(e) => setEditSubtitle(e.target.value)}
                            placeholder="Subtitle (optional)"
                            className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-blue-500/40"
                          />
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => void saveSectionEdit(s.id)}
                              disabled={!editTitle.trim() || !!busyKey}
                              className="px-3 py-1.5 rounded-lg bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800 disabled:opacity-40"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingSectionId(null)}
                              className="px-3 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs text-zinc-600 hover:bg-zinc-50"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded-md text-xs font-bold ${
                                sIdx === 0
                                  ? "bg-zinc-900 text-white"
                                  : "bg-zinc-200 text-zinc-700"
                              }`}
                            >
                              Row #{sIdx + 1}
                            </span>
                            <span className="text-base font-bold text-zinc-900">
                              {s.title}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                                rowActive
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : "bg-amber-50 text-amber-700 border-amber-200"
                              }`}
                            >
                              {rowActive ? "Enabled" : "Disabled"}
                            </span>
                            {sIdx === 0 && (
                              <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                                Top Row
                              </span>
                            )}
                          </div>
                          {s.subtitle && (
                            <div className="text-sm text-zinc-500 mt-0.5">
                              {s.subtitle}
                            </div>
                          )}
                          <div className="text-xs text-zinc-400 mt-1">
                            {items.length} ring{items.length !== 1 ? "s" : ""}
                          </div>
                        </>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void reorderSections(sIdx, 0)}
                        disabled={sIdx === 0 || !!busyKey}
                        title="Move row to top of homepage"
                        className="px-2.5 py-1.5 rounded-lg border border-blue-200 bg-white text-blue-600 text-xs font-medium hover:bg-blue-50 disabled:opacity-30 transition"
                      >
                        Set #1
                      </button>
                      <button
                        type="button"
                        onClick={() => void reorderSections(sIdx, sIdx - 1)}
                        disabled={sIdx === 0 || !!busyKey}
                        title="Move row up"
                        className="px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-zinc-600 text-xs hover:bg-zinc-100 disabled:opacity-30 transition"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => void reorderSections(sIdx, sIdx + 1)}
                        disabled={sIdx === sections.length - 1 || !!busyKey}
                        title="Move row down"
                        className="px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-zinc-600 text-xs hover:bg-zinc-100 disabled:opacity-30 transition"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSectionId(s.id);
                          setEditTitle(s.title);
                          setEditSubtitle(s.subtitle ?? "");
                        }}
                        disabled={!!busyKey}
                        className="px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-zinc-600 text-xs hover:bg-zinc-100 transition"
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleSectionActive(s)}
                        disabled={!!busyKey}
                        className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition ${
                          rowActive
                            ? "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                            : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        }`}
                      >
                        {rowActive ? "Disable" : "Enable"}
                      </button>

                      {confirmDeleteId === s.id ? (
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => void deleteSection(s.id)}
                            disabled={deleting}
                            className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-50 transition"
                          >
                            {deleting ? "Deleting…" : "Yes, Delete"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs text-zinc-600 hover:bg-zinc-50 transition"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(s.id)}
                          className="px-2.5 py-1.5 rounded-lg border border-red-200 bg-white text-red-500 text-xs font-medium hover:bg-red-50 transition"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const gid = e.target.value;
                        if (!gid) return;
                        void addGroupToSection(s.id, gid);
                        e.currentTarget.value = "";
                      }}
                      disabled={!!busyKey}
                      className="w-full sm:w-auto min-w-[260px] rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500/40"
                    >
                      <option value="" disabled>
                        + Add ring to “{s.title}”…
                      </option>
                      {groups
                        .filter((g) => !alreadyAdded.has(g.id))
                        .map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.title} — {g.city} ({g.interest})
                          </option>
                        ))}
                    </select>
                  </div>
                </div>

                <div className="p-4 space-y-2">
                  {items.length === 0 ? (
                    <p className="text-sm text-zinc-400 text-center py-4">
                      No rings added yet. Use the dropdown above.
                    </p>
                  ) : (
                    items.map((it, idx) => {
                      const thumb = it.group?.poster_url || "/poster-fallback.png";
                      return (
                        <div
                          key={it.id}
                          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
                            idx === 0
                              ? "border-blue-100 bg-blue-50/30"
                              : "border-zinc-100 bg-zinc-50"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`px-2 py-0.5 rounded-md text-xs font-bold shrink-0 ${
                                idx === 0
                                  ? "bg-zinc-800 text-white"
                                  : "bg-zinc-200 text-zinc-700"
                              }`}
                            >
                              #{idx + 1}
                            </span>
                            <img
                              src={thumb}
                              alt={it.group?.title ?? "Ring"}
                              className="w-8 h-10 rounded-md object-cover bg-zinc-200 shrink-0"
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).src = "/poster-fallback.png";
                              }}
                            />
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-zinc-800 truncate">
                                {it.group?.title ?? it.group_id}
                              </div>
                              <div className="text-xs text-zinc-500 mt-0.5 truncate">
                                {it.group
                                  ? `${it.group.city} • ${it.group.interest}`
                                  : ""}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => void reorderRowItem(s.id, idx, 0)}
                              disabled={idx === 0 || !!busyKey}
                              title="Make first Ring in this row"
                              className="px-2.5 py-1.5 rounded-lg border border-blue-200 bg-white text-blue-600 text-xs font-medium hover:bg-blue-50 disabled:opacity-30 transition"
                            >
                              Set #1
                            </button>
                            <button
                              type="button"
                              onClick={() => void reorderRowItem(s.id, idx, idx - 1)}
                              disabled={idx === 0 || !!busyKey}
                              className="px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-zinc-500 text-xs hover:bg-zinc-100 disabled:opacity-30 transition"
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              onClick={() => void reorderRowItem(s.id, idx, idx + 1)}
                              disabled={idx === items.length - 1 || !!busyKey}
                              className="px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-zinc-500 text-xs hover:bg-zinc-100 disabled:opacity-30 transition"
                            >
                              ↓
                            </button>
                            <button
                              type="button"
                              onClick={() => void removeItem(it.id, s.id)}
                              disabled={!!busyKey}
                              className="px-2.5 py-1.5 rounded-lg border border-red-200 bg-white text-red-500 text-xs hover:bg-red-50 disabled:opacity-40 transition"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}