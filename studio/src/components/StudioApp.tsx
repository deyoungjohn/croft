"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CROFT_ICON_URL, NetworkId, StudioPage } from "@/lib/types";
import { createStarterPage } from "@/lib/templates";
import {
  compileCroftfile,
  hasFieldErrors,
  validateStudioFields,
} from "@/lib/croftfile";
import {
  buildGnokeyCommand,
  buildGnowebPageURL,
  buildGnowebTxLink,
  connectAdena,
  hasAdena,
  NETWORKS,
  publishViaAdena,
} from "@/lib/adena";
import { cn } from "@/lib/utils";
import {
  MorphSelect,
  MorphSelectContent,
  MorphSelectItem,
  MorphSelectTrigger,
  MorphSelectValue,
} from "@/components/motion/select-morph";
import VisualBuilder from "./VisualBuilder";
import PromptBuilder from "./PromptBuilder";
import LivePreview from "./LivePreview";
import {
  AlertCircle,
  Check,
  Code2,
  Copy,
  ExternalLink,
  Layers,
  Rocket,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";

export default function StudioApp() {
  const [mode, setMode] = useState<"visual" | "prompt">("visual");
  const [network, setNetwork] = useState<NetworkId>("local");
  const [page, setPage] = useState<StudioPage>(() => createStarterPage("community", true));
  const [rawTags, setRawTags] = useState<string>("");
  const [walletAddr, setWalletAddr] = useState<string>("");
  const [showCroftfile, setShowCroftfile] = useState(false);
  const [showAllErrors, setShowAllErrors] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [actionToast, setActionToast] = useState<{
    ok: boolean;
    msg: string;
    url?: string;
  } | null>(null);
  const [copiedCf, setCopiedCf] = useState(false);

  const croftfile = useMemo(() => compileCroftfile(page), [page]);
  const fieldErrors = useMemo(() => validateStudioFields(page, rawTags), [page, rawTags]);
  const isInvalid = useMemo(() => hasFieldErrors(fieldErrors), [fieldErrors]);
  const bytes = useMemo(() => new TextEncoder().encode(croftfile).length, [croftfile]);

  const applyPageFromPrompt = (next: StudioPage) => {
    setPage(next);
    setRawTags(next.tags.join(", "));
    setShowAllErrors(false);
  };

  const handleConnect = async () => {
    try {
      const { address } = await connectAdena();
      setWalletAddr(address);
      setActionToast({
        ok: true,
        msg: `Connected Adena (${address.slice(0, 8)}…${address.slice(-4)}).`,
      });
    } catch (err) {
      setActionToast({
        ok: false,
        msg: err instanceof Error ? err.message : "Failed to connect Adena.",
      });
    }
  };

  const handlePublish = async () => {
    if (isInvalid) {
      setShowAllErrors(true);
      setMode("visual");
      const firstInvalidId = fieldErrors.title
        ? "field-page-title"
        : fieldErrors.slug
          ? "field-page-slug"
          : fieldErrors.tags
            ? "field-page-tags"
            : fieldErrors.cover
              ? "field-page-cover"
              : fieldErrors.avatar
                ? "field-page-avatar"
                : null;
      if (firstInvalidId) {
        requestAnimationFrame(() => {
          const el = document.getElementById(firstInvalidId);
          el?.scrollIntoView({ behavior: "smooth", block: "center" });
          el?.focus();
        });
      } else if (fieldErrors.totalBytes) {
        setShowCroftfile(true);
      }
      return;
    }

    setPublishing(true);
    setActionToast(null);
    try {
      let addr = walletAddr;
      if (!addr) {
        if (!hasAdena()) {
          setShowCroftfile(true);
          setActionToast({
            ok: false,
            msg: "Adena extension not detected — use the one-click gnoweb link or gnokey command.",
          });
          return;
        }
        const conn = await connectAdena();
        addr = conn.address;
        setWalletAddr(addr);
      }
      const { hash } = await publishViaAdena(addr, page.slug.trim(), croftfile);
      const liveURL = buildGnowebPageURL(network, addr, page.slug.trim());
      setActionToast({
        ok: true,
        msg: `Published on ${NETWORKS[network].label}! (tx: ${hash.slice(0, 12)}…)`,
        url: liveURL,
      });
    } catch (err) {
      setActionToast({
        ok: false,
        msg: err instanceof Error ? err.message : "Publish failed.",
      });
    } finally {
      setPublishing(false);
    }
  };

  const copyCroftfile = async () => {
    await navigator.clipboard.writeText(croftfile);
    setCopiedCf(true);
    setTimeout(() => setCopiedCf(false), 2000);
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background font-sans font-[450] text-foreground">
      {/* Top Studio Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-950 px-4 py-2.5">
        <div className="flex items-center gap-3">
          <img src={CROFT_ICON_URL} alt="Croft" className="h-8 w-8 rounded-lg" />
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold tracking-tight text-white">Croft Studio</span>
              <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-400">
                gno.land/r/nym-croft001/croft/v0
              </span>
            </div>
            <div className="text-[11px] font-normal text-zinc-500">
              Visual Drag &amp; Drop + AI Prompt → 1-Tx On-Chain gnoweb Publish
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Network Switcher using BeUI MorphSelect */}
          <MorphSelect
            value={network}
            onValueChange={(v) => setNetwork(v as NetworkId)}
            className="w-48"
          >
            <MorphSelectTrigger className="h-8 rounded-lg border-zinc-800 bg-zinc-900 px-2.5 text-xs">
              <MorphSelectValue placeholder="Network" />
            </MorphSelectTrigger>
            <MorphSelectContent>
              <MorphSelectItem value="local">Local gnodev (:8888)</MorphSelectItem>
              <MorphSelectItem value="onyx">Onyx Testnet (onyx-1)</MorphSelectItem>
            </MorphSelectContent>
          </MorphSelect>

          {/* View Croftfile */}
          <button
            type="button"
            onClick={() => setShowCroftfile(true)}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-lg border bg-zinc-900 px-2.5 text-xs font-semibold transition",
              fieldErrors.totalBytes
                ? "border-red-500/70 text-red-300 hover:border-red-400"
                : "border-zinc-800 text-zinc-300 hover:border-zinc-600"
            )}
          >
            <Code2 className="h-3.5 w-3.5" />
            Croftfile
            <span
              className={cn(
                "text-[10px] font-normal",
                fieldErrors.totalBytes ? "text-red-400" : "text-zinc-500"
              )}
            >
              {bytes}B
            </span>
          </button>

          {/* Connect Adena */}
          <button
            type="button"
            onClick={handleConnect}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 text-xs font-semibold text-zinc-200 transition hover:border-zinc-600"
          >
            <Wallet className="h-3.5 w-3.5 text-emerald-400" />
            {walletAddr ? `${walletAddr.slice(0, 8)}…${walletAddr.slice(-4)}` : "Connect Adena"}
          </button>

          {/* 1-Click Publish */}
          <button
            type="button"
            disabled={publishing}
            onClick={handlePublish}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-500 disabled:opacity-40"
          >
            <Rocket className="h-3.5 w-3.5" />
            {publishing ? "Signing in Adena…" : "Publish Page (1 tx)"}
          </button>
        </div>
      </header>

      {/* Main Split-Screen Workspace: 50/50 between Canvas and Live Preview */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-2">
        {/* Left Pane (50%): Builder */}
        <div className="flex min-h-0 flex-col border-r border-zinc-800">
          <div className="flex items-center gap-1 border-b border-zinc-800 bg-zinc-950/80 px-4 py-2">
            <button
              type="button"
              onClick={() => setMode("visual")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                mode === "visual"
                  ? "bg-zinc-800 text-white"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Layers className="h-3.5 w-3.5 text-emerald-400" />
              Visual Drag &amp; Drop
            </button>
            <button
              type="button"
              onClick={() => setMode("prompt")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                mode === "prompt"
                  ? "bg-zinc-800 text-white"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-purple-400" />
              AI Prompt / gnomcp
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            {mode === "visual" ? (
              <VisualBuilder
                page={page}
                rawTags={rawTags}
                onRawTagsChange={setRawTags}
                onChange={setPage}
                fieldErrors={fieldErrors}
                showAllErrors={showAllErrors}
              />
            ) : (
              <PromptBuilder
                page={page}
                onApplyPage={applyPageFromPrompt}
                onSwitchToVisual={() => setMode("visual")}
              />
            )}
          </div>
        </div>

        {/* Right Pane (50%): Shared Live gnoweb Preview */}
        <div className="min-h-0 overflow-hidden">
          <LivePreview page={page} walletAddress={walletAddr} />
        </div>
      </div>

      {/* Zero-layout-shift floating toast for wallet / publish button outcomes */}
      <AnimatePresence>
        {actionToast && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            role="status"
            aria-live="polite"
            className={cn(
              "fixed bottom-4 right-4 z-50 flex max-w-md items-center gap-3 rounded-xl border px-4 py-3 text-xs shadow-2xl backdrop-blur-md",
              actionToast.ok
                ? "border-emerald-500/40 bg-zinc-950/95 text-emerald-200"
                : "border-red-500/40 bg-zinc-950/95 text-red-200"
            )}
          >
            {actionToast.ok ? (
              <Check className="h-4 w-4 shrink-0 text-emerald-400" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
            )}
            <div className="min-w-0 flex-1 font-[450]">{actionToast.msg}</div>
            {actionToast.url && (
              <a
                href={actionToast.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex shrink-0 items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 font-semibold text-white hover:bg-emerald-500"
              >
                Open <ExternalLink className="h-3 w-3" />
              </a>
            )}
            <button
              type="button"
              onClick={() => setActionToast(null)}
              className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Background Croftfile + Fallback Drawer Modal */}
      {showCroftfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl">
            <div className="mb-2 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">Compiled Croftfile ({bytes} / 4096 B)</h3>
                <p className="text-xs font-normal text-zinc-400">
                  Generated live in the background — signed in 1 tx via{" "}
                  <code className="font-semibold text-zinc-200">PublishCroftfile</code>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCroftfile(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p
              role={fieldErrors.totalBytes ? "alert" : undefined}
              aria-live="polite"
              className="mb-2 h-4 truncate text-[11px] font-normal leading-4 text-red-400"
            >
              {fieldErrors.totalBytes || "\u00A0"}
            </p>

            <pre className="max-h-64 overflow-auto rounded-xl border border-zinc-800 bg-black p-3 text-xs font-[450] text-emerald-300">
              {croftfile}
            </pre>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={copyCroftfile}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:border-zinc-500"
              >
                {copiedCf ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedCf ? "Copied Croftfile" : "Copy Croftfile"}
              </button>
              <a
                href={buildGnowebTxLink(network, page.slug || "my-page", croftfile)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-purple-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-purple-500"
              >
                Open in gnoweb $help <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            <div className="mt-4">
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                gnokey CLI fallback ({NETWORKS[network].label})
              </div>
              <pre className="max-h-32 overflow-auto rounded-lg border border-zinc-800 bg-zinc-900 p-2.5 text-[11px] font-normal text-zinc-300">
                {buildGnokeyCommand(network, page.slug || "my-page", croftfile)}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
