"use client";

import React, { useState } from "react";
import { StudioPage } from "@/lib/types";
import { buildGnoMCPPrompt, EXAMPLE_PROMPTS, generatePageFromPrompt } from "@/lib/promptGenerator";
import { parseCroftfile } from "@/lib/croftfile";
import { Check, Copy, Sparkles, Terminal, Wand2 } from "lucide-react";

interface Props {
  page: StudioPage;
  onApplyPage: (next: StudioPage) => void;
  onSwitchToVisual: () => void;
}

export default function PromptBuilder({ page, onApplyPage, onSwitchToVisual }: Props) {
  const [prompt, setPrompt] = useState(EXAMPLE_PROMPTS[0]);
  const [status, setStatus] = useState<string>("");
  const [pasteMode, setPasteMode] = useState(false);
  const [rawCroftfile, setRawCroftfile] = useState("");
  const [copiedMcp, setCopiedMcp] = useState(false);

  const handleGenerate = () => {
    if (!prompt.trim()) return;
    const generated = generatePageFromPrompt(prompt);
    onApplyPage(generated);
    setStatus(`Generated "${generated.title}" (${generated.slots.length} widgets) — inspect in Live Preview or refine visually.`);
  };

  const handleImportCroftfile = () => {
    if (!rawCroftfile.trim()) return;
    const parsed = parseCroftfile(rawCroftfile, page.slug || "agent-page");
    onApplyPage(parsed);
    setStatus(`Loaded Croftfile into Live Preview (${parsed.slots.length} widgets). Ready to publish!`);
    setPasteMode(false);
  };

  const mcpPrompt = buildGnoMCPPrompt(prompt || "My Croft page", page.slug || "my-page");

  const copyMcp = async () => {
    await navigator.clipboard.writeText(mcpPrompt);
    setCopiedMcp(true);
    setTimeout(() => setCopiedMcp(false), 2000);
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Option 2A: Instant Prompt -> Croftfile -> Live Preview */}
      <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
            <Sparkles className="h-3.5 w-3.5" /> Prompt to Croftfile
          </h2>
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
            Live Preview Synced
          </span>
        </div>

        <p className="text-xs text-zinc-400">
          Describe the page you want in plain English. Croft compiles a validated Croftfile and renders it immediately in the Live Preview — then click <strong className="text-zinc-200">Publish Page</strong> to sign once in Adena.
        </p>

        <textarea
          rows={4}
          className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500/70 focus:outline-none"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="e.g. Create a Lagos Gno Meetup event page with RSVP, schedule, FAQ, and links..."
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleGenerate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
          >
            <Wand2 className="h-3.5 w-3.5" /> Generate Croftfile &amp; Preview
          </button>
          <button
            type="button"
            onClick={onSwitchToVisual}
            className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-500"
          >
            Fine-tune in Visual Drag &amp; Drop →
          </button>
        </div>

        {status && (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
            {status}
          </div>
        )}

        <div className="pt-1">
          <div className="mb-1.5 text-[11px] font-medium text-zinc-500">Try an example prompt:</div>
          <div className="space-y-1.5">
            {EXAMPLE_PROMPTS.map((ex, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setPrompt(ex)}
                className="block w-full rounded-lg border border-zinc-800/80 bg-zinc-950/60 px-3 py-1.5 text-left text-xs text-zinc-300 transition hover:border-emerald-500/50 hover:text-white"
              >
                &ldquo;{ex}&rdquo;
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Option 2B: gnomcp Agent Handoff & Croftfile Importer */}
      <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-300">
            <Terminal className="h-3.5 w-3.5 text-purple-400" /> gnomcp Agent Mode (Claude / Cursor / MCP)
          </h2>
          <button
            type="button"
            onClick={() => setPasteMode((v) => !v)}
            className="text-xs font-medium text-emerald-400 hover:text-emerald-300"
          >
            {pasteMode ? "Hide Croftfile paste" : "Paste agent Croftfile"}
          </button>
        </div>

        <p className="text-xs text-zinc-400">
          Using an AI agent with <code className="rounded bg-zinc-800 px-1 py-0.5 text-zinc-200">gnomcp</code> + <code className="rounded bg-zinc-800 px-1 py-0.5 text-zinc-200">agent/SKILL.md</code>? Copy this ready-to-run prompt — the agent validates against Onyx/gnodev via <code className="rounded bg-zinc-800 px-1 py-0.5">gno_eval</code> and either publishes directly with <code className="rounded bg-zinc-800 px-1 py-0.5">PublishCroftfile</code> or hands you a Croftfile to preview here first.
        </p>

        <div className="relative rounded-lg border border-zinc-800 bg-zinc-950 p-3">
          <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-zinc-300">
            {mcpPrompt}
          </pre>
          <button
            type="button"
            onClick={copyMcp}
            className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] font-medium text-zinc-200 hover:border-zinc-500"
          >
            {copiedMcp ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            {copiedMcp ? "Copied" : "Copy prompt"}
          </button>
        </div>

        {pasteMode && (
          <div className="space-y-2 pt-1">
            <label className="block text-xs font-medium text-zinc-400">
              Paste Croftfile from your gnomcp agent to inspect in Live Preview:
            </label>
            <textarea
              rows={6}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 p-2.5 font-mono text-xs text-zinc-200 focus:border-emerald-500/70 focus:outline-none"
              value={rawCroftfile}
              onChange={(e) => setRawCroftfile(e.target.value)}
              placeholder={"title: My Page\ntype: community\ntheme: moss\nwidget: feed"}
            />
            <button
              type="button"
              onClick={handleImportCroftfile}
              className="rounded-lg bg-purple-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-purple-500"
            >
              Load into Live Preview
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
