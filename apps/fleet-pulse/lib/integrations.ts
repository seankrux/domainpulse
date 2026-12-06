import type { IntegrationSignals } from "@/lib/types";

function sampleSignals(domain: string): IntegrationSignals {
  const hash = domain.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const openIssues = (hash % 7) + (hash % 3 === 0 ? 3 : 0);
  return {
    mode: "sample",
    watchdog: {
      status: hash % 11 === 0 ? "down" : "up",
      detail: "Sample data — connect WATCHDOG_API_TOKEN to load live status.",
    },
    analytics: {
      visits7d: 40 + (hash % 900),
      deltaPct: (hash % 40) - 15,
      detail: "Sample data — connect ANALYTICS_API_TOKEN for OpenAnalytics.",
    },
    backlnk: {
      openIssues,
      lastChecked: null,
      detail: "Sample data — connect BACKLNK_API_TOKEN for live BACKLNK checks.",
    },
  };
}

async function fetchWatchdog(domain: string): Promise<IntegrationSignals["watchdog"] | null> {
  const token = process.env.WATCHDOG_API_TOKEN;
  const base = process.env.WATCHDOG_API_BASE;
  if (!token || !base) return null;
  try {
    const url = new URL("/v1/sites/status", base);
    url.searchParams.set("domain", domain);
    const res = await fetch(url, {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return { status: "unknown", detail: `Watchdog HTTP ${res.status}` };
    const data = (await res.json()) as { up?: boolean; message?: string };
    return {
      status: data.up ? "up" : "down",
      detail: data.message ?? (data.up ? "Reachable" : "Unreachable"),
    };
  } catch {
    return { status: "unknown", detail: "Watchdog request failed" };
  }
}

async function fetchBacklnk(domain: string): Promise<IntegrationSignals["backlnk"] | null> {
  const token = process.env.BACKLNK_API_TOKEN;
  const base = process.env.BACKLNK_API_BASE;
  if (!token || !base) return null;
  try {
    const url = new URL("/v1/checks/summary", base);
    url.searchParams.set("url", `https://${domain}`);
    const res = await fetch(url, {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) {
      return { openIssues: null, lastChecked: null, detail: `BACKLNK HTTP ${res.status}` };
    }
    const data = (await res.json()) as { open_issues?: number; checked_at?: string };
    return {
      openIssues: data.open_issues ?? null,
      lastChecked: data.checked_at ?? new Date().toISOString(),
      detail: "Live BACKLNK summary",
    };
  } catch {
    return { openIssues: null, lastChecked: null, detail: "BACKLNK request failed" };
  }
}

async function fetchAnalytics(domain: string): Promise<IntegrationSignals["analytics"] | null> {
  const token = process.env.ANALYTICS_API_TOKEN;
  const base = process.env.ANALYTICS_API_BASE;
  const siteId = process.env.ANALYTICS_DEFAULT_SITE_ID;
  if (!token || !base) return null;
  try {
    const url = new URL("/v1/sites/metrics", base);
    url.searchParams.set("domain", domain);
    if (siteId) url.searchParams.set("site_id", siteId);
    const res = await fetch(url, {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      return { visits7d: null, deltaPct: null, detail: `Analytics HTTP ${res.status}` };
    }
    const data = (await res.json()) as { visits_7d?: number; delta_pct?: number };
    return {
      visits7d: data.visits_7d ?? null,
      deltaPct: data.delta_pct ?? null,
      detail: "Live analytics (7d)",
    };
  } catch {
    return { visits7d: null, deltaPct: null, detail: "Analytics request failed" };
  }
}

export async function loadIntegrationSignals(domain: string): Promise<IntegrationSignals> {
  const sample = sampleSignals(domain);
  const [watchdog, analytics, backlnk] = await Promise.all([
    fetchWatchdog(domain),
    fetchAnalytics(domain),
    fetchBacklnk(domain),
  ]);

  const anyLive = Boolean(watchdog || analytics || backlnk);
  return {
    mode: anyLive ? "live" : "sample",
    watchdog: watchdog ?? sample.watchdog,
    analytics: analytics ?? sample.analytics,
    backlnk: backlnk ?? sample.backlnk,
  };
}