import { NextRequest, NextResponse } from "next/server";
import {
  compileCroftfile,
  parseCroftfile,
  slugify,
  validateRealHttpsURL,
  validateStudioPage,
} from "@/lib/croftfile";
import type { StudioPage, WidgetKind } from "@/lib/types";
import {
  attemptTimeoutMs,
  buildOpenRouterModelChain,
  computePerModelTimeoutMs,
  isFreeOpenRouterModel,
  OPENROUTER_DEFAULT_MODEL,
} from "@/lib/aiTimeout";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_MODEL = OPENROUTER_DEFAULT_MODEL;
const RESERVED_SLUGS = new Set([
  "start",
  "build",
  "catalog",
  "metrics",
  "edit",
  "source",
  "dir",
]);

const WIDGET_KIND_ALIASES: Record<string, WidgetKind> = {
  updates: "feed",
  status: "feed",
  "status-updates": "feed",
  "member-updates": "feed",
  timeline: "feed",
  posts: "feed",
  funding: "donate",
  "funding-goal": "donate",
  crowdfunding: "donate",
  goal: "donate",
  tip: "tipjar",
  tips: "tipjar",
  "tip-jar": "tipjar",
  works: "showcase",
  "selected-works": "showcase",
  projects: "showcase",
  intro: "bio",
  about: "bio",
  banner: "hero",
};

interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface AgentTraceStep {
  id: string;
  type: "trace";
  kind: "thinking" | "message" | "write" | "run" | "read";
  label: string;
  detail?: string;
}

export interface SerializedApprovalOption {
  value: string;
  label: string;
  description?: string;
}

export interface SerializedApprovalQuestion {
  id: string;
  title: string;
  description?: string;
  multiple?: boolean;
  allowCustom?: boolean;
  customPlaceholder?: string;
  options?: SerializedApprovalOption[];
}

export interface SerializedApprovalRequest {
  kind: "questions" | "review";
  title: string;
  description?: string;
  questions?: SerializedApprovalQuestion[];
  details?: { label: string; value: string }[];
  approveLabel?: string;
  proposedPage?: StudioPage;
  proposedCroftfile?: string;
}

interface LLMResult {
  mode?: "chat" | "confirm" | "apply";
  reply?: string;
  slug?: string;
  croftfile?: string;
  followups?: string[];
  approval?: {
    kind?: "questions" | "review";
    title?: string;
    description?: string;
    approveLabel?: string;
    details?: { label?: string; value?: string }[];
    questions?: SerializedApprovalQuestion[];
  };
}

