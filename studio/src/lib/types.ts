export type PageType = "community" | "event" | "project" | "campaign" | "portfolio";
export type Theme = "ember" | "oak" | "moss";
export type ButtonStyle = "filled" | "outline";
export type CardStyle = "cards" | "compact";
export type NetworkId = "local" | "onyx";

export type WidgetKind =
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
  avatar: string; // preset name ("mike".."zara", "default") or custom https:// URL or ""
  cover: string; // optional https:// URL
  buttons: ButtonStyle;
  cards: CardStyle;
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
