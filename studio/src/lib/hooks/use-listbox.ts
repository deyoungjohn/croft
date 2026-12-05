"use client";

import { type KeyboardEvent, type RefObject, useEffect, useState } from "react";

export interface ListboxRow {
  id: string;
  label: string;
  disabled?: boolean;
}

export interface UseListboxOptions {
  open: boolean;
  rows: ListboxRow[];
  selected?: string;
  list: RefObject<HTMLUListElement | null>;
}

export function useListbox({ open, rows, selected, list }: UseListboxOptions) {
  const enabledRows = rows.filter((r) => !r.disabled);
  const [activeId, setActiveId] = useState<string | undefined>(
    selected ?? enabledRows[0]?.id
  );

  useEffect(() => {
    if (!open) return;
    const initial =
      (selected && enabledRows.some((r) => r.id === selected) ? selected : undefined) ??
      enabledRows[0]?.id;
    setActiveId(initial);
  }, [open, selected, rows]);

  useEffect(() => {
    if (!open || !activeId) return;
    const btn = list.current?.querySelector<HTMLButtonElement>(
      `[data-listbox-id="${CSS.escape(activeId)}"]`
    );
    btn?.focus();
  }, [open, activeId, list]);

  const onKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    if (enabledRows.length === 0) return;
    const currentIdx = enabledRows.findIndex((r) => r.id === activeId);

    if (event.key === "ArrowDown") {
      event.preventDefault();
      const next = enabledRows[(currentIdx + 1) % enabledRows.length];
      setActiveId(next.id);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const prev =
        enabledRows[(currentIdx - 1 + enabledRows.length) % enabledRows.length];
      setActiveId(prev.id);
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveId(enabledRows[0].id);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveId(enabledRows[enabledRows.length - 1].id);
    }
  };

  return { activeId, onKeyDown };
}