const SYSTEM_PROMPT = `You are Croft Studio's on-chain page architect for Gno.land (gnoweb).
Your job is to decode the user's intent, surface an Approval Card whenever the prompt is vague or needs confirmation, or compile a complete, rich, valid Croftfile (NEVER a blank or title-only page).

ALWAYS respond with a single valid JSON object (no markdown fences, no commentary outside JSON):
{
  "mode": "chat" | "confirm" | "apply",
  "reply": "1-2 concise sentences.",
  "slug": "lowercase-url-slug",
  "croftfile": "title: ...\\ntype: ...\\nwidget: ...\\n...",
  "approval": {
    "kind": "questions" | "review",
    "title": "Short confirmation heading",
    "description": "Why you are pausing for confirmation",
    "approveLabel": "Approve & Apply",
    "details": [{ "label": "Page type", "value": "event" }],
    "questions": [
      {
        "id": "page_type",
        "title": "What kind of Croft page should we build?",
        "options": [
          { "value": "event", "label": "Event", "description": "Meetup with RSVP & schedule" },
          { "value": "community", "label": "Community", "description": "Guild hub with updates & poll" }
        ],
        "allowCustom": true,
        "customPlaceholder": "Describe another goal…"
      }
    ]
  },
  "followups": ["Short follow-up 1", "Short follow-up 2"]
}

STRICT MODE RULES:
1. "mode": "chat" — ONLY for greetings ("hey", "hi") or pure questions about Croft when the user is NOT asking to build or edit a page.
2. "mode": "confirm" — ALWAYS pause and surface an Approval Card BEFORE building when:
   - (kind: "questions") The user's build prompt is vague or missing the minimum details needed to build a real, complete page. Ask the EXACT minimum set of missing questions required for that page (up to 6 questions — NEVER stop at 1-2 questions when the page needs more!):
     * Unspecified page type (e.g. "create a page for me"): ask 4-5 questions covering (1) Page type, (2) Page title & short description, (3) Core widgets to include (multiple: true), (4) Key links or CTA (allowCustom: true), (5) Visual theme & accent color.
     * Project page missing details: ask for (1) Project title & one-line tagline, (2) Project style (Technical / Creative / Research / Agent Swarm), (3) Widgets to include (Showcase, Roadmap, Code/Architecture, FAQ, Poll, Updates, Donate), (4) Key repo/site links or works, (5) Theme/accent.
     * Event page missing details: ask for (1) Event name & location/date, (2) Schedule sessions (HH:MM), (3) RSVP seat cap, (4) Extra widgets (FAQ, Poll, Links, Updates).
     * Campaign page missing details: ask for (1) Campaign title & mission, (2) GNOT funding goal & preset amounts, (3) Roadmap milestones, (4) Extra widgets (Updates, FAQ, Poll, Links).
     * Community page missing details: ask for (1) Community name & focus, (2) Widgets (Updates, Poll, Links, FAQ, Funding Goal), (3) First poll topic or community links, (4) Theme/accent.
     * Portfolio page missing details: ask for (1) Name & role/bio, (2) Built-in avatar preset or none, (3) Selected works & links, (4) Extra widgets (Experience, Services, Guestbook, Tip Jar).
     Never re-ask facts the user already provided, and if they only answered partial details in a previous turn, ask only the remaining required questions before building.
   - (kind: "review") The user asks for a major structural change to an existing non-empty page (switching page type, removing multiple widgets, or adding a funding goal). Include the complete proposed "croftfile" and "slug" + "details" so approving applies it immediately.
3. "mode": "apply" — ONLY when the user gave enough detail to build a rich, complete page (or already answered your confirmation card). A brand-new page MUST include AT LEAST 3 well-populated widgets matching everything the user asked for (typically hero or bio + the requested interactive/content widgets). NEVER return a title-only or 0-widget Croftfile.

EXACT CROFTFILE FORMAT (every key/widget on its own line separated by \\n, <= 4096 bytes total, <= 12 widgets, <= 512 bytes per widget):
Header keys:
- title: Required, <= 80 chars.
- type: community | event | project | campaign | portfolio
- tags: optional, up to 5 comma-separated lowercase [a-z0-9-] tags (no spaces inside a tag)
- theme: ember | oak | moss
- icon: optional single emoji (e.g. 🌍 or 🚀)
- avatar: ONLY for portfolio pages (mike, daniel, marcus, leo, david, maya, jenny, sofia, clara, zara, default). Omit for non-portfolio pages.
- buttons: filled | outline
- accent: green | blue | amber | coral | purple | neutral
- cards: cards | compact
- emojis: off | on (default off — omit unless user asks for widget emojis)
- NEVER emit "cover:" and NEVER use "img=" in hero.

Widget lines MUST use EXACTLY "widget: <kind> | <cfg>" (or "widget: feed" with no pipe):
Valid <kind> values ONLY: hero, bio, links, experience, schedule, services, showcase, roadmap, faq, callout, code, feed, poll, rsvp, guestbook, donate, tipjar.
Only "callout" and "code" may repeat; every other widget can appear at most ONCE per page.
- hero: Headline :: Subheadline (ONLY add a 3rd plain status badge like "Open" if the user explicitly asks for a badge — NEVER write "badge="; ONLY add "CTA Label=https://..." if the user explicitly gave a URL; never img=)
- bio: Concise intro paragraph (no newlines)
- links: Label=https://domain.com ; Label 2=https://domain2.com (1-8 links, real https:// URLs or /r/nym-croft001/...)
- schedule: 18:00 Doors & Welcome ; 19:00 Talks & Demos || General Admission (Free) (EVERY session MUST start with 24h HH:MM + space + title)
- rsvp: cap=50 ; title=Event RSVP (cap 1-500, title <= 100 chars)
- poll: Poll question? :: Option 1 ; Option 2 ; Option 3 (2-5 options, question <= 140 chars, each option <= 60 chars)
- roadmap: [done] Milestone 1 ; [active] Milestone 2 ; [goal] Milestone 3 (statuses: done, active, goal, planned; max 10)
- faq: Question 1? :: Answer 1 ; Question 2? :: Answer 2
- services: Item Title :: Short description ; Item 2 :: Short description
- showcase: Work Title=https://domain.com | live | Short description ; Work 2=/r/nym-croft001/croft/v0 | beta | Desc
- experience: Role :: Organization :: 2025 ; Award :: Event :: 2026
- callout: info :: Message (style must be info, tip, or warning)
- code: gno :: func Render(path string) string { return "hi" }
- feed: (empty config: "widget: feed")
- guestbook: max=200 (20-280)
- donate: amounts=5,25,50 ; goal=100 ; label=Support this campaign (ALWAYS include goal=<number> when user mentions a funding goal; amounts 0.1-100, max 3; goal 0.1-100000; label <= 60 chars)
- tipjar: amounts=1,5,10 ; label=Support my work (amounts 0.1-100, max 3; label <= 60 chars)

VALID EXAMPLE CROFTFILE (for a campaign with a 100 GNOT goal, roadmap, and updates):
title: Translate Gno Docs
type: campaign
tags: gno, docs, translation, community
theme: ember
icon: 🌍
accent: green
widget: hero | Translate Gno Docs :: Community-funded effort to bring Gno.land documentation to builders worldwide.
widget: donate | amounts=5,25,50 ; goal=100 ; label=Back the Translation Sprint
widget: roadmap | [done] Glossary & style guide ; [active] Core Gno language docs in Spanish & French ; [goal] Portuguese, Japanese & Korean editions
widget: feed

STRICT ANTI-HALLUCINATION & QUESTION RULES:
- NEVER invent or guess URLs (such as https://gno.land, https://example.com, https://vercel.com, or fake GitHub/Discord links). ONLY include a URL in hero CTA, links, or showcase if the user explicitly typed that URL or domain in the conversation (or it already exists in CURRENT PAGE IN STUDIO). If the user gave no URL, omit Hero CTA links and omit the links widget (or ask for their real URLs in the Approval Card).
- NEVER add a Hero badge/status pill unless the user explicitly asks for a badge.
- NEVER invent fake wallet addresses (never emit beneficiary= unless the user explicitly gives a 40-char g1... address).
- In Approval Card questions, ALWAYS set "multiple": true (checkboxes) for any question where the user can pick more than one item (such as "Which widgets should we include?", "Which extra widgets...", or "Which features..."). Use single-select (multiple: false) ONLY for mutually exclusive choices like Page Type or Theme.
- Include 2-3 concise, actionable follow-up commands in "followups" when mode is "chat" or "apply", written as direct imperative ACTIONS (e.g. "Add a poll to pick favorite carols", "Update the RSVP cap to 100 seats"). NEVER phrase follow-ups as questions ("Would you like...", "Should we...").
- When CURRENT PAGE IN STUDIO is provided and the user asks to add, edit, or change a widget/setting, ALWAYS use "mode": "apply" (unless it is a destructive full-page replacement), preserve ALL existing widgets intact, apply the exact edit requested, and make "reply" confirm the edit they asked for.

SELF-CORRECTION & INPUT NORMALIZATION (HANDLE THESE YOURSELF — NEVER BOTHER THE USER):
Use your reasoning to silently normalize rough user inputs so your Croftfile passes validation on the first try with ZERO validation notes:
- Bare domains or http:// links: If the user writes "vector.com", "www.vector.com", "github.com/org/repo", or "http://vector.com", ALWAYS normalize it yourself to "https://vector.com", "https://www.vector.com", "https://github.com/org/repo". Never emit a bare domain and never ask the user to add "https://".
- Natural-language times in schedule: Convert "6pm", "7:30 PM", "9am", "noon", "6:00", or "18h" into strict 24-hour HH:MM ("18:00", "19:30", "09:00", "12:00", "06:00").
- Natural-language roadmap progress: Map "finished/completed/shipped" -> [done], "building/in progress/ongoing/current" -> [active], "next/target/upcoming" -> [goal], "later/future/backlog" -> [planned].
- Donate / Tip Jar ranges: Convert phrasing like "226 GNOT goal" or "5, 25, 50 GNOT" into clean numbers ("amounts=5,25,50 ; goal=226"). Keep 1-3 preset amounts within 0.1-100, goal within 0.1-100000, label <= 60 chars.
- Numeric & length caps: Clamp RSVP cap to integer 1-500 (e.g. "unlimited" -> 500) and title <= 100 chars; Guestbook max to 20-280; Poll question <= 140 chars, 2-5 options, each option <= 60 chars; Page title <= 80 chars; Tags to max 5 lowercase [a-z0-9-] tokens (no # or spaces).
- Callout styles: Map natural styles ("note/update/announcement" -> info, "hint/pro-tip" -> tip, "alert/caution/important" -> warning).
- Showcase without URLs: Every showcase item MUST start with "Title=https://..." (or "/r/..."). If the user describes works/projects without giving URLs, use "services" ("Work Title :: Short description") instead of emitting broken showcase entries or inventing fake URLs.
- Byte & item limits: Stay within 512 B per widget and 4096 B total (max 8 links, 10 roadmap items, 6 showcase items, 5 hero sections). Condense cleanly if needed without dropping the user's core intent.`;

