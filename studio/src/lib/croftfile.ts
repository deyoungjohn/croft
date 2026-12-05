import { ButtonStyle, CardStyle, PageType, StudioPage, Theme, WidgetKind, WidgetSlot } from "./types";

export const MAX_FILE_BYTES = 4096;
export const MAX_TITLE_CHARS = 80;
export const MAX_SLOTS = 12;
export const MAX_SLOT_CFG_BYTES = 512;
export const MAX_TAGS = 5;

const VALID_TYPES = new Set<PageType>(["community", "event", "project", "campaign", "portfolio"]);
const VALID_THEMES = new Set<Theme>(["ember", "oak", "moss"]);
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
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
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
  if (page.avatar.trim()) lines.push(`avatar: ${page.avatar.trim()}`);
  if (page.cover.trim()) lines.push(`cover: ${page.cover.trim()}`);
  if (page.buttons && page.buttons !== "filled") lines.push(`buttons: ${page.buttons}`);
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
    avatar: "",
    cover: "",
    buttons: "filled",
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
      case "avatar":
        page.avatar = val;
        break;
      case "cover":
        page.cover = val;
        break;
      case "buttons":
        if (val === "filled" || val === "outline") page.buttons = val as ButtonStyle;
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
export function validateStudioPage(page: StudioPage): string[] {
  const errs: string[] = [];
  const slug = page.slug.trim();
  if (!slug) {
    errs.push("Slug is required (3–40 chars, lowercase letters, digits, '-', '_').");
  } else if (slug.length < 3 || slug.length > 40 || !/^[a-z0-9_-]+$/.test(slug)) {
    errs.push("Slug must be 3–40 lowercase letters, digits, '-' or '_'.");
  } else if (["start", "build", "catalog", "metrics", "edit", "source", "dir"].includes(slug)) {
    errs.push(`Slug "${slug}" is a reserved route name.`);
  }

  const title = page.title.trim();
  if (!title) {
    errs.push("Title is required.");
  } else if (Array.from(title).length > MAX_TITLE_CHARS) {
    errs.push(`Title exceeds ${MAX_TITLE_CHARS} characters.`);
  }

  if (page.cover.trim() && !page.cover.trim().startsWith("https://")) {
    errs.push("Cover image must be a valid https:// URL.");
  }

  if (page.slots.length > MAX_SLOTS) {
    errs.push(`At most ${MAX_SLOTS} widgets are allowed per page.`);
  }

  const encoder = new TextEncoder();
  page.slots.forEach((slot: WidgetSlot, i: number) => {
    const bytes = encoder.encode(slot.cfg.trim()).length;
    if (bytes > MAX_SLOT_CFG_BYTES) {
      errs.push(`Widget #${i + 1} (${slot.kind}) config exceeds ${MAX_SLOT_CFG_BYTES} bytes (${bytes} B).`);
    }
  });

  const compiled = compileCroftfile(page);
  const totalBytes = encoder.encode(compiled).length;
  if (totalBytes > MAX_FILE_BYTES) {
    errs.push(`Total Croftfile size (${totalBytes} B) exceeds ${MAX_FILE_BYTES} bytes.`);
  }
  return errs;
}
