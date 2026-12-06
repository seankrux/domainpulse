"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { StatusPill } from "@/components/StatusPill";
import type { DomainRow, DomainStatus, IntegrationSignals } from "@/lib/types";

export function DomainDetail({ id }: { id: string }) {
  const [row, setRow] = useState<DomainRow | null>(null);
  const [signals, setSignals] = useState<IntegrationSignals | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [domainRes, meRes, signalsRes] = await Promise.all([
        fetch(`/api/domains/${id}`),
        fetch("/api/me"),
        fetch(`/api/domains/${id}/signals`),
      ]);
      if (meRes.ok) {
        const me = (await meRes.json()) as { viewer: { role: string } };
        setIsAdmin(me.viewer.role === "admin");
      }
      if (!domainRes.ok) {
        setError(domainRes.status === 404 ? "Domain not found" : "Failed to load domain");
        return;
      }
      const domainData = (await domainRes.json()) as { row: DomainRow };
      setRow(domainData.row);
      if (signalsRes.ok) {
        const signalData = (await signalsRes.json()) as { signals: IntegrationSignals };
        setSignals(signalData.signals);
      }
    } catch {
      setError("Network error");
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(patch: Partial<DomainRow>) {
    if (!isAdmin || !row) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/domains/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = (await res.json()) as { row?: DomainRow; error?: string };
      if (!res.ok) {
        setError(data.error ?? "Save failed");
        return;
      }
      if (data.row) setRow(data.row);
    } finally {
      setSaving(false);
    }
  }

  if (!row && !error) {
    return <p className="p-8 text-zinc-500">Loading domain…</p>;
  }

  if (error && !row) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-8">
        <p className="text-red-300">{error}</p>
        <Link href="/" className="text-sm inline-block mt-4">
          ← Back to fleet
        </Link>
      </main>
    );
  }

  if (!row) return null;

  return (
    <main className="mx-auto max-w-4xl px-4 py-6 space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Link href="/" className="text-xs text-zinc-500 hover:text-zinc-300">
            ← Fleet queue
          </Link>
          <h1 className="text-2xl font-semibold font-mono mt-2">{row.domain}</h1>
          <div className="mt-2 flex items-center gap-2">
            <StatusPill status={row.status} />
            {row.client_label ? <span className="text-sm text-zinc-400">{row.client_label}</span> : null}
          </div>
        </div>
      </div>

      {error ? <p className="text-sm text-red-300">{error}</p> : null}

      <section className="grid md:grid-cols-2 gap-4">
        <Panel title="Ops">
          {isAdmin ? (
            <DomainForm row={row} saving={saving} onSave={save} />
          ) : (
            <dl className="space-y-2 text-sm">
              <Detail label="Niche" value={row.niche} />
              <Detail label="Assignee" value={row.assignee} />
              <Detail label="Vercel" value={row.vercel_project} />
              <Detail label="GitHub" value={row.github_repo} />
              <Detail label="Notes" value={row.notes} />
            </dl>
          )}
        </Panel>

        <Panel title="Signals">
          {!signals ? (
            <p className="text-sm text-zinc-500">Loading integration signals…</p>
          ) : (
            <div className="space-y-3 text-sm">
              <SignalRow
                label="Watchdog"
                value={signals.watchdog.status.toUpperCase()}
                detail={signals.watchdog.detail}
              />
              <SignalRow
                label="Analytics (7d)"
                value={
                  signals.analytics.visits7d === null
                    ? "—"
                    : `${signals.analytics.visits7d} visits (${signals.analytics.deltaPct ?? 0}% vs prior)`
                }
                detail={signals.analytics.detail}
              />
              <SignalRow
                label="BACKLNK"
                value={signals.backlnk.openIssues === null ? "—" : `${signals.backlnk.openIssues} open issues`}
                detail={signals.backlnk.detail}
              />
              <p className="text-xs text-zinc-500 pt-2 border-t border-zinc-800">
                Mode: <span className="text-zinc-300">{signals.mode}</span>
                {signals.mode === "sample" ? " — bind WATCHDOG_, ANALYTICS_, BACKLNK_ secrets to go live." : null}
              </p>
            </div>
          )}
        </Panel>
      </section>
    </main>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border border-zinc-800 rounded-xl bg-[var(--panel)] p-4">
      <h2 className="text-sm font-medium text-zinc-300 mb-3">{title}</h2>
      {children}
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-zinc-500">{label}</dt>
      <dd className="text-zinc-200">{value || "—"}</dd>
    </div>
  );
}

