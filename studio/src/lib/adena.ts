import { NetworkId } from "./types";

export const CROFT_REALM_PATH =
  process.env.NEXT_PUBLIC_CROFT_REALM_PATH ||
  "gno.land/r/nym-croft001/croft/v1";

export const DEFAULT_NETWORK: NetworkId =
  process.env.NEXT_PUBLIC_DEFAULT_NETWORK === "mainnet"
    ? "mainnet"
    : process.env.NEXT_PUBLIC_DEFAULT_NETWORK === "local"
    ? "local"
    : process.env.NEXT_PUBLIC_DEFAULT_NETWORK === "onyx"
    ? "onyx"
    : process.env.NODE_ENV === "production"
    ? "onyx"
    : "local";

export const NETWORKS: Record<
  NetworkId,
  { id: NetworkId; label: string; chainId: string; gnowebBase: string; rpc: string }
> = {
  local: {
    id: "local",
    label: "Local gnodev",
    chainId: "dev",
    gnowebBase: "http://127.0.0.1:8888",
    rpc: "127.0.0.1:26657",
  },
  onyx: {
    id: "onyx",
    label: "Onyx Testnet",
    chainId: "onyx-1",
    gnowebBase:
      process.env.NEXT_PUBLIC_ONYX_GNOWEB ||
      "https://onyx.testnets.gno.land",
    rpc:
      process.env.NEXT_PUBLIC_ONYX_RPC ||
      "https://rpc.onyx.testnets.gno.land:443",
  },
  mainnet: {
    id: "mainnet",
    label: "Gno.land Mainnet",
    chainId: "gnoland-1",
    gnowebBase:
      process.env.NEXT_PUBLIC_MAINNET_GNOWEB ||
      "https://gno.land",
    rpc:
      process.env.NEXT_PUBLIC_MAINNET_RPC ||
      "https://rpc.gno.land:443",
  },
};

interface AdenaAccountResponse {
  status: string;
  data?: { address?: string; chainId?: string };
  message?: string;
}

interface AdenaTxResponse {
  status: string;
  data?: { hash?: string };
  message?: string;
}

interface AdenaProvider {
  AddEstablish: (name: string) => Promise<{ status: string; message?: string }>;
  GetAccount: () => Promise<AdenaAccountResponse>;
  DoContract: (params: {
    messages: Array<{
      type: string;
      value: {
        caller: string;
        send: string;
        pkg_path: string;
        func: string;
        args: string[];
      };
    }>;
    gasFee: number;
    gasWanted: number;
    memo?: string;
  }) => Promise<AdenaTxResponse>;
}

declare global {
  interface Window {
    adena?: AdenaProvider;
  }
}

export function hasAdena(): boolean {
  return typeof window !== "undefined" && Boolean(window.adena);
}

export async function connectAdena(): Promise<{ address: string }> {
  if (!hasAdena() || !window.adena) {
    throw new Error("Adena wallet extension not detected. Install Adena or use the gnokey CLI / gnoweb link fallback.");
  }
  await window.adena.AddEstablish("Croft Studio");
  const acct = await window.adena.GetAccount();
  const addr = acct?.data?.address;
  if (!addr) {
    throw new Error(acct?.message || "Could not read Adena account address.");
  }
  return { address: addr };
}

export async function publishViaAdena(
  callerAddress: string,
  slug: string,
  croftfile: string
): Promise<{ hash: string }> {
  if (!hasAdena() || !window.adena) {
    throw new Error("Adena wallet extension not detected.");
  }
  const res = await window.adena.DoContract({
    messages: [
      {
        type: "/vm.m_call",
        value: {
          caller: callerAddress,
          send: "",
          pkg_path: CROFT_REALM_PATH,
          func: "PublishCroftfile",
          args: [slug, croftfile],
        },
      },
    ],
    gasFee: 1000000,
    gasWanted: 120000000,
    memo: `Publish Croft page: ${slug}`,
  });

  if (res.status !== "success") {
    throw new Error(res.message || "Transaction rejected or failed in Adena.");
  }
  return { hash: res.data?.hash || "submitted" };
}

export function buildGnowebPageURL(
  network: NetworkId,
  address: string,
  slug: string
): string {
  const base = NETWORKS[network].gnowebBase;
  const cleanSlug = slug.trim() || (address && address.length >= 10 ? address.slice(0, 10) : "my-page");
  return `${base}/r/nym-croft001/croft/v1:${cleanSlug}`;
}

export function buildGnowebTxLink(
  network: NetworkId,
  slug: string,
  croftfile: string
): string {
  const base = NETWORKS[network].gnowebBase;
  const params = new URLSearchParams({
    func: "PublishCroftfile",
    slug,
    src: croftfile,
  });
  return `${base}/r/nym-croft001/croft/v1$help&${params.toString()}`;
}

export function buildGnokeyCommand(
  network: NetworkId,
  slug: string,
  croftfile: string
): string {
  const net = NETWORKS[network];
  const escapedSlug = slug.replace(/'/g, "'\\''");
  const escaped = croftfile.replace(/'/g, "'\\''");
  return `gnokey maketx call \\
  -pkgpath "${CROFT_REALM_PATH}" \\
  -func "PublishCroftfile" \\
  -args '${escapedSlug}' \\
  -args '${escaped}' \\
  -gas-fee 1000000ugnot -gas-wanted 120000000 \\
  -chainid ${net.chainId} -remote ${net.rpc} -broadcast <your-key>`;
}

export async function publishCustomWidgetViaAdena(
  callerAddress: string,
  slug: string,
  title: string,
  description: string,
  layout: string,
  templateCfg: string,
  allowMultiple = false
): Promise<{ hash: string }> {
  if (!hasAdena() || !window.adena) {
    throw new Error("Adena wallet extension not detected.");
  }
  const func = allowMultiple ? "PublishCustomWidgetWithOptions" : "PublishCustomWidget";
  const args = allowMultiple
    ? [slug, title, description, layout, templateCfg, "true"]
    : [slug, title, description, layout, templateCfg];
  const res = await window.adena.DoContract({
    messages: [
      {
        type: "/vm.m_call",
        value: {
          caller: callerAddress,
          send: "",
          pkg_path: CROFT_REALM_PATH,
          func,
          args,
        },
      },
    ],
    gasFee: 1000000,
    gasWanted: 120000000,
    memo: `Publish Croft widget: community.${slug}`,
  });

  if (res.status !== "success" && !res.data?.hash) {
    throw new Error(res.message || "Adena transaction was rejected or failed.");
  }
  return { hash: res.data?.hash || "" };
}
