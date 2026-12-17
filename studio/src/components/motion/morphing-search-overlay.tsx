"use client";

import { Check, CornerDownLeft, Search, X } from "lucide-react";
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useReducedMotion,
} from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import { EASE_OUT, SPRING_MORPH } from "@/lib/ease";
import { openLayer, ownsEscape, type Layer } from "@/lib/layers";
import { PresenceGate } from "@/lib/presence-gate";
import { cn } from "@/lib/utils";

export interface MorphingSearchItem {
  id: string;
  title: string;
  description: string;
  badge?: string;
  selected?: boolean;
  disabled?: boolean;
  statusLabel?: string;
}

export interface MorphingSearchOverlayProps {
  /** Current search query synced with the parent view. */
  query: string;
  /** Updates the search query. */
  onQueryChange: (next: string) => void;
  /** Filtered items matching the current query. */
  results: MorphingSearchItem[];
  /** Total unfiltered item count (used for placeholder/counter). */
  totalCount: number;
  /** Triggered when a user picks or toggles an item from the overlay. */
  onSelect: (id: string) => void;
  /** Placeholder text for both the trigger pill and overlay input. */
  placeholder?: string;
  /** Empty-state message when no items match. */
  emptyMessage?: string;
  className?: string;
}

export function MorphingSearchOverlay({
  query,
  onQueryChange,
  results,
  totalCount,
  onSelect,
  placeholder = "Search widgets…",
  emptyMessage = "No matching widgets.",
  className,
}: MorphingSearchOverlayProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const reduced = useReducedMotion();
  const groupId = useId();
  const surfaceId = `morphing-search-surface-${groupId}`;
  const iconId = `morphing-search-icon-${groupId}`;
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const visibleResults = results.slice(0, 8);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  // Register overlay in BeUI's layer stack and intercept Escape before any parent <dialog>.
  useEffect(() => {
    if (!open) return;

    const layer: Layer = {
      contains: (target) => Boolean(panelRef.current?.contains(target)),
      traps: false,
      escape: true,
    };
    const closeLayer = openLayer(layer);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && ownsEscape(layer, event)) {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        requestAnimationFrame(() => triggerRef.current?.focus());
      }
    };

    document.addEventListener("keydown", onKeyDown, true);
    const focusTimer = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });

    return () => {
      cancelAnimationFrame(focusTimer);
      document.removeEventListener("keydown", onKeyDown, true);
      closeLayer();
    };
  }, [open]);

  const morphTransition = reduced ? { duration: 0.12 } : SPRING_MORPH;
  const fadeTransition = reduced ? { duration: 0.1 } : { duration: 0.16, ease: EASE_OUT };

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (visibleResults.length > 0) {
        setActiveIndex((idx) => (idx + 1) % visibleResults.length);
      }
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (visibleResults.length > 0) {
        setActiveIndex((idx) => (idx - 1 + visibleResults.length) % visibleResults.length);
      }
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (event.shiftKey) {
        setOpen(false);
        return;
      }
      const picked = visibleResults[activeIndex];
      if (picked && !picked.disabled) {
        onSelect(picked.id);
      } else {
        setOpen(false);
      }
    }
  };

  return (
    <LayoutGroup id={groupId}>
      <div className={cn("relative", className)}>
        {/* Collapsed trigger bar */}
        <div className="relative flex items-center">
          <motion.button
            ref={triggerRef}
            type="button"
            layoutId={surfaceId}
            transition={morphTransition}
            onClick={() => setOpen(true)}
            aria-expanded={open}
            aria-haspopup="dialog"
            className={cn(
              "flex w-full items-center gap-2.5 rounded-xl border border-zinc-800 bg-zinc-950/90 px-3 py-2 text-left text-xs transition-colors",
              "hover:border-zinc-700 hover:bg-zinc-900/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50",
              open && "pointer-events-none opacity-0",
            )}
          >
            <motion.span layoutId={iconId} transition={morphTransition} className="shrink-0 text-zinc-500">
              <Search className="h-3.5 w-3.5" />
            </motion.span>
            <span className={cn("min-w-0 flex-1 truncate", query ? "font-medium text-zinc-100" : "text-zinc-500")}>
              {query || placeholder}
            </span>
            {query ? (
              <span className="shrink-0 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300 tabular-nums">
                {results.length} / {totalCount}
              </span>
            ) : (
              <span className="shrink-0 rounded-md border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 text-[10px] font-medium text-zinc-500 tabular-nums">
                {totalCount}
              </span>
            )}
          </motion.button>

          {query && !open && (
            <button
              type="button"
              aria-label="Clear search filter"
              onClick={(e) => {
                e.stopPropagation();
                onQueryChange("");
              }}
              className="ml-1.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900/80 text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Expanded morphing overlay */}
        <AnimatePresence>
          {open && (
            <PresenceGate>
              {({ gate }) => (
                <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-16 sm:pt-24" {...gate}>
                  {/* Backdrop */}
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={fadeTransition}
                    onClick={() => setOpen(false)}
                    aria-hidden="true"
                    className="fixed inset-0 bg-zinc-950/70 backdrop-blur-sm"
                  />

                  {/* Morphing glass surface */}
                  <motion.div
                    ref={panelRef}
                    role="dialog"
                    aria-modal="true"
                    aria-label="Search community widgets"
                    layoutId={surfaceId}
                    transition={morphTransition}
                    className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-zinc-700/80 bg-zinc-950/95 shadow-2xl shadow-black/70 ring-1 ring-white/5"
                  >
                    {/* Input header */}
                    <div className="flex items-center gap-2.5 border-b border-zinc-800/90 px-3.5 py-2.5">
                      <motion.span layoutId={iconId} transition={morphTransition} className="shrink-0 text-emerald-400">
                        <Search className="h-4 w-4" />
                      </motion.span>
                      <input
                        ref={inputRef}
                        type="text"
                        value={query}
                        onChange={(e) => onQueryChange(e.target.value)}
                        onKeyDown={handleInputKeyDown}
                        placeholder={placeholder}
                        className="min-w-0 flex-1 bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
                      />
                      {query && (
                        <button
                          type="button"
                          aria-label="Clear query"
                          onClick={() => {
                            onQueryChange("");
                            inputRef.current?.focus();
                          }}
                          className="rounded-md p-1 text-zinc-500 transition hover:bg-zinc-900 hover:text-zinc-200"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setOpen(false)}
                        className="rounded-md border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-200"
                      >
                        Esc
                      </button>
                    </div>

                    {/* Live results */}
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={fadeTransition}
                      className="max-h-72 overflow-y-auto p-1.5"
                    >
                      {visibleResults.length === 0 ? (
                        <div className="px-4 py-8 text-center text-xs text-zinc-400">
                          {emptyMessage}
                        </div>
                      ) : (
                        <ul role="listbox" className="space-y-1">
                          {visibleResults.map((item, idx) => {
                            const highlighted = idx === activeIndex;
                            return (
                              <li key={item.id} role="option" aria-selected={Boolean(item.selected)}>
                                <button
                                  type="button"
                                  disabled={item.disabled}
                                  onMouseEnter={() => setActiveIndex(idx)}
                                  onClick={() => {
                                    if (!item.disabled) onSelect(item.id);
                                  }}
                                  className={cn(
                                    "flex w-full items-start justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors",
                                    highlighted
                                      ? "bg-zinc-900 text-zinc-50"
                                      : "text-zinc-200 hover:bg-zinc-900/70",
                                    item.disabled && "cursor-not-allowed opacity-50",
                                  )}
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                      <span className="truncate text-xs font-semibold text-zinc-100">
                                        {item.title}
                                      </span>
                                      {item.badge && (
                                        <span className="shrink-0 rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-300">
                                          {item.badge}
                                        </span>
                                      )}
                                      {item.statusLabel && (
                                        <span className="shrink-0 rounded border border-zinc-700 bg-zinc-800 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-200">
                                          {item.statusLabel}
                                        </span>
                                      )}
                                    </div>
                                    <p className="mt-0.5 line-clamp-1 text-[11px] text-zinc-400">
                                      {item.description}
                                    </p>
                                  </div>
                                  <span
                                    className={cn(
                                      "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition",
                                      item.selected
                                        ? "border-emerald-500 bg-emerald-500 text-zinc-950"
                                        : "border-zinc-700 bg-zinc-950 text-transparent",
                                    )}
                                  >
                                    <Check className="h-3 w-3 stroke-[2.5]" />
                                  </span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </motion.div>

                    {/* Footer hint */}
                    <div className="flex items-center justify-between border-t border-zinc-800/90 bg-zinc-950 px-3.5 py-2 text-[11px] text-zinc-500">
                      <span className="tabular-nums">
                        {results.length === totalCount
                          ? `${totalCount} community widget${totalCount === 1 ? "" : "s"}`
                          : `${results.length} of ${totalCount} matching`}
                        {results.length > visibleResults.length && " · browse all in grid"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setOpen(false)}
                        className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-emerald-400 transition hover:bg-emerald-500/10"
                      >
                        <CornerDownLeft className="h-3 w-3" />
                        Done
                      </button>
                    </div>
                  </motion.div>
                </div>
              )}
            </PresenceGate>
          )}
        </AnimatePresence>
      </div>
    </LayoutGroup>
  );
}

export default MorphingSearchOverlay;
