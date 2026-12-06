import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ViewerBadgeClient } from "@/components/ViewerBadgeClient";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Fleet Pulse",
  description: "Local SEO fleet triage dashboard",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} font-sans min-h-screen`}>
        <DraftToolbar />
        {children}
      </body>
    </html>
  );
}

function DraftToolbar() {
  return (
    <header className="border-b border-zinc-800 bg-[var(--panel)]/80 backdrop-blur sticky top-0 z-20">
      <div className="mx-auto max-w-7xl px-4 py-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-8 w-8 rounded-md bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-mono text-xs">
            FP
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold tracking-tight truncate">Fleet Pulse</p>
            <p className="text-xs text-zinc-500 truncate">Local SEO fleet triage</p>
          </div>
        </div>
        <ViewerBadge />
      </div>
    </header>
  );
}

function ViewerBadge() {
  return (
    <div className="text-xs text-zinc-400 font-mono border border-zinc-800 rounded-md px-2 py-1 max-w-[20rem] truncate">
      <ViewerBadgeClient />
    </div>
  );
}