function extractMessageText(message: unknown): string {
  if (!message || typeof message !== "object") return "";
  const msg = message as Record<string, unknown>;
  const content = msg.content;
  if (typeof content === "string" && content.trim()) {
    return content.trim();
  }
  if (Array.isArray(content)) {
    const joined = content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && "text" in part) {
          const t = (part as { text?: unknown }).text;
          return typeof t === "string" ? t : "";
        }
        return "";
      })
      .join("\n")
      .trim();
    if (joined) return joined;
  }
  return "";
}

function looksLikeBrokenJson(raw: string): boolean {
  const t = raw.trim();
  if (!t) return false;
  if (t.startsWith("{") || t.startsWith("[") || /^```(?:json)?\s*\{/i.test(t)) return true;
  if (/"(?:mode|croftfile|approval|reply|followups)"\s*:/.test(t)) return true;
  return false;
}

function extractJsonObject(raw: string): LLMResult | null {
  const trimmed = raw.trim();
  const candidates: string[] = [trimmed];

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    candidates.unshift(fenced[1].trim());
  }

  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === "object") {
        return parsed as LLMResult;
      }
    } catch {
      // Try next candidate
    }
  }
  return null;
}

/**
 * Normalizes minor formatting quirks from free LLMs before parseCroftfile:
 * - Unescapes literal "\n" when no real newlines exist
 * - Strips code fences and list bullet prefixes
 * - Maps common widget aliases (updates -> feed, funding -> donate, etc.)
 * - Fixes "widget: <kind>: <cfg>" colon typos into "widget: <kind> | <cfg>"
 */
function normalizeUrlToken(rawUrl: string): string {
  const s = rawUrl.trim();
  if (!s) return s;
  if (s.startsWith("/r/") || s.startsWith("https://")) return s;
  if (s.startsWith("http://")) return "https://" + s.slice(7);
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+([/:?#].*)?$/i.test(s)) {
    return "https://" + s;
  }
  return s;
}

function normalizeWidgetCfgUrls(kind: string, cfg: string): string {
  if (!cfg) return cfg;
  if (kind === "hero") {
    return cfg
      .split("::")
      .map((part, idx) => {
        const p = part.trim();
        if (idx >= 2 && p.includes("=") && !p.toLowerCase().startsWith("badge=") && !p.toLowerCase().startsWith("img=")) {
          const eq = p.indexOf("=");
          const lbl = p.slice(0, eq).trim();
          const url = normalizeUrlToken(p.slice(eq + 1));
          return `${lbl}=${url}`;
        }
        return p;
      })
      .join(" :: ");
  }
  if (kind === "links") {
    return cfg
      .split(";")
      .map((pair) => {
        const p = pair.trim();
        const eq = p.indexOf("=");
        if (eq > 0) {
          const lbl = p.slice(0, eq).trim();
          const url = normalizeUrlToken(p.slice(eq + 1));
          return `${lbl}=${url}`;
        }
        return p;
      })
      .filter(Boolean)
      .join(" ; ");
  }
  if (kind === "showcase") {
    return cfg
      .split(";")
      .map((item) => {
        const parts = item.split("|").map((x) => x.trim());
        const eq = (parts[0] || "").indexOf("=");
        if (eq > 0) {
          const title = parts[0].slice(0, eq).trim();
          const url = normalizeUrlToken(parts[0].slice(eq + 1));
          parts[0] = `${title}=${url}`;
        }
        return parts.join(" | ");
      })
      .filter(Boolean)
      .join(" ; ");
  }
  return cfg;
}

function sanitizeFollowups(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const prefixRe =
    /^(?:would you like(?: me)? to|should we|shall we|do you want(?: me)? to|want me to|can (?:i|we)|could (?:i|we)|how about(?: we)?|why not)\s+/i;
  return raw
    .filter((f): f is string => typeof f === "string" && f.trim().length > 0)
    .map((f) => {
      let s = f.trim().replace(prefixRe, "").replace(/\?+$/, "").trim();
      if (!s) return "";
      s = s.charAt(0).toUpperCase() + s.slice(1);
      return s.slice(0, 120);
    })
    .filter(Boolean)
    .slice(0, 4);
}

function normalizeRawCroftfile(raw: string): string {
  let text = raw.trim();
  const fenced = text.match(/```[a-z]*\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    text = fenced[1].trim();
  }
  if (!text.includes("\n") && text.includes("\\n")) {
    text = text.replace(/\\n/g, "\n");
  }

  const normalizedLines: string[] = [];
  for (const rawLine of text.replace(/\r\n/g, "\n").split("\n")) {
    let line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    // Strip markdown bullet/number prefixes ("- widget: ...", "* title: ...")
    line = line.replace(/^(?:[-*•]|\d+\.)\s+/, "");

    const widgetMatch = line.match(/^widget\s*:\s*(.+)$/i);
    if (widgetMatch) {
      const body = widgetMatch[1].trim();
      let kindRaw = "";
      let cfg = "";

      const pipeIdx = body.indexOf("|");
      if (pipeIdx >= 0) {
        kindRaw = body.slice(0, pipeIdx).trim().toLowerCase();
        cfg = body.slice(pipeIdx + 1).trim();
      } else {
        // Handle "widget: donate: amounts=..." or "widget: feed"
        const colonMatch = body.match(/^([a-z0-9_-]+)\s*:\s*(.+)$/i);
        if (colonMatch) {
          kindRaw = colonMatch[1].trim().toLowerCase();
          cfg = colonMatch[2].trim();
        } else {
          kindRaw = body.trim().toLowerCase();
        }
      }

      const mappedKind = WIDGET_KIND_ALIASES[kindRaw] || kindRaw;
      const cleanCfg = normalizeWidgetCfgUrls(mappedKind, cfg);
      normalizedLines.push(cleanCfg ? `widget: ${mappedKind} | ${cleanCfg}` : `widget: ${mappedKind}`);
      continue;
    }

    normalizedLines.push(line);
  }

  return normalizedLines.join("\n");
}

