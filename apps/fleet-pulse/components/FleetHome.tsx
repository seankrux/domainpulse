"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { StatusPill } from "@/components/StatusPill";
import type { DomainRow, DomainStatus } from "@/lib/types";

type MeResponse = { viewer: { role: string } };

export function FleetHome() {
  const [rows, setRows] = useState<DomainRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<DomainStatus | "all">("all");
  const [niche, setNiche] = useState("");
  const [attentionOnly, setAttentionOnly] = useState(false);
  const [importing, setImporting] = useState(false);

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (status !== "all") params.set("status", status);
    if (niche.trim()) params.set("niche", niche.trim());
    if (attentionOnly) params.set("attention", "1");
    params.set("limit", "300");
    return params.toString();
  }, [q, status, niche, attentionOnly]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [domainsRes, meRes] = await Promise.all([fetch(`/api/domains?${queryString}`), fetch("/api/me")]);
      if (meRes.ok) {
        const me = (await meRes.json()) as MeResponse;
        setIsAdmin(me.viewer.role === "admin");
      }
      if (!domainsRes.ok) {
        setError(domainsRes.status === 401 ? "Sign in required (team app)." : "Failed to load domains");
        setRows([]);
        setTotal(0);
        return;
      }
      const data = (await domainsRes.json()) as { rows: DomainRow[]; total: number };
      setRows(data.rows);
      setTotal(data.total);
    } catch {
      setError("Network error while loading domains");
    } finally {
      setLoading(false);
    }
  }, [queryString]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onImportFile(file: File) {
    if (!isAdmin) return;
    setImporting(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("file", file);
      const res = await fetch("/api/domains/import", { method: "POST", body: form });
      const data = (await res.json()) as { error?: string; created?: number; skipped?: number };
      if (!res.ok) {
        setError(data.error ?? "Import failed");
        return;
      }
      await load();
    } finally {
      setImporting(false);
    }
  }

  async function addQuickDomain() {
    if (!isAdmin) return;
    const domain = window.prompt("Domain (example.com)");
    if (!domain?.trim()) return;
    const res = await fetch("/api/domains", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ domain: domain.trim(), status: "watch" }),
    });
    if (!res.ok) {
      const data = (await res.json()) as { error?: string };
      setError(data.error ?? "Could not add domain");
      return;
    }
    await load();
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 space-y-5">
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Fleet queue</h1>
          <p className="text-sm text-zinc-500 mt-1 max-w-2xl">
            Triage local SEO properties: filter by status, niche, and attention. Integrations show sample signals until
            you bind API secrets in the Apps dashboard.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isAdmin ? (
            <>
              <button
                type="button"
                onClick={() => void addQuickDomain()}
                className="rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm hover:bg-zinc-800"
              >
                Add domain
              </button>
              <label className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200 cursor-pointer hover:bg-emerald-500/15">
                {importing ? "Importing…" : "Import CSV"}
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  disabled={importing}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void onImportFile(file);
                    e.currentTarget.value = "";
                  }}
                />
              </label>
            </>
          ) : (
            <span className="text-xs text-zinc-500 border border-zinc-800 rounded-md px-2 py-1">View-only (member)</span>
          )}
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <FilterField label="Search" value={q} onChange={setQ} placeholder="domain, client, niche…" />
        <div>
          <label className="text-xs text-zinc-500">Status</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as DomainStatus | "all")}
            className="mt-1 w-full rounded-md border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm"
          >
            <option value="all">All</option>
            <option value="watch">Watch</option>
            <option value="broken">Broken</option>
            <option value="ok">OK</option>
          </select>
        </div>
        <FilterField label="Niche" value={niche} onChange={setNiche} placeholder="foundation, solar-ph…" />
        <div className="flex items-end">
          <label className="flex items-center gap-2 text-sm text-zinc-300 border border-zinc-800 rounded-md px-3 py-2 bg-zinc-950 w-full">
            <input
              type="checkbox"
              checked={attentionOnly}
              onChange={(e) => setAttentionOnly(e.target.checked)}
              className="accent-emerald-500"
            />
            Needs attention
          </label>
        </div>
      </section>

      {error ? <p className="text-sm text-red-300 border border-red-500/20 bg-red-500/10 rounded-md px-3 py-2">{error}</p> : null}

      <section className="border border-zinc-800 rounded-xl overflow-hidden bg-[var(--panel)]">
        <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between text-xs text-zinc-500">
          <span>{loading ? "Loading…" : `Showing ${rows.length} of ${total}`}</span>
          <span className="font-mono">CSV headers: domain, client_label, niche, vercel_project, github_repo, status, assignee, notes</span>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="text-left text-zinc-500 bg-zinc-950/60">
              <tr>
                <th className="px-4 py-2 font-medium">Domain</th>
                <th className="px-4 py-2 font-medium">Client</th>
                <th className="px-4 py-2 font-medium">Niche</th>
                <th className="px-4 py-2 font-medium">Status</th>
                <th className="px-4 py-2 font-medium">Assignee</th>
                <th className="px-4 py-2 font-medium">Snooze</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-zinc-800/80 hover:bg-zinc-900/50">
                  <td className="px-4 py-2 font-mono">
                    <Link href={`/domains/${row.id}`} className="hover:underline">
                      {row.domain}
                    </Link>
                  </td>
                  <td className="px-4 py-2 text-zinc-300">{row.client_label || "—"}</td>
                  <td className="px-4 py-2 text-zinc-400">{row.niche || "—"}</td>
                  <td className="px-4 py-2">
                    <StatusPill status={row.status} />
                  </td>
                  <td className="px-4 py-2 text-zinc-400">{row.assignee || "—"}</td>
                  <td className="px-4 py-2 text-zinc-500 font-mono text-xs">
                    {row.snooze_until ? new Date(row.snooze_until).toLocaleDateString() : "—"}
                  </td>
                </tr>
              ))}
              {!loading && rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-zinc-500">
                    No domains match these filters.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

function FilterField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="text-xs text-zinc-500">{label}</label>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="mt-1 w-full rounded-md border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm"
      />
    </div>
  );
}