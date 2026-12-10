"use client";

import React from "react";
import { Plus, Trash2, ArrowUp, ArrowDown, LayoutGrid, List, BarChart3, Megaphone } from "lucide-react";
import {
  CustomWidgetDraft,
  CustomWidgetLayout,
  compileCustomWidgetCfg,
} from "@/lib/types";
import { MAX_SLOT_CFG_BYTES, validateRealHttpsURL } from "@/lib/croftfile";
import { cn } from "@/lib/utils";

interface WidgetStudioBuilderProps {
  draft: CustomWidgetDraft;
  onChange: (next: CustomWidgetDraft) => void;
  showErrors: boolean;
}

const LAYOUT_OPTIONS: {
  id: CustomWidgetLayout;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "card", label: "Card", desc: "Key-value rows or notes", icon: LayoutGrid },
  { id: "list", label: "Bullet List", desc: "Checklist or highlights", icon: List },
  { id: "stats", label: "Stat Row", desc: "Metrics (Label | Value)", icon: BarChart3 },
  { id: "callout", label: "Callout", desc: "Notice or alert banner", icon: Megaphone },
];

export function validateCustomWidgetDraft(draft: CustomWidgetDraft): Record<string, string> {
  const errs: Record<string, string> = {};
  const slug = draft.slug.trim().toLowerCase();
  if (!slug || !/^[a-z0-9][a-z0-9-]{1,22}[a-z0-9]$/.test(slug)) {
    errs.slug = "Use 3–24 lowercase letters, digits, or '-' (no leading/trailing '-').";
  }
  if (!draft.title.trim()) {
    errs.title = "Widget name is required.";
  } else if (draft.title.trim().length > 60) {
    errs.title = "Widget name must be 60 characters or fewer.";
  }
  if (!draft.description.trim()) {
    errs.description = "Short catalog description is required.";
  } else if (new TextEncoder().encode(draft.description.trim()).length > 120) {
    errs.description = "Description must be 120 bytes or fewer.";
  }
  if (draft.ctaUrl.trim()) {
    const urlErr = validateRealHttpsURL(draft.ctaUrl.trim(), false);
    if (urlErr) errs.ctaUrl = urlErr;
    if (!draft.ctaLabel.trim()) errs.ctaLabel = "Add a CTA button label for this URL.";
  } else if (draft.ctaLabel.trim()) {
    errs.ctaUrl = "Enter an https:// URL for your CTA button.";
  }
  const compiled = compileCustomWidgetCfg(draft);
  const bytes = new TextEncoder().encode(compiled).length;
  if (bytes > MAX_SLOT_CFG_BYTES) {
    errs.totalBytes = `Widget template exceeds ${MAX_SLOT_CFG_BYTES} bytes (${bytes} B).`;
  }
  return errs;
}