function SignalRow({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="border border-zinc-800/80 rounded-lg px-3 py-2 bg-zinc-950/40">
      <div className="flex items-center justify-between gap-2">
        <span className="text-zinc-400">{label}</span>
        <span className="font-mono text-zinc-200 text-xs">{value}</span>
      </div>
      <p className="text-xs text-zinc-500 mt-1">{detail}</p>
    </div>
  );
}

function DomainForm({
  row,
  saving,
  onSave,
}: {
  row: DomainRow;
  saving: boolean;
  onSave: (patch: Partial<DomainRow>) => Promise<void>;
}) {
  const [draft, setDraft] = useState(row);

  useEffect(() => {
    setDraft(row);
  }, [row]);

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        void onSave({
          client_label: draft.client_label,
          niche: draft.niche,
          vercel_project: draft.vercel_project,
          github_repo: draft.github_repo,
          status: draft.status,
          assignee: draft.assignee,
          snooze_until: draft.snooze_until,
          notes: draft.notes,
        });
      }}
    >
      <Field label="Status">
        <select
          value={draft.status}
          onChange={(e) => setDraft({ ...draft, status: e.target.value as DomainStatus })}
          className="w-full rounded-md border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm"
        >
          <option value="ok">ok</option>
          <option value="watch">watch</option>
          <option value="broken">broken</option>
        </select>
      </Field>
      <Field label="Assignee">
        <input
          value={draft.assignee}
          onChange={(e) => setDraft({ ...draft, assignee: e.target.value })}
          className="w-full rounded-md border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm"
        />
      </Field>
      <Field label="Niche">
        <input
          value={draft.niche}
          onChange={(e) => setDraft({ ...draft, niche: e.target.value })}
          className="w-full rounded-md border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm"
        />
      </Field>
      <Field label="Client label">
        <input
          value={draft.client_label}
          onChange={(e) => setDraft({ ...draft, client_label: e.target.value })}
          className="w-full rounded-md border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm"
        />
      </Field>
      <Field label="Vercel project">
        <input
          value={draft.vercel_project}
          onChange={(e) => setDraft({ ...draft, vercel_project: e.target.value })}
          className="w-full rounded-md border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm"
        />
      </Field>
      <Field label="GitHub repo">
        <input
          value={draft.github_repo}
          onChange={(e) => setDraft({ ...draft, github_repo: e.target.value })}
          className="w-full rounded-md border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm"
        />
      </Field>
      <Field label="Snooze until">
        <input
          type="date"
          value={draft.snooze_until ? draft.snooze_until.slice(0, 10) : ""}
          onChange={(e) =>
            setDraft({
              ...draft,
              snooze_until: e.target.value ? new Date(`${e.target.value}T23:59:59Z`).toISOString() : null,
            })
          }
          className="w-full rounded-md border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm"
        />
      </Field>
      <Field label="Notes">
        <textarea
          value={draft.notes}
          onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
          rows={4}
          className="w-full rounded-md border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm"
        />
      </Field>
      <button
        type="submit"
        disabled={saving}
        className="rounded-md bg-emerald-500/90 text-black font-medium px-4 py-2 text-sm hover:bg-emerald-400 disabled:opacity-50"
      >
        {saving ? "Saving…" : "Save changes"}
      </button>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs text-zinc-500">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}