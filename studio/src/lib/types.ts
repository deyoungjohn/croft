import { isWidgetElementNonEmpty } from "./widgetElements";

export type PageType = "community" | "event" | "project" | "campaign" | "portfolio";
export type Theme = "ember" | "oak" | "moss";
export type ButtonStyle = "filled" | "outline";
export type CardStyle = "cards" | "compact";
export type WidgetEmojis = "off" | "on";
export type AccentColor = "green" | "blue" | "amber" | "coral" | "purple" | "neutral";

export const THEME_DEFAULT_ACCENT: Record<Theme, AccentColor> = {
  moss: "green",
  ember: "coral",
  oak: "amber",
};

export interface GnowebPalette {
  id: AccentColor;
  label: string;
  gnowebVariant: string;
  hex: string; // Dark-mode primary accent hex from gnoweb 01-settings.css
  lightHex: string;
  bgDark: string;
  borderDark: string;
  textDark: string;
  bgLight: string;
  borderLight: string;
  textLight: string;
}

export const GNOWEB_ACCENT_PALETTES: GnowebPalette[] = [
  {
    id: "green",
    label: "Emerald Green",
    gnowebVariant: "success",
    hex: "#60ab96",
    lightHex: "#226c57",
    bgDark: "#144134",
    borderDark: "#60ab96",
    textDark: "#60ab96",
    bgLight: "#ecfdf5",
    borderLight: "#226c57",
    textLight: "#226c57",
  },
  {
    id: "blue",
    label: "Sky Blue",
    gnowebVariant: "info",
    hex: "#49afeb",
    lightHex: "#0369a1",
    bgDark: "#143448",
    borderDark: "#49afeb",
    textDark: "#49afeb",
    bgLight: "#e0f2fe",
    borderLight: "#0284c7",
    textLight: "#0369a1",
  },
  {
    id: "amber",
    label: "Amber Gold",
    gnowebVariant: "warning",
    hex: "#facc32",
    lightHex: "#92400e",
    bgDark: "#3b2c0a",
    borderDark: "#facc32",
    textDark: "#facc32",
    bgLight: "#fef3c7",
    borderLight: "#b45309",
    textLight: "#92400e",
  },
  {
    id: "coral",
    label: "Coral Red",
    gnowebVariant: "caution",
    hex: "#eb6c49",
    lightHex: "#b91c1c",
    bgDark: "#3d1815",
    borderDark: "#eb6c49",
    textDark: "#eb6c49",
    bgLight: "#fee2e2",
    borderLight: "#dc2626",
    textLight: "#b91c1c",
  },
  {
    id: "purple",
    label: "Violet Purple",
    gnowebVariant: "tip",
    hex: "#7f49eb",
    lightHex: "#6c3ec9",
    bgDark: "#2b1952",
    borderDark: "#7f49eb",
    textDark: "#a892f4",
    bgLight: "#f5f3ff",
    borderLight: "#6c3ec9",
    textLight: "#6c3ec9",
  },
  {
    id: "neutral",
    label: "Neutral Slate",
    gnowebVariant: "default",
    hex: "#7c7c7c",
    lightHex: "#545454",
    bgDark: "#242424",
    borderDark: "#585858",
    textDark: "#e2e2e2",
    bgLight: "#f0f0f0",
    borderLight: "#bdbdbd",
    textLight: "#141414",
  },
];

export function getAccentPalette(accent?: AccentColor): GnowebPalette {
  return GNOWEB_ACCENT_PALETTES.find((p) => p.id === accent) || GNOWEB_ACCENT_PALETTES.find((p) => p.id === "green") || GNOWEB_ACCENT_PALETTES[0];
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").slice(0, 6);
  const n = parseInt(clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean, 16);
  if (Number.isNaN(n)) return [96, 171, 150];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Maps any picked hex color to the closest native gnoweb-supported palette. */
export function mapHexToNearestAccent(hex: string): AccentColor {
  const [r, g, b] = hexToRgb(hex);
  let best = GNOWEB_ACCENT_PALETTES[0].id;
  let bestDist = Infinity;
  for (const p of GNOWEB_ACCENT_PALETTES) {
    const [pr, pg, pb] = hexToRgb(p.hex);
    const d = (r - pr) ** 2 + (g - pg) ** 2 + (b - pb) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = p.id;
    }
  }
  return best;
}
export type NetworkId = "local" | "onyx" | "mainnet";

export type CoreWidgetKind =
  | "hero"
  | "bio"
  | "links"
  | "experience"
  | "schedule"
  | "services"
  | "showcase"
  | "roadmap"
  | "faq"
  | "callout"
  | "code"
  | "feed"
  | "poll"
  | "rsvp"
  | "guestbook"
  | "donate"
  | "tipjar";