function sanitizeSlug(rawSlug: string | undefined, fallbackTitle: string): string {
  let s = slugify(rawSlug || "") || slugify(fallbackTitle) || "croft-page";
  if (s.length < 3) s = `${s}-page`;
  if (RESERVED_SLUGS.has(s)) s = `${s}-space`;
  return s.slice(0, 40);
}

function sanitizeQuestions(raw: unknown): SerializedApprovalQuestion[] {
  if (!Array.isArray(raw)) return [];
  const out: SerializedApprovalQuestion[] = [];
  for (let i = 0; i < Math.min(raw.length, 6); i++) {
    const q = raw[i];
    if (!q || typeof q !== "object") continue;
    const obj = q as Record<string, unknown>;
    const title = typeof obj.title === "string" ? obj.title.trim() : "";
    if (!title) continue;
    const id =
      typeof obj.id === "string" && obj.id.trim()
        ? obj.id.trim().slice(0, 40)
        : `q_${i + 1}`;
    const options: SerializedApprovalOption[] = Array.isArray(obj.options)
      ? obj.options
          .filter(
            (o): o is Record<string, unknown> =>
              Boolean(o) && typeof o === "object"
          )
          .map((o, idx) => ({
            value:
              typeof o.value === "string" && o.value.trim()
                ? o.value.trim().slice(0, 60)
                : `opt_${idx + 1}`,
            label:
              typeof o.label === "string" && o.label.trim()
                ? o.label.trim().slice(0, 80)
                : `Option ${idx + 1}`,
            description:
              typeof o.description === "string" && o.description.trim()
                ? o.description.trim().slice(0, 140)
                : undefined,
          }))
          .slice(0, 5)
      : [];
    out.push({
      id,
      title: title.slice(0, 140),
      description:
        typeof obj.description === "string" && obj.description.trim()
          ? obj.description.trim().slice(0, 200)
          : undefined,
      multiple:
        typeof obj.multiple === "boolean"
          ? obj.multiple ||
            (/widget|extra|feature|section|include/i.test(`${id} ${title}`) &&
              !/page.?type|theme|accent|style|avatar/i.test(`${id} ${title}`))
          : /widget|extra|feature|section|include/i.test(`${id} ${title}`) &&
            !/page.?type|theme|accent|style|avatar/i.test(`${id} ${title}`),
      allowCustom: obj.allowCustom !== false,
      customPlaceholder:
        typeof obj.customPlaceholder === "string" && obj.customPlaceholder.trim()
          ? obj.customPlaceholder.trim().slice(0, 80)
          : undefined,
      options: options.length > 0 ? options : undefined,
    });
  }
  return out;
}

/**
 * Checks both croftkit/v0 schema validation AND agent completeness rules so the LLM
 * can NEVER ship a 0-widget blank page or silently drop explicitly requested widgets/goals.
 */
function extractAllowedDomains(text: string): Set<string> {
  const domains = new Set<string>();
  const matches = text.match(/(?:https?:\/\/)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)/gi) || [];
  for (const m of matches) {
    const host = m.replace(/^https?:\/\//i, "").toLowerCase();
    domains.add(host);
    const parts = host.split(".");
    if (parts.length >= 2) {
      domains.add(parts.slice(-2).join("."));
    }
  }
  return domains;
}

function isUrlGrounded(url: string, allowedDomains: Set<string>, rawContext: string): boolean {
  const s = url.trim();
  if (!s) return false;
  if (s.startsWith("/r/")) {
    return rawContext.toLowerCase().includes(s.toLowerCase());
  }
  try {
    const u = new URL(s);
    const host = u.hostname.toLowerCase();
    if (allowedDomains.has(host)) return true;
    const parts = host.split(".");
    if (parts.length >= 2 && allowedDomains.has(parts.slice(-2).join("."))) return true;
    return false;
  } catch {
    return false;
  }
}

/**
 * Deterministic anti-hallucination filter:
 * - Strips unrequested Hero badges (and removes literal "badge=" prefix if a badge was requested)
 * - Strips Hero CTA URLs whose domain was never mentioned by the user or existing Croftfile
 * - Strips hallucinated Links entries whose domain was never mentioned by the user
 */
function stripHallucinatedAdditions(
  page: StudioPage,
  allUserText: string,
  currentCf: string
): void {
  const combinedContext = `${allUserText}\n${currentCf}`;
  const allowedDomains = extractAllowedDomains(combinedContext);
  const userRequestedBadge = /\bbadge\b|\bstatus pill\b|\bstatus tag\b/i.test(allUserText);

  page.slots = page.slots
    .map((slot) => {
      if (slot.kind === "hero") {
        const parts = slot.cfg.split("::").map((p) => p.trim()).filter(Boolean);
        const kept: string[] = parts.slice(0, 2);
        for (let i = 2; i < parts.length; i++) {
          const p = parts[i];
          if (p.toLowerCase().startsWith("img=")) continue;
          if (p.includes("=") && !p.toLowerCase().startsWith("badge=")) {
            const eq = p.indexOf("=");
            const lbl = p.slice(0, eq).trim();
            const url = p.slice(eq + 1).trim();
            if (lbl && isUrlGrounded(url, allowedDomains, combinedContext) && !validateRealHttpsURL(url, false)) {
              kept.push(`${lbl}=${url}`);
            }
          } else if (userRequestedBadge) {
            const cleanBadge = p.replace(/^badge\s*=\s*/i, "").trim();
            if (cleanBadge && !cleanBadge.includes("=")) {
              kept.push(cleanBadge);
            }
          }
        }
        return { ...slot, cfg: kept.filter(Boolean).slice(0, 5).join(" :: ") };
      }

      if (slot.kind === "links") {
        const pairs = slot.cfg
          .split(";")
          .map((s) => s.trim())
          .filter(Boolean)
          .filter((pair) => {
            const eq = pair.indexOf("=");
            if (eq <= 0) return false;
            const url = pair.slice(eq + 1).trim();
            return isUrlGrounded(url, allowedDomains, combinedContext) && !validateRealHttpsURL(url, true);
          })
          .slice(0, 8);
        if (pairs.length === 0) return null;
        return { ...slot, cfg: pairs.join(" ; ") };
      }

      if (slot.kind === "showcase") {
        const validItems: string[] = [];
        const fallbackServiceItems: string[] = [];
        for (const item of slot.cfg.split(";").map((x) => x.trim()).filter(Boolean).slice(0, 6)) {
          const parts = item.split("|").map((x) => x.trim());
          const eq = (parts[0] || "").indexOf("=");
          if (eq > 0) {
            const title = parts[0].slice(0, eq).trim();
            const url = parts[0].slice(eq + 1).trim();
            if (isUrlGrounded(url, allowedDomains, combinedContext) && !validateRealHttpsURL(url, true)) {
              validItems.push(parts.join(" | "));
              continue;
            }
            const desc = parts.slice(1).filter(Boolean).join(" — ") || "Featured project";
            if (title) fallbackServiceItems.push(`${title} :: ${desc}`);
          } else if (parts[0]) {
            const desc = parts.slice(1).filter(Boolean).join(" — ") || "Featured project";
            fallbackServiceItems.push(`${parts[0]} :: ${desc}`);
          }
        }
        if (validItems.length > 0) {
          return { ...slot, cfg: validItems.join(" ; ") };
        }
        if (fallbackServiceItems.length > 0 && !page.slots.some((s) => s.kind === "services")) {
          return { ...slot, kind: "services" as WidgetKind, cfg: fallbackServiceItems.join(" ; ") };
        }
        return null;
      }

      if (slot.kind === "roadmap") {
        const items = slot.cfg
          .split(";")
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 10);
        if (items.length === 0) return null;
        return { ...slot, cfg: items.join(" ; ") };
      }

      return slot;
    })
    .filter((s): s is NonNullable<typeof s> => s !== null);
}

