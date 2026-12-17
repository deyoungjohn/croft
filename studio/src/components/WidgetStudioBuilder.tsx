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
  Heading,
  AlignLeft,
  Columns2,
  ListChecks,
  Quote,
  Code2,
  Minus,
  CheckSquare,
  Square,
  Check,
  Sparkles,
  X,
  Info,
} from "lucide-react";
import {
  SortableStack,
  SortableListGroup,
  SortableListItem,
  SortableListHandle,
  SortableListItemContent,
  SortableListUndo,
} from "@/components/motion/sortable-stack";
import ModalDialog from "@/components/ui/modal-dialog";
import {
  CustomWidgetCalloutTone,
  CustomWidgetDraft,
  CustomWidgetLayout,
  compileCustomWidgetCfg,
} from "@/lib/types";
import {
  GNOWEB_WIDGET_ELEMENTS,
  WidgetElementCategory,
  WidgetElementKind,
  getElementMeta,
  isSingletonWidgetElement,
  isWidgetElementNonEmpty,
  parseWidgetElement,
  serializeWidgetElement,
} from "@/lib/widgetElements";
import { MAX_SLOT_CFG_BYTES, validateRealHttpsURL } from "@/lib/croftfile";
import { cn } from "@/lib/utils";

const MAX_WIDGET_ELEMENTS = 8;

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

const ELEMENT_ICONS: Record<WidgetElementKind, React.ComponentType<{ className?: string }>> = {
  heading: Heading,
  paragraph: AlignLeft,
  kv: Columns2,
  bullet: List,
  check: ListChecks,
  quote: Quote,
  code: Code2,
  divider: Minus,
};

