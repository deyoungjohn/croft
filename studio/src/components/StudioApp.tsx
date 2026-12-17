"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  CommunityWidgetMeta,
  compileCustomWidgetCfg,
  CROFT_ICON_URL,
  CustomWidgetDraft,
  NetworkId,
  PageType,
  StudioPage,
} from "@/lib/types";
import { createStarterPage } from "@/lib/templates";
import {
  compileCroftfile,
  hasFieldErrors,
  parseCroftfile,
  validateRawCroftfile,
  validateStudioFields,
} from "@/lib/croftfile";
import {
  buildGnokeyCommand,
  buildGnowebPageURL,
  buildGnowebTxLink,
  connectAdena,
  DEFAULT_NETWORK,
  hasAdena,
  NETWORKS,
  publishCustomWidgetViaAdena,
  publishViaAdena,
} from "@/lib/adena";
import { cn } from "@/lib/utils";
import VisualBuilder from "./VisualBuilder";
import PromptBuilder, { createInitialPromptSession, PromptSessionState } from "./PromptBuilder";
import LivePreview from "./LivePreview";
import WidgetStudioBuilder, { validateCustomWidgetDraft } from "./WidgetStudioBuilder";
import WidgetPromptBuilder, { WidgetPromptMessage } from "./WidgetPromptBuilder";
import WidgetLivePreview from "./WidgetLivePreview";
import ModalDialog from "@/components/ui/modal-dialog";
import { MorphingTabs } from "@/components/motion/morphing-tabs";
import {
  AlertCircle,
  Check,
  Code2,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  GripVertical,
  Puzzle,
  Layers,
  MoreHorizontal,
  Rocket,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";

const MIN_CANVAS_PCT = 50;

function createInitialWidgetDraft(): CustomWidgetDraft {
  return {
    slug: "",
    title: "",
    description: "",
    layout: "card",
    allowMultiple: false,
    headline: "",
    subtitle: "",
    items: [],
    ctaLabel: "",
    ctaUrl: "",
  };
} // Canvas minimum width: 50%
const MAX_CANVAS_PCT = 70; // Live Preview minimum width: 30% (100 - 70)

export default function StudioApp() {
  const reduceMotion = useReducedMotion() ?? false;
  const [workspaceTab, setWorkspaceTab] = useState<"pages" | "widgets">("pages");
  const [mode, setMode] = useState<"visual" | "prompt">("visual");
  const [mobilePane, setMobilePane] = useState<"builder" | "preview">("builder");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target as Node)) {
        setMobileMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [mobileMenuOpen]);
  const [widgetMode, setWidgetMode] = useState<"visual" | "prompt">("visual");
  const [widgetDraft, setWidgetDraft] = useState<CustomWidgetDraft>(createInitialWidgetDraft);
  const [widgetPromptMessages, setWidgetPromptMessages] = useState<WidgetPromptMessage[]>([]);
  const [widgetPromptInput, setWidgetPromptInput] = useState<string>("");
  const [showWidgetErrors, setShowWidgetErrors] = useState<boolean>(false);
  const [publishingWidget, setPublishingWidget] = useState<boolean>(false);
  const [communityWidgets, setCommunityWidgets] = useState<CommunityWidgetMeta[]>([]);
  const [loadingCommunity, setLoadingCommunity] = useState<boolean>(false);
  const [network, setNetwork] = useState<NetworkId>(() => {
    if (typeof window !== "undefined") {
      const n = new URLSearchParams(window.location.search).get("network");
      if (n === "local" || n === "onyx" || n === "mainnet") return n;
    }
    return DEFAULT_NETWORK;
  });
  const [activeType, setActiveType] = useState<PageType>("community");
  const [promptSession, setPromptSession] = useState<PromptSessionState>(createInitialPromptSession);
  const [drafts, setDrafts] = useState<Record<PageType, { page: StudioPage; rawTags: string }>>(() => ({
    community: { page: createStarterPage("community", true), rawTags: "" },
    event: { page: createStarterPage("event", true), rawTags: "" },
    project: { page: createStarterPage("project", true), rawTags: "" },
    campaign: { page: createStarterPage("campaign", true), rawTags: "" },
    portfolio: { page: createStarterPage("portfolio", true), rawTags: "" },
  }));

  const refreshCommunityWidgets = useCallback(async () => {
    setLoadingCommunity(true);
    try {
      const res = await fetch(`/api/catalog?network=${encodeURIComponent(network)}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.widgets)) {
        setCommunityWidgets(data.widgets);
      }
    } catch {
      // Keep existing list on transient RPC errors
    } finally {
      setLoadingCommunity(false);
    }
  }, [network]);

  useEffect(() => {
    refreshCommunityWidgets();
  }, [refreshCommunityWidgets]);

  // Auto-load on-chain page when opened with ?edit=<slug> or ?fork=<slug>
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const netParam = params.get("network");
    const activeNet: NetworkId =
      netParam === "local" || netParam === "onyx" || netParam === "mainnet" ? netParam : network;
    if (netParam === "local" || netParam === "onyx" || netParam === "mainnet") {
      setNetwork(netParam);
    }
    const editSlug = (params.get("edit") || "").trim();
    const forkSlug = (params.get("fork") || "").trim();
    const targetSlug = editSlug || forkSlug;
    if (!targetSlug) {
      const rawType = (params.get("type") || "").trim().toLowerCase();
      const useTpl = params.get("template") === "1" || params.get("template") === "true";
      if (rawType) {
        const mappedKey =
          rawType === "project:technical"
            ? "project"
            : rawType === "project:creative" || rawType === "project:research" || rawType === "project:swarm"
            ? rawType
            : rawType === "community" ||
              rawType === "event" ||
              rawType === "project" ||
              rawType === "campaign" ||
              rawType === "portfolio"
            ? rawType
            : null;
        if (mappedKey) {
          const starter = createStarterPage(mappedKey, !useTpl);
          setActiveType(starter.type);
          setDrafts((prev) => ({
            ...prev,
            [starter.type]: { page: starter, rawTags: starter.tags.join(", ") },
          }));
        }
      }
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/get-page?network=${encodeURIComponent(activeNet)}&slug=${encodeURIComponent(targetSlug)}`,
          { cache: "no-store" }
        );
        if (cancelled) return;
        const data = res.ok ? await res.json() : { found: false };
        if (!data.found || !data.croftfile) {
          setActionToast({
            ok: false,
            msg:
              activeNet === "mainnet"
                ? `Could not load "${targetSlug}" from Gno.land Mainnet.`
                : activeNet === "onyx"
                ? `Could not load "${targetSlug}" from Onyx Testnet (if it is on local gnodev, open http://localhost:4000/?edit=${targetSlug}).`
                : `Could not load "${targetSlug}" from ${NETWORKS[activeNet].label}.`,
          });
          return;
        }
        const parsed = parseCroftfile(data.croftfile, editSlug ? targetSlug : "");
        if (forkSlug) {
          // Strip payout beneficiary overrides when forking so users fork layout, not another creator's wallet.
          parsed.slots = parsed.slots.map((slot) =>
            slot.kind === "tipjar" || slot.kind === "donate"
              ? {
                  ...slot,
                  cfg: slot.cfg
                    .split(";")
                    .map((p) => p.trim())
                    .filter((p) => p && !p.toLowerCase().startsWith("beneficiary="))
                    .join(" ; "),
                }
              : slot
          );
        }
        setActiveType(parsed.type);
        setDrafts((prev) => ({
          ...prev,
          [parsed.type]: { page: parsed, rawTags: parsed.tags.join(", ") },
        }));
        setActionToast({
          ok: true,
          msg: editSlug
            ? `Loaded "${targetSlug}" for editing — click Publish Page to update on-chain.`
            : `Forked "${targetSlug}" — pick your own slug and click Publish Page.`,
        });
      } catch {
        if (!cancelled) {
          setActionToast({
            ok: false,
            msg: `Could not reach ${NETWORKS[activeNet].label} to load "${targetSlug}".`,
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [network]);

  const page = drafts[activeType].page;
  const rawTags = drafts[activeType].rawTags;

  const justStartedBlankRef = useRef(false);

  const setPage = useCallback((next: StudioPage) => {
    justStartedBlankRef.current = false;
    setActiveType(next.type);
    setDrafts((prev) => ({
      ...prev,
      [next.type]: { ...prev[next.type], page: next },
    }));
  }, []);

  const setRawTags = useCallback(
    (nextRaw: string) => {
      setDrafts((prev) => ({
        ...prev,
        [activeType]: { ...prev[activeType], rawTags: nextRaw },
      }));
    },
    [activeType]
  );

  const handleSelectPageType = useCallback((nextType: PageType) => {
    if (justStartedBlankRef.current) {
      setDrafts((prev) => ({
        ...prev,
        [nextType]: { page: createStarterPage(nextType, true), rawTags: "" },
      }));
    }
    setActiveType(nextType);
    setShowAllErrors(false);
  }, []);

  // Warn before accidental page reload / tab close whenever any draft or AI prompt has unsaved input
  const hasUnsavedWork = useMemo(() => {
    const hasDraftInput = (Object.values(drafts) as { page: StudioPage; rawTags: string }[]).some(
      ({ page: p, rawTags: rt }) =>
        Boolean(p.title.trim() || p.slug.trim() || p.cover.trim() || p.avatar.trim() || p.icon?.trim() || rt.trim()) ||
        p.tags.length > 0 ||
        p.slots.length > 0
    );
    const hasPromptInput = Boolean(
      promptSession.input.trim() ||
        promptSession.messages.length > 0 ||
        promptSession.rawCroftfile.trim()
    );
    const hasWidgetInput = Boolean(
      widgetDraft.slug.trim() ||
        widgetDraft.title.trim() ||
        widgetDraft.description.trim() ||
        widgetDraft.headline.trim() ||
        widgetPromptInput.trim() ||
        widgetPromptMessages.length > 0
    );
    return hasDraftInput || hasPromptInput || hasWidgetInput;
  }, [
    drafts,
    promptSession.input,
    promptSession.messages.length,
    promptSession.rawCroftfile,
    widgetDraft.slug,
    widgetDraft.title,
    widgetDraft.description,
    widgetDraft.headline,
    widgetPromptInput,
    widgetPromptMessages.length,
  ]);

  useEffect(() => {
    if (!hasUnsavedWork) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [hasUnsavedWork]);
  const [walletAddr, setWalletAddr] = useState<string>("");
  const [showCroftfile, setShowCroftfile] = useState(false);
  const [croftfileDraft, setCroftfileDraft] = useState("");
  const [showAllErrors, setShowAllErrors] = useState(false);
  const [focusSlotId, setFocusSlotId] = useState<string | null>(null);
  const [slugTakenError, setSlugTakenError] = useState<string | undefined>(undefined);
  const [checkingSlug, setCheckingSlug] = useState<boolean>(false);
  const [publishing, setPublishing] = useState(false);
  const [actionToast, setActionToast] = useState<{
    ok: boolean;
    msg: string;
    url?: string;
    onUndo?: () => void;
  } | null>(null);

  const switchWorkspaceTab = useCallback((next: "pages" | "widgets") => {
    setWorkspaceTab(next);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  const switchMode = useCallback((next: "visual" | "prompt") => {
    setMode(next);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  const switchWidgetMode = useCallback((next: "visual" | "prompt") => {
    setWidgetMode(next);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  // Auto-dismiss transient toasts (keep publish success toasts with a live URL visible)
  useEffect(() => {
    if (!actionToast || actionToast.url) return;
    const t = setTimeout(() => setActionToast(null), 6000);
    return () => clearTimeout(t);
  }, [actionToast]);
  const [copiedCf, setCopiedCf] = useState(false);

  // Resizable desktop split state (default 50/50, clamped 50%–70% for canvas / 30%–50% for preview)
  const [canvasPct, setCanvasPct] = useState<number>(50);
  const [draggingSplit, setDraggingSplit] = useState<boolean>(false);
  const [isDesktop, setIsDesktop] = useState<boolean>(true);
  const splitRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const updateSplitFromClientX = useCallback((clientX: number) => {
    const rect = splitRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const rawPct = ((clientX - rect.left) / rect.width) * 100;
    const clamped = Math.min(MAX_CANVAS_PCT, Math.max(MIN_CANVAS_PCT, rawPct));
    setCanvasPct(Math.round(clamped * 10) / 10);
  }, []);

  useEffect(() => {
    if (!draggingSplit) return;
    const onMove = (e: PointerEvent) => {
      e.preventDefault();
      updateSplitFromClientX(e.clientX);
    };
    const onUp = () => setDraggingSplit(false);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [draggingSplit, updateSplitFromClientX]);

  const croftfile = useMemo(() => compileCroftfile(page), [page]);
  useEffect(() => {
    if (showCroftfile) {
      setCroftfileDraft(croftfile);
    }
  }, [showCroftfile, croftfile]);
  const draftValidation = useMemo(
    () => validateRawCroftfile(croftfileDraft, page.slug || "my-page"),
    [croftfileDraft, page.slug]
  );
  const isDraftDirty = croftfileDraft.trim() !== croftfile.trim();
  const baseFieldErrors = useMemo(() => validateStudioFields(page, rawTags), [page, rawTags]);
  const fieldErrors = useMemo(
    () => ({
      ...baseFieldErrors,
      slug: baseFieldErrors.slug || slugTakenError,
    }),
    [baseFieldErrors, slugTakenError]
  );
  const isInvalid = useMemo(() => hasFieldErrors(fieldErrors), [fieldErrors]);

  const checkSlugOnChain = useCallback(
    async (slugToCheck: string, callerAddr: string): Promise<string | undefined> => {
      const clean = slugToCheck.trim().toLowerCase();
      if (!clean || !/^[a-z0-9_-]{3,40}$/.test(clean)) return undefined;
      try {
        const params = new URLSearchParams({ network, slug: clean, type: page.type });
        if (callerAddr) params.set("caller", callerAddr);
        const res = await fetch(`/api/check-slug?${params.toString()}`, { cache: "no-store" });
        if (!res.ok) return undefined;
        const data = await res.json();
        if (data.checked && data.available === false) {
          return data.reason || `Slug "${clean}" is already owned by another creator.`;
        }
        return undefined;
      } catch {
        return undefined;
      }
    },
    [network, page.type]
  );

  // Live debounced slug uniqueness check against the active chain
  useEffect(() => {
    const clean = page.slug.trim().toLowerCase();
    if (!clean || baseFieldErrors.slug) {
      setSlugTakenError(undefined);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setCheckingSlug(true);
      const err = await checkSlugOnChain(clean, walletAddr);
      if (!cancelled) {
        setSlugTakenError(err);
        setCheckingSlug(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [page.slug, baseFieldErrors.slug, walletAddr, checkSlugOnChain]);
  const bytes = useMemo(() => new TextEncoder().encode(croftfile).length, [croftfile]);
  const widgetErrors = useMemo(() => validateCustomWidgetDraft(widgetDraft), [widgetDraft]);
  const isWidgetInvalid = useMemo(() => Object.keys(widgetErrors).length > 0, [widgetErrors]);

  const handlePageDestructiveAction = useCallback(
    (label: string, prevPage: StudioPage, prevRawTags: string) => {
      if (label === "Cleared page to blank canvas") {
        justStartedBlankRef.current = true;
      }
      const snapshotPage: StudioPage = {
        ...prevPage,
        tags: [...prevPage.tags],
        slots: prevPage.slots.map((s) => ({ ...s })),
      };
      setActionToast({
        ok: true,
        msg: label,
        onUndo: () => {
          setActiveType(snapshotPage.type);
          setDrafts((prev) => ({
            ...prev,
            [snapshotPage.type]: { page: snapshotPage, rawTags: prevRawTags },
          }));
          setActionToast(null);
        },
      });
    },
    []
  );

  const handleResetWidget = useCallback(() => {
    const snapshot: CustomWidgetDraft = {
      ...widgetDraft,
      items: widgetDraft.items.map((i) => ({ ...i })),
    };
    setWidgetDraft(createInitialWidgetDraft());
    setShowWidgetErrors(false);
    setActionToast({
      ok: true,
      msg: "Reset Widget Studio to a blank widget.",
      onUndo: () => {
        setWidgetDraft(snapshot);
        setActionToast(null);
      },
    });
  }, [widgetDraft]);

  const handleApplyWidgetTemplate = useCallback(
    (tpl: CustomWidgetDraft) => {
      const hadInput = Boolean(widgetDraft.title.trim() || widgetDraft.slug.trim() || widgetDraft.headline.trim());
      const snapshot: CustomWidgetDraft = {
        ...widgetDraft,
        items: widgetDraft.items.map((i) => ({ ...i })),
      };
      setWidgetDraft(tpl);
      setShowWidgetErrors(false);
      if (hadInput) {
        setActionToast({
          ok: true,
          msg: `Loaded "${tpl.title}" widget template.`,
          onUndo: () => {
            setWidgetDraft(snapshot);
            setActionToast(null);
          },
        });
      }
    },
    [widgetDraft]
  );

  const applyPageFromPrompt = (next: StudioPage) => {
    setActiveType(next.type);
    setDrafts((prev) => ({
      ...prev,
      [next.type]: { page: next, rawTags: next.tags.join(", ") },
    }));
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
      const firstBadSlotId = Object.keys(fieldErrors.slotErrors)[0] || null;
      if (firstInvalidId) {
        requestAnimationFrame(() => {
          const el = document.getElementById(firstInvalidId);
          el?.scrollIntoView({ behavior: "smooth", block: "center" });
          el?.focus();
        });
      } else if (firstBadSlotId) {
        setFocusSlotId(firstBadSlotId);
        requestAnimationFrame(() => {
          const el = document.getElementById(`widget-card-${firstBadSlotId}`);
          el?.scrollIntoView({ behavior: "smooth", block: "center" });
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

      // Blocking on-chain slug uniqueness check BEFORE opening the Adena signing popup
      const effectiveSlug = page.slug.trim() || (page.type === "portfolio" ? addr.slice(0, 10) : "");
      if (effectiveSlug) {
        const takenErr = await checkSlugOnChain(effectiveSlug, addr);
        if (takenErr) {
          setSlugTakenError(takenErr);
          setShowAllErrors(true);
          setMode("visual");
          requestAnimationFrame(() => {
            const el = document.getElementById("field-page-slug");
            el?.scrollIntoView({ behavior: "smooth", block: "center" });
            el?.focus();
          });
          return;
        }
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

  const handlePublishWidget = async () => {
    const errs = validateCustomWidgetDraft(widgetDraft);
    if (Object.keys(errs).length > 0) {
      setShowWidgetErrors(true);
      setWidgetMode("visual");
      const firstErr = Object.values(errs)[0];
      setActionToast({
        ok: false,
        msg: firstErr || "Please fix the highlighted widget fields before publishing.",
      });
      const firstInvalidId = errs.title
        ? "field-widget-title"
        : errs.slug
          ? "field-widget-slug"
          : errs.description
            ? "field-widget-description"
            : errs.items
              ? "field-widget-items"
              : errs.ctaLabel
              ? "field-widget-cta-label"
              : errs.ctaUrl
                ? "field-widget-cta-url"
                : errs.totalBytes
                  ? "widget-byte-alert"
                  : null;
      if (firstInvalidId) {
        requestAnimationFrame(() => {
          const el = document.getElementById(firstInvalidId);
          el?.scrollIntoView({ behavior: "smooth", block: "center" });
          if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
            el.focus();
          }
        });
      }
      return;
    }

    setPublishingWidget(true);
    setActionToast(null);
    try {
      let addr = walletAddr;
      if (!addr) {
        if (!hasAdena()) {
          setActionToast({
            ok: false,
            msg: "Adena wallet extension not detected — install Adena to publish community widgets in 1 click.",
          });
          return;
        }
        const conn = await connectAdena();
        addr = conn.address;
        setWalletAddr(addr);
      }

      const cleanSlug = widgetDraft.slug.trim().toLowerCase();
      const cleanTitle = widgetDraft.title.trim();
      const cleanDesc = widgetDraft.description.trim();
      const compiledCfg = compileCustomWidgetCfg(widgetDraft);

      const allowMultiple = Boolean(widgetDraft.allowMultiple);
      const { hash } = await publishCustomWidgetViaAdena(
        addr,
        cleanSlug,
        cleanTitle,
        cleanDesc,
        widgetDraft.layout,
        compiledCfg,
        allowMultiple
      );

      const publishedKind = `community.${cleanSlug}` as CommunityWidgetMeta["kind"];
      setCommunityWidgets((prev) => {
        const nextEntry: CommunityWidgetMeta = {
          kind: publishedKind,
          tier: "community",
          source: addr,
          title: cleanTitle,
          layout: widgetDraft.layout,
          description: cleanDesc,
          defaultCfg: compiledCfg,
          allowMultiple,
        };
        const exists = prev.some((w) => w.kind === publishedKind);
        return exists ? prev.map((w) => (w.kind === publishedKind ? nextEntry : w)) : [nextEntry, ...prev];
      });
      setShowWidgetErrors(false);
      void refreshCommunityWidgets();

      setActionToast({
        ok: true,
        msg: `Published ${publishedKind} on ${NETWORKS[network].label}! It's now live in Pages → + Add Widget → Community Widgets. (tx: ${hash.slice(0, 12)}…)`,
        url: `${NETWORKS[network].gnowebBase}/r/nym-croft001/croft/v1:catalog`,
      });
    } catch (err) {
      setActionToast({
        ok: false,
        msg: err instanceof Error ? err.message : "Widget publish failed.",
      });
    } finally {
      setPublishingWidget(false);
    }
  };

  const copyCroftfile = async () => {
    await navigator.clipboard.writeText(croftfile);
    setCopiedCf(true);
    setTimeout(() => setCopiedCf(false), 2000);
  };

  return (
    <div className="flex min-h-screen flex-col bg-background font-sans font-[450] text-foreground lg:h-screen lg:max-h-screen lg:min-h-0 lg:overflow-hidden">
      {/* Bold Top Studio Bar (single-row compact on mobile, full bar on sm+) */}
      <header className="sticky top-0 z-30 shrink-0 border-b border-zinc-800 bg-zinc-950/95 px-3 py-2 backdrop-blur-md sm:px-6 sm:py-3">
        <div className="flex items-center justify-between gap-2 sm:flex-wrap sm:gap-4">
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <img
                src={CROFT_ICON_URL}
                alt="Croft"
                width={48}
                height={48}
                className="h-8 w-8 shrink-0 rounded-xl shadow-sm ring-1 ring-emerald-500/25 sm:h-10 sm:w-10"
              />
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="truncate text-base font-extrabold tracking-tight text-white sm:text-xl">
                  Croft Studio
                </span>
                <span className="hidden max-w-full truncate rounded-md border border-emerald-500/25 bg-emerald-950/40 px-2 py-0.5 text-[11px] font-semibold text-emerald-300 md:inline-block">
                  gno.land/r/nym-croft001/croft/v1
                </span>
              </div>
            </div>
            <div className="hidden text-xs font-medium tracking-wide text-zinc-400 lg:block">
              Visual Drag &amp; Drop + AI Prompt → 1-Tx On-Chain gnoweb Publish
            </div>
          </div>

          <nav aria-label="Studio actions" className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            {/* Desktop/Tablet inline secondary actions */}
            <a
              href={`${NETWORKS[network].gnowebBase}/r/nym-croft001/croft/v1`}
              target="_blank"
              rel="noreferrer"
              className="hidden h-9 items-center justify-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-xs font-semibold text-zinc-200 transition hover:border-emerald-500/50 hover:text-white sm:inline-flex"
            >
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span className="truncate">Croft Realm ({network === "mainnet" ? "Mainnet" : network === "onyx" ? "Onyx" : "Local"})</span>
            </a>

            {workspaceTab === "pages" && (
              <button
                type="button"
                onClick={() => setShowCroftfile(true)}
                className={cn(
                  "hidden h-9 items-center justify-center gap-1.5 rounded-lg border bg-zinc-900 px-3 text-xs font-semibold transition sm:inline-flex",
                  fieldErrors.totalBytes
                    ? "border-red-500/70 text-red-300 hover:border-red-400"
                    : "border-zinc-800 text-zinc-300 hover:border-emerald-500/50 hover:text-white"
                )}
              >
                <Code2 className="h-3.5 w-3.5 shrink-0" />
                <span>Croftfile</span>
                <span
                  className={cn(
                    "text-[10px] font-normal",
                    fieldErrors.totalBytes ? "text-red-400" : "text-zinc-500"
                  )}
                >
                  {bytes} / 4096 B
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleConnect}
              className="hidden h-9 items-center justify-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-xs font-semibold text-zinc-200 transition hover:border-emerald-500/50 sm:inline-flex"
            >
              <Wallet className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span className="truncate">
                {walletAddr ? `${walletAddr.slice(0, 8)}…${walletAddr.slice(-4)}` : "Connect Adena"}
              </span>
            </button>

            {/* Mobile-only overflow menu (⋯) collapsing Realm, Croftfile & Adena */}
            <div ref={mobileMenuRef} className="relative sm:hidden">
              <button
                type="button"
                aria-label="More studio actions"
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen((v) => !v)}
                className={cn(
                  "inline-flex h-8 w-8 items-center justify-center rounded-lg border bg-zinc-900 text-zinc-300 transition hover:border-emerald-500/50 hover:text-white",
                  fieldErrors.totalBytes ? "border-red-500/70 text-red-300" : "border-zinc-800"
                )}
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
              {mobileMenuOpen && (
                <div className="absolute right-0 top-10 z-50 w-56 space-y-1 rounded-xl border border-zinc-800 bg-zinc-950/95 p-1.5 shadow-2xl backdrop-blur-md">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      handleConnect();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-zinc-200 transition hover:bg-zinc-900"
                  >
                    <Wallet className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span className="truncate">
                      {walletAddr ? `${walletAddr.slice(0, 8)}…${walletAddr.slice(-4)}` : "Connect Adena"}
                    </span>
                  </button>
                  {workspaceTab === "pages" && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        setShowCroftfile(true);
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-zinc-200 transition hover:bg-zinc-900"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Code2 className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                        Croftfile
                      </span>
                      <span className={cn("text-[10px]", fieldErrors.totalBytes ? "text-red-400" : "text-zinc-500")}>
                        {bytes} / 4096 B
                      </span>
                    </button>
                  )}
                  <a
                    href={`${NETWORKS[network].gnowebBase}/r/nym-croft001/croft/v1`}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-zinc-200 transition hover:bg-zinc-900"
                  >
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span className="truncate">Croft Realm ({network === "mainnet" ? "Mainnet" : network === "onyx" ? "Onyx" : "Local"})</span>
                  </a>
                </div>
              )}
            </div>

            {/* 1-Click Publish (Page or Community Widget) */}
            {workspaceTab === "pages" ? (
              <button
                type="button"
                disabled={
                  publishing ||
                  checkingSlug ||
                  Boolean(fieldErrors.totalBytes) ||
                  page.slots.some((s) => new TextEncoder().encode(s.cfg.trim()).length > 512)
                }
                title={
                  fieldErrors.totalBytes ||
                  (page.slots.some((s) => new TextEncoder().encode(s.cfg.trim()).length > 512)
                    ? "A widget exceeds the 512 B on-chain limit"
                    : "Publish page on-chain")
                }
                onClick={handlePublish}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-500 disabled:opacity-40 sm:h-9 sm:px-4"
              >
                <Rocket className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{publishing ? "Signing…" : "Publish Page"}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={
                  publishingWidget ||
                  Boolean(widgetErrors.totalBytes) ||
                  Boolean(widgetErrors.items)
                }
                title={isWidgetInvalid ? Object.values(widgetErrors)[0] : "Publish community widget on-chain"}
                onClick={handlePublishWidget}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-500 disabled:opacity-40 sm:h-9 sm:px-4"
              >
                <Puzzle className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{publishingWidget ? "Signing…" : "Publish Widget"}</span>
              </button>
            )}
          </nav>
        </div>
      </header>

      {/* Primary Workspace Tabs: Centered over the Canvas pane (dynamically tracks split slider) */}
      <div className="shrink-0 flex w-full items-end bg-zinc-950/95">
        <div
          style={isDesktop ? { width: `${canvasPct}%` } : undefined}
          className="min-w-0 w-full shrink-0 lg:flex-none"
        >
          <MorphingTabs
            ariaLabel="Studio workspace"
            value={workspaceTab}
            onValueChange={(id) => switchWorkspaceTab(id as "pages" | "widgets")}
            layoutKey={isDesktop ? canvasPct : "mobile"}
            items={[
              {
                id: "pages",
                label: "Pages",
                icon: <FileText className="h-4 w-4" />,
              },
              {
                id: "widgets",
                label: "Widget Studio",
                icon: <Puzzle className="h-4 w-4" />,
              },
            ]}
          />
        </div>
        {/* Continuation bar above Preview pane so bottom border aligns seamlessly across the split */}
        <div
          aria-hidden="true"
          className="hidden h-[48px] flex-1 border-b border-zinc-700 bg-zinc-950/95 lg:block"
        />
      </div>

      {/* Mobile-only Sticky Pane Switcher (replaces floating overlay that overlapped inputs) */}
      <div className="sticky top-[49px] z-20 shrink-0 flex items-center justify-center border-b border-zinc-800 bg-zinc-950/95 px-3 py-1.5 backdrop-blur-md lg:hidden">
        <div role="tablist" aria-label="Mobile view" className="grid w-full max-w-xs grid-cols-2 gap-1 rounded-lg border border-zinc-800 bg-zinc-900 p-1">
          <button
            type="button"
            role="tab"
            aria-selected={mobilePane === "builder"}
            onClick={() => {
              setMobilePane("builder");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition",
              mobilePane === "builder"
                ? "bg-emerald-600/25 text-white ring-1 ring-emerald-500/40"
                : "text-zinc-400 hover:text-zinc-200"
            )}
          >
            <Layers className="h-3.5 w-3.5 text-emerald-400" />
            Builder
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobilePane === "preview"}
            onClick={() => {
              setMobilePane("preview");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition",
              mobilePane === "preview"
                ? "bg-emerald-600/25 text-white ring-1 ring-emerald-500/40"
                : "text-zinc-400 hover:text-zinc-200"
            )}
          >
            <Eye className="h-3.5 w-3.5 text-emerald-400" />
            Preview
          </button>
        </div>
      </div>

      {/* Main Split-Screen Workspace: Unified Full-Page Scroll + Slidable Divider (Canvas >= 50%, Preview >= 30%) */}
      <main
        ref={splitRef}
        className="flex min-h-0 flex-1 flex-col items-stretch lg:flex-row lg:overflow-hidden"
      >
        {/* Left Pane: Builder Canvas */}
        <div
          id="studio-canvas"
          style={isDesktop ? { width: `${canvasPct}%` } : undefined}
          className={cn(
            "min-w-0 min-h-0 flex-1 flex-col lg:flex lg:h-full lg:flex-none lg:overflow-hidden",
            mobilePane === "preview" ? "hidden" : "flex"
          )}
        >
          {/* Centered Mode Switcher with Smooth Sliding Pill (shared structure for Pages & Widgets) */}
          <div className="shrink-0 flex items-center justify-center border-b border-zinc-800 bg-zinc-950/80 px-3 py-2 sm:px-4 sm:py-2.5">
            {workspaceTab === "pages" ? (
              <div
                role="tablist"
                aria-label="Page builder mode"
                className="inline-flex items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900/90 p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "visual"}
                  onClick={() => switchMode("visual")}
                  className={cn(
                    "relative inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors",
                    mode === "visual" ? "text-white" : "text-zinc-400 hover:text-zinc-200"
                  )}
                >
                  {mode === "visual" && (
                    <motion.span
                      layoutId="page-mode-tab-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-lg border border-emerald-500/40 bg-emerald-600/20 shadow-sm"
                    />
                  )}
                  <Layers className="relative z-10 h-3.5 w-3.5 text-emerald-400" />
                  <span className="relative z-10">Visual Drag &amp; Drop</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "prompt"}
                  onClick={() => switchMode("prompt")}
                  className={cn(
                    "relative inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors",
                    mode === "prompt" ? "text-white" : "text-zinc-400 hover:text-zinc-200"
                  )}
                >
                  {mode === "prompt" && (
                    <motion.span
                      layoutId="page-mode-tab-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-lg border border-emerald-500/40 bg-emerald-600/20 shadow-sm"
                    />
                  )}
                  <Sparkles className="relative z-10 h-3.5 w-3.5 text-emerald-400" />
                  <span className="relative z-10">AI Prompt / gnomcp</span>
                </button>
              </div>
            ) : (
              <div
                role="tablist"
                aria-label="Widget builder mode"
                className="inline-flex items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900/90 p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={widgetMode === "visual"}
                  onClick={() => switchWidgetMode("visual")}
                  className={cn(
                    "relative inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors",
                    widgetMode === "visual" ? "text-white" : "text-zinc-400 hover:text-zinc-200"
                  )}
                >
                  {widgetMode === "visual" && (
                    <motion.span
                      layoutId="widget-mode-tab-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-lg border border-emerald-500/40 bg-emerald-600/20 shadow-sm"
                    />
                  )}
                  <Layers className="relative z-10 h-3.5 w-3.5 text-emerald-400" />
                  <span className="relative z-10">Visual Drag &amp; Drop</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={widgetMode === "prompt"}
                  onClick={() => switchWidgetMode("prompt")}
                  className={cn(
                    "relative inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors",
                    widgetMode === "prompt" ? "text-white" : "text-zinc-400 hover:text-zinc-200"
                  )}
                >
                  {widgetMode === "prompt" && (
                    <motion.span
                      layoutId="widget-mode-tab-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-lg border border-emerald-500/40 bg-emerald-600/20 shadow-sm"
                    />
                  )}
                  <Sparkles className="relative z-10 h-3.5 w-3.5 text-emerald-400" />
                  <span className="relative z-10">AI Prompt</span>
                </button>
              </div>
            )}
          </div>

          <div className="min-h-0 flex-1 p-3 pb-16 sm:p-4 sm:pb-16 lg:overflow-y-auto">
            <motion.div
              key={workspaceTab === "pages" ? `pages-${mode}` : `widgets-${widgetMode}`}
              initial={reduceMotion ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={reduceMotion ? { duration: 0 } : { duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
            >
              {workspaceTab === "pages" ? (
                mode === "visual" ? (
                  <VisualBuilder
                    page={page}
                    rawTags={rawTags}
                    onRawTagsChange={setRawTags}
                    onChange={setPage}
                    onSelectPageType={handleSelectPageType}
                    fieldErrors={fieldErrors}
                    showAllErrors={showAllErrors}
                    focusSlotId={focusSlotId}
                    onClearFocusSlot={() => setFocusSlotId(null)}
                    communityWidgets={communityWidgets}
                    loadingCommunity={loadingCommunity}
                    onRefreshCommunity={refreshCommunityWidgets}
                    onOpenWidgetStudio={() => switchWorkspaceTab("widgets")}
                    onBeforeDestructiveAction={handlePageDestructiveAction}
                  />
                ) : (
                  <PromptBuilder
                    page={page}
                    session={promptSession}
                    onUpdateSession={setPromptSession}
                    onApplyPage={applyPageFromPrompt}
                    onSwitchToVisual={() => switchMode("visual")}
                  />
                )
              ) : widgetMode === "visual" ? (
                <WidgetStudioBuilder
                  draft={widgetDraft}
                  onChange={setWidgetDraft}
                  onReset={handleResetWidget}
                  onApplyTemplate={handleApplyWidgetTemplate}
                  showErrors={showWidgetErrors}
                />
              ) : (
                <WidgetPromptBuilder
                  draft={widgetDraft}
                  messages={widgetPromptMessages}
                  input={widgetPromptInput}
                  onInputChange={setWidgetPromptInput}
                  onMessagesChange={setWidgetPromptMessages}
                  onApplyWidget={(next) => {
                    setWidgetDraft(next);
                    setShowWidgetErrors(false);
                  }}
                  onSwitchToVisual={() => switchWidgetMode("visual")}
                />
              )}
            </motion.div>
          </div>
        </div>

        {/* Adjustable Slidable Divider (Desktop only) */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize canvas and live preview"
          aria-valuemin={MIN_CANVAS_PCT}
          aria-valuemax={MAX_CANVAS_PCT}
          aria-valuenow={Math.round(canvasPct)}
          tabIndex={0}
          onPointerDown={(e) => {
            e.preventDefault();
            setDraggingSplit(true);
          }}
          onDoubleClick={() => setCanvasPct(50)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") {
              e.preventDefault();
              setCanvasPct((p) => Math.max(MIN_CANVAS_PCT, p - 2));
            } else if (e.key === "ArrowRight") {
              e.preventDefault();
              setCanvasPct((p) => Math.min(MAX_CANVAS_PCT, p + 2));
            } else if (e.key === "Home") {
              e.preventDefault();
              setCanvasPct(MIN_CANVAS_PCT);
            } else if (e.key === "End") {
              e.preventDefault();
              setCanvasPct(MAX_CANVAS_PCT);
            }
          }}
          title="Drag to resize (double-click to reset 50/50)"
          className={cn(
            "group relative z-20 hidden w-1.5 shrink-0 cursor-col-resize justify-center bg-zinc-800/80 transition-colors hover:bg-emerald-500/50 focus:bg-emerald-500/60 focus:outline-none lg:flex",
            draggingSplit && "bg-emerald-500"
          )}
        >
          <div
            className={cn(
              "my-auto flex h-10 w-3.5 items-center justify-center rounded-full border border-zinc-700 bg-zinc-900 text-zinc-500 shadow-sm transition group-hover:border-emerald-500/70 group-hover:text-emerald-300",
              draggingSplit && "border-emerald-400 text-emerald-300"
            )}
          >
            <GripVertical className="h-3.5 w-3.5" />
          </div>
        </div>

        {/* Right Pane: Shared Live gnoweb Preview */}
        <aside
          id="studio-preview"
          aria-label="Live gnoweb preview"
          style={isDesktop ? { width: `${100 - canvasPct}%` } : undefined}
          className={cn("min-w-0 min-h-0 flex-1 scroll-mt-24 border-t border-zinc-800 lg:block lg:h-full lg:flex-none lg:overflow-y-auto lg:border-t-0", mobilePane === "builder" ? "hidden" : "block")}
        >
          {workspaceTab === "pages" ? (
            <LivePreview
              page={page}
              communityWidgets={communityWidgets}
              walletAddress={walletAddr}
              onPreviewAction={(msg) => setActionToast({ ok: true, msg })}
            />
          ) : (
            <WidgetLivePreview draft={widgetDraft} />
          )}
        </aside>
      </main>



      {/* Zero-layout-shift floating toast for wallet / publish button outcomes */}
      <AnimatePresence>
        {actionToast && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            role="status"
            aria-live="polite"
            className={cn(
              "fixed top-14 inset-x-3 z-50 mx-auto flex max-w-md items-center gap-3 rounded-xl border px-4 py-2.5 text-xs shadow-2xl backdrop-blur-md sm:top-16 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2",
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
            {actionToast.onUndo && (
              <button
                type="button"
                onClick={actionToast.onUndo}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-600/20 px-2.5 py-1 font-semibold text-emerald-200 transition hover:bg-emerald-600/35 hover:text-white"
              >
                Undo
              </button>
            )}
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

      {/* Background Croftfile + Fallback Modal (Native <dialog> via showModal) */}
      <ModalDialog
        open={showCroftfile}
        onClose={() => setShowCroftfile(false)}
        ariaLabelledBy="croftfile-dialog-title"
        className="max-w-2xl p-5"
      >
            <div className="mb-2 flex items-center justify-between">
              <div>
                <h2 id="croftfile-dialog-title" className="text-sm font-bold text-white">
                  Croftfile Editor ({draftValidation.bytes} / 4096 B)
                </h2>
                <p className="text-xs font-normal text-zinc-400">
                  Paste or edit a Croftfile directly — validated against on-chain{" "}
                  <code className="font-semibold text-zinc-200">croftkit/v1</code> rules before applying.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close Croftfile dialog"
                onClick={() => setShowCroftfile(false)}
                className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <textarea
              aria-label="Editable Croftfile"
              value={croftfileDraft}
              onChange={(e) => setCroftfileDraft(e.target.value)}
              spellCheck={false}
              rows={11}
              className={`w-full resize-y rounded-xl border bg-black p-3 font-mono text-xs font-[450] leading-relaxed text-emerald-300 focus:outline-none focus:ring-2 ${
                draftValidation.ok
                  ? "border-zinc-800 focus:border-emerald-500 focus:ring-emerald-500/30"
                  : "border-red-500/60 focus:border-red-500 focus:ring-red-500/30"
              }`}
              placeholder={"title: My Page\ntype: community\ntheme: moss\nwidget: bio | Hello Gno.land"}
            />

            {!draftValidation.ok ? (
              <div
                role="alert"
                className="mt-2 max-h-28 overflow-auto rounded-lg border border-red-500/40 bg-red-950/30 px-3 py-2 text-[11px] text-red-300"
              >
                <div className="mb-1 font-semibold text-red-200">
                  Fix {draftValidation.errors.length} validation{" "}
                  {draftValidation.errors.length === 1 ? "error" : "errors"} before applying:
                </div>
                <ul className="list-disc space-y-0.5 pl-4">
                  {draftValidation.errors.slice(0, 8).map((err, idx) => (
                    <li key={idx}>{err}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="mt-2 text-[11px] font-medium text-emerald-400">
                Valid Croftfile{isDraftDirty ? " — click Apply to Studio to sync Visual Builder & Live Preview." : " — synced with Studio."}
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!draftValidation.ok || !isDraftDirty}
                onClick={() => {
                  if (!draftValidation.ok || !draftValidation.page) return;
                  const nextPage = { ...draftValidation.page, slug: page.slug };
                  justStartedBlankRef.current = false;
                  setActiveType(nextPage.type);
                  setDrafts((prev) => ({
                    ...prev,
                    [nextPage.type]: {
                      page: nextPage,
                      rawTags: nextPage.tags.join(", "),
                    },
                  }));
                  setShowCroftfile(false);
                  setActionToast({
                    ok: true,
                    msg: "Applied Croftfile to Visual Builder & Live Preview.",
                  });
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Check className="h-3.5 w-3.5" />
                Apply to Studio
              </button>
              {isDraftDirty && (
                <button
                  type="button"
                  onClick={() => setCroftfileDraft(croftfile)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:border-zinc-500"
                >
                  Reset
                </button>
              )}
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
      </ModalDialog>
    </div>
  );
}
