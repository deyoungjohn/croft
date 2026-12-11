import { isCommunityWidgetKind, PageType, StudioPage, WidgetKind, WidgetSlot } from "./types";
import { nextSlotId } from "./croftfile";
import pageWidgetsData from "./page-widgets.json";

export interface WidgetMeta {
  kind: WidgetKind;
  label: string;
  category: "Interactive" | "Content" | "Layout";
  desc: string;
  features: string[];
  defaultCfg: string;
  stateful?: boolean;
  singleton?: boolean;
}

type RawWidgetEntry = Omit<WidgetMeta, "kind"> & {
  kind: string;
  actualKind?: string;
};

const RAW_BY_PAGE = pageWidgetsData as Record<PageType, RawWidgetEntry[]>;

export const PAGE_WIDGETS: Record<PageType, WidgetMeta[]> = {
  community: RAW_BY_PAGE.community.map((w) => ({
    ...w,
    kind: (w.actualKind || w.kind) as WidgetKind,
  })),
  event: RAW_BY_PAGE.event.map((w) => ({
    ...w,
    kind: (w.actualKind || w.kind) as WidgetKind,
  })),
  project: RAW_BY_PAGE.project.map((w) => ({
    ...w,
    kind: (w.actualKind || w.kind) as WidgetKind,
  })),
  campaign: RAW_BY_PAGE.campaign.map((w) => ({
    ...w,
    kind: (w.actualKind || w.kind) as WidgetKind,
  })),
  portfolio: RAW_BY_PAGE.portfolio.map((w) => ({
    ...w,
    kind: (w.actualKind || w.kind) as WidgetKind,
  })),
};

const ALL_WIDGETS: WidgetMeta[] = [
  ...PAGE_WIDGETS.portfolio,
  ...PAGE_WIDGETS.project,
  ...PAGE_WIDGETS.event,
  ...PAGE_WIDGETS.community,
  ...PAGE_WIDGETS.campaign,
];

export function getWidgetsForPageType(pageType: PageType): WidgetMeta[] {
  return PAGE_WIDGETS[pageType] || PAGE_WIDGETS.community;
}

export function isSingletonWidget(kind: WidgetKind, pageType?: PageType): boolean {
  return Boolean(getWidgetMeta(kind, pageType).singleton);
}

export function getWidgetMeta(kind: WidgetKind, pageType?: PageType): WidgetMeta {
  if (pageType) {
    const match = (PAGE_WIDGETS[pageType] || []).find((w) => w.kind === kind);
    if (match) return match;
  }
  const core = ALL_WIDGETS.find((w) => w.kind === kind);
  if (core) return core;
  if (isCommunityWidgetKind(kind)) {
    const shortName = kind.includes(".") ? kind.split(".").slice(1).join(".") : kind;
    return {
      kind,
      label: shortName,
      category: "Content",
      desc: `Community widget (${kind})`,
      features: ["Community", "Sandboxed"],
      defaultCfg: "",
      singleton: true,
    };
  }
  return PAGE_WIDGETS.community[0];
}

