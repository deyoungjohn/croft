import {
  AVATAR_PRESETS,
  AccentColor,
  ButtonStyle,
  CardStyle,
  WidgetEmojis,
  PageType,
  StudioPage,
  Theme,
  WidgetKind,
  WidgetSlot,
  isCommunityWidgetKind,
} from "./types";

export const MAX_FILE_BYTES = 4096;
export const MAX_TITLE_CHARS = 80;
export const MAX_SLOTS = 12;
export const MAX_SLOT_CFG_BYTES = 512;
export const MAX_TAGS = 5;
export const MAX_TAG_CHARS = 24;

const RESERVED_SLUGS = new Set([
  "start",
  "build",
  "catalog",
  "metrics",
  "edit",
  "source",
  "dir",
]);

const VALID_TYPES = new Set<PageType>(["community", "event", "project", "campaign", "portfolio"]);
const VALID_THEMES = new Set<Theme>(["ember", "oak", "moss"]);
const VALID_ACCENTS = new Set<AccentColor>(["green", "blue", "amber", "coral", "purple", "neutral"]);
const VALID_CALLOUT_STYLES = new Set(["info", "tip", "warning"]);
const VALID_KINDS = new Set<WidgetKind>([
  "hero", "bio", "links", "experience", "schedule", "services", "showcase",
  "roadmap", "faq", "callout", "code", "feed", "poll", "rsvp", "guestbook",
  "donate", "tipjar",
]);

let seq = 1;
export function nextSlotId(): string {
  return `slot_${Date.now()}_${seq++}`;
}

export function slugify(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

/**
 * Strict live-typing sanitizer for slugs:
 * - Converts spaces to '-'
 * - Rejects leading '-'
 * - Collapses consecutive '-' so after one space (rendering as '-'),
 *   no additional space or '-' is accepted until another valid character is entered.
 */
export function sanitizeSlugInput(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9_-]/g, "")
    .replace(/^-+/, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 40);
}

/**
 * Strict URL validator: rejects bare "https://" or invalid hostnames.
 * Requires a real https:// domain with valid labels & TLD (or /r/<ns>/... when allowRealmPath=true).
 */
export function validateRealHttpsURL(val: string, allowRealmPath = false): string | undefined {
  const s = val.trim();
  if (!s) return undefined;
  if (allowRealmPath && s.startsWith("/r/")) {
    if (!/^\/r\/[a-z0-9_-]+\/[a-z0-9_/:.-]+$/i.test(s)) {
      return "Enter a valid Gno realm path (e.g. /r/nym-croft001/croft/v1).";
    }
    return undefined;
  }
  if (!s.startsWith("https://")) {
    return allowRealmPath
      ? "Enter a real https:// link or /r/... path."
      : "Enter a real https:// link (e.g. https://gno.land).";
  }
  try {
    const u = new URL(s);
    if (u.protocol !== "https:") return "Link must use https://";
    const host = u.hostname;
    if (!host || !host.includes(".")) {
      return "Enter a valid domain (e.g. https://github.com/you).";
    }
    const labels = host.split(".");
    const tld = labels[labels.length - 1];
    if (
      labels.some((l) => !l || !/^[a-z0-9-]+$/i.test(l) || l.startsWith("-") || l.endsWith("-")) ||
      !/^[a-z]{2,}$/i.test(tld)
    ) {
      return "Enter a valid domain (e.g. https://gno.land).";
    }
    return undefined;
  } catch {
    return "Enter a valid https:// URL (e.g. https://gno.land).";
  }
}


const SINGLE_EMOJI_RE =
  /^(?:\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|\p{Emoji_Modifier})*|\p{Regional_Indicator}{2})$/u;

/**
 * Validates that raw contains strictly ONE Unicode emoji (using Intl.Segmenter grapheme
 * clusters + Extended_Pictographic / Regional_Indicator property escapes) and fits <= 16 bytes.
 */
