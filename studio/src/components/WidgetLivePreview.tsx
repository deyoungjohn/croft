"use client";

import React, { useState } from "react";
import { Moon, Sun, ExternalLink, Puzzle, AlertTriangle } from "lucide-react";
import { CustomWidgetDraft, compileCustomWidgetCfg } from "@/lib/types";
import { MAX_SLOT_CFG_BYTES } from "@/lib/croftfile";
import { cn } from "@/lib/utils";

interface WidgetLivePreviewProps {
  draft: CustomWidgetDraft;
}

function splitFirstPipe(raw: string): [string, string] | null {
  const idx = raw.indexOf("|");
  if (idx < 0) return null;
  return [raw.slice(0, idx).trim(), raw.slice(idx + 1).trim()];
}

export default function WidgetLivePreview({ draft }: WidgetLivePreviewProps) {
  const [dark, setDark] = useState(true);
  const kind = `community.${draft.slug || "your-widget"}`;
  const compiled = compileCustomWidgetCfg(draft);
  const cfgBytes = new TextEncoder().encode(compiled).length;
  const overLimit = cfgBytes > MAX_SLOT_CFG_BYTES;
  const headline = draft.headline.trim() || draft.title.trim() || "Untitled Community Widget";
  const subtitle = draft.subtitle.trim();
  const items = draft.items.map((i) => i.text.trim()).filter(Boolean);
  const hasCta = Boolean(
    draft.ctaLabel.trim() && /^https:\/\/[^\s]+$/i.test(draft.ctaUrl.trim())
  );

  const tone = draft.calloutTone || "info";
  const calloutStyle =
    tone === "alert"
      ? dark
        ? "border-red-500 bg-red-950/35 text-red-100"
        : "border-red-600 bg-red-50 text-red-950"
      : tone === "warning"
        ? dark
          ? "border-amber-500 bg-amber-950/35 text-amber-100"
          : "border-amber-600 bg-amber-50 text-amber-950"
        : dark
          ? "border-sky-500 bg-sky-950/30 text-sky-100"
          : "border-sky-600 bg-sky-50 text-sky-950";

  const statsGridCls =
    items.length === 1
      ? "grid grid-cols-1 gap-2.5"
      : items.length === 2 || items.length === 4
        ? "grid grid-cols-2 gap-2.5"
        : "grid grid-cols-2 gap-2.5 sm:grid-cols-3";

  const ctaColorCls =
    draft.layout === "callout"
      ? tone === "alert"
        ? dark
          ? "text-red-300"
          : "text-red-900"
        : tone === "warning"
          ? dark
            ? "text-amber-300"
            : "text-amber-900"
          : dark
            ? "text-sky-300"
            : "text-sky-900"
      : dark
        ? "text-emerald-400"
        : "text-emerald-800";

  const ctaNode = hasCta ? (
    <div className="pt-2">
      <span className={cn("text-xs font-semibold break-words [overflow-wrap:anywhere]", ctaColorCls)}>
        👉 {draft.ctaLabel.trim()}
        <ExternalLink className="ml-1 inline h-3 w-3 align-text-bottom opacity-75" />
      </span>
    </div>
  ) : null;

  return (
    <div
      className={cn(
        "flex h-full flex-col transition-colors",
        dark ? "bg-[#0d0d0d] text-[#ececec]" : "bg-[#fafafa] text-[#171717]"
      )}
    >
      {/* Top Preview Bar */}
      <div
        className={cn(
          "sticky top-0 z-10 flex items-center justify-between border-b px-4 py-2.5 text-xs backdrop-blur-sm",
          dark ? "border-zinc-800/80 bg-[#121212]" : "border-zinc-200 bg-white"
        )}
      >
        <div className="flex items-center gap-2 font-mono text-[11px]">
          <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-300">widget</span>
          <span className={dark ? "text-emerald-400" : "text-emerald-700"}>{kind}</span>
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-sans text-[10px] font-semibold text-emerald-400">
            community
          </span>
        </div>
        <button
          type="button"
          onClick={() => setDark((d) => !d)}
          className={cn(
            "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition",
            dark
              ? "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700"
              : "border-zinc-300 bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
          )}
        >
          {dark ? <Moon className="h-3 w-3" /> : <Sun className="h-3 w-3" />}
          {dark ? "Dark" : "Light"}
        </button>
      </div>

      {/* Live <gno-foreign> Sandboxed Preview */}
      <div className="flex-1 space-y-5 p-6">
        {overLimit && (
          <div className={cn("flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold", dark ? "border-red-500/40 bg-red-950/50 text-red-200" : "border-red-300 bg-red-50 text-red-900")}>
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Exceeds {MAX_SLOT_CFG_BYTES} B on-chain limit ({cfgBytes} / {MAX_SLOT_CFG_BYTES} B) — shorten before publishing.
            </span>
          </div>
        )}

        <div
          className={cn(
            "overflow-hidden rounded-xl border p-4",
            dark
              ? "border-zinc-800 bg-[#141414]"
              : "border-zinc-200 bg-white shadow-sm"
          )}
        >
          <div className="mb-3 flex items-center justify-between border-b border-dashed border-zinc-800/70 pb-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            <span className="inline-flex items-center gap-1.5">
              <Puzzle className="h-3 w-3 text-emerald-400" />
              Community widget · {kind}
            </span>
            <span>&lt;gno-foreign&gt; sandbox</span>
          </div>

          {draft.layout === "callout" ? (
            <div className={cn("space-y-1.5 rounded-lg border-l-4 p-3.5", calloutStyle)}>
              <div className="text-sm font-bold break-words">{headline}</div>
              {subtitle && <p className="text-xs opacity-85 break-words">{subtitle}</p>}
              {items.length > 0 && (
                <ul className="list-disc space-y-1 pl-4 pt-1 text-xs">
                  {items.map((it, i) => {
                    const pair = splitFirstPipe(it);
                    if (pair && pair[0]) {
                      return (
                        <li key={i} className="break-words [overflow-wrap:anywhere]">
                          <span className="font-semibold">{pair[0]}:</span> {pair[1]}
                        </li>
                      );
                    }
                    return (
                      <li key={i} className="break-words [overflow-wrap:anywhere]">
                        {it}
                      </li>
                    );
                  })}
                </ul>
              )}
              {ctaNode}
            </div>
          ) : draft.layout === "stats" ? (
            <div className="space-y-3">
              <div>
                <h3 className="text-base font-bold break-words">{headline}</h3>
                {subtitle && <p className="mt-0.5 text-xs opacity-75 break-words">{subtitle}</p>}
              </div>
              {items.length > 0 && (
                <div className={statsGridCls}>
                  {items.map((it, i) => {
                    const pair = splitFirstPipe(it);
                    const lbl = pair ? pair[0] : "";
                    const val = pair ? pair[1] : it;
                    return (
                      <div
                        key={i}
                        className={cn(
                          "min-w-0 rounded-lg border p-2.5",
                          dark ? "border-zinc-800 bg-zinc-900/70" : "border-zinc-200 bg-zinc-50"
                        )}
                      >
                        <div className={cn("text-base font-bold break-words [overflow-wrap:anywhere]", dark ? "text-emerald-400" : "text-emerald-700")}>
                          {val || "—"}
                        </div>
                        {lbl && (
                          <div className="text-[11px] opacity-70 break-words [overflow-wrap:anywhere]">
                            {lbl}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              {ctaNode}
            </div>
          ) : (
            <div className="space-y-2.5">
              <div>
                <h3 className="text-base font-bold break-words">{headline}</h3>
                {subtitle && <p className="mt-0.5 text-xs opacity-75 break-words">{subtitle}</p>}
              </div>
              {items.length > 0 && (
                <ul className="space-y-1.5 text-xs">
                  {items.map((it, i) => {
                    const pair = splitFirstPipe(it);
                    if (draft.layout === "card" && pair && pair[0]) {
                      return (
                        <li key={i} className="flex items-baseline gap-1.5 break-words">
                          <span className="shrink-0 font-semibold">{pair[0]}:</span>
                          <span className="min-w-0 opacity-85 [overflow-wrap:anywhere]">{pair[1]}</span>
                        </li>
                      );
                    }
                    if (pair && pair[0]) {
                      return (
                        <li key={i} className="flex items-start gap-2">
                          <span className={dark ? "text-emerald-400" : "text-emerald-700"}>•</span>
                          <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                            <span className="font-semibold">{pair[0]}:</span> {pair[1]}
                          </span>
                        </li>
                      );
                    }
                    return (
                      <li key={i} className="flex items-start gap-2">
                        <span className={dark ? "text-emerald-400" : "text-emerald-700"}>•</span>
                        <span className="min-w-0 break-words [overflow-wrap:anywhere]">{it}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
              {ctaNode}
            </div>
          )}
        </div>

        {/* Croftfile Usage Snippet */}
        <div
          className={cn(
            "rounded-lg border p-3 font-mono text-[11px]",
            dark ? "border-zinc-800/80 bg-zinc-950 text-zinc-400" : "border-zinc-200 bg-zinc-100 text-zinc-700"
          )}
        >
          <div className="mb-1 font-sans text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            Croftfile usage (after publishing)
          </div>
          <div className={cn("break-words [overflow-wrap:anywhere]", dark ? "text-emerald-400" : "text-emerald-800")}>widget: {kind}</div>
          {compiled && (
            <div className={cn("mt-1.5 break-words [overflow-wrap:anywhere] text-[10px]", dark ? "text-zinc-400" : "text-zinc-600")}>
              Default template: {compiled}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
