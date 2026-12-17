import { NextRequest, NextResponse } from "next/server";
import { createRateLimiter, getClientIp } from "@/lib/requestGuard";
import type { CommunityWidgetMeta } from "@/lib/types";

export const dynamic = "force-dynamic";

const checkRateLimit = createRateLimiter({ perMin: 60, perDay: 2000, maxKeys: 2000 });

const RPC_URLS: Record<string, string> = {
  local: "http://127.0.0.1:26657",
  onyx:
    process.env.NEXT_PUBLIC_ONYX_RPC ||
    "https://rpc.onyx.testnets.gno.land:443",
  mainnet:
    process.env.NEXT_PUBLIC_MAINNET_RPC ||
    "https://rpc.gno.land:443",
};

const REALM_PATH =
  process.env.NEXT_PUBLIC_CROFT_REALM_PATH ||
  "gno.land/r/nym-croft001/croft/v1";

function unescapeGnoQuotedString(raw: string): string {
  const m = raw.match(/^\("([\s\S]*)"\s+string\)\s*$/);
  if (!m) return "";
  try {
    return JSON.parse(`"${m[1]}"`);
  } catch {
    return m[1]
      .replace(/\\n/g, "\n")
      .replace(/\\t/g, "\t")
      .replace(/\\"/g, '"')
      .replace(/\\\\/g, "\\");
  }
}

export async function GET(req: NextRequest) {
  const rl = checkRateLimit(getClientIp(req));
  if (!rl.allowed) {
    return NextResponse.json(
      { widgets: [] as CommunityWidgetMeta[], error: "Rate limit exceeded." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec ?? 60) } }
    );
  }
  const { searchParams } = new URL(req.url);
  const requestedNet = searchParams.get("network");
  const defaultProdNet =
    process.env.NEXT_PUBLIC_DEFAULT_NETWORK === "mainnet" ? "mainnet" : "onyx";
  const network =
    requestedNet === "mainnet"
      ? "mainnet"
      : requestedNet === "onyx"
        ? "onyx"
        : process.env.NODE_ENV === "production"
          ? defaultProdNet
          : "local";

  const rpcUrl = RPC_URLS[network];
  try {
    const payload = `${REALM_PATH}.CommunityCatalog()`;
    const b64Data = Buffer.from(payload, "utf8").toString("base64");
    const res = await fetch(rpcUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: "croft-community-catalog",
        method: "abci_query",
        params: { path: "vm/qeval", data: b64Data },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) {
      return NextResponse.json({ widgets: [] as CommunityWidgetMeta[] });
    }
    const json = await res.json();
    const valB64 = json?.result?.response?.ResponseBase?.Data;
    if (!valB64) {
      return NextResponse.json({ widgets: [] as CommunityWidgetMeta[] });
    }
    const decoded = Buffer.from(valB64, "base64").toString("utf8");
    const text = unescapeGnoQuotedString(decoded);
    const widgets: CommunityWidgetMeta[] = [];

    for (const rawLine of text.split("\n")) {
      const line = rawLine.trim();
      if (!line) continue;
      const parts = line.split("\t");
      if (parts.length < 6) continue;
      const [kind, tier, source, title, layout, description, defaultCfg = "", allowMultipleRaw = "false"] = parts;
      if (!kind || !kind.includes(".")) continue;
      widgets.push({
        kind,
        tier: tier === "verified" ? "verified" : "community",
        source,
        title: title || kind,
        layout:
          layout === "card" || layout === "list" || layout === "stats" || layout === "callout"
            ? layout
            : "realm",
        description: description || "Community widget",
        defaultCfg,
        allowMultiple: allowMultipleRaw.trim().toLowerCase() === "true",
      });
    }

    return NextResponse.json({ widgets }, { headers: { "Cache-Control": "public, s-maxage=15, stale-while-revalidate=30" } });
  } catch {
    return NextResponse.json({ widgets: [] as CommunityWidgetMeta[] });
  }
}
