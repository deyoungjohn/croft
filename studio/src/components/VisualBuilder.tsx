"use client";

import React, { useState } from "react";
import {
  ASSET_BASE,
  AVATAR_PRESETS,
  PAGE_TYPES,
  PageType,
  StudioPage,
  Theme,
  WidgetKind,
} from "@/lib/types";
import { MAX_SLOTS, nextSlotId, slugify } from "@/lib/croftfile";
import { createStarterPage, getWidgetMeta, WIDGET_CATALOG } from "@/lib/templates";
import WidgetForm from "./WidgetForm";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  GripVertical,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";

interface Props {
  page: StudioPage;
  onChange: (next: StudioPage) => void;
}

export default function VisualBuilder({ page, onChange }: Props) {
  const [expandedId, setExpandedId] = useState<string | null>(page.slots[0]?.id || null);
  const [showPicker, setShowPicker] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);

  const patch = (partial: Partial<StudioPage>) => onChange({ ...page, ...partial });

  const addWidget = (kind: WidgetKind) => {
    if (page.slots.length >= MAX_SLOTS) return;
    const meta = getWidgetMeta(kind);
    const id = nextSlotId();
    patch({ slots: [...page.slots, { id, kind, cfg: meta.defaultCfg }] });
    setExpandedId(id);
    setShowPicker(false);
  };

  const removeWidget = (idx: number) => {
    patch({ slots: page.slots.filter((_, i) => i !== idx) });
  };

  const moveWidget = (from: number, to: number) => {
    if (to < 0 || to >= page.slots.length || from === to) return;
    const copy = [...page.slots];
    const [moved] = copy.splice(from, 1);
    copy.splice(to, 0, moved);
    patch({ slots: copy });
  };

  const updateSlotCfg = (idx: number, cfg: string) => {
    patch({
      slots: page.slots.map((s, i) => (i === idx ? { ...s, cfg } : s)),
    });
  };

  const handleDrop = (targetIdx: number) => {
    if (dragIdx !== null && dragIdx !== targetIdx) {
      moveWidget(dragIdx, targetIdx);
    }
    setDragIdx(null);
    setOverIdx(null);
  };

  return (
    <div className="space-y-5 pb-12">
      {/* 1. Page Type & Starter Templates */}
      <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            1. Page Type & Starter
          </h2>
          <button
            type="button"
            onClick={() => {
              const blank = createStarterPage(page.type, true);
              onChange(blank);
              setExpandedId(null);
            }}
            className="text-xs font-medium text-emerald-400 hover:text-emerald-300"
          >
            Start blank ({page.type})
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {PAGE_TYPES.map((pt) => {
            const active = page.type === pt.id;
            return (
              <button
                key={pt.id}
                type="button"
                onClick={() => {
                  const next = createStarterPage(pt.id, false);
                  onChange(next);
                  setExpandedId(next.slots[0]?.id || null);
                }}
                className={`flex flex-col items-start rounded-lg border px-2.5 py-2 text-left transition ${
                  active
                    ? "border-emerald-500/70 bg-emerald-500/10 text-white"
                    : "border-zinc-800 bg-zinc-950/70 text-zinc-300 hover:border-zinc-700"
                }`}
              >
                <span className="text-base">{pt.emoji}</span>
                <span className="mt-1 text-xs font-semibold">{pt.label}</span>
              </button>
            );
          })}
        </div>

        {page.type === "project" && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-zinc-500">Project presets:</span>
            {(
              [
                ["project", "⚙️ Technical"],
                ["project:creative", "🎨 Creative"],
                ["project:research", "🔬 Research"],
              ] as const
            ).map(([tpl, lbl]) => (
              <button
                key={tpl}
                type="button"
                onClick={() => {
                  const next = createStarterPage(tpl, false);
                  onChange(next);
                  setExpandedId(next.slots[0]?.id || null);
                }}
                className="rounded-md border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs text-zinc-300 hover:border-zinc-600"
              >
                {lbl}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* 2. Page Identity & Visuals */}
      <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 space-y-3.5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
          2. Page Identity & Style
        </h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">Page Title *</label>
            <input
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-emerald-500/70 focus:outline-none"
              value={page.title}
              onChange={(e) => patch({ title: e.target.value })}
              placeholder="e.g. Lagos Gno Builders Guild"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">URL Slug *</label>
            <input
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-sm text-zinc-100 focus:border-emerald-500/70 focus:outline-none"
              value={page.slug}
              onChange={(e) => patch({ slug: slugify(e.target.value) })}
              placeholder="e.g. lagos-builders"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">
              Discovery Tags (up to 5, comma-separated)
            </label>
            <input
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-sm text-zinc-100 focus:border-emerald-500/70 focus:outline-none"
              value={page.tags.join(", ")}
              onChange={(e) =>
                patch({
                  tags: e.target.value
                    .split(",")
                    .map((t) => t.trim().toLowerCase().replace(/[^a-z0-9-]/g, ""))
                    .filter(Boolean)
                    .slice(0, 5),
                })
              }
              placeholder="gno, dao, builders"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">
              Cover Banner URL (optional https://)
            </label>
            <input
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-sm text-zinc-100 focus:border-emerald-500/70 focus:outline-none"
              value={page.cover}
              onChange={(e) => patch({ cover: e.target.value })}
              placeholder="https://..."
            />
          </div>
        </div>

        {/* Theme & Style row */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-zinc-400">Theme:</span>
            {(["ember", "oak", "moss"] as Theme[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => patch({ theme: t })}
                className={`rounded-md border px-2 py-1 text-xs capitalize ${
                  page.theme === t
                    ? "border-emerald-500/70 bg-emerald-500/15 text-emerald-200"
                    : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {t === "ember" ? "🔥" : t === "oak" ? "🌳" : "🌿"} {t}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs text-zinc-400">Buttons:</span>
            {(["filled", "outline"] as const).map((bs) => (
              <button
                key={bs}
                type="button"
                onClick={() => patch({ buttons: bs })}
                className={`rounded-md border px-2 py-1 text-xs capitalize ${
                  page.buttons === bs
                    ? "border-emerald-500/70 bg-emerald-500/15 text-emerald-200"
                    : "border-zinc-800 bg-zinc-950 text-zinc-400"
                }`}
              >
                {bs}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs text-zinc-400">Density:</span>
            {(["cards", "compact"] as const).map((cs) => (
              <button
                key={cs}
                type="button"
                onClick={() => patch({ cards: cs })}
                className={`rounded-md border px-2 py-1 text-xs capitalize ${
                  page.cards === cs
                    ? "border-emerald-500/70 bg-emerald-500/15 text-emerald-200"
                    : "border-zinc-800 bg-zinc-950 text-zinc-400"
                }`}
              >
                {cs}
              </button>
            ))}
          </div>
        </div>

        {/* Visual Avatar Picker */}
        <div className="pt-1">
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-xs font-medium text-zinc-400">
              Page Avatar / Icon{" "}
              {page.type !== "portfolio" && (
                <span className="font-normal text-zinc-500">
                  (leave blank for default enlarged {page.type} icon)
                </span>
              )}
            </label>
            {page.avatar && (
              <button
                type="button"
                onClick={() => patch({ avatar: "" })}
                className="text-xs text-zinc-500 hover:text-zinc-300"
              >
                Reset to default
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {AVATAR_PRESETS.map((av) => {
              const selected = page.avatar.toLowerCase() === av.id;
              return (
                <button
                  key={av.id}
                  type="button"
                  onClick={() => patch({ avatar: av.id })}
                  title={av.label}
                  className={`flex items-center gap-1.5 rounded-full border py-0.5 pl-0.5 pr-2 text-xs transition ${
                    selected
                      ? "border-emerald-500 bg-emerald-500/15 text-white"
                      : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-600"
                  }`}
                >
                  <img
                    src={`${ASSET_BASE}/avatars/${av.file}`}
                    alt={av.label}
                    className="h-5 w-5 rounded-full object-cover"
                  />
                  <span>{av.label}</span>
                </button>
              );
            })}
          </div>
          <input
            className="mt-2 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-500 focus:border-emerald-500/70 focus:outline-none"
            value={page.avatar}
            onChange={(e) => patch({ avatar: e.target.value })}
            placeholder="Or paste custom https:// avatar URL (or preset name like mike, jenny)"
          />
        </div>
      </section>

      {/* 3. Drag & Drop Widgets */}
      <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              3. Widgets ({page.slots.length}/{MAX_SLOTS})
            </h2>
            <p className="text-xs text-zinc-500">Drag handles to reorder · click any block to edit</p>
          </div>
          <button
            type="button"
            disabled={page.slots.length >= MAX_SLOTS}
            onClick={() => setShowPicker((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" /> Add Widget
          </button>
        </div>

        {/* Categorized Widget Picker */}
        {showPicker && (
          <div className="mb-4 rounded-xl border border-emerald-500/30 bg-zinc-950 p-3">
            {(["Interactive", "Layout", "Content"] as const).map((cat) => (
              <div key={cat} className="mb-3 last:mb-0">
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  {cat}
                </div>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {WIDGET_CATALOG.filter((w) => w.category === cat).map((w) => (
                    <button
                      key={w.kind}
                      type="button"
                      onClick={() => addWidget(w.kind)}
                      className="flex items-start justify-between rounded-lg border border-zinc-800 bg-zinc-900/80 px-2.5 py-2 text-left transition hover:border-emerald-500/60 hover:bg-zinc-900"
                    >
                      <div>
                        <div className="text-xs font-semibold text-zinc-100">{w.label}</div>
                        <div className="text-[11px] text-zinc-400">{w.desc}</div>
                      </div>
                      <Plus className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Sortable Slot Cards */}
        {page.slots.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 py-8 text-center">
            <Sparkles className="mb-2 h-5 w-5 text-zinc-500" />
            <p className="text-sm text-zinc-400">Blank canvas — click &ldquo;Add Widget&rdquo; to snap in blocks.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {page.slots.map((slot, idx) => {
              const meta = getWidgetMeta(slot.kind);
              const isOpen = expandedId === slot.id;
              const isOver = overIdx === idx && dragIdx !== idx;
              return (
                <div
                  key={slot.id}
                  draggable
                  onDragStart={() => setDragIdx(idx)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setOverIdx(idx);
                  }}
                  onDragLeave={() => setOverIdx(null)}
                  onDrop={() => handleDrop(idx)}
                  onDragEnd={() => {
                    setDragIdx(null);
                    setOverIdx(null);
                  }}
                  className={`rounded-xl border transition ${
                    isOver
                      ? "border-emerald-400 bg-emerald-950/20"
                      : "border-zinc-800 bg-zinc-950/80"
                  }`}
                >
                  <div className="flex items-center gap-2 px-3 py-2">
                    <span className="cursor-grab text-zinc-500 hover:text-zinc-300" title="Drag to reorder">
                      <GripVertical className="h-4 w-4" />
                    </span>
                    <button
                      type="button"
                      onClick={() => setExpandedId(isOpen ? null : slot.id)}
                      className="flex flex-1 items-center gap-2 text-left"
                    >
                      {isOpen ? (
                        <ChevronDown className="h-4 w-4 text-zinc-400" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-zinc-400" />
                      )}
                      <span className="text-sm font-semibold text-zinc-100">{meta.label}</span>
                      <span className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                        {slot.kind}
                      </span>
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveWidget(idx, idx - 1)}
                        className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200 disabled:opacity-30"
                        title="Move up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === page.slots.length - 1}
                        onClick={() => moveWidget(idx, idx + 1)}
                        className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200 disabled:opacity-30"
                        title="Move down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeWidget(idx)}
                        className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-red-400"
                        title="Remove widget"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="border-t border-zinc-800/80 px-3 py-3">
                      <WidgetForm slot={slot} onChange={(cfg) => updateSlotCfg(idx, cfg)} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