const ELEMENT_CATEGORIES: WidgetElementCategory[] = [
  "Structure",
  "Data & Lists",
  "Callouts & Code",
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
        { id: `tpl_rn_2_${Date.now()}`, text: "[x] Escrow refund protection live" },
        { id: `tpl_rn_3_${Date.now()}`, text: "[ ] Multi-sig treasury support" },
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
        { id: `tpl_mn_1_${Date.now()}`, text: "[q] Existing on-chain state remains untouched" },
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
  const hasNonEmptyItem = draft.items.some((i) => isWidgetElementNonEmpty(i.text));
  if (!hasNonEmptyItem) {
    errs.items = "Add at least one content element before publishing.";
  } else {
    const seenSingletons = new Set<WidgetElementKind>();
    let dupSingletonLabel = "";
    let hasEmptyRow = false;
    for (const item of draft.items) {
      const parsed = parseWidgetElement(item.text);
      if (isSingletonWidgetElement(parsed.kind)) {
        if (seenSingletons.has(parsed.kind)) {
          dupSingletonLabel = getElementMeta(parsed.kind).label;
        }
        seenSingletons.add(parsed.kind);
      }
      if (!isWidgetElementNonEmpty(item.text)) {
        hasEmptyRow = true;
      }
    }
    if (dupSingletonLabel) {
      errs.items = `Only one ${dupSingletonLabel} is allowed per widget — remove the duplicate.`;
    } else if (hasEmptyRow) {
      errs.items = "Fill in or remove empty elements before publishing.";
    }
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
  const [elementModalOpen, setElementModalOpen] = useState(false);
  const [selectedKinds, setSelectedKinds] = useState<WidgetElementKind[]>([]);
  const [modalError, setModalError] = useState<string>("");

  const errors = validateCustomWidgetDraft(draft);
  const compiledCfg = compileCustomWidgetCfg(draft);
  const cfgBytes = new TextEncoder().encode(compiledCfg).length;
  const markTouched = (k: string) => setTouched((prev) => ({ ...prev, [k]: true }));
  const remainingSlots = Math.max(0, MAX_WIDGET_ELEMENTS - draft.items.length);
  const lockedSingletons = new Set<WidgetElementKind>();
  for (const it of draft.items) {
    const kind = parseWidgetElement(it.text).kind;
    if (isSingletonWidgetElement(kind)) {
      lockedSingletons.add(kind);
    }
  }

  const hasContent = Boolean(
    draft.slug.trim() ||
      draft.title.trim() ||
      draft.description.trim() ||
      draft.headline.trim() ||
      draft.subtitle.trim() ||
      draft.ctaLabel.trim() ||
      draft.ctaUrl.trim() ||
      draft.items.length > 0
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

  const openElementModal = () => {
    setSelectedKinds([]);
    setModalError("");
    setElementModalOpen(true);
  };

  const toggleElementKind = (kind: WidgetElementKind) => {
    setModalError("");
    if (isSingletonWidgetElement(kind) && lockedSingletons.has(kind)) {
      setModalError(`${getElementMeta(kind).label} is already added (max 1 per widget).`);
      return;
    }
    setSelectedKinds((prev) => {
      if (prev.includes(kind)) {
        return prev.filter((k) => k !== kind);
      }
      if (prev.length >= remainingSlots) {
        setModalError(`Only ${remainingSlots} element slot${remainingSlots === 1 ? "" : "s"} remaining.`);
        return prev;
      }
      return [...prev, kind];
    });
  };

  const commitSelectedElements = () => {
    if (selectedKinds.length === 0) return;
    if (selectedKinds.length > remainingSlots) {
      setModalError(`Only ${remainingSlots} element slot${remainingSlots === 1 ? "" : "s"} remaining.`);
      return;
    }
    const blocked = selectedKinds.find((k) => isSingletonWidgetElement(k) && lockedSingletons.has(k));
    if (blocked) {
      setModalError(`${getElementMeta(blocked).label} is already added (max 1 per widget).`);
      return;
    }
    const now = Date.now();
    const added = selectedKinds.map((kind, idx) => ({
      id: `item_${now}_${draft.items.length + idx}`,
      text: getElementMeta(kind).defaultSerialized,
    }));
    onChange({
      ...draft,
      items: [...draft.items, ...added],
    });
    setSelectedKinds([]);
    setModalError("");
    setElementModalOpen(false);
  };

  const updateItem = (id: string, text: string) => {
    onChange({
      ...draft,
      items: draft.items.map((it) => (it.id === id ? { ...it, text } : it)),
    });
  };

  const removeItem = (id: string) => {
    onChange({
      ...draft,
      items: draft.items.filter((it) => it.id !== id),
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

        <div className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800/90 bg-zinc-950/70 px-3 py-2.5">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-zinc-200">
              Allow multiple per page
            </div>
            <p className="mt-0.5 text-[11px] text-zinc-500">
              {draft.allowMultiple
                ? "Page builders can add this widget more than once to the same page."
                : "Single-use per page — greyed out in the widget picker once added."}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(draft.allowMultiple)}
            aria-label="Allow multiple per page"
            onClick={() => onChange({ ...draft, allowMultiple: !draft.allowMultiple })}
            className={cn(
              "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50",
              draft.allowMultiple
                ? "border-emerald-500 bg-emerald-600"
                : "border-zinc-700 bg-zinc-800"
            )}
          >
            <span
              className={cn(
                "inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform",
                draft.allowMultiple ? "translate-x-4" : "translate-x-0.5"
              )}
            />
          </button>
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

      {/* 3. Widget Content & Elements */}
      <section className="space-y-3.5 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
              Widget Elements
            </h2>
            <span className="rounded bg-zinc-950 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-400">
              {draft.items.length} / {MAX_WIDGET_ELEMENTS} elements
            </span>
          </div>
          <button
            type="button"
            disabled={draft.items.length >= MAX_WIDGET_ELEMENTS}
            onClick={openElementModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" /> Add Element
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
              Elements (gnoweb-supported Markdown blocks inside &lt;gno-foreign&gt;)
            </label>
            {draft.items.length > 0 && (
              <span className="text-[10px] text-zinc-500">Drag handles or use arrow keys to reorder</span>
            )}
          </div>

          {draft.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 py-10 text-center">
              <Sparkles className="mb-2 h-5 w-5 text-zinc-500" />
              <p className="text-sm font-[450] text-zinc-400">
                Blank widget canvas — click &ldquo;Add Element&rdquo; to pick blocks.
              </p>
              <p className="mt-1 text-xs font-normal text-zinc-500">
                Or pick a starter template above to start from a curated layout.
              </p>
            </div>
          ) : (
            <SortableStack
              items={draft.items}
              onItemsChange={reorderItems}
              getItemLabel={(item) => {
                const parsed = parseWidgetElement(item.text);
                const meta = getElementMeta(parsed.kind);
                return parsed.text.trim() || meta.label;
              }}
              label="Widget content elements"
              className="space-y-2"
            >
              {(items) => (
                <>
                  <SortableListGroup className="space-y-2">
                    {items.map((item, idx) => {
                      const parsed = parseWidgetElement(item.text);
                      const meta = getElementMeta(parsed.kind);
                      const Icon = ELEMENT_ICONS[parsed.kind];
                      const isRowEmpty = !isWidgetElementNonEmpty(item.text);
                      const isDupSingleton =
                        isSingletonWidgetElement(parsed.kind) &&
                        items.findIndex((other) => parseWidgetElement(other.text).kind === parsed.kind) < idx;
                      const showRowErr = isDupSingleton || (isRowEmpty && (showErrors || Boolean(touched[`item_${item.id}`])));
                      return (
                        <SortableListItem
                          key={item.id}
                          id={item.id}
                          className={cn(
                            "rounded-lg border bg-zinc-950/60 p-2 shadow-none",
                            showRowErr ? "border-red-500/60" : "border-zinc-800/70"
                          )}
                        >
                          <SortableListItemContent className="flex w-full items-start gap-2">
                            <SortableListHandle className="mt-1 shrink-0 text-zinc-500 hover:bg-zinc-900 hover:text-zinc-200" />
                            <div className="min-w-0 flex-1 space-y-1.5" onBlurCapture={() => markTouched(`item_${item.id}`)}>
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-300">
                                  <Icon className="h-3 w-3 text-emerald-400" />
                                  {meta.shortLabel}
                                </span>
                                {meta.badge && (
                                  <span className="text-[10px] text-zinc-500">{meta.badge}</span>
                                )}
                              </div>

                              {parsed.kind === "divider" ? (
                                <div className="flex items-center gap-2 py-1.5">
                                  <div className="h-px flex-1 bg-zinc-700" />
                                  <span className="font-mono text-[10px] text-zinc-500">---</span>
                                  <div className="h-px flex-1 bg-zinc-700" />
                                </div>
                              ) : parsed.kind === "kv" ? (
                                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                                  <input
                                    type="text"
                                    value={parsed.label ?? ""}
                                    onChange={(e) =>
                                      updateItem(
                                        item.id,
                                        serializeWidgetElement({
                                          kind: "kv",
                                          text: "",
                                          label: e.target.value.replace(/\|/g, ""),
                                          value: parsed.value ?? "",
                                        })
                                      )
                                    }
                                    placeholder={draft.layout === "stats" ? "Label (e.g. Uptime)" : "Label (e.g. Status)"}
                                    className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
                                  />
                                  <input
                                    type="text"
                                    value={parsed.value ?? ""}
                                    onChange={(e) =>
                                      updateItem(
                                        item.id,
                                        serializeWidgetElement({
                                          kind: "kv",
                                          text: "",
                                          label: parsed.label ?? "",
                                          value: e.target.value,
                                        })
                                      )
                                    }
                                    placeholder={draft.layout === "stats" ? "Value (e.g. 99.9%)" : "Value (e.g. Live on Onyx)"}
                                    className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
                                  />
                                </div>
                              ) : parsed.kind === "check" ? (
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateItem(
                                        item.id,
                                        serializeWidgetElement({
                                          kind: "check",
                                          checked: !parsed.checked,
                                          text: parsed.text,
                                        })
                                      )
                                    }
                                    aria-label={parsed.checked ? "Mark unchecked" : "Mark checked"}
                                    title={parsed.checked ? "Checked on gnoweb (click to toggle)" : "Unchecked on gnoweb (click to toggle)"}
                                    className={cn(
                                      "shrink-0 rounded-md border p-1.5 transition",
                                      parsed.checked
                                        ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-400"
                                        : "border-zinc-800 bg-zinc-950 text-zinc-500 hover:text-zinc-300"
                                    )}
                                  >
                                    {parsed.checked ? (
                                      <CheckSquare className="h-3.5 w-3.5" />
                                    ) : (
                                      <Square className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                  <input
                                    type="text"
                                    value={parsed.text}
                                    onChange={(e) =>
                                      updateItem(
                                        item.id,
                                        serializeWidgetElement({
                                          kind: "check",
                                          checked: parsed.checked,
                                          text: e.target.value,
                                        })
                                      )
                                    }
                                    placeholder="e.g. Audit completed on Onyx testnet"
                                    className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-white placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
                                  />
                                </div>
                              ) : parsed.kind === "paragraph" ? (
                                <textarea
                                  rows={2}
                                  value={parsed.text}
                                  onChange={(e) =>
                                    updateItem(
                                      item.id,
                                      serializeWidgetElement({
                                        kind: "paragraph",
                                        text: e.target.value,
                                      })
                                    )
                                  }
                                  placeholder="Write a short paragraph block..."
                                  className="w-full resize-y rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs leading-relaxed text-white placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
                                />
                              ) : parsed.kind === "heading" ? (
                                <input
                                  type="text"
                                  value={parsed.text}
                                  onChange={(e) =>
                                    updateItem(
                                      item.id,
                                      serializeWidgetElement({
                                        kind: "heading",
                                        text: e.target.value,
                                      })
                                    )
                                  }
                                  placeholder="e.g. Roadmap Milestones"
                                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs font-bold text-white placeholder:font-normal placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
                                />
                              ) : parsed.kind === "quote" ? (
                                <input
                                  type="text"
                                  value={parsed.text}
                                  onChange={(e) =>
                                    updateItem(
                                      item.id,
                                      serializeWidgetElement({
                                        kind: "quote",
                                        text: e.target.value,
                                      })
                                    )
                                  }
                                  placeholder="e.g. Tip: Snapshot runs every Sunday at 00:00 UTC."
                                  className="w-full rounded-lg border border-l-2 border-zinc-800 border-l-emerald-500/60 bg-zinc-950 px-3 py-1.5 text-xs italic text-zinc-200 placeholder:not-italic placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
                                />
                              ) : parsed.kind === "code" ? (
                                <input
                                  type="text"
                                  value={parsed.text}
                                  onChange={(e) =>
                                    updateItem(
                                      item.id,
                                      serializeWidgetElement({
                                        kind: "code",
                                        text: e.target.value,
                                      })
                                    )
                                  }
                                  placeholder="e.g. gno.land/r/nym-croft001/croft/v1"
                                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 font-mono text-xs text-emerald-300 placeholder:font-sans placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
                                />
                              ) : (
                                <input
                                  type="text"
                                  value={parsed.text}
                                  onChange={(e) => updateItem(item.id, e.target.value)}
                                  placeholder="e.g. Shipped escrow refund protection"
                                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-white placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
                                />
                              )}
                              {isDupSingleton ? (
                                <p role="alert" className="text-[11px] text-red-400">
                                  Only one {meta.label} is allowed per widget — remove this duplicate.
                                </p>
                              ) : isRowEmpty && (showErrors || touched[`item_${item.id}`]) ? (
                                <p role="alert" className="text-[11px] text-red-400">
                                  Enter content for this {meta.shortLabel.toLowerCase()} or remove it.
                                </p>
                              ) : null}
                            </div>

                            <button
                              type="button"
                              onClick={() => removeItem(item.id)}
                              className="mt-1 shrink-0 rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-900 hover:text-red-400"
                              aria-label="Remove element"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </SortableListItemContent>
                        </SortableListItem>
                      );
                    })}
                  </SortableListGroup>
                  <div className="flex justify-end pt-0.5">
                    <SortableListUndo className="text-[11px] font-semibold text-zinc-400 hover:text-zinc-200" />
                  </div>
                </>
              )}
            </SortableStack>
          )}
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

      {/* Add Element Modal — replicates Page Studio's Add Widgets modal (multi-select + OK / Cancel) */}
      <ModalDialog
        open={elementModalOpen}
        onClose={() => setElementModalOpen(false)}
        ariaLabelledBy="add-widget-element-title"
        className="flex max-w-2xl flex-col"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div>
            <h2 id="add-widget-element-title" className="text-base font-bold text-white">
              Add Elements for Widget
            </h2>
            <p className="mt-0.5 text-xs font-normal text-zinc-400">
              Select one or more gnoweb-supported elements to add ({remainingSlots} slot{remainingSlots === 1 ? "" : "s"} remaining).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setElementModalOpen(false)}
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-900 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {ELEMENT_CATEGORIES.map((cat) => {
            const catItems = GNOWEB_WIDGET_ELEMENTS.filter((el) => el.category === cat);
            if (catItems.length === 0) return null;
            return (
              <div key={cat}>
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  {cat}
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {catItems.map((opt) => {
                    const Icon = ELEMENT_ICONS[opt.kind];
                    const alreadyAdded = Boolean(opt.singleton && lockedSingletons.has(opt.kind));
                    const checked = !alreadyAdded && selectedKinds.includes(opt.kind);
                    const disabled = alreadyAdded || (!checked && selectedKinds.length >= remainingSlots);
                    return (
                      <button
                        key={opt.kind}
                        type="button"
                        disabled={disabled}
                        onClick={() => toggleElementKind(opt.kind)}
                        className={cn(
                          "flex items-start justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition",
                          alreadyAdded
                            ? "cursor-not-allowed border-zinc-800 bg-zinc-950/90 text-zinc-400 opacity-75"
                            : checked
                              ? "border-emerald-500/80 bg-emerald-500/10 text-white"
                              : "border-zinc-800 bg-zinc-900/60 text-zinc-200 hover:border-zinc-700 hover:bg-zinc-900",
                          !alreadyAdded && disabled && "cursor-not-allowed opacity-40"
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Icon className={cn("h-3.5 w-3.5 shrink-0", alreadyAdded ? "text-zinc-500" : "text-emerald-400")} />
                            <span className={cn("text-xs font-semibold", alreadyAdded ? "text-zinc-300" : "text-zinc-100")}>
                              {opt.label}
                            </span>
                            <code className="rounded bg-zinc-950/90 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-400">
                              {opt.gnowebMarkdown}
                            </code>
                            {alreadyAdded && (
                              <span className="rounded border border-zinc-700 bg-zinc-800 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-200">
                                Already added
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs font-normal text-zinc-400">
                            {opt.desc}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition",
                            checked
                              ? "border-emerald-500 bg-emerald-500 text-zinc-950"
                              : "border-zinc-700 bg-zinc-950 text-transparent"
                          )}
                        >
                          <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <div className="flex items-start gap-2 rounded-xl border border-zinc-800/80 bg-zinc-900/40 px-3.5 py-2.5 text-[11px] leading-relaxed text-zinc-400">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
            <p>
              <span className="font-semibold text-zinc-200">gnoweb sandbox note:</span>{" "}
              Community widgets render inside{" "}
              <code className="text-zinc-300">&lt;gno-foreign&gt;</code> as static Markdown — raw HTML{" "}
              <code className="text-zinc-300">&lt;div&gt;</code>,{" "}
              <code className="text-zinc-300">&lt;textarea&gt;</code>,{" "}
              <code className="text-zinc-300">&lt;input type=&quot;radio&quot;&gt;</code>, and clickable checkboxes are stripped by{" "}
              <code className="text-zinc-300">croftkit</code>.
            </p>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-zinc-800 bg-zinc-950/95 px-5 py-3.5">
          <div className="min-w-0 flex-1">
            <span className="block text-xs font-normal text-zinc-400">
              {selectedKinds.length === 0
                ? "No elements selected"
                : `${selectedKinds.length} element${selectedKinds.length === 1 ? "" : "s"} selected`}
            </span>
            <p
              role={modalError ? "alert" : undefined}
              aria-live="polite"
              className="h-4 truncate text-[11px] font-normal leading-4 text-red-400"
            >
              {modalError || "\u00A0"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setElementModalOpen(false)}
              className="rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-2 text-xs font-semibold text-zinc-300 transition hover:border-zinc-700 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={selectedKinds.length === 0}
              onClick={commitSelectedElements}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-40"
            >
              OK{selectedKinds.length > 0 ? ` (${selectedKinds.length})` : ""}
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