export type CommunityWidgetKind = `${string}.${string}`;
export type WidgetKind = CoreWidgetKind | CommunityWidgetKind;

export type CustomWidgetLayout = "card" | "list" | "stats" | "callout";
export type CustomWidgetCalloutTone = "info" | "warning" | "alert";

export interface CommunityWidgetMeta {
  kind: string;
  tier: "community" | "verified";
  source: string;
  title: string;
  layout: CustomWidgetLayout | "realm";
  description: string;
  defaultCfg: string;
  allowMultiple?: boolean;
}

export interface CustomWidgetItem {
  id: string;
  text: string;
}

export interface CustomWidgetDraft {
  slug: string;
  title: string;
  description: string;
  layout: CustomWidgetLayout;
  calloutTone?: CustomWidgetCalloutTone;
  allowMultiple?: boolean;
  headline: string;
  subtitle: string;
  items: CustomWidgetItem[];
  ctaLabel: string;
  ctaUrl: string;
}

export function isCommunityWidgetKind(kind: string): kind is CommunityWidgetKind {
  return /^[a-z0-9][a-z0-9_-]{1,48}\.[a-z0-9][a-z0-9_-]{1,24}$/.test(kind.trim());
}

/**
 * Formats a community widget's display name without any creator address or
 * namespace prefix (e.g. "g1e8tw...8acy.countdown" -> "Countdown").
 */
export function formatCommunityWidgetName(kind: string, title?: string): string {
  const trimmedTitle = (title || "").trim();
  const trimmedKind = kind.trim();
  const titleLooksRaw =
    !trimmedTitle ||
    trimmedTitle === trimmedKind ||
    /^g1[a-z0-9]{10,}\./i.test(trimmedTitle) ||
    /^[a-z0-9][a-z0-9_-]{1,48}\.[a-z0-9][a-z0-9_-]{1,24}$/i.test(trimmedTitle);
  if (!titleLooksRaw) return trimmedTitle;

  const slug = trimmedKind.includes(".")
    ? trimmedKind.slice(trimmedKind.indexOf(".") + 1)
    : trimmedKind;
  return slug
    .replace(/[-_.]+/g, " ")
    .replace(/\w/g, (ch) => ch.toUpperCase());
}

/** Sanitize reserved Croftfile delimiters (:: and ;) inside user text segments. */
export function sanitizeDslSegment(raw: string): string {
  return raw.replace(/::/g, ":").replace(/;/g, ",").replace(/\r?\n/g, " ").trim();
}

export function compileCustomWidgetCfg(draft: CustomWidgetDraft): string {
  const rawHeadline = sanitizeDslSegment(draft.headline.trim() || draft.title.trim());
  const tonePrefix =
    draft.layout === "callout" && draft.calloutTone && draft.calloutTone !== "info"
      ? `[${draft.calloutTone}] `
      : "";
  const headline = rawHeadline ? `${tonePrefix}${rawHeadline}` : "";
  const subtitle = sanitizeDslSegment(draft.subtitle);
  const itemsStr = draft.items
    .filter((i) => isWidgetElementNonEmpty(i.text))
    .map((i) => sanitizeDslSegment(i.text))
    .filter(Boolean)
    .slice(0, 8)
    .join(" ; ");
  const cleanCtaLabel = sanitizeDslSegment(draft.ctaLabel).replace(/=/g, "-");
  const cleanCtaUrl = draft.ctaUrl.trim();
  const isSafeHttps = /^https:\/\/[^\s]+$/i.test(cleanCtaUrl);
  const ctaStr = cleanCtaLabel && isSafeHttps ? `${cleanCtaLabel}=${cleanCtaUrl}` : "";
  const parts = [headline, subtitle, itemsStr, ctaStr];
  while (parts.length > 1 && !parts[parts.length - 1]) {
    parts.pop();
  }
  return parts.join(" :: ");
}

export interface WidgetSlot {
  id: string;
  kind: WidgetKind;
  cfg: string;
}

export interface StudioPage {
  slug: string;
  title: string;
  type: PageType;
  tags: string[];
  theme: Theme;
  icon?: string; // optional bare emoji preceding page title
  avatar: string; // preset name ("mike".."zara", "default") or custom https:// URL or ""
  cover: string; // optional https:// URL
  buttons: ButtonStyle;
  accent?: AccentColor;
  linkColor?: AccentColor; // optional override; defaults to page accent
  cards: CardStyle;
  emojis?: WidgetEmojis;
  slots: WidgetSlot[];
}

export const ASSET_BASE =
  "https://raw.githubusercontent.com/deyoungjohn/croft/main/assets";

/** Local bundled Croft SVG logo (also served as favicon via src/app/icon.svg). */
export const CROFT_ICON_URL = "/croft-icon.svg";

