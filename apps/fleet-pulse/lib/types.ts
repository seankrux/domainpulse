export type DomainStatus = "ok" | "watch" | "broken";

export type DomainRow = {
  id: string;
  domain: string;
  client_label: string;
  niche: string;
  vercel_project: string;
  github_repo: string;
  status: DomainStatus;
  assignee: string;
  snooze_until: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
};

export type DomainInput = {
  domain: string;
  client_label?: string;
  niche?: string;
  vercel_project?: string;
  github_repo?: string;
  status?: DomainStatus;
  assignee?: string;
  snooze_until?: string | null;
  notes?: string;
};

export type IntegrationSignals = {
  mode: "live" | "sample";
  watchdog: { status: "up" | "down" | "unknown"; detail: string };
  analytics: { visits7d: number | null; deltaPct: number | null; detail: string };
  backlnk: { openIssues: number | null; lastChecked: string | null; detail: string };
};