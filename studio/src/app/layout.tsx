import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "./globals.css";

const SITE_URL = "https://croft.incepture.dev";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Croft Studio — Visual & AI On-Chain Page Builder for Gno.land",
  description:
    "Design on-chain communities, events, projects, campaigns, and portfolios visually or with AI prompts, preview live in gnoweb style, and publish in 1 Adena signature.",
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: "/croft-icon.svg",
  },
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "Croft Studio",
    title: "Croft Studio — Visual & AI On-Chain Page Builder for Gno.land",
    description:
      "Build composable on-chain pages on Gno.land with drag-and-drop widgets or gnomcp AI agents, and publish in 1 Adena signature.",
  },
  twitter: {
    card: "summary",
    title: "Croft Studio — On-Chain Page Builder for Gno.land",
    description:
      "Build composable on-chain communities, events, projects, campaigns, and portfolios on Gno.land.",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark lg:h-screen lg:overflow-hidden">
      <body className="bg-background font-sans font-[450] text-foreground antialiased selection:bg-emerald-500/40 selection:text-white lg:h-screen lg:overflow-hidden">
        {children}
      </body>
    </html>
  );
}