export const AVATAR_PRESETS = [
  { id: "mike", file: "man-1.png", label: "Mike", group: "male" },
  { id: "daniel", file: "man-2.png", label: "Daniel", group: "male" },
  { id: "marcus", file: "man-3.png", label: "Marcus", group: "male" },
  { id: "leo", file: "man-4.png", label: "Leo", group: "male" },
  { id: "david", file: "man-5.png", label: "David", group: "male" },
  { id: "maya", file: "woman-1.png", label: "Maya", group: "female" },
  { id: "jenny", file: "woman-2.png", label: "Jenny", group: "female" },
  { id: "sofia", file: "woman-3.png", label: "Sofia", group: "female" },
  { id: "clara", file: "woman-4.png", label: "Clara", group: "female" },
  { id: "zara", file: "woman-5.png", label: "Zara", group: "female" },
] as const;

export const PAGE_TYPES: { id: PageType; label: string; emoji: string; desc: string }[] = [
  { id: "community", label: "Community", emoji: "🏛️", desc: "DAO, guild, or member group" },
  { id: "event", label: "Event", emoji: "📅", desc: "Meetup, workshop, or demo day" },
  { id: "project", label: "Project", emoji: "🚀", desc: "Protocol, app, or research hub" },
  { id: "campaign", label: "Campaign", emoji: "🎯", desc: "Non-custodial funding goal" },
  { id: "portfolio", label: "Portfolio", emoji: "💼", desc: "Personal homepage & CV" },
];

export const PAGE_TYPE_ICON_URLS: Record<PageType, string> = {
  community: `${ASSET_BASE}/icons/type-community.svg`,
  event: `${ASSET_BASE}/icons/type-event.svg`,
  project: `${ASSET_BASE}/icons/type-project.svg`,
  campaign: `${ASSET_BASE}/icons/type-campaign.svg`,
  portfolio: "",
};

export function resolveAvatarPreviewURL(input: string, pageType: PageType): string {
  const s = input.trim();
  if (s) {
    const lower = s.toLowerCase();
    if (lower === "default") return `${ASSET_BASE}/avatars/default.png`;
    const match = AVATAR_PRESETS.find(
      (a) => a.id === lower || a.file.replace(".png", "") === lower
    );
    if (match) return `${ASSET_BASE}/avatars/${match.file}`;
    if (s.startsWith("https://")) return s;
  }
  return PAGE_TYPE_ICON_URLS[pageType] || "";
}

export const PAGE_ICON_GROUPS: { category: string; emojis: { emoji: string; name: string }[] }[] = [
  {
    category: "Communities & Hubs",
    emojis: [
      { emoji: "🏛️", name: "Guild / DAO" },
      { emoji: "🌐", name: "Global Network" },
      { emoji: "🤝", name: "Collective" },
      { emoji: "🧭", name: "Wayfinder" },
      { emoji: "🏕️", name: "Basecamp" },
      { emoji: "🪐", name: "Ecosystem" },
    ],
  },
  {
    category: "Projects & Tech",
    emojis: [
      { emoji: "🚀", name: "Launch" },
      { emoji: "⚡", name: "Fast / Protocol" },
      { emoji: "🛠️", name: "Tools" },
      { emoji: "💻", name: "Software" },
      { emoji: "🔬", name: "Research" },
      { emoji: "🧩", name: "Modular" },
      { emoji: "📡", name: "Infra / Node" },
    ],
  },
  {
    category: "Events & Live",
    emojis: [
      { emoji: "📅", name: "Calendar" },
      { emoji: "🎟️", name: "Tickets" },
      { emoji: "🎤", name: "Talks" },
      { emoji: "🎉", name: "Celebration" },
      { emoji: "🗓️", name: "Schedule" },
      { emoji: "🏟️", name: "Summit" },
    ],
  },
  {
    category: "Campaigns & Impact",
    emojis: [
      { emoji: "🎯", name: "Goal" },
      { emoji: "🌱", name: "Public Goods" },
      { emoji: "🔥", name: "Sprint" },
      { emoji: "💎", name: "Treasury" },
      { emoji: "🏆", name: "Bounty / Prize" },
      { emoji: "🌟", name: "Grant" },
    ],
  },
  {
    category: "Portfolios & Craft",
    emojis: [
      { emoji: "💼", name: "Portfolio" },
      { emoji: "🎨", name: "Design" },
      { emoji: "✍️", name: "Writing" },
      { emoji: "🧠", name: "Strategy" },
      { emoji: "📸", name: "Visuals" },
      { emoji: "🎵", name: "Audio" },
      { emoji: "📚", name: "Library" },
    ],
  },
];

export const PAGE_ICON_PRESETS = PAGE_ICON_GROUPS.flatMap((g) => g.emojis.map((e) => e.emoji));
