import {
  AVATAR_PRESETS,
  AccentColor,
  ButtonStyle,
  CardStyle,
  PageType,
  StudioPage,
  Theme,
  WidgetKind,
  WidgetSlot,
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
      return "Enter a valid Gno realm path (e.g. /r/nym-croft001/croft/v0).";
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

  const encoder = new TextEncoder();
  page.slots.forEach((slot: WidgetSlot) => {
    const cfg = slot.cfg.trim();
    const bytes = encoder.encode(cfg).length;
    if (bytes > MAX_SLOT_CFG_BYTES) {
      result.slotErrors[slot.id] = `Exceeds ${MAX_SLOT_CFG_BYTES} bytes (${bytes} B).`;
      return;
    }

    // On-chain callout validation parity: style must be info, tip, or warning + non-empty message
    if (slot.kind === "callout") {
      if (!cfg) {
        result.slotErrors[slot.id] = "Callout message cannot be empty.";
        return;
      }
      const sep = cfg.indexOf("::");
      if (sep >= 0) {
        const style = cfg.slice(0, sep).trim().toLowerCase();
        const msg = cfg.slice(sep + 2).trim();
        if (!VALID_CALLOUT_STYLES.has(style)) {
          result.slotErrors[slot.id] = "Callout style must be info, tip, or warning.";
          return;
        }
        if (!msg) {
          result.slotErrors[slot.id] = "Callout message cannot be empty.";
          return;
        }
      }
    }

    // On-chain poll validation parity when configured
    if (slot.kind === "poll" && cfg) {
      const sep = cfg.indexOf("::");
      if (sep < 0) {
        result.slotErrors[slot.id] = "Poll needs a question and 2–5 options.";
        return;
      }
      const q = cfg.slice(0, sep).trim();
      const opts = cfg
        .slice(sep + 2)
        .split(";")
        .map((o) => o.trim())
        .filter(Boolean);
      if (!q) {
        result.slotErrors[slot.id] = "Poll question cannot be empty.";
        return;
      }
      if (opts.length < 2 || opts.length > 5) {
        result.slotErrors[slot.id] = "Poll requires between 2 and 5 options.";
        return;
      }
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
 * Compiles a StudioPage into a canonical Croftfile matching gno/p/croftkit/v0/croftfile.gno.
 */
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
  if (page.avatar.trim()) lines.push(`avatar: ${page.avatar.trim()}`);
  if (page.cover.trim()) lines.push(`cover: ${page.cover.trim()}`);
  if (page.buttons && page.buttons !== "filled") lines.push(`buttons: ${page.buttons}`);
  if (page.accent && page.accent !== "blue") lines.push(`accent: ${page.accent}`);
  if (page.cards && page.cards !== "cards") lines.push(`cards: ${page.cards}`);

  for (const slot of page.slots) {
    const cfg = slot.cfg.trim();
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
    accent: "blue",
    cards: "cards",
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
      case "cards":
        if (val === "cards" || val === "compact") page.cards = val as CardStyle;
        break;
      case "widget": {
        const pipe = val.indexOf("|");
        const kind = (pipe >= 0 ? val.slice(0, pipe) : val).trim() as WidgetKind;
        const cfg = (pipe >= 0 ? val.slice(pipe + 1) : "").trim();
        if (VALID_KINDS.has(kind)) {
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