export function validateSingleEmoji(raw: string): { emoji: string | null; error: string | null } {
  const s = raw.trim();
  if (!s) return { emoji: null, error: null };

  let graphemes: string[];
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const seg = new Intl.Segmenter(undefined, { granularity: "grapheme" });
    graphemes = Array.from(seg.segment(s), (item) => item.segment);
  } else {
    graphemes = Array.from(s);
  }

  if (graphemes.length !== 1) {
    return { emoji: null, error: "Enter exactly one emoji (no text or multiple emojis)." };
  }
  const single = graphemes[0];
  if (!SINGLE_EMOJI_RE.test(single)) {
    return { emoji: null, error: "Only a real emoji is allowed — plain text and numbers are rejected." };
  }
  if (new TextEncoder().encode(single).length > 16) {
    return { emoji: null, error: "Emoji exceeds 16-byte on-chain limit." };
  }
  return { emoji: single, error: null };
}

export function validateStrictTime(val: string): string | undefined {
  const s = val.trim();
  if (!s) return undefined;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) {
    return "Use 24h HH:MM format (e.g. 18:00).";
  }
  return undefined;
}

export function validateDiscoveryTags(raw: string): { tags: string[]; error: string | null } {
  if (!raw.trim()) return { tags: [], error: null };

  const parts = raw
    .split(",")
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  if (parts.length > MAX_TAGS) {
    return {
      tags: parts
        .map((t) => t.toLowerCase().replace(/[^a-z0-9-]/g, ""))
        .filter(Boolean)
        .slice(0, MAX_TAGS),
      error: `Maximum ${MAX_TAGS} tags allowed.`,
    };
  }

  const seen = new Set<string>();
  const valid: string[] = [];
  for (const part of parts) {
    if (/\s/.test(part)) {
      return {
        tags: valid,
        error: `Tag "${part}" cannot contain spaces — separate tags with commas.`,
      };
    }
    const lower = part.toLowerCase();
    if (!/^[a-z0-9-]+$/.test(lower)) {
      return {
        tags: valid,
        error: `Tag "${part}" may only use letters, numbers, and '-'.`,
      };
    }
    if (lower.length > MAX_TAG_CHARS) {
      return {
        tags: valid,
        error: `Tag "${lower}" exceeds ${MAX_TAG_CHARS} characters.`,
      };
    }
    if (seen.has(lower)) {
      return {
        tags: valid,
        error: `Duplicate tag "${lower}".`,
      };
    }
    seen.add(lower);
    valid.push(lower);
  }

  return { tags: valid, error: null };
}

export interface StudioFieldErrors {
  title?: string;
  slug?: string;
  tags?: string;
  cover?: string;
  avatar?: string;
  slots?: string;
  slotErrors: Record<string, string>;
  totalBytes?: string;
}

