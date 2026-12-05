import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Croft Studio — Visual & AI On-Chain Page Builder for Gno.land",
  description:
    "Design on-chain communities, events, projects, campaigns, and portfolios visually or with AI prompts, preview live in gnoweb style, and publish in 1 Adena signature.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`dark ${inter.variable}`}>
      <body className="bg-background font-sans font-[450] text-foreground antialiased selection:bg-emerald-600/40 selection:text-white">
        {children}
      </body>
    </html>
  );
}