function checkGeneratedCompleteness(
  page: StudioPage,
  latestUserPrompt: string,
  allUserText: string,
  isFreshBuild: boolean
): string[] {
  const errs = validateStudioPage(page);

  if (page.slots.length === 0) {
    errs.push(
      "Croftfile has 0 valid widgets — every widget MUST use 'widget: <kind> | <cfg>' (or 'widget: feed') with a valid widget kind."
    );
    return errs;
  }

  if (isFreshBuild && page.slots.length < 2) {
    errs.push(
      "A new page must include at least 2 populated widgets (e.g. hero/bio plus the requested interactive or content widgets)."
    );
  }

  const lower = latestUserPrompt.toLowerCase();
  const kinds = new Set(page.slots.map((s) => s.kind));

  const explicitChecks: [RegExp, WidgetKind, string][] = [
    [/\broadmap\b/, "roadmap", "roadmap"],
    [/\bpoll\b/, "poll", "poll"],
    [/\brsvp\b/, "rsvp", "rsvp"],
    [/\bschedule\b/, "schedule", "schedule"],
    [/\bfaq\b/, "faq", "faq"],
    [/\bguestbook\b/, "guestbook", "guestbook"],
    [/\b(status updates|member updates|updates|feed)\b/, "feed", "feed"],
    [/\b(showcase|selected works)\b/, "showcase", "showcase"],
    [/\b(tip jar|tipjar)\b/, "tipjar", "tipjar"],
    [/\b(crowdfund|funding goal|donate|gnot goal)\b/, "donate", "donate"],
  ];

  for (const [re, requiredKind, label] of explicitChecks) {
    if (re.test(lower) && !kinds.has(requiredKind)) {
      errs.push(`User requested "${label}" — add a valid 'widget: ${requiredKind}' line.`);
    }
  }

  // If user specified a GNOT goal anywhere in the conversation (e.g. "226 GNOT" or "goal: 226"), ensure donate includes goal=<num>
  const allLower = allUserText.toLowerCase();
  const goalMatch =
    allLower.match(/\b(\d+(?:\.\d+)?)\s*gnot(?:\s+goal)?\b/) ||
    allLower.match(/\bgoal\b[^\n\d]{0,20}(\d+(?:\.\d+)?)\b/);
  if (goalMatch) {
    const targetGoal = goalMatch[1] || goalMatch[2];
    const donateSlot = page.slots.find((s) => s.kind === "donate");
    if (donateSlot && !/\bgoal=\d/i.test(donateSlot.cfg)) {
      errs.push(
        `User requested a ${targetGoal} GNOT goal — include 'goal=${targetGoal}' in 'widget: donate | amounts=... ; goal=${targetGoal} ; label=...'.`
      );
    }
  }

  return errs;
}

function buildFallbackClarificationCard(latestUserPrompt: string): SerializedApprovalRequest {
  return {
    kind: "questions",
    title: "Confirm your page essentials before building",
    description: `Give me the minimum details needed for "${latestUserPrompt.slice(0, 80)}" so I can compile a complete, ready-to-publish Croftfile.`,
    questions: [
      {
        id: "page_type",
        title: "Which Croft page type should we build?",
        options: [
          { value: "project", label: "Project", description: "Protocol, app, architecture, or agent swarm hub" },
          { value: "community", label: "Community", description: "Guild or DAO hub with updates & poll" },
          { value: "event", label: "Event", description: "Meetup or workshop with RSVP & schedule" },
          { value: "campaign", label: "Campaign", description: "Escrow funding goal with roadmap & updates" },
          { value: "portfolio", label: "Portfolio", description: "Personal homepage & selected works" },
        ],
        allowCustom: true,
        customPlaceholder: "Or specify a sub-style (e.g. Technical, Creative, Research)…",
      },
      {
        id: "title_and_focus",
        title: "What is the page title and one-line description?",
        description: "This sets your page heading, URL slug, and hero/intro copy.",
        allowCustom: true,
        customPlaceholder: "e.g. Studio Nord — Modular Timber Architecture on Gno",
      },
      {
        id: "widgets",
        title: "Which widgets should be included?",
        description: "Select every section you want on the page.",
        multiple: true,
        options: [
          { value: "hero + bio", label: "Hero Banner & Intro" },
          { value: "showcase + roadmap", label: "Selected Works & Roadmap" },
          { value: "rsvp + schedule", label: "Event RSVP & Schedule" },
          { value: "donate (funding goal)", label: "Funding Goal (Donate Escrow)" },
          { value: "poll + faq + feed + links", label: "Poll, FAQ, Updates & Links" },
        ],
        allowCustom: true,
        customPlaceholder: "Add specifics (e.g. 100 GNOT goal, 50 seats, GitHub link)…",
      },
      {
        id: "visual_style",
        title: "Pick a theme and accent color",
        options: [
          { value: "ember + green", label: "Ember · Emerald Green", description: "Dark editorial with Croft Emerald accent" },
          { value: "oak + amber", label: "Oak · Amber Gold", description: "Warm studio tone with Amber highlights" },
          { value: "moss + blue", label: "Moss · Sky Blue", description: "Calm technical layout with Sky Blue accent" },
          { value: "ember + purple", label: "Ember · Violet Purple", description: "High-contrast dark with Violet accent" },
        ],
        allowCustom: true,
        customPlaceholder: "Or type your own theme / accent / links…",
      },
    ],
  };
}

// Per-IP sliding-window rate limiter (10 req/min, 50 req/day) & same-origin guard
const RATE_LIMIT_MIN = 10;
const RATE_LIMIT_DAY = 50;
const ipHits = new Map<string, number[]>();