export function validateStudioFields(page: StudioPage, rawTags?: string): StudioFieldErrors {
  const result: StudioFieldErrors = { slotErrors: {} };

  const title = page.title.trim();
  if (!title) {
    result.title = "Page title is required.";
  } else if (Array.from(title).length > MAX_TITLE_CHARS) {
    result.title = `Title must be ${MAX_TITLE_CHARS} characters or fewer.`;
  }

  const slug = page.slug.trim();
  if (!slug) {
    if (page.type !== "portfolio") {
      result.slug = "URL slug is required (3–40 chars).";
    }
  } else if (slug.length < 3 || slug.length > 40 || !/^[a-z0-9_-]+$/.test(slug)) {
    result.slug = "Use 3–40 lowercase letters, digits, '-' or '_'.";
  } else if (slug.startsWith("-") || slug.endsWith("-")) {
    result.slug = "Slug cannot start or end with '-'.";
  } else if (RESERVED_SLUGS.has(slug)) {
    result.slug = `"${slug}" is a reserved route name.`;
  }

  const tagCheck = validateDiscoveryTags(rawTags !== undefined ? rawTags : page.tags.join(", "));
  if (tagCheck.error) {
    result.tags = tagCheck.error;
  }

  const coverErr = validateRealHttpsURL(page.cover);
  if (coverErr) {
    result.cover = coverErr;
  }

  const avatar = page.avatar.trim();
  if (avatar) {
    const lower = avatar.toLowerCase();
    const isPreset =
      lower === "default" ||
      AVATAR_PRESETS.some((a) => a.id === lower || a.file.replace(".png", "") === lower);
    if (!isPreset) {
      const avUrlErr = validateRealHttpsURL(avatar);
      if (avUrlErr) {
        result.avatar = "Use a preset name or a valid https:// image URL.";
      }
    }
  }

  if (page.slots.length > MAX_SLOTS) {
    result.slots = `At most ${MAX_SLOTS} widgets are allowed per page.`;
  }

  const REPEATABLE_KINDS = new Set<WidgetKind>(["callout", "code"]);
  const seenSingletons = new Set<WidgetKind>();
  const encoder = new TextEncoder();
  page.slots.forEach((slot: WidgetSlot) => {
    if (!REPEATABLE_KINDS.has(slot.kind)) {
      if (seenSingletons.has(slot.kind)) {
        result.slotErrors[slot.id] = `Duplicate "${slot.kind}" widget — this widget can only appear once per page.`;
        return;
      }
      seenSingletons.add(slot.kind);
    }
    const err = validateWidgetSlot(slot, encoder);
    if (err) {
      result.slotErrors[slot.id] = err;
    }
  });

  const compiled = compileCroftfile(page);
  const totalBytes = encoder.encode(compiled).length;
  if (totalBytes > MAX_FILE_BYTES) {
    result.totalBytes = `Croftfile (${totalBytes} B) exceeds ${MAX_FILE_BYTES} B limit.`;
  }

  return result;
}

export function hasFieldErrors(fe: StudioFieldErrors): boolean {
  return Boolean(
    fe.title ||
      fe.slug ||
      fe.tags ||
      fe.cover ||
      fe.avatar ||
      fe.slots ||
      fe.totalBytes ||
      Object.keys(fe.slotErrors).length > 0
  );
}

/**
 * Compiles a StudioPage into a canonical Croftfile matching gno/p/croftkit/v1/croftfile.gno.
 */
function sanitizeWidgetCfgForCompile(kind: WidgetKind, cfg: string): string {
  if (!cfg) return "";
  if (kind === "links" || kind === "showcase") {
    const safeItems = cfg
      .split(";")
      .map((s) => s.trim())
      .filter(Boolean)
      .filter((entry) => {
        const eq = entry.indexOf("=");
        if (eq <= 0) return false;
        const url = entry.slice(eq + 1).trim();
        return !validateRealHttpsURL(url, kind === "showcase");
      });
    return safeItems.join(" ; ");
  }
  if (kind === "hero") {
    const parts = cfg.split("::").map((p) => p.trim());
    if (parts.length >= 3) {
      for (let i = 2; i < parts.length; i++) {
        const eq = parts[i].indexOf("=");
        if (eq > 0) {
          const url = parts[i].slice(eq + 1).trim();
          if (validateRealHttpsURL(url, true)) {
            parts[i] = "";
          }
        }
      }
      return parts.filter((p, idx) => idx < 2 || Boolean(p)).join(" :: ");
    }
  }
  return cfg;
}