export function createStarterPage(
  templateId: PageType | "project:creative" | "project:research" | "project:swarm",
  blank = true
): StudioPage {
  if (blank) {
    const pt: PageType = templateId.startsWith("project") ? "project" : (templateId as PageType);
    return {
      slug: "",
      title: "",
      type: pt,
      tags: [],
      theme: pt === "community" ? "moss" : "ember",
      icon: "",
      avatar: "",
      cover: "",
      buttons: "filled",
      accent: "green",
      cards: "cards",
      slots: [],
    };
  }

  switch (templateId) {
    case "community":
      return {
        slug: "builders-guild",
        title: "Builders Guild Hub",
        type: "community",
        tags: ["dao", "guild", "builders"],
        theme: "moss",
        icon: "",
      avatar: "",
        cover: "",
        buttons: "filled",
        accent: "green",
        cards: "cards",
        slots: [
          { id: nextSlotId(), kind: "hero", cfg: "Builders Guild :: Open community coordinating packages, reviews, and discussions on Gno.land. :: Docs=https://docs.gno.land :: 🏛️ Member Feed Active" },
          { id: nextSlotId(), kind: "feed", cfg: "" },
          { id: nextSlotId(), kind: "poll", cfg: "Next community call topic? :: Interrealm v2 ; Croft Widgets ; Onyx Deploy" },
          { id: nextSlotId(), kind: "links", cfg: "Docs=https://docs.gno.land ; GitHub=https://github.com/gnolang/gno" },
        ],
      };

    case "event":
      return {
        slug: "luna-lights",
        title: "Luna Lights Fest — On-Chain Event",
        type: "event",
        tags: ["event", "meetup", "gno"],
        theme: "ember",
        icon: "",
      avatar: "",
        cover: "",
        buttons: "filled",
        accent: "green",
        cards: "cards",
        slots: [
          { id: nextSlotId(), kind: "hero", cfg: "Luna Lights Fest :: A compact night of live demos, music, and on-chain community — RSVP & check in with Adena. :: Venue & Map=https://gno.land :: 🎟️ Tickets Open" },
          { id: nextSlotId(), kind: "rsvp", cfg: "" },
          { id: nextSlotId(), kind: "schedule", cfg: "18:00 Doors & Check-In (Main Stage) ; 19:00 Opening Demos & Keynotes (Hall A) ; 21:00 Lightning Talks (Main Stage) || General Admission (Free RSVP) ; Builder Demo Slot (5 min live realm)" },
          { id: nextSlotId(), kind: "faq", cfg: "Do I need GNOT to RSVP? :: Grab free testnet GNOT from the Onyx faucet. ; Can I stay anonymous? :: Yes — use Private RSVP to reserve a seat without displaying your address." },
        ],
      };

    case "campaign":
      return {
        slug: "small-acts",
        title: "Small Acts, Immense Change",
        type: "campaign",
        tags: ["fundraising", "grant", "impact"],
        theme: "ember",
        icon: "",
      avatar: "",
        cover: "",
        buttons: "filled",
        accent: "green",
        cards: "cards",
        slots: [
          { id: nextSlotId(), kind: "tipjar", cfg: "amounts=10,25,50 ; goal=50 ; label=Small Acts, Immense Change." },
          { id: nextSlotId(), kind: "roadmap", cfg: "[done] Community syllabus & outreach ; [goal] 50 GNOT funding sprint ; [planned] Open-source release & impact report" },
          { id: nextSlotId(), kind: "feed", cfg: "" },
        ],
      };

    case "project:creative":
      return {
        slug: "solstice-conservatory",
        title: "Solstice Conservatory — Creative Project",
        type: "project",
        tags: ["design", "creative", "exhibition"],
        theme: "oak",
        icon: "",
      avatar: "",
        cover: "",
        buttons: "filled",
        accent: "green",
        cards: "cards",
        slots: [
          { id: nextSlotId(), kind: "hero", cfg: "Solstice Conservatory :: Identity, wayfinding, and seasonal field monograph for an urban conservatory. :: Exhibition Guide=https://gno.land :: 🎨 Creative Project" },
          { id: nextSlotId(), kind: "services", cfg: "The Problem :: Visitors struggled to navigate six glasshouse biomes without digital clutter. ; The Approach :: Patinated brass wayfinding markers paired with tactile monographs." },
          { id: nextSlotId(), kind: "showcase", cfg: "Brass Biome Markers=https://gno.land | fabrication | Hand-etched directional markers ; Seasonal Monograph=https://docs.gno.land | print | Illustrated botanical pocket guide" },
          { id: nextSlotId(), kind: "roadmap", cfg: "[done] Spatial audit ; [active] Brass fabrication ; [planned] Autumn opening" },
          { id: nextSlotId(), kind: "donate", cfg: "amounts=1,5" },
          { id: nextSlotId(), kind: "feed", cfg: "" },
        ],
      };

    case "project:research":
      return {
        slug: "watershed-atlas",
        title: "Watershed Atlas — Research Project",
        type: "project",
        tags: ["research", "open-data", "ecology"],
        theme: "moss",
        icon: "",
      avatar: "",
        cover: "",
        buttons: "filled",
        accent: "green",
        cards: "cards",
        slots: [
          { id: nextSlotId(), kind: "hero", cfg: "Watershed Atlas :: Community water clarity tracking and open datasets across six urban creeks. :: Open Dataset=https://gno.land :: 🔬 Research Project" },
          { id: nextSlotId(), kind: "services", cfg: "The Method :: Volunteer field sampling paired with quarterly lab verification. ; What Changed :: 18 months of calibrated open data used in 3 local policy briefs." },
          { id: nextSlotId(), kind: "poll", cfg: "Next creek to sample? :: North Fork ; Cedar Basin ; East Marsh" },
          { id: nextSlotId(), kind: "donate", cfg: "amounts=1,5" },
          { id: nextSlotId(), kind: "feed", cfg: "" },
        ],
      };

    case "project:swarm":
      return {
        slug: "gnosh-swarm",
        title: "Gnosh Swarm — Multi-Agent Orchestration",
        type: "project",
        tags: ["agents", "gnosh", "swarm", "gno"],
        theme: "ember",
        icon: "🤖",
        avatar: "",
        cover: "",
        buttons: "filled",
        accent: "green",
        cards: "cards",
        slots: [
          { id: nextSlotId(), kind: "hero", cfg: "Gnosh Swarm :: Multi-agent task orchestration coordinating GnoVM sessions against a shared on-chain plan and live Croft storefront. :: Gnosh AI=https://gnosh.ai :: 🤖 Agent Swarm" },
          { id: nextSlotId(), kind: "services", cfg: "Task Tree in mem :: Agents push and pop task frames in Gno so every todo is claimed and completed once. ; Verifiable Output :: Every swarm run publishes test results and status updates directly on-chain." },
          { id: nextSlotId(), kind: "showcase", cfg: "Coordinator Realm=/r/nym-croft001/croft/v0 | live | Shared on-chain task ledger and public storefront ; Gnosh Harness=https://gnosh.ai | active | Local GnoVM agent harness with call-stack memory" },
          { id: nextSlotId(), kind: "code", cfg: `sh :: gnosh --mcp gnomcp "Claim next open todo, run gno test ./..., and post update to croft"` },
          { id: nextSlotId(), kind: "roadmap", cfg: "[done] Shared Gno task realm & schema ; [active] Parallel Gnosh worker sessions ; [planned] Automated verification & bounty payout" },
          { id: nextSlotId(), kind: "feed", cfg: "" },
          { id: nextSlotId(), kind: "poll", cfg: "Next swarm capability? :: Automated PR Audits ; Testnet Monitor ; Continuous Fuzzing" },
          { id: nextSlotId(), kind: "links", cfg: "Gnosh AI=https://gnosh.ai ; Gno.land=https://gno.land ; gnomcp=https://mcp.gno.dev" },
          { id: nextSlotId(), kind: "donate", cfg: "amounts=1,5" },
        ],
      };

    case "project":
      return {
        slug: "atlas-sync",
        title: "Atlas Sync — Technical Project",
        type: "project",
        tags: ["systems", "local-first", "gno"],
        theme: "ember",
        icon: "",
      avatar: "",
        cover: "",
        buttons: "filled",
        accent: "green",
        cards: "cards",
        slots: [
          { id: nextSlotId(), kind: "hero", cfg: "Atlas Sync :: Local-first state sync engine for offline-ready web and on-chain apps. :: GitHub Repo=https://github.com/gnolang/gno :: ⚙️ Technical Project" },
          { id: nextSlotId(), kind: "services", cfg: "The Problem :: Client apps break or drop edits when networks flake. ; The Architecture :: Deterministic CRDT merge layer with schema-safe adapters." },
          { id: nextSlotId(), kind: "showcase", cfg: "Deterministic Merge=/r/nym-croft001/croft/v0 | core | Pure state reducer ; Schema Adapters=https://docs.gno.land | v0.4 | Typed storage bindings" },
          { id: nextSlotId(), kind: "code", cfg: "go :: engine := sync.New(schema)" },
          { id: nextSlotId(), kind: "roadmap", cfg: "[done] CRDT core & fuzz tests ; [active] Onyx demo ; [planned] v1.0 release" },
          { id: nextSlotId(), kind: "poll", cfg: "Priority adapter? :: React Hooks ; Gno Realm Sync ; CLI Mirror" },
          { id: nextSlotId(), kind: "donate", cfg: "amounts=1,5" },
          { id: nextSlotId(), kind: "feed", cfg: "" },
        ],
      };

    case "portfolio":
    default:
      return {
        slug: "my-portfolio",
        title: "Ada — Product Designer & Gno Builder",
        type: "portfolio",
        tags: ["gno", "design", "builder"],
        theme: "ember",
        avatar: "jenny",
        cover: "",
        buttons: "filled",
        accent: "green",
        cards: "cards",
        slots: [
          { id: nextSlotId(), kind: "hero", cfg: "Hello! I'm Ada :: Product designer & Gno smart-contract builder crafting zero-hosting on-chain web experiences. :: Talk with me=https://github.com/deyoungjohn/croft :: 🟢 Available for work" },
          { id: nextSlotId(), kind: "experience", cfg: "Lead Gno Builder @ Croft (2025 - Present) ; Product Designer @ Studio (2022 - 2025) || Gnome Tavern Finalist (2026) ; 10+ Live Gno Realms" },
          { id: nextSlotId(), kind: "services", cfg: "Gno Realm Architecture :: End-to-end Interrealm v2 realms with zero hosting. ; Product Design :: Clean, scannable on-chain UIs." },
          { id: nextSlotId(), kind: "showcase", cfg: "Croft Platform=/r/nym-croft001/croft/v0 | live | Composable on-chain page platform ; Croft Poll=/r/nym-croft001/poll/v0 | live | 1-address-1-vote signaling" },
          { id: nextSlotId(), kind: "links", cfg: "GitHub=https://github.com/deyoungjohn/croft ; Gno.land=https://gno.land" },
          { id: nextSlotId(), kind: "feed", cfg: "" },
          { id: nextSlotId(), kind: "guestbook", cfg: "max=200" },
          { id: nextSlotId(), kind: "tipjar", cfg: "amounts=1,5" },
        ],
      };
  }
}