export default function WidgetStudioBuilder({
  draft,
  onChange,
  showErrors,
}: WidgetStudioBuilderProps) {
  const errors = validateCustomWidgetDraft(draft);
  const compiledCfg = compileCustomWidgetCfg(draft);
  const cfgBytes = new TextEncoder().encode(compiledCfg).length;

  const updateItem = (id: string, text: string) => {
    onChange({
      ...draft,
      items: draft.items.map((it) => (it.id === id ? { ...it, text } : it)),
    });
  };

  const addItem = () => {
    if (draft.items.length >= 8) return;
    onChange({
      ...draft,
      items: [
        ...draft.items,
        { id: `item_${Date.now()}_${draft.items.length}`, text: "" },
      ],
    });
  };

  const removeItem = (id: string) => {
    onChange({
      ...draft,
      items: draft.items.filter((it) => it.id !== id),
    });
  };

  const moveItem = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= draft.items.length) return;
    const next = [...draft.items];
    const [moved] = next.splice(idx, 1);
    next.splice(nextIdx, 0, moved);
    onChange({ ...draft, items: next });
  };

  return (
    <div className="space-y-4">
      {/* 1. Widget Identity */}
      <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
              Widget Identity
            </h2>
            <p className="mt-0.5 text-[11px] text-zinc-500">
              Publishes on-chain as <code className="text-emerald-400">community.{draft.slug || "your-widget"}</code> — usable on any Croft page with zero terminal.
            </p>
          </div>
          <span
            className={cn(
              "rounded-md border px-2 py-0.5 text-[10px] font-semibold",
              cfgBytes > MAX_SLOT_CFG_BYTES
                ? "border-red-500/40 bg-red-950/40 text-red-300"
                : "border-zinc-800 bg-zinc-950 text-zinc-400"
            )}
          >
            {cfgBytes} / {MAX_SLOT_CFG_BYTES} B
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-zinc-400">
              Widget Name *
            </label>
            <input
              type="text"
              value={draft.title}
              maxLength={60}
              onChange={(e) => {
                const title = e.target.value;
                const autoSlug =
                  !draft.slug ||
                  draft.slug ===
                    draft.title
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, "-")
                      .replace(/^-+|-+$/g, "")
                      .slice(0, 24);
                onChange({
                  ...draft,
                  title,
                  slug: autoSlug
                    ? title
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, "-")
                        .replace(/^-+|-+$/g, "")
                        .slice(0, 24)
                    : draft.slug,
                });
              }}
              placeholder="e.g. Release Notes"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
            />
            {showErrors && errors.title && (
              <p className="mt-1 text-[11px] text-red-400">{errors.title}</p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-zinc-400">
              Widget Slug *
            </label>
            <div className="flex items-center rounded-lg border border-zinc-800 bg-zinc-950 focus-within:border-emerald-500/60">
              <span className="pl-3 text-xs text-zinc-500">community.</span>
              <input
                type="text"
                value={draft.slug}
                maxLength={24}
                onChange={(e) =>
                  onChange({
                    ...draft,
                    slug: e.target.value
                      .toLowerCase()
                      .replace(/\s+/g, "-")
                      .replace(/[^a-z0-9-]/g, "")
                      .replace(/^-+/, "")
                      .replace(/-{2,}/g, "-")
                      .slice(0, 24),
                  })
                }
                placeholder="release-notes"
                className="w-full bg-transparent px-1.5 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none"
              />
            </div>
            {showErrors && errors.slug && (
              <p className="mt-1 text-[11px] text-red-400">{errors.slug}</p>
            )}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-semibold text-zinc-400">
            Catalog Description *
          </label>
          <input
            type="text"
            value={draft.description}
            maxLength={120}
            onChange={(e) => onChange({ ...draft, description: e.target.value })}
            placeholder="One-line summary shown in the Community Widgets tab"
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
          />
          {showErrors && errors.description && (
            <p className="mt-1 text-[11px] text-red-400">{errors.description}</p>
          )}
        </div>
      </section>

      {/* 2. Layout Style */}
      <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
          Layout Style
        </h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {LAYOUT_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = draft.layout === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChange({ ...draft, layout: opt.id })}
                className={cn(
                  "flex flex-col items-start rounded-xl border p-3 text-left transition",
                  active
                    ? "border-emerald-500/70 bg-emerald-500/10 text-white"
                    : "border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                )}
              >
                <Icon className={cn("h-4 w-4 mb-1.5", active ? "text-emerald-400" : "text-zinc-500")} />
                <span className="text-xs font-semibold">{opt.label}</span>
                <span className="mt-0.5 text-[10px] text-zinc-500">{opt.desc}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Widget Content & Items */}
      <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
            Default Content
          </h2>
          <button
            type="button"
            disabled={draft.items.length >= 8}
            onClick={addItem}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-40"
          >
            <Plus className="h-3 w-3" /> Add Item
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-zinc-400">
              Headline
            </label>
            <input
              type="text"
              value={draft.headline}
              onChange={(e) => onChange({ ...draft, headline: e.target.value })}
              placeholder="e.g. v1.2 Release Highlights"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-zinc-400">
              Subtitle (optional)
            </label>
            <input
              type="text"
              value={draft.subtitle}
              onChange={(e) => onChange({ ...draft, subtitle: e.target.value })}
              placeholder="Short supporting line"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-[11px] font-semibold text-zinc-400">
            Items ({draft.layout === "stats" || draft.layout === "card" ? "use 'Label | Value' for key-value pairs" : "one highlight per row"})
          </label>
          {draft.items.map((item, idx) => (
            <div key={item.id} className="flex items-center gap-1.5">
              <div className="flex flex-col">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveItem(idx, -1)}
                  className="rounded p-0.5 text-zinc-500 hover:text-zinc-200 disabled:opacity-25"
                  aria-label="Move item up"
                >
                  <ArrowUp className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  disabled={idx === draft.items.length - 1}
                  onClick={() => moveItem(idx, 1)}
                  className="rounded p-0.5 text-zinc-500 hover:text-zinc-200 disabled:opacity-25"
                  aria-label="Move item down"
                >
                  <ArrowDown className="h-3 w-3" />
                </button>
              </div>
              <input
                type="text"
                value={item.text}
                onChange={(e) => updateItem(item.id, e.target.value)}
                placeholder={
                  draft.layout === "stats"
                    ? "e.g. Uptime | 99.9%"
                    : draft.layout === "card"
                      ? "e.g. Status | Live on Onyx"
                      : "e.g. Shipped escrow refund protection"
                }
                className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => removeItem(item.id)}
                className="rounded-lg p-2 text-zinc-500 transition hover:bg-zinc-900 hover:text-red-400"
                aria-label="Remove item"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        {/* Optional CTA Link */}
        <div className="grid grid-cols-1 gap-3 border-t border-zinc-800/80 pt-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-zinc-400">
              CTA Button Label (optional)
            </label>
            <input
              type="text"
              value={draft.ctaLabel}
              onChange={(e) => onChange({ ...draft, ctaLabel: e.target.value })}
              placeholder="e.g. Read Changelog"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
            />
            {showErrors && errors.ctaLabel && (
              <p className="mt-1 text-[11px] text-red-400">{errors.ctaLabel}</p>
            )}
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-zinc-400">
              CTA URL (https://, optional)
            </label>
            <input
              type="url"
              value={draft.ctaUrl}
              onChange={(e) => onChange({ ...draft, ctaUrl: e.target.value })}
              placeholder="https://..."
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
            />
            {showErrors && errors.ctaUrl && (
              <p className="mt-1 text-[11px] text-red-400">{errors.ctaUrl}</p>
            )}
          </div>
        </div>

        {showErrors && errors.totalBytes && (
          <p className="rounded-lg border border-red-500/30 bg-red-950/40 px-3 py-2 text-xs text-red-300">
            {errors.totalBytes}
          </p>
        )}
      </section>
    </div>
  );
}
