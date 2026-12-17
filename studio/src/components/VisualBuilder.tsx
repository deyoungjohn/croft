"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ASSET_BASE,
  AVATAR_PRESETS,
  CommunityWidgetMeta,
  formatCommunityWidgetName,
  isCommunityWidgetKind,
  PAGE_ICON_GROUPS,
  PAGE_TYPES,
  PageType,
  StudioPage,
  Theme,
  THEME_DEFAULT_ACCENT,
  WidgetKind,
} from "@/lib/types";
import PalettePicker from "@/components/motion/palette-picker";
import MorphingSearchOverlay from "@/components/motion/morphing-search-overlay";
import Pagination from "@/components/motion/pagination";
import ModalDialog from "@/components/ui/modal-dialog";
import {
  MAX_SLOTS,
  nextSlotId,
  sanitizeSlugInput,
  StudioFieldErrors,
  validateDiscoveryTags,
  validateSingleEmoji,
} from "@/lib/croftfile";
import {
  autoSortWidgets,
  createStarterPage,
  getWidgetMeta,
  getWidgetsForPageType,
  isSingletonWidget,
} from "@/lib/templates";
import { cn } from "@/lib/utils";
import { FloatingLabelInput } from "@/components/spectrumui/floating-label-input";
import {
  SortableStack,
  SortableListGroup,
  SortableListItem,
  SortableListHandle,
  SortableListItemContent,
  SortableListUndo,
} from "@/components/motion/sortable-stack";
import WidgetForm from "./WidgetForm";
import {
  ArrowUpDown,
  Check,
  ChevronRight,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from "lucide-react";

interface Props {
  page: StudioPage;
  rawTags: string;
  onRawTagsChange: (raw: string) => void;
  onChange: (next: StudioPage) => void;
  onSelectPageType: (nextType: PageType) => void;
  fieldErrors: StudioFieldErrors;
  showAllErrors: boolean;
  focusSlotId?: string | null;
  onClearFocusSlot?: () => void;
  communityWidgets?: CommunityWidgetMeta[];
  loadingCommunity?: boolean;
  onRefreshCommunity?: () => void;
  onOpenWidgetStudio?: () => void;
  onBeforeDestructiveAction?: (label: string, prevPage: StudioPage, prevRawTags: string) => void;
}

export default function VisualBuilder({
  page,
  rawTags,
  onRawTagsChange,
  onChange,
  onSelectPageType,
  fieldErrors,
  showAllErrors,
  focusSlotId,
  onClearFocusSlot,
  communityWidgets = [],
  loadingCommunity = false,
  onRefreshCommunity,
  onOpenWidgetStudio,
  onBeforeDestructiveAction,
}: Props) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [modalTab, setModalTab] = useState<"core" | "community">("core");
  const [communitySearch, setCommunitySearch] = useState("");
  const [communityPage, setCommunityPage] = useState(1);
  const [selectedKinds, setSelectedKinds] = useState<WidgetKind[]>([]);
  const [lockedSingletons, setLockedSingletons] = useState<Set<WidgetKind>>(new Set());
  const [modalError, setModalError] = useState<string>("");
  const [showEmojiModal, setShowEmojiModal] = useState(false);
  const [draftEmoji, setDraftEmoji] = useState<string>("");
  const [customEmojiRaw, setCustomEmojiRaw] = useState<string>("");
  const [customEmojiError, setCustomEmojiError] = useState<string>("");
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [openTypeSection, setOpenTypeSection] = useState(true);
  const [openIdentitySection, setOpenIdentitySection] = useState(true);
  const [sortStatus, setSortStatus] = useState<"" | "sorted" | "already">("");

  useEffect(() => {
    if (focusSlotId) {
      setExpandedId(focusSlotId);
      onClearFocusSlot?.();
    }
  }, [focusSlotId, onClearFocusSlot]);

  useEffect(() => {
    if (!showModal) return;
    const next = new Set<WidgetKind>();
    for (const slot of page.slots) {
      const single = isCommunityWidgetKind(slot.kind)
        ? !communityWidgets.find((cw) => cw.kind === slot.kind)?.allowMultiple
        : isSingletonWidget(slot.kind, page.type);
      if (single) next.add(slot.kind);
    }
    setLockedSingletons(next);
  }, [showModal, page.slots, page.type, communityWidgets]);

  const markTouched = (field: string) =>
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));

  const showErr = (field: keyof Omit<StudioFieldErrors, "slotErrors">) =>
    showAllErrors || touched[field] ? fieldErrors[field] : undefined;

  const patch = (partial: Partial<StudioPage>) => onChange({ ...page, ...partial });

  const availableWidgets = getWidgetsForPageType(page.type);
  const remainingSlots = Math.max(0, MAX_SLOTS - page.slots.length);
  const currentPageMeta = PAGE_TYPES.find((p) => p.id === page.type) || PAGE_TYPES[0];

  const isKindSingleton = (kind: WidgetKind) => {
    if (isCommunityWidgetKind(kind)) {
      const meta = communityWidgets.find((cw) => cw.kind === kind);
      return !meta?.allowMultiple;
    }
    return isSingletonWidget(kind, page.type);
  };

  const getExistingSingletons = () => {
    const existing = new Set<WidgetKind>();
    for (const slot of page.slots) {
      if (isKindSingleton(slot.kind)) {
        existing.add(slot.kind);
      }
    }
    return existing;
  };

  const openWidgetModal = () => {
    setSelectedKinds([]);
    setModalError("");
    setCommunitySearch("");
    setCommunityPage(1);
    // Check the active page canvas onClick and lock any one-per-page widgets already present
    setLockedSingletons(getExistingSingletons());
    setShowModal(true);
  };

  const toggleKind = (kind: WidgetKind) => {
    setModalError("");
    if (lockedSingletons.has(kind)) return;
    setSelectedKinds((prev) => {
      if (prev.includes(kind)) {
        return prev.filter((k) => k !== kind);
      }
      if (prev.length >= remainingSlots) return prev;
      return [...prev, kind];
    });
  };

  const commitSelectedWidgets = () => {
    if (selectedKinds.length === 0) {
      setShowModal(false);
      return;
    }
    // Final check before adding: verify no one-per-page widget is already on this page or duplicated
    const liveSingletons = getExistingSingletons();
    const seenInBatch = new Set<WidgetKind>();
    const duplicates: string[] = [];
    const safeKinds: WidgetKind[] = [];

    for (const kind of selectedKinds) {
      const isSingle = isKindSingleton(kind);
      if (isSingle && (liveSingletons.has(kind) || seenInBatch.has(kind))) {
        duplicates.push(getWidgetMeta(kind, page.type).label);
        continue;
      }
      if (isSingle) seenInBatch.add(kind);
      safeKinds.push(kind);
    }

    if (duplicates.length > 0) {
      setLockedSingletons(liveSingletons);
      setSelectedKinds(safeKinds);
      setModalError(`${duplicates.join(", ")} can only be added once per page.`);
      return;
    }

    const newSlots = safeKinds.slice(0, remainingSlots).map((kind) => {
      const meta = getWidgetMeta(kind, page.type);
      return { id: nextSlotId(), kind, cfg: meta.defaultCfg };
    });
    patch({ slots: [...page.slots, ...newSlots] });
    if (newSlots[0]) setExpandedId(newSlots[0].id);
    setSelectedKinds([]);
    setModalError("");
    setShowModal(false);
  };

  const removeWidget = (id: string) => {
    const target = page.slots.find((s) => s.id === id);
    if (target) {
      const lbl = getWidgetMeta(target.kind, page.type).label;
      onBeforeDestructiveAction?.(`Removed "${lbl}"`, page, rawTags);
    }
    patch({ slots: page.slots.filter((s) => s.id !== id) });
    if (expandedId === id) setExpandedId(null);
  };

  const updateSlotCfg = (id: string, cfg: string) => {
    patch({
      slots: page.slots.map((s) => (s.id === id ? { ...s, cfg } : s)),
    });
  };

  const hasContent =
    Boolean(page.title || page.slug || page.cover || page.avatar || rawTags.trim()) ||
    page.tags.length > 0 ||
    page.slots.length > 0;

  return (
    <div className="space-y-3 pb-12">
      {/* 1. Page Type & Template Actions */}
      <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3">
        <div className={cn("flex flex-wrap items-center justify-between gap-2", openTypeSection && "mb-2")}>
          <button
            type="button"
            onClick={() => setOpenTypeSection((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400 transition hover:text-zinc-200"
            aria-expanded={openTypeSection}
          >
            <ChevronRight
              className={cn(
                "h-3.5 w-3.5 transition-transform duration-150",
                openTypeSection && "rotate-90 text-emerald-400"
              )}
            />
            <span>1. Page Type</span>
            {!openTypeSection && (
              <span className="ml-1 rounded border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-[10px] font-semibold normal-case text-zinc-300">
                {currentPageMeta.emoji} {currentPageMeta.label}
              </span>
            )}
          </button>
          <div className="flex items-center gap-2">
            {hasContent && (
              <button
                type="button"
                onClick={() => {
                  onBeforeDestructiveAction?.("Cleared page to blank canvas", page, rawTags);
                  const blank = createStarterPage(page.type, true);
                  onChange(blank);
                  onRawTagsChange("");
                  setTouched({});
                  setExpandedId(null);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs font-semibold text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-200"
              >
                <RotateCcw className="h-3 w-3" />
                Start blank
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (hasContent) {
                  onBeforeDestructiveAction?.(`Loaded ${currentPageMeta.label} template`, page, rawTags);
                }
                const tpl = createStarterPage(page.type, false);
                onChange(tpl);
                onRawTagsChange(tpl.tags.join(", "));
                setTouched({});
                setExpandedId(tpl.slots[0]?.id || null);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-300 transition hover:border-emerald-400/70 hover:bg-emerald-500/20"
            >
              <Wand2 className="h-3.5 w-3.5" />
              Use template
            </button>
          </div>
        </div>

        {openTypeSection && (<>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {PAGE_TYPES.map((pt) => {
            const active = page.type === pt.id;
            return (
              <button
                key={pt.id}
                type="button"
                onClick={() => {
                  onSelectPageType(pt.id);
                  setTouched({});
                  setExpandedId(null);
                }}
                className={cn(
                  "flex flex-col items-start rounded-lg border px-3 py-2 text-left transition",
                  active
                    ? "border-emerald-500/70 bg-emerald-500/10 text-white"
                    : "border-zinc-800 bg-zinc-950/70 text-zinc-300 hover:border-zinc-700"
                )}
              >
                <span className="text-base">{pt.emoji}</span>
                <span className="mt-1 text-xs font-semibold">{pt.label}</span>
              </button>
            );
          })}
        </div>

        {page.type === "project" && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-normal text-zinc-500">Project templates:</span>
            {(
              [
                ["project", "⚙️ Technical"],
                ["project:creative", "🎨 Creative"],
                ["project:research", "🔬 Research"],
                ["project:swarm", "🤖 Agent Swarm"],
              ] as const
            ).map(([tpl, lbl]) => (
              <button
                key={tpl}
                type="button"
                onClick={() => {
                  if (hasContent) {
                    onBeforeDestructiveAction?.(`Switched to ${lbl} template`, page, rawTags);
                  }
                  const next = createStarterPage(tpl, false);
                  onChange(next);
                  onRawTagsChange(next.tags.join(", "));
                  setTouched({});
                  setExpandedId(next.slots[0]?.id || null);
                }}
                className="rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs font-semibold text-zinc-300 transition hover:border-zinc-600 hover:text-white"
              >
                {lbl}
              </button>
            ))}
          </div>
        )}
        </>)}
      </section>

      {/* 2. Page Identity & Visuals */}
      <section className="space-y-2.5 rounded-xl border border-zinc-800 bg-zinc-900/50 p-3">
        <button
          type="button"
          onClick={() => setOpenIdentitySection((v) => !v)}
          className="flex w-full items-center justify-between gap-2 text-left text-xs font-semibold uppercase tracking-wider text-zinc-400 transition hover:text-zinc-200"
          aria-expanded={openIdentitySection}
        >
          <span className="inline-flex items-center gap-1.5">
            <ChevronRight
              className={cn(
                "h-3.5 w-3.5 transition-transform duration-150",
                openIdentitySection && "rotate-90 text-emerald-400"
              )}
            />
            <span>2. Page Identity &amp; Style</span>
          </span>
          {!openIdentitySection && (
            <span className="truncate rounded border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-[10px] font-semibold normal-case text-zinc-300">
              {page.title || "Untitled"} · {page.slug || "no-slug"} · {page.theme}
            </span>
          )}
        </button>

        {openIdentitySection && (<>
        <div className="grid grid-cols-1 gap-x-4 gap-y-1 pt-1 sm:grid-cols-2">
          <FloatingLabelInput
            id="field-page-title"
            label="Page Title *"
            hint="e.g. Lagos Gno Builders Guild"
            value={page.title}
            error={showErr("title")}
            onBlur={() => markTouched("title")}
            onChange={(e) => {
              markTouched("title");
              const nextTitle = e.target.value;
              const prevTitleTrim = page.title.trim();
              const nextSlots = page.slots.map((slot) => {
                if (slot.kind !== "hero") return slot;
                const raw = slot.cfg;
                const parts = raw ? raw.split("::").map((p) => p.trim()) : [];
                const curHeadline = parts[0] || "";
                if (!curHeadline || (prevTitleTrim && curHeadline === prevTitleTrim)) {
                  const rest = parts.slice(1);
                  const nextHeadline = nextTitle.trim();
                  const nextCfg = rest.length > 0 ? [nextHeadline, ...rest].join(" :: ") : nextHeadline;
                  return { ...slot, cfg: nextCfg };
                }
                return slot;
              });
              patch({ title: nextTitle, slots: nextSlots });
            }}
          />
          <FloatingLabelInput
            id="field-page-slug"
            label={page.type === "portfolio" ? "URL Slug (optional)" : "URL Slug *"}
            hint={page.type === "portfolio" ? "Defaults to your username" : "e.g. the-commit"}
            tooltip="3–40 lowercase letters, digits, '-' or '_'. Spaces convert to a single '-'."
            value={page.slug}
            error={showErr("slug")}
            onBlur={() => markTouched("slug")}
            onChange={(e) => {
              markTouched("slug");
              patch({ slug: sanitizeSlugInput(e.target.value) });
            }}
          />
          <FloatingLabelInput
            id="field-page-tags"
            containerClassName="sm:col-span-2"
            label="Discovery Tags"
            hint="gno, dao, builders"
            tooltip="Up to 5 comma-separated lowercase tags for the Croft directory."
            value={rawTags}
            error={showErr("tags")}
            onBlur={() => markTouched("tags")}
            onChange={(e) => {
              markTouched("tags");
              const raw = e.target.value;
              onRawTagsChange(raw);
              const { tags } = validateDiscoveryTags(raw);
              patch({ tags });
            }}
          />
        </div>

        {/* Theme & Style row */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-normal text-zinc-400">Theme:</span>
            {(["ember", "oak", "moss"] as Theme[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  const prevDefault = THEME_DEFAULT_ACCENT[page.theme];
                  const nextDefault = THEME_DEFAULT_ACCENT[t];
                  const curAccent = page.accent || "green";
                  // Sync accent automatically only if the user hasn't manually overridden it
                  if (curAccent === prevDefault) {
                    patch({ theme: t, accent: nextDefault });
                  } else {
                    patch({ theme: t });
                  }
                }}
                className={cn(
                  "rounded-md border px-2.5 py-1 text-xs font-semibold capitalize transition",
                  page.theme === t
                    ? "border-emerald-500/70 bg-emerald-500/15 text-emerald-200"
                    : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200"
                )}
              >
                <span className="mr-1.5 inline-flex items-center gap-0.5 align-middle">
                  <span className={cn("h-2 w-2 rounded-full", t === "ember" ? "bg-orange-400" : t === "oak" ? "bg-amber-500" : "bg-emerald-400")} />
                  <span className={cn("h-2 w-2 rounded-full", t === "ember" ? "bg-rose-500" : t === "oak" ? "bg-stone-400" : "bg-teal-500")} />
                </span>
                {t}
              </button>
            ))}
            {(page.accent || "green") !== THEME_DEFAULT_ACCENT[page.theme] && (
              <button
                type="button"
                onClick={() => patch({ accent: THEME_DEFAULT_ACCENT[page.theme] })}
                title="Apply this theme's default accent color"
                className="rounded-md border border-zinc-800 bg-zinc-950 px-1.5 py-0.5 text-[10px] font-medium text-zinc-400 transition hover:border-emerald-500/50 hover:text-emerald-300"
              >
                Apply palette
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs font-normal text-zinc-400">Buttons:</span>
            {(["filled", "outline"] as const).map((bs) => (
              <button
                key={bs}
                type="button"
                onClick={() => patch({ buttons: bs })}
                className={cn(
                  "rounded-md border px-2.5 py-1 text-xs font-semibold capitalize transition",
                  page.buttons === bs
                    ? "border-emerald-500/70 bg-emerald-500/15 text-emerald-200"
                    : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200"
                )}
              >
                {bs}
              </button>
            ))}
          </div>

          {/* 6-Circle gnoweb Button Color Selector Popover */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-normal text-zinc-400">Color:</span>
            <PalettePicker
              title="Button Color"
              value={page.accent}
              onValueChange={(accent) => patch({ accent })}
            />
          </div>

          {/* Page Emoji Modal Trigger */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-normal text-zinc-400">Emoji:</span>
            <button
              type="button"
              onClick={() => {
                setDraftEmoji(page.icon || currentPageMeta.emoji);
                setCustomEmojiRaw("");
                setCustomEmojiError("");
                setShowEmojiModal(true);
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 text-xs font-semibold text-zinc-200 transition hover:border-zinc-600 focus-visible:border-emerald-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/35"
            >
              <span className="text-sm leading-none">{page.icon || currentPageMeta.emoji}</span>
              <span>Choose</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs font-normal text-zinc-400">Density:</span>
            {(["cards", "compact"] as const).map((cs) => (
              <button
                key={cs}
                type="button"
                onClick={() => patch({ cards: cs })}
                className={cn(
                  "rounded-md border px-2.5 py-1 text-xs font-semibold capitalize transition",
                  page.cards === cs
                    ? "border-emerald-500/70 bg-emerald-500/15 text-emerald-200"
                    : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200"
                )}
              >
                {cs}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs font-normal text-zinc-400">Widget Emojis:</span>
            {(["off", "on"] as const).map((em) => {
              const active = (page.emojis ?? "off") === em;
              return (
                <button
                  key={em}
                  type="button"
                  onClick={() => patch({ emojis: em })}
                  className={cn(
                    "rounded-md border px-2.5 py-1 text-xs font-semibold capitalize transition",
                    active
                      ? "border-emerald-500/70 bg-emerald-500/15 text-emerald-200"
                      : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200"
                  )}
                >
                  {em}
                </button>
              );
            })}
          </div>
        </div>

        {/* Human Avatar Picker — strictly visible only for Portfolio pages */}
        {page.type === "portfolio" && (
          <div className="space-y-3 border-t border-zinc-800/80 pt-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-300">
                Portfolio Avatar
              </span>
              {page.avatar && (
                <button
                  type="button"
                  onClick={() => patch({ avatar: "" })}
                  className="text-xs font-semibold text-zinc-400 transition hover:text-zinc-200"
                >
                  Clear avatar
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
                    className={cn(
                      "flex items-center gap-1.5 rounded-full border py-0.5 pl-0.5 pr-2.5 text-xs font-semibold transition",
                      selected
                        ? "border-emerald-500 bg-emerald-500/15 text-white"
                        : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200"
                    )}
                  >
                    <img
                      src={`${ASSET_BASE}/avatars/${av.file}`}
                      alt={av.label}
                      width={20} height={20} className="h-5 w-5 rounded-full object-cover"
                    />
                    <span>{av.label}</span>
                  </button>
                );
              })}
            </div>
            <FloatingLabelInput
              id="field-page-avatar"
              label="Custom Avatar URL"
              hint="https://example.com/avatar.png"
              tooltip="Optional https:// image URL (overrides any selected preset above)."
              value={
                AVATAR_PRESETS.some((a) => a.id === page.avatar.toLowerCase()) ||
                page.avatar.toLowerCase() === "default"
                  ? ""
                  : page.avatar
              }
              error={showErr("avatar")}
              onBlur={() => markTouched("avatar")}
              onChange={(e) => {
                markTouched("avatar");
                patch({ avatar: e.target.value.replace(/\s+/g, "") });
              }}
            />
          </div>
        )}
        </>)}
      </section>

      {/* 3. BeUI Sortable Stack Widgets */}
      <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
        <div className="mb-1 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              3. Widgets ({page.slots.length}/{MAX_SLOTS})
            </h2>
            <p className="text-xs font-normal text-zinc-500">
              Drag handles or use arrow keys to reorder · click any block to edit
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={page.slots.length < 2}
              onClick={() => {
                const sorted = autoSortWidgets(page.type, page.slots);
                const changed = sorted.some((sl, idx) => sl.id !== page.slots[idx]?.id);
                if (changed) {
                  onBeforeDestructiveAction?.("Auto-sorted widgets", page, rawTags);
                  patch({ slots: sorted });
                  setSortStatus("sorted");
                } else {
                  setSortStatus("already");
                }
                setTimeout(() => setSortStatus(""), 2000);
              }}
              title="Arrange widgets in the conventional order for this page type"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-emerald-500/50 hover:text-white disabled:opacity-40"
            >
              <ArrowUpDown className="h-3.5 w-3.5 text-emerald-400" />
              {sortStatus === "sorted"
                ? "Auto-sorted!"
                : sortStatus === "already"
                ? "Already sorted"
                : "Auto-sort"}
            </button>
            <button
              type="button"
              disabled={page.slots.length >= MAX_SLOTS}
              onClick={openWidgetModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" /> Add Widget
            </button>
          </div>
        </div>

        {/* Reserved zero-shift error line for section-level widget errors */}
        <p
          role={fieldErrors.slots ? "alert" : undefined}
          aria-live="polite"
          className="mb-2 h-4 truncate text-[11px] font-normal leading-4 text-red-400"
        >
          {fieldErrors.slots || "\u00A0"}
        </p>

        {page.slots.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 py-10 text-center">
            <Sparkles className="mb-2 h-5 w-5 text-zinc-500" />
            <p className="text-sm font-[450] text-zinc-400">
              Blank {currentPageMeta.label.toLowerCase()} canvas — click &ldquo;Add Widget&rdquo; to pick blocks.
            </p>
            <p className="mt-1 text-xs font-normal text-zinc-500">
              Or click &ldquo;Use template&rdquo; above to start from a curated layout.
            </p>
          </div>
        ) : (
          <SortableStack
            items={page.slots}
            onItemsChange={(next) => {
              const changed = next.some((sl, idx) => sl.id !== page.slots[idx]?.id);
              if (changed) {
                onBeforeDestructiveAction?.("Reordered widgets", page, rawTags);
              }
              patch({ slots: next });
            }}
            getItemLabel={(slot) => getWidgetMeta(slot.kind, page.type).label}
            label={`${currentPageMeta.label} page widgets`}
            className="space-y-2"
          >
            {(items) => (
              <>
                <SortableListGroup className="space-y-2">
                  {items.map((slot) => {
                    const rawMeta = getWidgetMeta(slot.kind, page.type);
                  const communityMeta = isCommunityWidgetKind(slot.kind)
                    ? communityWidgets.find((cw) => cw.kind === slot.kind)
                    : undefined;
                  const meta = communityMeta
                    ? { ...rawMeta, label: formatCommunityWidgetName(slot.kind, communityMeta.title) }
                    : rawMeta;
                    const isOpen = expandedId === slot.id;
                    const isUntouchedDefaultCallout =
                      slot.kind === "callout" &&
                      /^(tip|info|warning)\s*::\s*$/i.test(slot.cfg.trim());
                    const slotErr =
                      showAllErrors || (slot.cfg.trim().length > 0 && !isUntouchedDefaultCallout)
                        ? fieldErrors.slotErrors[slot.id]
                        : undefined;
                    return (
                      <SortableListItem
                        key={slot.id}
                        id={slot.id}
                        data-slot-card={slot.id}
                        className={cn(
                          "rounded-xl border bg-zinc-950/85 p-0 shadow-none",
                          slotErr ? "border-red-500/60" : "border-zinc-800"
                        )}
                      >
                        <SortableListItemContent id={`widget-card-${slot.id}`} className="w-full">
                          <div className="flex items-center gap-2 px-3 py-2.5">
                            <SortableListHandle className="text-zinc-500 hover:bg-zinc-900 hover:text-zinc-200" />
                            <button
                              type="button"
                              onClick={() => setExpandedId(isOpen ? null : slot.id)}
                              className="flex flex-1 items-center gap-2 text-left"
                              aria-expanded={isOpen}
                            >
                              <ChevronRight
                                className={cn(
                                  "h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-200 ease-out",
                                  isOpen && "rotate-90 text-emerald-400"
                                )}
                              />
                              <span className="text-sm font-semibold text-zinc-100">
                                {meta.label}
                              </span>
                              <span className="rounded bg-zinc-900 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-400">
                                {isCommunityWidgetKind(slot.kind)
                                  ? communityMeta?.tier || "community"
                                  : slot.kind}
                              </span>
                              {slotErr && !isOpen && (
                                <span className="ml-auto truncate text-[11px] font-normal text-red-400">
                                  {slotErr}
                                </span>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => removeWidget(slot.id)}
                              className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-900 hover:text-red-400"
                              title="Remove widget"
                              aria-label={`Remove ${meta.label}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <AnimatePresence initial={false}>
                            {isOpen && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                                style={{ overflow: "visible" }}
                              >
                                <div className="border-t border-zinc-800/80 px-3.5 py-3.5">
                                  <WidgetForm
                                    slot={slot}
                                    pageType={page.type}
                                    slotError={slotErr}
                                    onChange={(cfg) => updateSlotCfg(slot.id, cfg)}
                                  />
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </SortableListItemContent>
                      </SortableListItem>
                    );
                  })}
                </SortableListGroup>
                <div className="flex justify-end pt-1">
                  <SortableListUndo className="text-xs font-semibold text-zinc-400 hover:text-zinc-200" />
                </div>
              </>
            )}
          </SortableStack>
        )}
      </section>

      {/* State-Aware Add Widget Modal */}
      <ModalDialog
        open={showModal}
        onClose={() => setShowModal(false)}
        ariaLabelledBy="add-widget-dialog-title"
        className="flex max-w-2xl flex-col"
      >
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
                <div>
                  <h2 id="add-widget-dialog-title" className="text-base font-bold text-white">
                    Add Widgets for {currentPageMeta.emoji} {currentPageMeta.label}
                  </h2>
                  <p className="mt-0.5 text-xs font-normal text-zinc-400">
                    Select one or more widgets to add ({remainingSlots} slot{remainingSlots === 1 ? "" : "s"} remaining).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-900 hover:text-white"
                  aria-label="Close modal"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Horizontal Tab Switcher: Core Widgets vs Community Widgets */}
              <div className="flex items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-950/70 px-5 py-2.5">
                <div
                  role="tablist"
                  aria-label="Widget source"
                  className="inline-flex items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900/90 p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={modalTab === "core"}
                    onClick={() => setModalTab("core")}
                    className={cn(
                      "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                      modalTab === "core"
                        ? "border border-emerald-500/40 bg-emerald-600/20 text-white"
                        : "text-zinc-400 hover:text-zinc-200"
                    )}
                  >
                    Core Widgets ({availableWidgets.length})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={modalTab === "community"}
                    onClick={() => {
                      setModalTab("community");
                      setCommunityPage(1);
                      onRefreshCommunity?.();
                    }}
                    className={cn(
                      "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                      modalTab === "community"
                        ? "border border-emerald-500/40 bg-emerald-600/20 text-white"
                        : "text-zinc-400 hover:text-zinc-200"
                    )}
                  >
                    Community Widgets ({communityWidgets.length})
                  </button>
                </div>
                {modalTab === "community" && onOpenWidgetStudio && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowModal(false);
                      onOpenWidgetStudio();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
                  >
                    <Plus className="h-3 w-3" /> Build a Widget
                  </button>
                )}
              </div>

              {/* Modal Body */}
              <div className="flex-1 space-y-5 overflow-y-auto p-5">
                {modalTab === "community" ? (
                  loadingCommunity ? (
                    <p className="py-8 text-center text-xs text-zinc-400">
                      Loading on-chain community widgets…
                    </p>
                  ) : communityWidgets.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 bg-zinc-950/60 px-6 py-10 text-center">
                      <p className="text-xs font-semibold text-zinc-200">
                        No community widgets published on this network yet
                      </p>
                      <p className="mt-1 max-w-sm text-xs text-zinc-400">
                        Create a reusable no-code widget in the Widgets tab (zero terminal) and it will appear right here for anyone to add.
                      </p>
                      {onOpenWidgetStudio && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowModal(false);
                            onOpenWidgetStudio();
                          }}
                          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
                        >
                          <Plus className="h-3.5 w-3.5" /> Open Widgets Builder
                        </button>
                      )}
                    </div>
                  ) : (() => {
                    const COMMUNITY_PAGE_SIZE = 6;
                    const q = communitySearch.trim().toLowerCase();
                    const filtered = q
                      ? communityWidgets.filter((cw) => {
                          const displayName = formatCommunityWidgetName(cw.kind, cw.title).toLowerCase();
                          return (
                            displayName.includes(q) ||
                            cw.description.toLowerCase().includes(q) ||
                            cw.tier.toLowerCase().includes(q)
                          );
                        })
                      : communityWidgets;
                    const totalPages = Math.max(1, Math.ceil(filtered.length / COMMUNITY_PAGE_SIZE));
                    const safePage = Math.min(communityPage, totalPages);
                    const startIdx = (safePage - 1) * COMMUNITY_PAGE_SIZE;
                    const pageItems = filtered.slice(startIdx, startIdx + COMMUNITY_PAGE_SIZE);

                    const searchOverlayItems = filtered.map((cw) => {
                      const kind = cw.kind as WidgetKind;
                      const alreadyAdded = !cw.allowMultiple && lockedSingletons.has(kind);
                      const checked = !alreadyAdded && selectedKinds.includes(kind);
                      const disabled = alreadyAdded || (!checked && selectedKinds.length >= remainingSlots);
                      return {
                        id: cw.kind,
                        title: formatCommunityWidgetName(cw.kind, cw.title),
                        description: cw.description,
                        badge: cw.tier,
                        selected: checked,
                        disabled,
                        statusLabel: alreadyAdded ? "Added" : undefined,
                      };
                    });

                    return (
                      <div className="space-y-3.5">
                        <MorphingSearchOverlay
                          query={communitySearch}
                          onQueryChange={(next) => {
                            setCommunitySearch(next);
                            setCommunityPage(1);
                          }}
                          results={searchOverlayItems}
                          totalCount={communityWidgets.length}
                          onSelect={(id) => toggleKind(id as WidgetKind)}
                          placeholder={`Search ${communityWidgets.length} community widgets by name or description…`}
                          emptyMessage={`No community widgets match "${communitySearch.trim()}".`}
                        />

                        {filtered.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-950/60 px-6 py-8 text-center text-xs text-zinc-400">
                            No community widgets match &ldquo;{communitySearch.trim()}&rdquo;.
                          </div>
                        ) : (
                          <>
                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                              {pageItems.map((cw) => {
                                const kind = cw.kind as WidgetKind;
                                const alreadyAdded = !cw.allowMultiple && lockedSingletons.has(kind);
                                const checked = !alreadyAdded && selectedKinds.includes(kind);
                                const disabled = alreadyAdded || (!checked && selectedKinds.length >= remainingSlots);
                                const displayTitle = formatCommunityWidgetName(cw.kind, cw.title);
                                return (
                                  <button
                                    key={cw.kind}
                                    type="button"
                                    disabled={disabled}
                                    onClick={() => toggleKind(kind)}
                                    className={cn(
                                      "flex min-w-0 items-start justify-between gap-3 overflow-hidden rounded-xl border px-3.5 py-3 text-left transition",
                                      alreadyAdded
                                        ? "cursor-not-allowed border-zinc-800 bg-zinc-950/90 text-zinc-400 opacity-75"
                                        : checked
                                          ? "border-emerald-500/80 bg-emerald-500/10 text-white"
                                          : "border-zinc-800 bg-zinc-900/60 text-zinc-200 hover:border-zinc-700 hover:bg-zinc-900",
                                      !alreadyAdded && disabled && "cursor-not-allowed opacity-40"
                                    )}
                                  >
                                    <div className="min-w-0 flex-1 space-y-1">
                                      <div className="flex min-w-0 items-center gap-1.5">
                                        <span
                                          className={cn("truncate text-xs font-semibold", alreadyAdded ? "text-zinc-300" : "text-zinc-100")}
                                        >
                                          {displayTitle}
                                        </span>
                                        <span className="shrink-0 rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-300">
                                          {cw.tier}
                                        </span>
                                        {alreadyAdded && (
                                          <span className="shrink-0 rounded border border-zinc-700 bg-zinc-800 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-200">
                                            Added
                                          </span>
                                        )}
                                      </div>
                                      <p className="line-clamp-2 break-words text-xs font-normal text-zinc-400">
                                        {cw.description}
                                      </p>
                                      <div className="flex flex-wrap gap-1 pt-0.5">
                                        <span className="rounded bg-zinc-950/80 px-1.5 py-0.5 text-[10px] font-normal text-zinc-400">
                                          {cw.layout === "realm" ? "Gno realm" : `No-code · ${cw.layout}`}
                                        </span>
                                        <span className="rounded bg-zinc-950/80 px-1.5 py-0.5 text-[10px] font-normal text-zinc-400">
                                          Sandboxed
                                        </span>
                                        {cw.allowMultiple && (
                                          <span className="rounded bg-zinc-950/80 px-1.5 py-0.5 text-[10px] font-normal text-emerald-400/90">
                                            Repeatable
                                          </span>
                                        )}
                                      </div>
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

                            {totalPages > 1 && (
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                <span className="text-[11px] text-zinc-500 tabular-nums">
                                  Showing {startIdx + 1}–{Math.min(startIdx + COMMUNITY_PAGE_SIZE, filtered.length)} of {filtered.length}
                                </span>
                                <Pagination
                                  page={safePage}
                                  total={totalPages}
                                  onChange={setCommunityPage}
                                  size="sm"
                                  showEdges={totalPages > 5}
                                />
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })()
                ) : (["Interactive", "Layout", "Content"] as const).map((cat) => {
                  const catItems = availableWidgets.filter((w) => w.category === cat);
                  if (catItems.length === 0) return null;
                  return (
                    <div key={cat}>
                      <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        {cat}
                      </div>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {catItems.map((w) => {
                          const alreadyAdded = Boolean(w.singleton && lockedSingletons.has(w.kind));
                          const checked = !alreadyAdded && selectedKinds.includes(w.kind);
                          const disabled = alreadyAdded || (!checked && selectedKinds.length >= remainingSlots);
                          return (
                            <button
                              key={w.kind}
                              type="button"
                              disabled={disabled}
                              onClick={() => toggleKind(w.kind)}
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
                                  <span className={cn("text-xs font-semibold", alreadyAdded ? "text-zinc-300" : "text-zinc-100")}>
                                    {w.label}
                                  </span>
                                  <span className="rounded bg-zinc-950/90 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-400">
                                    {w.kind}
                                  </span>
                                  {alreadyAdded && (
                                    <span className="rounded border border-zinc-700 bg-zinc-800 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-200">
                                      Already added
                                    </span>
                                  )}
                                </div>
                                <p className="mt-1 text-xs font-normal text-zinc-400">
                                  {w.desc}
                                </p>
                                {w.features.length > 0 && (
                                  <div className="mt-2 flex flex-wrap gap-1">
                                    {w.features.map((feat) => (
                                      <span
                                        key={feat}
                                        className="rounded bg-zinc-950/80 px-1.5 py-0.5 text-[10px] font-normal text-zinc-400"
                                      >
                                        {feat}
                                      </span>
                                    ))}
                                  </div>
                                )}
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
              </div>

              {/* Modal Footer */}
              <div className="flex items-center justify-between gap-3 border-t border-zinc-800 bg-zinc-950/95 px-5 py-3.5">
                <div className="min-w-0 flex-1">
                  <span className="block text-xs font-normal text-zinc-400">
                    {selectedKinds.length === 0
                      ? "No widgets selected"
                      : `${selectedKinds.length} widget${selectedKinds.length === 1 ? "" : "s"} selected`}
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
                    onClick={() => setShowModal(false)}
                    className="rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-2 text-xs font-semibold text-zinc-300 transition hover:border-zinc-700 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={selectedKinds.length === 0}
                    onClick={commitSelectedWidgets}
                    className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-40"
                  >
                    OK{selectedKinds.length > 0 ? ` (${selectedKinds.length})` : ""}
                  </button>
                </div>
              </div>
      </ModalDialog>

      {/* Page Emoji Picker Modal (32 curated page-worthy emojis + OK / Cancel, native <dialog>) */}
      <ModalDialog
        open={showEmojiModal}
        onClose={() => setShowEmojiModal(false)}
        ariaLabelledBy="emoji-picker-dialog-title"
        className="flex max-w-lg flex-col"
      >
              <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
                <div>
                  <h2 id="emoji-picker-dialog-title" className="text-base font-bold text-white">Choose Page Emoji</h2>
                  <p className="mt-0.5 text-xs font-normal text-zinc-400">
                    Rendered bare alongside your page title — no box or border.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowEmojiModal(false)}
                  className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-900 hover:text-white"
                  aria-label="Close emoji picker"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto p-5">
                {PAGE_ICON_GROUPS.map((group) => (
                  <div key={group.category}>
                    <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      {group.category}
                    </div>
                    <div className="grid grid-cols-5 gap-2 sm:grid-cols-7">
                      {group.emojis.map(({ emoji, name }) => {
                        const selected = draftEmoji === emoji;
                        return (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => { setDraftEmoji(emoji); setCustomEmojiRaw(""); setCustomEmojiError(""); }}
                            title={name}
                            aria-label={name}
                            className={cn(
                              "flex h-10 w-10 items-center justify-center rounded-xl border text-xl transition",
                              selected
                                ? "border-emerald-500 bg-emerald-500/15 ring-1 ring-emerald-500/50"
                                : "border-zinc-800 bg-zinc-900/60 hover:border-zinc-600 hover:bg-zinc-900"
                            )}
                          >
                            {emoji}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                <div className="border-t border-zinc-800 pt-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-normal text-zinc-400">Or paste 1 custom emoji:</span>
                    <input
                      type="text"
                      value={customEmojiRaw}
                      aria-invalid={customEmojiError ? true : undefined}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setCustomEmojiRaw(raw);
                        if (!raw.trim()) {
                          setCustomEmojiError("");
                          return;
                        }
                        const { emoji, error } = validateSingleEmoji(raw);
                        if (error) {
                          setCustomEmojiError(error);
                        } else if (emoji) {
                          setCustomEmojiError("");
                          setDraftEmoji(emoji);
                        }
                      }}
                      placeholder="✨"
                      className={cn(
                        "h-8 w-24 rounded-lg border bg-zinc-900 px-2 text-center text-sm text-zinc-100 focus:outline-none",
                        customEmojiError
                          ? "border-red-500 focus:border-red-500"
                          : "border-zinc-800 focus:border-emerald-500"
                      )}
                    />
                  </div>
                  <p
                    role={customEmojiError ? "alert" : undefined}
                    aria-live="polite"
                    className="mt-1 h-4 truncate text-[11px] font-normal leading-4 text-red-400"
                  >
                    {customEmojiError || "\u00A0"}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-zinc-800 bg-zinc-950/95 px-5 py-3.5">
                <div className="flex items-center gap-2 text-xs font-normal text-zinc-400">
                  <span>Selected:</span>
                  <span className="text-lg leading-none">{draftEmoji || currentPageMeta.emoji}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowEmojiModal(false)}
                    className="rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-2 text-xs font-semibold text-zinc-300 transition hover:border-zinc-700 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(customEmojiError)}
                    onClick={() => {
                      if (customEmojiError) return;
                      patch({ icon: draftEmoji === currentPageMeta.emoji ? "" : draftEmoji });
                      setShowEmojiModal(false);
                    }}
                    className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-40"
                  >
                    OK
                  </button>
                </div>
              </div>
      </ModalDialog>
    </div>
  );
}