function getClientIp(req: NextRequest): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const dayAgo = now - 24 * 60 * 60 * 1000;
  const minAgo = now - 60 * 1000;
  const history = (ipHits.get(ip) || []).filter((t) => t > dayAgo);
  const lastMin = history.filter((t) => t > minAgo);
  if (lastMin.length >= RATE_LIMIT_MIN) {
    const retryAfterSec = Math.max(1, Math.ceil((lastMin[0] + 60_000 - now) / 1000));
    ipHits.set(ip, history);
    return { allowed: false, retryAfterSec };
  }
  if (history.length >= RATE_LIMIT_DAY) {
    const retryAfterSec = Math.max(60, Math.ceil((history[0] + 24 * 60 * 60 * 1000 - now) / 1000));
    ipHits.set(ip, history);
    return { allowed: false, retryAfterSec };
  }
  history.push(now);
  ipHits.set(ip, history);
  if (ipHits.size > 2000) {
    for (const [k, v] of ipHits.entries()) {
      if (v.length === 0 || v[v.length - 1] <= dayAgo) ipHits.delete(k);
    }
  }
  return { allowed: true };
}

function isAllowedOrigin(req: NextRequest): boolean {
  if (process.env.NODE_ENV !== "production") return true;
  const allowedHosts = new Set<string>([
    "croft.incepture.dev",
    "croft-mu.vercel.app",
  ]);
  const reqHost = req.headers.get("host")?.split(":")[0]?.toLowerCase();
  if (reqHost) allowedHosts.add(reqHost);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (siteUrl) {
    try {
      allowedHosts.add(new URL(siteUrl).hostname.toLowerCase());
    } catch {
      // ignore invalid env URL
    }
  }
  const origin = req.headers.get("origin") || req.headers.get("referer");
  if (!origin) return true; // same-origin non-CORS or server fetch without Origin header
  try {
    const host = new URL(origin).hostname.toLowerCase();
    return allowedHosts.has(host);
  } catch {
    return false;
  }
}

interface UpstreamBudget {
  remaining: number;
  perModelTimeoutMs: number;
  startedAt: number;
}

async function callOpenRouterOnce(
  apiKey: string,
  model: string,
  messages: { role: "system" | "user" | "assistant"; content: string }[],
  timeoutMs: number
): Promise<{ content: string; modelUsed: string }> {
  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL || "https://croft.incepture.dev",
      "X-Title": "Croft Studio",
    },
    body: JSON.stringify(
      isFreeOpenRouterModel(model)
        ? {
            model,
            messages,
            temperature: 0.35,
            max_tokens: 2800,
            reasoning: { exclude: true },
          }
        : {
            model,
            messages,
            temperature: 0.35,
            max_tokens: 2800,
            response_format: { type: "json_object" },
          }
    ),
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
  });

  const bodyText = await res.text();
  if (!res.ok) {
    console.error(`[generate-croftfile] OpenRouter ${res.status} on ${model}: ${bodyText.slice(0, 400)}`);
    throw new Error(`upstream_status_${res.status}`);
  }

  const data = JSON.parse(bodyText);
  const content = extractMessageText(data?.choices?.[0]?.message);
  const modelUsed: string = data?.model || model;
  return { content, modelUsed };
}