export function compileCroftfile(page: StudioPage): string {
  const lines: string[] = [];
  if (page.title.trim()) lines.push(`title: ${page.title.trim()}`);
  if (page.type && page.type !== "portfolio") lines.push(`type: ${page.type}`);
  const cleanTags = page.tags
    .map((t) => t.toLowerCase().trim())
    .filter(Boolean)
    .slice(0, MAX_TAGS);
  if (cleanTags.length > 0) lines.push(`tags: ${cleanTags.join(", ")}`);
  lines.push(`theme: ${page.theme || "ember"}`);
  if (page.icon?.trim()) lines.push(`icon: ${page.icon.trim()}`);
  const avatarTrim = page.avatar.trim();
  if (avatarTrim) {
    const isPreset = /^[a-z0-9_-]{1,24}$/i.test(avatarTrim);
    if (isPreset || !validateRealHttpsURL(avatarTrim, false)) {
      lines.push(`avatar: ${avatarTrim}`);
    }
  }
  const coverTrim = page.cover.trim();
  if (coverTrim && !validateRealHttpsURL(coverTrim, false)) {
    lines.push(`cover: ${coverTrim}`);
  }
  if (page.buttons && page.buttons !== "filled") lines.push(`buttons: ${page.buttons}`);
  if (page.accent && page.accent !== "green") lines.push(`accent: ${page.accent}`);
  const effAccent = page.accent || "green";
  if (page.linkColor && page.linkColor !== effAccent) lines.push(`link-color: ${page.linkColor}`);
  if (page.cards && page.cards !== "cards") lines.push(`cards: ${page.cards}`);
  if (page.emojis === "on") lines.push(`emojis: on`);

  for (const slot of page.slots) {
    const cfg = sanitizeWidgetCfgForCompile(slot.kind, slot.cfg.trim());
    if (cfg) {
      lines.push(`widget: ${slot.kind} | ${cfg}`);
    } else {
      lines.push(`widget: ${slot.kind}`);
    }
  }
  return lines.join("\n") + "\n";
}

/**
 * Parses a Croftfile string back into a StudioPage (preserving slug if supplied).
 */
export function parseCroftfile(src: string, fallbackSlug = "my-page"): StudioPage {
  const page: StudioPage = {
    slug: fallbackSlug,
    title: "",
    type: "portfolio",
    tags: [],
    theme: "ember",
    icon: "",
    avatar: "",
    cover: "",
    buttons: "filled",
    accent: "green",
    cards: "cards",
    emojis: "off",
    slots: [],
  };

  const lines = src.replace(/\r\n/g, "\n").split("\n");
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const colon = line.indexOf(":");
    if (colon <= 0) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const val = line.slice(colon + 1).trim();

    switch (key) {
      case "title":
        page.title = val;
        break;
      case "type": {
        const norm = (val.toLowerCase() === "personal" ? "portfolio" : val.toLowerCase()) as PageType;
        if (VALID_TYPES.has(norm)) page.type = norm;
        break;
      }
      case "tags":
        page.tags = val
          .split(",")
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean)
          .slice(0, MAX_TAGS);
        break;
      case "theme":
        if (VALID_THEMES.has(val as Theme)) page.theme = val as Theme;
        break;
      case "icon":
        page.icon = val;
        break;
      case "avatar":
        page.avatar = val;
        break;
      case "cover":
        page.cover = val;
        break;
      case "buttons":
        if (val === "filled" || val === "outline") page.buttons = val as ButtonStyle;
        break;
      case "accent":
        if (VALID_ACCENTS.has(val as AccentColor)) page.accent = val as AccentColor;
        break;
      case "link-color":
        if (VALID_ACCENTS.has(val as AccentColor)) page.linkColor = val as AccentColor;
        break;
      case "cards":
        if (val === "cards" || val === "compact") page.cards = val as CardStyle;
        break;
      case "emojis":
        if (val.toLowerCase() === "on" || val.toLowerCase() === "off") {
          page.emojis = val.toLowerCase() as WidgetEmojis;
        }
        break;
      case "widget": {
        const pipe = val.indexOf("|");
        const kind = (pipe >= 0 ? val.slice(0, pipe) : val).trim() as WidgetKind;
        const cfg = (pipe >= 0 ? val.slice(pipe + 1) : "").trim();
        if (VALID_KINDS.has(kind) || /^[a-z0-9][a-z0-9_-]{0,31}\.[a-z0-9][a-z0-9_-]{0,31}$/.test(kind)) {
          page.slots.push({ id: nextSlotId(), kind, cfg });
        }
        break;
      }
    }
  }
  return page;
}

/**
 * Validates a StudioPage + compiled Croftfile against croftkit/v0 on-chain limits.
 */
