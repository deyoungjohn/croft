"use client";

import React, { useState } from "react";
import {
  Plus,
  Trash2,
  LayoutGrid,
  List,
  BarChart3,
  Megaphone,
  RotateCcw,
  Wand2,
} from "lucide-react";
import {
  SortableStack,
  SortableListGroup,
  SortableListItem,
  SortableListHandle,
  SortableListItemContent,
  SortableListUndo,
} from "@/components/motion/sortable-stack";
import {
  CustomWidgetCalloutTone,
  CustomWidgetDraft,
  CustomWidgetLayout,
  compileCustomWidgetCfg,
} from "@/lib/types";
import { MAX_SLOT_CFG_BYTES, validateRealHttpsURL } from "@/lib/croftfile";
import { cn } from "@/lib/utils";

interface WidgetStudioBuilderProps {
  draft: CustomWidgetDraft;
  onChange: (next: CustomWidgetDraft) => void;
  onReset?: () => void;
  onApplyTemplate?: (tpl: CustomWidgetDraft) => void;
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

const CALLOUT_TONES: { id: CustomWidgetCalloutTone; label: string; dot: string }[] = [
  { id: "info", label: "Info", dot: "bg-sky-400" },
  { id: "warning", label: "Warning", dot: "bg-amber-400" },
  { id: "alert", label: "Alert", dot: "bg-red-400" },
];

const STARTER_WIDGET_TEMPLATES: { label: string; make: () => CustomWidgetDraft }[] = [
  {
    label: "Release Notes",
    make: () => ({
      slug: "release-notes",
      title: "Release Notes",
      description: "Highlight version upgrades and changelog items.",
      layout: "card",
      calloutTone: "info",
      headline: "v1.2 Release Highlights",
      subtitle: "Shipped on Onyx testnet",
      items: [
        { id: `tpl_rn_1_${Date.now()}`, text: "Version | v1.2.0" },
        { id: `tpl_rn_2_${Date.now()}`, text: "Highlights | Escrow refunds + Widget Studio" },
      ],
      ctaLabel: "Read Changelog",
      ctaUrl: "https://gno.land",
    }),
  },
  {
    label: "Protocol Stats",
    make: () => ({
      slug: "protocol-metrics",
      title: "Protocol Metrics",
      description: "Key live network metrics in a 3-column KPI strip.",
      layout: "stats",
      calloutTone: "info",
      headline: "Protocol Snapshot",
      subtitle: "Updated weekly by core maintainers",
      items: [
        { id: `tpl_st_1_${Date.now()}`, text: "Active Builders | 420+" },
        { id: `tpl_st_2_${Date.now()}`, text: "Realms Deployed | 1,280" },
        { id: `tpl_st_3_${Date.now()}`, text: "Uptime | 99.98%" },
      ],
      ctaLabel: "",
      ctaUrl: "",
    }),
  },
  {
    label: "Maintenance Notice",
    make: () => ({
      slug: "maintenance-notice",
      title: "Maintenance Notice",
      description: "Status banner for scheduled upgrades or incidents.",
      layout: "callout",
      calloutTone: "warning",
      headline: "Scheduled RPC Upgrade",
      subtitle: "Expected 15-minute read-only window on Saturday 02:00 UTC.",
      items: [
        { id: `tpl_mn_1_${Date.now()}`, text: "Existing on-chain state remains untouched" },
      ],
      ctaLabel: "Status Page",
      ctaUrl: "https://gno.land",
    }),
  },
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
    if (urlErr) errs.ctaUrl = "CTA URL must start with https:// (e.g. https://gno.land).";
    if (!draft.ctaLabel.trim()) errs.ctaLabel = "Add a CTA button label for this URL.";
  } else if (draft.ctaLabel.trim()) {
    errs.ctaUrl = "Enter an https:// URL for your CTA button.";
  }
  const hasNonEmptyItem = draft.items.some((i) => i.text.trim().length > 0);
  if (!hasNonEmptyItem) {
    errs.items = "Add at least one content item before publishing.";
  }
  const compiled = compileCustomWidgetCfg(draft);
  const bytes = new TextEncoder().encode(compiled).length;
  if (bytes > MAX_SLOT_CFG_BYTES) {
    errs.totalBytes = `Widget template exceeds ${MAX_SLOT_CFG_BYTES} bytes (${bytes} / ${MAX_SLOT_CFG_BYTES} B) — shorten items or text before publishing.`;
  }
  return errs;
}

