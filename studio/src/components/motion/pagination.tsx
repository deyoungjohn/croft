"use client";

import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useReducedMotion,
} from "motion/react";
import { useId, useMemo } from "react";
import { EASE_OUT, SPRING_LAYOUT } from "@/lib/ease";
import { useMessages } from "@/lib/i18n";
import { PresenceGate } from "@/lib/presence-gate";
import { cn } from "@/lib/utils";

type Slot = { kind: "page"; page: number } | { kind: "gap"; id: string; target: number };

const DEFAULT_LABELS = {
  navigation: "Pagination",
  first: "First page",
  previous: "Previous page",
  next: "Next page",
  last: "Last page",
  page: "Page {page}",
  jump: "Jump to page {page}",
};

export type PaginationLabels = Partial<typeof DEFAULT_LABELS>;

export interface PaginationProps {
  /** Active 1-based page number. */
  page: number;
  /** Total number of pages (>= 1). */
  total: number;
  /** Called with the requested 1-based page number. */
  onChange: (page: number) => void;
  /** Pages visible on either side of the current page. Defaults to 1. */
  siblingCount?: number;
  /** Pages always anchored at the start and end. Defaults to 1. */
  boundaryCount?: number;
  /** Show first / last jump buttons. Defaults to false. */
  showEdges?: boolean;
  /** Visual density. Defaults to "md". */
  size?: "sm" | "md";
  /** Optional localized aria labels. */
  labels?: PaginationLabels;
  className?: string;
}

const SIZE_CLASSES = {
  sm: "h-7 min-w-7 px-1.5 text-[11px]",
  md: "h-8 min-w-8 px-2 text-xs",
} as const;

const ICON_CLASSES = {
  sm: "h-3.5 w-3.5",
  md: "h-4 w-4",
} as const;

function range(start: number, end: number): number[] {
  const out: number[] = [];
  for (let i = start; i <= end; i++) out.push(i);
  return out;
}

function buildSlots(
  current: number,
  total: number,
  siblingCount: number,
  boundaryCount: number,
): Slot[] {
  if (total <= 1) return [{ kind: "page", page: 1 }];

  const totalVisible = boundaryCount * 2 + siblingCount * 2 + 3;
  if (total <= totalVisible) {
    return range(1, total).map((p) => ({ kind: "page", page: p }));
  }

  const startPages = range(1, Math.min(boundaryCount, total));
  const endPages = range(Math.max(total - boundaryCount + 1, boundaryCount + 1), total);

  const siblingsStart = Math.max(
    Math.min(current - siblingCount, total - boundaryCount - siblingCount * 2 - 1),
    boundaryCount + 2,
  );
  const siblingsEnd = Math.min(
    Math.max(current + siblingCount, boundaryCount + siblingCount * 2 + 2),
    endPages.length > 0 ? endPages[0] - 2 : total - 1,
  );

  const slots: Slot[] = [];
  for (const p of startPages) slots.push({ kind: "page", page: p });

  if (siblingsStart > boundaryCount + 2) {
    slots.push({
      kind: "gap",
      id: "gap-start",
      target: Math.max(1, current - Math.max(2, siblingCount * 2 + 1)),
    });
  } else if (boundaryCount + 1 < total - boundaryCount) {
    slots.push({ kind: "page", page: boundaryCount + 1 });
  }

  for (const p of range(siblingsStart, siblingsEnd)) {
    slots.push({ kind: "page", page: p });
  }

  if (siblingsEnd < total - boundaryCount - 1) {
    slots.push({
      kind: "gap",
      id: "gap-end",
      target: Math.min(total, current + Math.max(2, siblingCount * 2 + 1)),
    });
  } else if (total - boundaryCount > boundaryCount) {
    slots.push({ kind: "page", page: total - boundaryCount });
  }

  for (const p of endPages) {
    if (!slots.some((s) => s.kind === "page" && s.page === p)) {
      slots.push({ kind: "page", page: p });
    }
  }

  return slots;
}