export function validateStudioPage(page: StudioPage, rawTags?: string): string[] {
  const fe = validateStudioFields(page, rawTags);
  const errs: string[] = [];
  if (fe.title) errs.push(fe.title);
  if (fe.slug) errs.push(fe.slug);
  if (fe.tags) errs.push(fe.tags);
  if (fe.cover) errs.push(fe.cover);
  if (fe.avatar) errs.push(fe.avatar);
  if (fe.slots) errs.push(fe.slots);
  Object.values(fe.slotErrors).forEach((e) => errs.push(e));
  if (fe.totalBytes) errs.push(fe.totalBytes);
  return errs;
}

/**
 * Full pre-publish widget validation matching gno/p/croftkit/v1 and stateful widget realms 1-to-1
 * so invalid widget configs are caught inline in Studio BEFORE Adena ever opens.
 */
export function validateWidgetSlot(
  slot: WidgetSlot,
  encoder = new TextEncoder()
): string | undefined {
  const cfg = slot.cfg.trim();
  const bytes = encoder.encode(cfg).length;
  if (bytes > MAX_SLOT_CFG_BYTES) {
    return `Exceeds ${MAX_SLOT_CFG_BYTES} bytes (${bytes} B).`;
  }

  switch (slot.kind) {
    case "feed":
      return undefined;
    case "rsvp": {
      if (!cfg) return undefined;
      for (const raw of cfg.split(";")) {
        const part = raw.trim();
        if (!part) continue;
        if (part.startsWith("cap=")) {
          const n = Number(part.slice(4).trim());
          if (!Number.isInteger(n) || n < 1 || n > 500) {
            return "RSVP capacity must be a whole number between 1 and 500.";
          }
        } else if (part.startsWith("title=")) {
          if (part.slice(6).trim().length > 100) {
            return "RSVP heading must be 100 characters or fewer.";
          }
        } else {
          return "RSVP config accepts optional cap=50 and title=... separated by ';'.";
        }
      }
      return undefined;
    }

    case "bio":
      if (!cfg) return "Bio / Intro text cannot be empty.";
      return undefined;

    case "hero": {
      if (!cfg) return "Hero banner requires a headline.";
      const parts = cfg.split("::").map((p) => p.trim());
      if (!parts[0]) return "Hero banner requires a headline.";
      if (parts.length > 5) return "Hero accepts at most 5 sections.";
      for (let i = 2; i < parts.length; i++) {
        const p = parts[i];
        if (p.startsWith("img=")) {
          const err = validateRealHttpsURL(p.slice(4));
          if (err) return `Hero image: ${err}`;
        } else if (p.includes("=")) {
          const eq = p.indexOf("=");
          const lbl = p.slice(0, eq).trim();
          const url = p.slice(eq + 1).trim();
          if (!lbl) return "Hero CTA label cannot be empty.";
          const err = validateRealHttpsURL(url);
          if (err) return `Hero CTA URL: ${err}`;
        }
      }
      return undefined;
    }

    case "links": {
      if (!cfg) return "Add at least one Link text and https:// URL.";
      const pairs = cfg.split(";").map((s) => s.trim()).filter(Boolean);
      if (pairs.length === 0) return "Add at least one Link text and https:// URL.";
      if (pairs.length > 8) return "Links widget supports at most 8 links.";
      for (const pair of pairs) {
        const eq = pair.indexOf("=");
        if (eq < 0) return "Each link needs both Link text and a valid URL.";
        const lbl = pair.slice(0, eq).trim();
        const url = pair.slice(eq + 1).trim();
        if (!lbl) return "Link text cannot be empty.";
        if (!url) return `Link "${lbl}" needs a valid https:// URL.`;
        const uErr = validateRealHttpsURL(url, true);
        if (uErr) return `Link "${lbl}": ${uErr}`;
      }
      return undefined;
    }

    case "roadmap": {
      if (!cfg) return "Add at least one roadmap milestone.";
      const items = cfg.split(";").map((s) => s.trim()).filter(Boolean);
      if (items.length === 0) return "Add at least one roadmap milestone.";
      if (items.length > 10) return "Roadmap supports at most 10 milestones.";
      for (const it of items) {
        const m = it.match(/^\[(done|active|goal|planned)\]\s*(.*)$/i);
        const label = m ? m[2].trim() : it;
        if (!label) return "Roadmap milestone description cannot be empty.";
      }
      return undefined;
    }

    case "faq":
    case "services": {
      if (!cfg) {
        return slot.kind === "faq"
          ? "Add at least one Question and Answer."
          : "Add at least one item with title and description.";
      }
      const pairs = cfg.split(";").map((s) => s.trim()).filter(Boolean);
      if (pairs.length === 0) return "Add at least one entry.";
      for (const p of pairs) {
        const sep = p.indexOf("::");
        if (sep < 0) return "Each entry needs both fields filled in.";
        const k = p.slice(0, sep).trim();
        const v = p.slice(sep + 2).trim();
        if (!k || !v) {
          return slot.kind === "faq"
            ? "Every FAQ row needs both a Question and an Answer."
            : "Every item needs both a Title and a Description.";
        }
      }
      return undefined;
    }

    case "schedule": {
      if (!cfg) return "Add at least one timed session (HH:MM Title).";
      const [leftRaw = ""] = cfg.split("||");
      const sessions = leftRaw.split(";").map((s) => s.trim()).filter(Boolean);
      if (sessions.length === 0) return "Add at least one timed session.";
      for (const s of sessions) {
        const tm = s.match(/^([0-2]\d:[0-5]\d)\s+(.+)$/);
        if (!tm) return `Session "${s}" must start with strict 24h HH:MM time and a title.`;
        const tErr = validateStrictTime(tm[1]);
        if (tErr) return tErr;
      }
      return undefined;
    }

    case "showcase": {
      if (!cfg) return "Add at least one showcase item (Title=https://url | status | desc).";
      const items = cfg.split(";").map((s) => s.trim()).filter(Boolean);
      if (items.length === 0) return "Add at least one showcase item.";
      for (const it of items) {
        const firstPart = it.split("|")[0].trim();
        const eq = firstPart.indexOf("=");
        if (eq <= 0) return "Each showcase item must start with Title=https://url.";
        const url = firstPart.slice(eq + 1).trim();
        const uErr = validateRealHttpsURL(url, true);
        if (uErr) return `Showcase link: ${uErr}`;
      }
      return undefined;
    }

    case "experience":
      if (!cfg) return "Add at least one experience or award entry.";
      return undefined;

    case "callout": {
      if (!cfg) return "Callout message cannot be empty.";
      const sep = cfg.indexOf("::");
      if (sep >= 0) {
        const style = cfg.slice(0, sep).trim().toLowerCase();
        const msg = cfg.slice(sep + 2).trim();
        if (!VALID_CALLOUT_STYLES.has(style)) {
          return "Callout style must be info, tip, or warning.";
        }
        if (!msg) return "Callout message cannot be empty.";
      }
      return undefined;
    }

    case "code": {
      if (!cfg) return "Code snippet cannot be empty.";
      const sep = cfg.indexOf("::");
      const body = sep >= 0 ? cfg.slice(sep + 2).trim() : cfg;
      if (!body) return "Code snippet cannot be empty.";
      return undefined;
    }

    case "poll": {
      if (!cfg) return undefined; // blank poll is valid on-chain (can be created later)
      const sep = cfg.indexOf("::");
      if (sep < 0) return "Poll needs a question and 2–5 options.";
      const q = cfg.slice(0, sep).trim();
      const opts = cfg.slice(sep + 2).split(";").map((o) => o.trim()).filter(Boolean);
      if (!q) return "Poll question cannot be empty.";
      if (q.length > 140) return "Poll question must be 140 characters or fewer.";
      if (opts.length < 2 || opts.length > 5) return "Poll requires between 2 and 5 options.";
      if (opts.some((o) => o.length > 60)) return "Each poll option must be 60 characters or fewer.";
      return undefined;
    }

    case "guestbook": {
      if (!cfg) return undefined;
      const m = cfg.match(/^max=(\d+)$/);
      if (!m) return "Guestbook max length must be a number between 20 and 280.";
      const n = Number(m[1]);
      if (n < 20 || n > 280) return "Guestbook max length must be between 20 and 280 bytes.";
      return undefined;
    }

    case "donate":
    case "tipjar": {
      if (!cfg) return undefined;
      for (const raw of cfg.split(";")) {
        const p = raw.trim();
        if (!p) continue;
        if (p.startsWith("amounts=")) {
          const list = p.slice(8).split(",").map((x) => x.trim()).filter(Boolean);
          if (list.length === 0 || list.length > 3) return "Enter 1–3 preset GNOT amounts.";
          for (const a of list) {
            const num = Number(a);
            if (Number.isNaN(num) || num < 0.1 || num > 10000) {
              return "Each preset amount must be between 0.1 and 10,000 GNOT.";
            }
          }
        } else if (p.startsWith("goal=")) {
          const num = Number(p.slice(5).trim());
          if (Number.isNaN(num) || num < 0.1 || num > 100000) {
            return "Funding goal must be between 0.1 and 100,000 GNOT.";
          }
        } else if (p.startsWith("label=")) {
          const lbl = p.slice(6).trim();
          if (lbl.length > 60) return "Campaign headline must be 60 characters or fewer.";
        } else if (p.startsWith("beneficiary=")) {
          const addr = p.slice(12).trim();
          if (!/^g1[a-z0-9]{38}$/.test(addr)) {
            return "Payout wallet must be a valid Gno address (g1..., 40 chars).";
          }
        }
      }
      return undefined;
    }
  }
  return undefined;
}