export default function WidgetStudioBuilder({
  draft,
  onChange,
  onReset,
  onApplyTemplate,
  showErrors,
}: WidgetStudioBuilderProps) {
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const errors = validateCustomWidgetDraft(draft);
  const compiledCfg = compileCustomWidgetCfg(draft);
  const cfgBytes = new TextEncoder().encode(compiledCfg).length;
  const markTouched = (k: string) => setTouched((prev) => ({ ...prev, [k]: true }));

  const hasContent = Boolean(
    draft.slug.trim() ||
      draft.title.trim() ||
      draft.description.trim() ||
      draft.headline.trim() ||
      draft.subtitle.trim() ||
      draft.ctaLabel.trim() ||
      draft.ctaUrl.trim() ||
      draft.items.some((i) => i.text.trim())
  );

  const hasReservedDelim =
    [draft.headline, draft.subtitle, draft.ctaLabel, ...draft.items.map((i) => i.text)].some(
      (s) => s.includes(";") || s.includes("::")
    );

  const showErr = (field: string, showWhenNonEmpty = false) => {
    if (!errors[field]) return undefined;
    if (showErrors || touched[field] || showWhenNonEmpty) return errors[field];
    return undefined;
  };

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
    const remaining = draft.items.filter((it) => it.id !== id);
    onChange({
      ...draft,
      items: remaining.length > 0 ? remaining : [{ id: `item_${Date.now()}_0`, text: "" }],
    });
  };

  const reorderItems = (nextItems: CustomWidgetDraft["items"]) => {
    onChange({ ...draft, items: nextItems });
  };

  return (
    <div className="space-y-4">
      {/* 1. Widget Identity + Reset & Starter Templates */}
      <section className="space-y-3.5 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
              Widget Identity
            </h2>
            <p className="mt-0.5 text-[11px] text-zinc-500">
              Publishes on-chain as{" "}
              <code className="text-emerald-400">community.{draft.slug || "your-widget"}</code> — usable on any Croft page with zero terminal.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {hasContent && onReset && (
              <button
                type="button"
                onClick={() => {
                  setTouched({});
                  onReset();
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-[11px] font-semibold text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-200"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            )}
            <span
              className={cn(
                "rounded-md border px-2 py-1 text-[10px] font-semibold",
                cfgBytes > MAX_SLOT_CFG_BYTES
                  ? "border-red-500/40 bg-red-950/40 text-red-300"
                  : "border-zinc-800 bg-zinc-950 text-zinc-400"
              )}
            >
              {cfgBytes} / {MAX_SLOT_CFG_BYTES} B
            </span>
          </div>
        </div>

        {/* Starter Templates Row */}
        {onApplyTemplate && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500">
              <Wand2 className="h-3 w-3 text-emerald-400" />
              Templates:
            </span>
            {STARTER_WIDGET_TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => {
                  setTouched({});
                  onApplyTemplate(tpl.make());
                }}
                className="rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-[11px] font-semibold text-zinc-300 transition hover:border-emerald-500/40 hover:text-white"
              >
                {tpl.label}
              </button>
            ))}
          </div>
        )}

        {cfgBytes > MAX_SLOT_CFG_BYTES && (
          <p id="widget-byte-alert" role="alert" className="rounded-lg border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs font-medium text-red-300">
            {errors.totalBytes}
          </p>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-zinc-400">
              Widget Name *
            </label>
            <input
              id="field-widget-title"
              type="text"
              value={draft.title}
              maxLength={60}
              onBlur={() => markTouched("title")}
              onChange={(e) => {
                markTouched("title");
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
            {showErr("title") && (
              <p className="mt-1 text-[11px] text-red-400">{showErr("title")}</p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-zinc-400">
              Widget Slug *
            </label>
            <div className="flex items-center rounded-lg border border-zinc-800 bg-zinc-950 focus-within:border-emerald-500/60">
              <span className="pl-3 text-xs text-zinc-500">community.</span>
              <input
                id="field-widget-slug"
                type="text"
                value={draft.slug}
                maxLength={40}
                onBlur={() => markTouched("slug")}
                onChange={(e) => {
                  markTouched("slug");
                  const stripped = e.target.value
                    .trimStart()
                    .toLowerCase()
                    .replace(/^community\./, "");
                  onChange({
                    ...draft,
                    slug: stripped
                      .replace(/\s+/g, "-")
                      .replace(/[^a-z0-9-]/g, "")
                      .replace(/^-+/, "")
                      .replace(/-{2,}/g, "-")
                      .slice(0, 24),
                  });
                }}
                placeholder="release-notes"
                className="w-full bg-transparent px-1.5 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none"
              />
            </div>
            {showErr("slug", Boolean(draft.slug.trim())) && (
              <p className="mt-1 text-[11px] text-red-400">
                {showErr("slug", Boolean(draft.slug.trim()))}
              </p>
            )}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-semibold text-zinc-400">
            Catalog Description *
          </label>
          <input
            id="field-widget-description"
            type="text"
            value={draft.description}
            maxLength={120}
            onBlur={() => markTouched("description")}
            onChange={(e) => {
              markTouched("description");
              onChange({ ...draft, description: e.target.value });
            }}
            placeholder="One-line summary shown in the Community Widgets tab"
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
          />
          {showErr("description") && (
            <p className="mt-1 text-[11px] text-red-400">{showErr("description")}</p>
          )}
        </div>
      </section>

      {/* 2. Layout Style */}
      <section className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
            Layout Style
          </h2>
          {draft.layout === "callout" && (
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-zinc-400">Tone:</span>
              {CALLOUT_TONES.map((t) => {
                const active = (draft.calloutTone || "info") === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onChange({ ...draft, calloutTone: t.id })}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition",
                      active
                        ? "border-emerald-500/60 bg-emerald-500/15 text-white"
                        : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200"
                    )}
                  >
                    <span className={cn("h-2 w-2 rounded-full", t.dot)} />
                    {t.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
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
                <Icon className={cn("mb-1.5 h-4 w-4", active ? "text-emerald-400" : "text-zinc-500")} />
                <span className="text-xs font-semibold">{opt.label}</span>
                <span className="mt-0.5 text-[10px] text-zinc-500">{opt.desc}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Widget Content & Items */}
      <section className="space-y-3.5 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
              Default Content
            </h2>
            <span className="rounded bg-zinc-950 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-400">
              {draft.items.length} / 8 items
            </span>
          </div>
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
            <label htmlFor="field-widget-headline" className="mb-1 block text-[11px] font-semibold text-zinc-400">
              Headline
            </label>
            <textarea
              id="field-widget-headline"
              rows={2}
              value={draft.headline}
              onChange={(e) => onChange({ ...draft, headline: e.target.value.replace(/\r?\n/g, " ") })}
              placeholder="e.g. v1.2 Release Highlights"
              className="w-full resize-y rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs leading-relaxed text-white placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="field-widget-subtitle" className="mb-1 block text-[11px] font-semibold text-zinc-400">
              Subtitle (optional)
            </label>
            <textarea
              id="field-widget-subtitle"
              rows={2}
              value={draft.subtitle}
              onChange={(e) => onChange({ ...draft, subtitle: e.target.value.replace(/\r?\n/g, " ") })}
              placeholder="Short supporting line"
              className="w-full resize-y rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs leading-relaxed text-white placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>
        </div>

        <div id="field-widget-items" className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="block text-[11px] font-semibold text-zinc-400">
              Items ({draft.layout === "stats" || draft.layout === "card" ? "use 'Label | Value' for key-value pairs" : "one highlight per row · 'Label | Value' bolds the label"})
            </label>
            <span className="text-[10px] text-zinc-500">Drag handles or use arrow keys to reorder</span>
          </div>
          <SortableStack
            items={draft.items}
            onItemsChange={reorderItems}
            getItemLabel={(item) => item.text.trim() || "Widget item"}
            label="Widget content items"
            className="space-y-2"
          >
            {(items) => (
              <>
                <SortableListGroup className="space-y-2">
                  {items.map((item) => (
                    <SortableListItem
                      key={item.id}
                      id={item.id}
                      className="rounded-lg border border-zinc-800/70 bg-zinc-950/60 p-1.5 shadow-none"
                    >
                      <SortableListItemContent className="flex w-full items-center gap-1.5">
                        <SortableListHandle className="shrink-0 text-zinc-500 hover:bg-zinc-900 hover:text-zinc-200" />
                        {draft.layout === "list" || draft.layout === "callout" || item.text.length > 60 ? (
                          <textarea
                            rows={2}
                            value={item.text}
                            onChange={(e) => updateItem(item.id, e.target.value.replace(/\r?\n/g, " "))}
                            placeholder={
                              draft.layout === "card"
                                ? "e.g. Status | Live on Onyx"
                                : "e.g. Shipped escrow refund protection"
                            }
                            className="flex-1 resize-y rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs leading-relaxed text-white placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
                          />
                        ) : (
                          <input
                            type="text"
                            value={item.text}
                            onChange={(e) => updateItem(item.id, e.target.value)}
                            placeholder={
                              draft.layout === "stats"
                                ? "e.g. Uptime | 99.9%"
                                : "e.g. Status | Live on Onyx"
                            }
                            className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          className="shrink-0 rounded-lg p-2 text-zinc-500 transition hover:bg-zinc-900 hover:text-red-400"
                          aria-label="Remove item"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </SortableListItemContent>
                    </SortableListItem>
                  ))}
                </SortableListGroup>
                <div className="flex justify-end pt-0.5">
                  <SortableListUndo className="text-[11px] font-semibold text-zinc-400 hover:text-zinc-200" />
                </div>
              </>
            )}
          </SortableStack>
          {showErr("items") && (
            <p role="alert" className="text-[11px] text-red-400">
              {showErr("items")}
            </p>
          )}
          {hasReservedDelim && (
            <p className="text-[11px] text-amber-300/90">
              Note: semicolons (;) and double colons (::) are automatically converted to commas/colons when compiled to Croftfile syntax.
            </p>
          )}
        </div>

        {/* Optional CTA Link */}
        <div className="grid grid-cols-1 gap-3 border-t border-zinc-800/80 pt-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-zinc-400">
              CTA Button Label (optional)
            </label>
            <input
              id="field-widget-cta-label"
              type="text"
              value={draft.ctaLabel}
              onBlur={() => markTouched("ctaLabel")}
              onChange={(e) => {
                markTouched("ctaLabel");
                onChange({ ...draft, ctaLabel: e.target.value });
              }}
              placeholder="e.g. Read Changelog"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
            />
            {showErr("ctaLabel", Boolean(draft.ctaUrl.trim())) && (
              <p className="mt-1 text-[11px] text-red-400">
                {showErr("ctaLabel", Boolean(draft.ctaUrl.trim()))}
              </p>
            )}
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-zinc-400">
              CTA URL (https://, optional)
            </label>
            <input
              id="field-widget-cta-url"
              type="url"
              value={draft.ctaUrl}
              onBlur={() => markTouched("ctaUrl")}
              onChange={(e) => {
                markTouched("ctaUrl");
                onChange({ ...draft, ctaUrl: e.target.value });
              }}
              placeholder="https://..."
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
            />
            {showErr("ctaUrl", Boolean(draft.ctaUrl.trim())) && (
              <p className="mt-1 text-[11px] text-red-400">
                {showErr("ctaUrl", Boolean(draft.ctaUrl.trim()))}
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
