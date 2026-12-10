"use client";

import React, { useState } from "react";
import { Moon, Sun, ExternalLink, Puzzle } from "lucide-react";
import { CustomWidgetDraft, compileCustomWidgetCfg } from "@/lib/types";
import { cn } from "@/lib/utils";

interface WidgetLivePreviewProps {
  draft: CustomWidgetDraft;
}

export default function WidgetLivePreview({ draft }: WidgetLivePreviewProps) {
  const [dark, setDark] = useState(true);
  const kind = `community.${draft.slug || "your-widget"}`;
  const compiled = compileCustomWidgetCfg(draft);
  const headline = draft.headline.trim() || draft.title.trim() || "Untitled Community Widget";
  const subtitle = draft.subtitle.trim();
  const items = draft.items.map((i) => i.text.trim()).filter(Boolean);
  const hasCta = Boolean(draft.ctaLabel.trim() && draft.ctaUrl.trim().startsWith("https://"));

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
          "flex items-center justify-between border-b px-4 py-2.5 text-xs",
          dark ? "border-zinc-800/80 bg-[#121212]" : "border-zinc-200 bg-white"
        )}
      >
        <div className="flex items-center gap-2 font-mono text-[11px]">
          <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-300">widget</span>
          <span className={dark ? "text-emerald-400" : "text-emerald-700"}>{kind}</span>
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-sans font-semibold text-emerald-400">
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
      <div className="flex-1 p-6 space-y-5">
        <div
          className={cn(
            "rounded-xl border p-4",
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
            <div
              className={cn(
                "rounded-lg border-l-4 border-emerald-500 p-3.5 space-y-1.5",
                dark ? "bg-emerald-950/30" : "bg-emerald-50"
              )}
            >
              <div className="text-sm font-bold">{headline}</div>
              {subtitle && <p className="text-xs opacity-85">{subtitle}</p>}
              {items.length > 0 && (
                <ul className="list-disc pl-4 text-xs space-y-1 pt-1">
                  {items.map((it, i) => (
                    <li key={i}>{it}</li>
                  ))}
                </ul>
              )}
            </div>
          ) : draft.layout === "stats" ? (
            <div className="space-y-3">
              <div>
                <h3 className="text-base font-bold">{headline}</h3>
                {subtitle && <p className="mt-0.5 text-xs opacity-75">{subtitle}</p>}
              </div>
              {items.length > 0 && (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {items.map((it, i) => {
                    const [lbl, val] = it.includes("|") ? it.split("|").map((s) => s.trim()) : ["Metric", it];
                    return (
                      <div
                        key={i}
                        className={cn(
                          "rounded-lg border p-2.5",
                          dark ? "border-zinc-800 bg-zinc-900/70" : "border-zinc-200 bg-zinc-50"
                        )}
                      >
                        <div className="text-base font-bold text-emerald-400">{val || "—"}</div>
                        <div className="text-[11px] opacity-70">{lbl}</div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              <div>
                <h3 className="text-base font-bold">{headline}</h3>
                {subtitle && <p className="mt-0.5 text-xs opacity-75">{subtitle}</p>}
              </div>
              {items.length > 0 && (
                <ul className="space-y-1.5 text-xs">
                  {items.map((it, i) => {
                    if (draft.layout === "card" && it.includes("|")) {
                      const [k, v] = it.split("|").map((s) => s.trim());
                      return (
                        <li key={i} className="flex items-baseline gap-1.5">
                          <span className="font-semibold">{k}:</span>
                          <span className="opacity-85">{v}</span>
                        </li>
                      );
                    }
                    return (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-emerald-400">•</span>
                        <span>{it}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {hasCta && (
            <div className="mt-3 pt-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                👉 {draft.ctaLabel.trim()}
                <ExternalLink className="h-3 w-3 opacity-70" />
              </span>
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
          <div className="break-all text-emerald-400">widget: {kind}</div>
          {compiled && (
            <div className="mt-1.5 text-[10px] text-zinc-500 break-all">
              Default template: {compiled}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