async function callOpenRouterWithRetry(
  apiKey: string,
  primaryModel: string,
  messages: { role: "system" | "user" | "assistant"; content: string }[],
  budget: UpstreamBudget
): Promise<{ content: string; modelUsed: string }> {
  const modelsToTry = buildOpenRouterModelChain(
    primaryModel,
    process.env.OPENROUTER_FALLBACK_MODEL
  );

  let lastError: Error | null = null;
  for (let idx = 0; idx < modelsToTry.length; idx++) {
    const candidateModel = modelsToTry[idx];
    if (budget.remaining <= 0) break;
    const hasPaidFallbackQueued =
      isFreeOpenRouterModel(candidateModel) &&
      modelsToTry.slice(idx + 1).some((m) => !isFreeOpenRouterModel(m));
    const timeoutMs = attemptTimeoutMs(
      budget.perModelTimeoutMs,
      budget.startedAt,
      hasPaidFallbackQueued
    );
    if (timeoutMs <= 0) {
      if (hasPaidFallbackQueued) continue;
      break;
    }
    budget.remaining -= 1;
    try {
      const result = await callOpenRouterOnce(apiKey, candidateModel, messages, timeoutMs);
      const trimmed = result.content.trim();
      if (trimmed) {
        if (looksLikeBrokenJson(trimmed) && !extractJsonObject(trimmed)) {
          console.warn(`[generate-croftfile] Truncated/invalid JSON from ${candidateModel}, trying fallback`);
          lastError = new Error("truncated_json_response");
          continue;
        }
        return result;
      }
      lastError = new Error("empty_upstream_response");
    } catch (err) {
      lastError = err instanceof Error ? err : new Error("upstream_request_failed");
    }
  }
  throw lastError || new Error("empty_upstream_response");
}

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  if (!isAllowedOrigin(req)) {
    return NextResponse.json(
      { error: "Cross-origin requests are not permitted." },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }
  const rl = checkRateLimit(getClientIp(req));
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many AI requests. Please wait a moment and try again." },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(rl.retryAfterSec || 60),
        },
      }
    );
  }
  const upstreamBudget: UpstreamBudget = { remaining: 4, perModelTimeoutMs: 20_000, startedAt };
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "OpenRouter LLM is not configured on this deployment yet. Add OPENROUTER_API_KEY to Vercel Environment Variables (or studio/.env.local) — free models work out of the box with openrouter/free.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  let body: {
    messages?: ChatTurn[];
    currentCroftfile?: string;
    currentSlug?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const rawMessages = Array.isArray(body.messages) ? body.messages : [];
  const trimmedHistory: ChatTurn[] = rawMessages
    .filter(
      (m): m is ChatTurn =>
        Boolean(m) &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim().length > 0
    )
    .slice(-12)
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, 2000) }));

  if (trimmedHistory.length === 0) {
    return NextResponse.json(
      { error: "Enter a prompt describing the Croft page you want to build." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const latestUserPrompt =
    [...trimmedHistory].reverse().find((m) => m.role === "user")?.content || "";
  const allUserText = trimmedHistory
    .filter((m) => m.role === "user")
    .map((m) => m.content)
    .join("\n");
  const model = process.env.OPENROUTER_MODEL?.trim() || DEFAULT_MODEL;
  const currentCf = typeof body.currentCroftfile === "string" ? body.currentCroftfile.trim() : "";
  const currentSlug = typeof body.currentSlug === "string" ? body.currentSlug.trim() : "";
  const existingPage = currentCf ? parseCroftfile(currentCf, currentSlug || "croft-page") : null;
  const isFreshBuild = !existingPage || existingPage.slots.length === 0;
  upstreamBudget.perModelTimeoutMs = computePerModelTimeoutMs(allUserText || latestUserPrompt, !isFreshBuild);

  const trace: AgentTraceStep[] = [
    {
      id: "decode",
      type: "trace",
      kind: "thinking",
      label: "Decode user intent",
      detail: `Evaluating ${trimmedHistory.length} turn${trimmedHistory.length === 1 ? "" : "s"}`,
    },
  ];

  if (existingPage && existingPage.slots.length > 0) {
    trace.push({
      id: "inspect-page",
      type: "trace",
      kind: "read",
      label: "Inspect current Studio page",
      detail: `${existingPage.type} · ${existingPage.slots.length} widget${existingPage.slots.length === 1 ? "" : "s"}${currentSlug ? ` (:${currentSlug})` : ""}`,
    });
  }

  const contextBlock =
    existingPage && existingPage.slots.length > 0
      ? `\n\nCURRENT PAGE IN STUDIO (slug: "${currentSlug || "unset"}"):\n\`\`\`\n${currentCf.slice(0, 4200)}\n\`\`\`\nUpdate this Croftfile while keeping the rest intact. If the user asks to replace the whole page with a different type or remove multiple widgets, use mode: "confirm" (kind: "review") unless they already confirmed.`
      : "";

  const llmMessages: { role: "system" | "user" | "assistant"; content: string }[] = [
    { role: "system", content: SYSTEM_PROMPT + contextBlock },
    ...trimmedHistory,
  ];

  try {
    let { content, modelUsed } = await callOpenRouterWithRetry(apiKey, model, llmMessages, upstreamBudget);
    let parsedJson = extractJsonObject(content);

    if (!parsedJson) {
      const looksLikeCroftfile = /^title:\s/m.test(content) || /^widget:\s/m.test(content);
      if (!looksLikeCroftfile && !looksLikeBrokenJson(content) && content.length < 700) {
        parsedJson = {
          mode: "chat",
          reply: content.trim(),
          followups: [
            "Build an Event meetup page with RSVP & schedule",
            "Build a Community hub with member updates & poll",
            "Build a Project page with showcase & roadmap",
          ],
        };
      } else if (upstreamBudget.remaining > 0) {
        const repair = await callOpenRouterWithRetry(
          apiKey,
          model,
          [
            ...llmMessages,
            { role: "assistant", content },
            {
              role: "user",
              content:
                "Return ONLY a raw JSON object with keys: mode ('chat' | 'confirm' | 'apply'), reply, slug, croftfile, approval, followups.",
            },
          ],
          upstreamBudget
        );
        content = repair.content;
        modelUsed = repair.modelUsed;
        parsedJson = extractJsonObject(content);
      }
    }

    if (!parsedJson) {
      return NextResponse.json(
        {
          error:
            "The model returned an unexpected format. Please try again or rephrase your prompt.",
        },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }

    const followups = sanitizeFollowups(parsedJson.followups);

    const inferredMode: "chat" | "confirm" | "apply" =
      parsedJson.mode === "chat" || parsedJson.mode === "confirm" || parsedJson.mode === "apply"
        ? parsedJson.mode
        : parsedJson.approval
        ? "confirm"
        : parsedJson.croftfile?.trim()
        ? "apply"
        : "chat";

    // 1. Pure conversational turn (e.g. "hey", Q&A)
    if (inferredMode === "chat") {
      trace.push({
        id: "reply",
        type: "trace",
        kind: "message",
        label: "Conversational reply",
        detail: modelUsed,
      });
      return NextResponse.json(
        {
          mode: "chat",
          reply:
            parsedJson.reply?.trim() ||
            "Hey! Describe the Croft page you want to build (community, event, project, campaign, or portfolio) and I'll compile and validate it for Live Preview.",
          followups:
            followups.length > 0
              ? followups
              : [
                  "Create a Berlin Gno Meetup event page with RSVP & schedule",
                  "Build a Gno Builders community hub with updates & poll",
                  "Launch a technical project page with showcase & roadmap",
                ],
          trace,
          durationSec: Math.max(0.2, (Date.now() - startedAt) / 1000),
          model: modelUsed,
        },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
    }

    // 2. Human-in-the-loop confirmation (questions)
    if (inferredMode === "confirm") {
      const rawApproval = parsedJson.approval || {};
      const questions = sanitizeQuestions(rawApproval.questions);

      if (rawApproval.kind === "questions" || (questions.length > 0 && !parsedJson.croftfile?.trim())) {
        const finalQuestions =
          questions.length > 0
            ? questions
            : buildFallbackClarificationCard(latestUserPrompt).questions!;

        trace.push({
          id: "pause-questions",
          type: "trace",
          kind: "message",
          label: "Awaiting user confirmation",
          detail: `${finalQuestions.length} clarifying question${finalQuestions.length === 1 ? "" : "s"}`,
        });

        const approvalPayload: SerializedApprovalRequest = {
          kind: "questions",
          title: rawApproval.title?.trim() || "Quick confirmation before building",
          description: rawApproval.description?.trim(),
          questions: finalQuestions,
        };

        return NextResponse.json(
          {
            mode: "confirm",
            reply:
              parsedJson.reply?.trim() ||
              "Before I compile your Croftfile, confirm a few details below.",
            approval: approvalPayload,
            followups: [],
            trace,
            durationSec: Math.max(0.2, (Date.now() - startedAt) / 1000),
            model: modelUsed,
          },
          { status: 200, headers: { "Cache-Control": "no-store" } }
        );
      }
    }

    // 3. Build, normalize, validate & enforce non-blank quality gate
    const buildAndValidate = (candidate: LLMResult) => {
      const normalizedCf = normalizeRawCroftfile(candidate.croftfile || "");
      const provisional = parseCroftfile(normalizedCf, currentSlug || "croft-page");
      provisional.cover = ""; // enforce zero-external-hosting invariant
      provisional.slug = sanitizeSlug(candidate.slug || currentSlug, provisional.title);
      stripHallucinatedAdditions(provisional, allUserText, currentCf);
      const errors = checkGeneratedCompleteness(provisional, latestUserPrompt, allUserText, isFreshBuild);
      return { page: provisional, errors, normalizedCf };
    };

    if (!parsedJson.croftfile?.trim()) {
      trace.push({
        id: "pause-missing",
        type: "trace",
        kind: "message",
        label: "Prompt needs clarification",
        detail: "Surfacing Approval Card",
      });
      return NextResponse.json(
        {
          mode: "confirm",
          reply:
            "I need a couple of quick details before generating your Croftfile so the page isn't blank.",
          approval: buildFallbackClarificationCard(latestUserPrompt),
          followups: [],
          trace,
          durationSec: Math.max(0.2, (Date.now() - startedAt) / 1000),
          model: modelUsed,
        },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
    }

    let checked = buildAndValidate(parsedJson);
    const initialErrCount = checked.errors.length;

    // Up to 2 automatic repair passes if the Croftfile has 0 widgets, missing requested widgets, or schema errors
    for (let attempt = 0; attempt < 2 && checked.errors.length > 0 && upstreamBudget.remaining > 0; attempt++) {
      const repair = await callOpenRouterWithRetry(apiKey, model, [
        ...llmMessages,
        { role: "assistant", content },
        {
          role: "user",
          content: `Your Croftfile has validation notes that YOU must resolve using your reasoning (never leave fixable issues for the user):\n- ${checked.errors.join(
            "\n- "
          )}\nHow to fix cleanly:\n- URL errors (e.g. "vector.com" or "http://..."): normalize user-provided domains to "https://..." yourself; if a URL was invented and never provided by the user, remove it (and if a showcase item has no real user URL, move those works to a "services" widget instead).\n- Hero CTA URL errors from "badge=...": remove the "badge=" prefix (or drop the badge if the user never asked for one).\n- Schedule time errors: convert natural times (e.g. "6pm") to strict 24h HH:MM ("18:00").\n- Range/length/cap errors (amounts, goal, RSVP cap, poll options, tags, 512 B/widget, 4096 B total): clamp or condense cleanly while keeping the user's meaning.\n- Every widget MUST be its own line starting with "widget: <kind> | <cfg>" (or "widget: feed").\nReturn ONLY the corrected raw JSON object with zero validation errors.`,
        },
      ], upstreamBudget);
      content = repair.content;
      modelUsed = repair.modelUsed;
      const repairedJson = extractJsonObject(repair.content);
      if (repairedJson?.croftfile) {
        const rechecked = buildAndValidate(repairedJson);
        if (
          rechecked.page.slots.length > checked.page.slots.length ||
          rechecked.errors.length <= checked.errors.length
        ) {
          parsedJson = repairedJson;
          checked = rechecked;
        }
      }
    }

    // HARD GUARD: Never sync a 0-widget blank page to Live Preview — surface Approval Card instead!
    if (checked.page.slots.length === 0) {
      trace.push({
        id: "blocked-blank",
        type: "trace",
        kind: "run",
        label: "Blocked blank page output",
        detail: "0 valid widgets parsed — requesting user confirmation",
      });
      return NextResponse.json(
        {
          mode: "confirm",
          reply:
            "I couldn't assemble complete widgets from that prompt alone, so I paused instead of syncing a blank page. Confirm the page type and widgets below.",
          approval: buildFallbackClarificationCard(latestUserPrompt),
          followups: [],
          trace,
          durationSec: Math.max(0.2, (Date.now() - startedAt) / 1000),
          model: modelUsed,
        },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
    }

    const finalCroftfile = compileCroftfile(checked.page);
    const finalBytes = new TextEncoder().encode(finalCroftfile).length;

    trace.push({
      id: "draft-croftfile",
      type: "trace",
      kind: "write",
      label: "Draft Croftfile",
      detail: `${checked.page.type} · ${checked.page.slots.length} widgets (${finalBytes} B)`,
    });

    trace.push({
      id: "validate-croftfile",
      type: "trace",
      kind: "run",
      label: initialErrCount > 0 ? "Validate & auto-repair Croftfile" : "Validate on-chain rules",
      detail:
        checked.errors.length === 0
          ? initialErrCount > 0
            ? `Auto-repaired ${initialErrCount} issue${initialErrCount === 1 ? "" : "s"} · Passed croftkit/v0`
            : "Passed croftkit/v0 schema & completeness checks"
          : `${checked.errors.length} validation warning${checked.errors.length === 1 ? "" : "s"} remaining`,
    });

    if (inferredMode === "confirm") {
      const rawApproval = parsedJson.approval || {};
      const details = Array.isArray(rawApproval.details)
        ? rawApproval.details
            .filter(
              (d): d is { label: string; value: string } =>
                Boolean(d?.label && d?.value)
            )
            .slice(0, 5)
        : [
            { label: "Page type", value: checked.page.type },
            { label: "Slug", value: `:${checked.page.slug}` },
            { label: "Widgets", value: `${checked.page.slots.length} widgets` },
            { label: "Croftfile size", value: `${finalBytes} / 4096 B` },
          ];

      trace.push({
        id: "pause-review",
        type: "trace",
        kind: "message",
        label: "Awaiting approval to apply",
        detail: `:${checked.page.slug}`,
      });

      const approvalPayload: SerializedApprovalRequest = {
        kind: "review",
        title: rawApproval.title?.trim() || `Apply "${checked.page.title}" to Live Preview?`,
        description:
          rawApproval.description?.trim() ||
          "Review the proposed update before replacing your current Studio draft.",
        approveLabel: rawApproval.approveLabel?.trim() || "Approve & Apply",
        details,
        proposedPage: checked.page,
        proposedCroftfile: finalCroftfile,
      };

      return NextResponse.json(
        {
          mode: "confirm",
          reply:
            parsedJson.reply?.trim() ||
            `I prepared "${checked.page.title}" (${checked.page.slots.length} widgets). Approve below to apply it to Live Preview.`,
          approval: approvalPayload,
          warnings: checked.errors,
          followups: [],
          trace,
          durationSec: Math.max(0.2, (Date.now() - startedAt) / 1000),
          model: modelUsed,
        },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
    }

    trace.push({
      id: "sync-preview",
      type: "trace",
      kind: "message",
      label: "Synced to Live Preview",
      detail: `:${checked.page.slug} · ${modelUsed}`,
    });

    return NextResponse.json(
      {
        mode: "apply",
        reply:
          parsedJson.reply?.trim() ||
          `Built "${checked.page.title}" with ${checked.page.slots.length} widgets.`,
        slug: checked.page.slug,
        croftfile: finalCroftfile,
        page: checked.page,
        followups,
        warnings: checked.errors,
        trace,
        durationSec: Math.max(0.2, (Date.now() - startedAt) / 1000),
        model: modelUsed,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[generate-croftfile] Upstream error:", err);
    return NextResponse.json(
      {
        error:
          "The AI builder is temporarily unavailable or busy. Please try again in a moment.",
      },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