export function Pagination({
  page,
  total,
  onChange,
  siblingCount = 1,
  boundaryCount = 1,
  showEdges = false,
  size = "md",
  labels,
  className,
}: PaginationProps) {
  const reduced = useReducedMotion();
  const groupId = useId();
  const t = useMessages("pagination", DEFAULT_LABELS, labels);

  const safeTotal = Math.max(1, Math.floor(total));
  const current = Math.min(Math.max(1, Math.floor(page)), safeTotal);

  const slots = useMemo(
    () => buildSlots(current, safeTotal, siblingCount, boundaryCount),
    [current, safeTotal, siblingCount, boundaryCount],
  );

  const go = (next: number) => {
    const clamped = Math.min(Math.max(1, next), safeTotal);
    if (clamped !== current) onChange(clamped);
  };

  const pillTransition = reduced
    ? { duration: 0.1 }
    : SPRING_LAYOUT;

  const slotTransition = reduced
    ? { duration: 0.08 }
    : { duration: 0.16, ease: EASE_OUT };

  const btnSize = SIZE_CLASSES[size];
  const iconSize = ICON_CLASSES[size];

  const navBtnClass = cn(
    "inline-flex items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900/70 text-zinc-400 transition-colors",
    "hover:border-zinc-700 hover:bg-zinc-900 hover:text-zinc-100",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50",
    "disabled:pointer-events-none disabled:opacity-35",
    btnSize,
  );

  return (
    <LayoutGroup id={groupId}>
      <nav
        aria-label={t("navigation")}
        className={cn("inline-flex items-center gap-1 select-none", className)}
      >
        {showEdges && (
          <button
            type="button"
            onClick={() => go(1)}
            disabled={current <= 1}
            aria-label={t("first")}
            className={navBtnClass}
          >
            <ChevronsLeft className={iconSize} />
          </button>
        )}

        <button
          type="button"
          onClick={() => go(current - 1)}
          disabled={current <= 1}
          aria-label={t("previous")}
          className={navBtnClass}
        >
          <ChevronLeft className={iconSize} />
        </button>

        <div className="inline-flex items-center gap-1 rounded-xl border border-zinc-800/90 bg-zinc-950/90 p-1">
          <AnimatePresence initial={false} mode="popLayout">
            {slots.map((slot) => {
              if (slot.kind === "gap") {
                return (
                  <motion.div
                    key={slot.id}
                    layout={reduced ? false : "position"}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={slotTransition}
                  >
                    <PresenceGate>
                      {({ gate }) => (
                        <button
                          type="button"
                          onClick={() => go(slot.target)}
                          aria-label={t("jump", { page: slot.target })}
                          className={cn(
                            "inline-flex items-center justify-center rounded-lg font-medium text-zinc-500 transition-colors hover:bg-zinc-900 hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50",
                            btnSize,
                          )}
                          {...gate}
                        >
                          &hellip;
                        </button>
                      )}
                    </PresenceGate>
                  </motion.div>
                );
              }

              const active = slot.page === current;
              return (
                <motion.div
                  key={`page-${slot.page}`}
                  layout={reduced ? false : "position"}
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.92 }}
                  transition={slotTransition}
                  className="relative"
                >
                  <PresenceGate>
                    {({ gate }) => (
                      <button
                        type="button"
                        onClick={() => go(slot.page)}
                        aria-label={t("page", { page: slot.page })}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "relative inline-flex items-center justify-center rounded-lg font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50",
                          active
                            ? "text-emerald-200"
                            : "text-zinc-400 hover:text-zinc-100",
                          btnSize,
                        )}
                        {...gate}
                      >
                        {active && (
                          <motion.span
                            layoutId="pagination-current"
                            transition={pillTransition}
                            aria-hidden="true"
                            className="absolute inset-0 rounded-lg border border-emerald-500/40 bg-emerald-500/15"
                          />
                        )}
                        <span className="relative z-10">{slot.page}</span>
                      </button>
                    )}
                  </PresenceGate>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>

        <button
          type="button"
          onClick={() => go(current + 1)}
          disabled={current >= safeTotal}
          aria-label={t("next")}
          className={navBtnClass}
        >
          <ChevronRight className={iconSize} />
        </button>

        {showEdges && (
          <button
            type="button"
            onClick={() => go(safeTotal)}
            disabled={current >= safeTotal}
            aria-label={t("last")}
            className={navBtnClass}
          >
            <ChevronsRight className={iconSize} />
          </button>
        )}
      </nav>
    </LayoutGroup>
  );
}

export default Pagination;