const ALLOWED_CROFTFILE_KEYS = new Set([
  "title",
  "type",
  "tags",
  "theme",
  "icon",
  "avatar",
  "cover",
  "buttons",
  "accent",
  "link-color",
  "cards",
  "emojis",
  "widget",
]);

const COMMUNITY_KIND_RE = /^[a-z0-9][a-z0-9_-]{0,31}\.[a-z0-9][a-z0-9_-]{0,31}$/;

function byteLen(s: string): number {
  return new TextEncoder().encode(s).length;
}

export interface RawCroftfileValidation {
  ok: boolean;
  errors: string[];
  bytes: number;
  page?: StudioPage;
}

/**
 * Strictly validates a raw pasted/edited Croftfile string against on-chain croftkit/v0 rules.
 */
export function validateRawCroftfile(src: string, fallbackSlug = "my-page"): RawCroftfileValidation {
  const normalized = src.replace(/\r\n/g, "\n");
  const bytes = byteLen(normalized);
  const errors: string[] = [];

  if (!normalized.trim()) {
    return { ok: false, errors: ["Croftfile cannot be empty."], bytes };
  }
  if (bytes > MAX_FILE_BYTES) {
    errors.push(`Croftfile exceeds ${MAX_FILE_BYTES} B on-chain limit (${bytes} B).`);
  }

  const seenSingle = new Set<string>();
  let widgetCount = 0;
  const lines = normalized.split("\n");

  for (let i = 0; i < lines.length; i++) {
    const lineNum = i + 1;
    const raw = lines[i];
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;

    if (/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(raw)) {
      errors.push(`Line ${lineNum}: contains non-printable control characters.`);
      continue;
    }

    const colon = line.indexOf(":");
    if (colon <= 0) {
      errors.push(`Line ${lineNum}: expected 'key: value' syntax.`);
      continue;
    }

    const key = line.slice(0, colon).trim().toLowerCase();
    const val = line.slice(colon + 1).trim();

    if (!ALLOWED_CROFTFILE_KEYS.has(key)) {
      errors.push(`Line ${lineNum}: unknown key '${key}'.`);
      continue;
    }
    if (key !== "widget") {
      if (seenSingle.has(key)) {
        errors.push(`Line ${lineNum}: duplicate '${key}' key.`);
        continue;
      }
      seenSingle.add(key);
    }

    switch (key) {
      case "title":
        if (!val) errors.push(`Line ${lineNum}: title cannot be empty.`);
        else if (val.length > MAX_TITLE_CHARS) errors.push(`Line ${lineNum}: title exceeds ${MAX_TITLE_CHARS} characters.`);
        break;
      case "type": {
        const norm = (val.toLowerCase() === "personal" ? "portfolio" : val.toLowerCase()) as PageType;
        if (!VALID_TYPES.has(norm)) {
          errors.push(`Line ${lineNum}: invalid type '${val}' (allowed: community, event, project, campaign, portfolio).`);
        }
        break;
      }
      case "tags": {
        const tags = val.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean);
        if (tags.length > MAX_TAGS) {
          errors.push(`Line ${lineNum}: max ${MAX_TAGS} tags allowed.`);
        }
        for (const t of tags) {
          if (!/^[a-z0-9][a-z0-9-]{0,23}$/.test(t)) {
            errors.push(`Line ${lineNum}: invalid tag '${t}' (lowercase letters, digits, hyphens only).`);
          }
        }
        break;
      }
      case "theme":
        if (!VALID_THEMES.has(val.toLowerCase() as Theme)) {
          errors.push(`Line ${lineNum}: invalid theme '${val}' (allowed: ember, oak, moss).`);
        }
        break;
      case "buttons":
        if (val.toLowerCase() !== "filled" && val.toLowerCase() !== "outline") {
          errors.push(`Line ${lineNum}: invalid buttons '${val}' (allowed: filled, outline).`);
        }
        break;
      case "accent":
      case "link-color":
        if (!VALID_ACCENTS.has(val.toLowerCase() as AccentColor)) {
          errors.push(`Line ${lineNum}: invalid ${key} '${val}' (allowed: green, blue, amber, coral, purple, neutral).`);
        }
        break;
      case "cards":
        if (val.toLowerCase() !== "cards" && val.toLowerCase() !== "compact") {
          errors.push(`Line ${lineNum}: invalid cards '${val}' (allowed: cards, compact).`);
        }
        break;
      case "emojis":
        if (val.toLowerCase() !== "off" && val.toLowerCase() !== "on") {
          errors.push(`Line ${lineNum}: invalid emojis '${val}' (allowed: off, on).`);
        }
        break;
      case "cover": {
        const urlErr = validateRealHttpsURL(val, false);
        if (urlErr) errors.push(`Line ${lineNum}: cover ${urlErr}`);
        break;
      }
      case "avatar": {
        const isPreset = /^[a-z0-9_-]{1,24}$/i.test(val);
        if (!isPreset) {
          const urlErr = validateRealHttpsURL(val, false);
          if (urlErr) errors.push(`Line ${lineNum}: avatar must be a preset name or valid https:// URL.`);
        }
        break;
      }
      case "widget": {
        widgetCount++;
        if (widgetCount > MAX_SLOTS) {
          errors.push(`Line ${lineNum}: too many widgets (max ${MAX_SLOTS}).`);
          break;
        }
        const pipe = val.indexOf("|");
        const kind = (pipe >= 0 ? val.slice(0, pipe) : val).trim();
        const cfg = (pipe >= 0 ? val.slice(pipe + 1) : "").trim();
        if (!kind || (!VALID_KINDS.has(kind as WidgetKind) && !COMMUNITY_KIND_RE.test(kind))) {
          errors.push(`Line ${lineNum}: unknown widget kind '${kind}'.`);
        }
        if (byteLen(cfg) > MAX_SLOT_CFG_BYTES) {
          errors.push(`Line ${lineNum}: widget '${kind}' config exceeds ${MAX_SLOT_CFG_BYTES} B.`);
        }
        if (/<gno-/i.test(cfg)) {
          errors.push(`Line ${lineNum}: raw <gno-*> tags are not allowed inside widget configs.`);
        }
        break;
      }
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors, bytes };
  }
  const page = parseCroftfile(normalized, fallbackSlug);
  return { ok: true, errors: [], bytes, page };
}