/**
 * Conventional reading & conversion order for widgets per page type.
 * Hero and Intro/Bio lead, followed by core page-type interactive/content blocks,
 * and closing with FAQ, Links, or Guestbook.
 */
export const CONVENTIONAL_WIDGET_ORDER: Record<PageType, WidgetKind[]> = {
  community: [
    "hero",
    "bio",
    "callout",
    "feed",
    "poll",
    "roadmap",
    "tipjar",
    "faq",
    "links",
  ],
  event: [
    "hero",
    "bio",
    "callout",
    "rsvp",
    "schedule",
    "feed",
    "poll",
    "faq",
    "links",
    "guestbook",
  ],
  project: [
    "hero",
    "bio",
    "callout",
    "services",
    "showcase",
    "code",
    "roadmap",
    "feed",
    "poll",
    "donate",
    "tipjar",
    "faq",
    "links",
  ],
  campaign: [
    "hero",
    "bio",
    "callout",
    "tipjar",
    "roadmap",
    "feed",
    "poll",
    "faq",
    "links",
    "guestbook",
  ],
  portfolio: [
    "hero",
    "bio",
    "callout",
    "experience",
    "services",
    "showcase",
    "code",
    "links",
    "feed",
    "guestbook",
    "tipjar",
    "faq",
  ],
};

/**
 * Deterministically auto-sorts a page's widgets based on the conventional order
 * for its pageType, preserving relative order among repeatable widgets (callout/code).
 */
export function autoSortWidgets(
  pageType: PageType,
  slots: WidgetSlot[]
): WidgetSlot[] {
  const order = CONVENTIONAL_WIDGET_ORDER[pageType] || CONVENTIONAL_WIDGET_ORDER.community;
  const rankOf = (kind: WidgetKind): number => {
    const idx = order.indexOf(kind);
    return idx >= 0 ? idx : order.length + 1;
  };
  return slots
    .map((slot, index) => ({ slot, index, rank: rankOf(slot.kind) }))
    .sort((a, b) => (a.rank !== b.rank ? a.rank - b.rank : a.index - b.index))
    .map((entry) => entry.slot);
}
