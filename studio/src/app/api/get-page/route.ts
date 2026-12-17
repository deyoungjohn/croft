import { NextRequest, NextResponse } from "next/server";
import { createRateLimiter, getClientIp } from "@/lib/requestGuard";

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

const SLUG_RE = /^[a-z0-9_-]{1,40}(?:\/[a-z0-9_-]{1,40})?$/;

function gnoQuote(s: string): string {
  return JSON.stringify(s);
}

function unescapeGnoQuotedString(raw: string): string {
  // qeval returns: ("escaped string content" string)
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
      { found: false, croftfile: "", error: "Rate limit exceeded." },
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
  const slug = (searchParams.get("slug") || "").trim().toLowerCase();

  if (!slug || !SLUG_RE.test(slug)) {
    return NextResponse.json({ found: false, croftfile: "" }, { status: 400 });
  }

  const rpcUrl = RPC_URLS[network];
  try {
    const payload = `${REALM_PATH}.Croftfile(${gnoQuote(slug)})`;
    const b64Data = Buffer.from(payload, "utf8").toString("base64");
    const res = await fetch(rpcUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: "croft-get-page",
        method: "abci_query",
        params: { path: "vm/qeval", data: b64Data },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) return NextResponse.json({ found: false, croftfile: "" });
    const json = await res.json();
    const valB64 = json?.result?.response?.ResponseBase?.Data;
    if (!valB64) return NextResponse.json({ found: false, croftfile: "" });
    const decoded = Buffer.from(valB64, "base64").toString("utf8");
    const croftfile = unescapeGnoQuotedString(decoded);
    if (!croftfile.trim()) {
      return NextResponse.json({ found: false, croftfile: "" });
    }
    return NextResponse.json({ found: true, croftfile }, { headers: { "Cache-Control": "public, s-maxage=5, stale-while-revalidate=15" } });
  } catch {
    return NextResponse.json({ found: false, croftfile: "" });
  }
}
