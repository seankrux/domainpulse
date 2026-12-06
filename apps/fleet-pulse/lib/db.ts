import { Pool, type PoolClient, type QueryResult } from "pg";
import type { DomainRow, DomainStatus } from "@/lib/types";

const MEMORY_SEED: DomainRow[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    domain: "seanguillermo.com",
    client_label: "Brand",
    niche: "personal",
    vercel_project: "seanguillermo.com",
    github_repo: "seankrux/seanguillermo.com",
    status: "ok",
    assignee: "Sean",
    snooze_until: null,
    notes: "Primary brand site",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    domain: "seomothra.com",
    client_label: "Brand",
    niche: "agency",
    vercel_project: "seomothra.com",
    github_repo: "seankrux/seomothra.com",
    status: "ok",
    assignee: "Sean",
    snooze_until: null,
    notes: "Agency hub",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    domain: "solarxphilippines.com",
    client_label: "SolarX",
    niche: "solar-ph",
    vercel_project: "solarxphilippines.com",
    github_repo: "seankrux/solarxphilippines.com",
    status: "watch",
    assignee: "Sean",
    snooze_until: null,
    notes: "PH solar leads",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "00000000-0000-4000-8000-000000000004",
    domain: "dgtechsolutions.online",
    client_label: "DG Tech",
    niche: "services",
    vercel_project: "dgtechsolutions-online",
    github_repo: "seankrux/dgtechsolutions-online",
    status: "watch",
    assignee: "",
    snooze_until: null,
    notes: "",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

let pool: Pool | null = null;
const memoryStore: DomainRow[] = MEMORY_SEED.map((row) => ({ ...row }));

export function usesPostgres(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

function getPool(): Pool {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set");
  }
  if (!pool) {
    const url = process.env.DATABASE_URL;
    pool = new Pool({
      connectionString: url,
      max: 5,
      ssl: url.includes("localhost") || url.includes("127.0.0.1") ? undefined : { rejectUnauthorized: true },
    });
  }
  return pool;
}

export async function withClient<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    return await fn(client);
  } finally {
    client.release();
  }
}

function normalizeDomain(domain: string): string {
  return domain.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
}

function isSnoozed(row: DomainRow, now = new Date()): boolean {
  if (!row.snooze_until) return false;
  return new Date(row.snooze_until) > now;
}

export type ListDomainsParams = {
  q?: string;
  status?: DomainStatus | "all";
  niche?: string;
  attention?: boolean;
  limit?: number;
  offset?: number;
};

export async function listDomains(params: ListDomainsParams): Promise<{ rows: DomainRow[]; total: number }> {
  const limit = Math.min(Math.max(params.limit ?? 100, 1), 500);
  const offset = Math.max(params.offset ?? 0, 0);
  const q = params.q?.trim().toLowerCase() ?? "";
  const status = params.status ?? "all";
  const niche = params.niche?.trim().toLowerCase() ?? "";
  const attention = params.attention ?? false;

  if (!usesPostgres()) {
    let rows = [...memoryStore];
    if (q) {
      rows = rows.filter(
        (r) =>
          r.domain.includes(q) ||
          r.client_label.toLowerCase().includes(q) ||
          r.niche.toLowerCase().includes(q) ||
          r.assignee.toLowerCase().includes(q),
      );
    }
    if (status !== "all") rows = rows.filter((r) => r.status === status);
    if (niche) rows = rows.filter((r) => r.niche.toLowerCase().includes(niche));
    if (attention) {
      rows = rows.filter((r) => !isSnoozed(r) && (r.status === "broken" || r.status === "watch"));
    }
    rows.sort((a, b) => a.domain.localeCompare(b.domain));
    const total = rows.length;
    return { rows: rows.slice(offset, offset + limit), total };
  }

  const conditions: string[] = ["1=1"];
  const values: unknown[] = [];
  let i = 1;

  if (q) {
    conditions.push(
      `(lower(domain) LIKE $${i} OR lower(client_label) LIKE $${i} OR lower(niche) LIKE $${i} OR lower(assignee) LIKE $${i})`,
    );
    values.push(`%${q}%`);
    i++;
  }
  if (status !== "all") {
    conditions.push(`status = $${i}`);
    values.push(status);
    i++;
  }
  if (niche) {
    conditions.push(`lower(niche) LIKE $${i}`);
    values.push(`%${niche}%`);
    i++;
  }
  if (attention) {
    conditions.push(`(status IN ('watch', 'broken') AND (snooze_until IS NULL OR snooze_until <= now()))`);
  }

  const where = conditions.join(" AND ");
  const countResult = await getPool().query<{ count: string }>(
    `SELECT count(*)::text AS count FROM domains WHERE ${where}`,
    values,
  );
  const total = Number(countResult.rows[0]?.count ?? 0);

  values.push(limit, offset);
  const listResult = await getPool().query<DomainRow>(
    `SELECT * FROM domains WHERE ${where} ORDER BY domain ASC LIMIT $${i} OFFSET $${i + 1}`,
    values,
  );
  return { rows: listResult.rows, total };
}

export async function getDomainById(id: string): Promise<DomainRow | null> {
  if (!usesPostgres()) {
    return memoryStore.find((r) => r.id === id) ?? null;
  }
  const result = await getPool().query<DomainRow>("SELECT * FROM domains WHERE id = $1", [id]);
  return result.rows[0] ?? null;
}

export async function createDomain(input: {
  domain: string;
  client_label?: string;
  niche?: string;
  vercel_project?: string;
  github_repo?: string;
  status?: DomainStatus;
  assignee?: string;
  snooze_until?: string | null;
  notes?: string;
}): Promise<DomainRow> {
  const domain = normalizeDomain(input.domain);
  if (!domain) throw new Error("domain_required");

  if (!usesPostgres()) {
    if (memoryStore.some((r) => r.domain === domain)) throw new Error("domain_exists");
    const row: DomainRow = {
      id: crypto.randomUUID(),
      domain,
      client_label: input.client_label ?? "",
      niche: input.niche ?? "",
      vercel_project: input.vercel_project ?? "",
      github_repo: input.github_repo ?? "",
      status: input.status ?? "watch",
      assignee: input.assignee ?? "",
      snooze_until: input.snooze_until ?? null,
      notes: input.notes ?? "",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    memoryStore.push(row);
    return row;
  }

  const result = await getPool().query<DomainRow>(
    `INSERT INTO domains (domain, client_label, niche, vercel_project, github_repo, status, assignee, snooze_until, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [
      domain,
      input.client_label ?? "",
      input.niche ?? "",
      input.vercel_project ?? "",
      input.github_repo ?? "",
      input.status ?? "watch",
      input.assignee ?? "",
      input.snooze_until ?? null,
      input.notes ?? "",
    ],
  );
  return result.rows[0];
}

export async function updateDomain(
  id: string,
  patch: Partial<{
    domain: string;
    client_label: string;
    niche: string;
    vercel_project: string;
    github_repo: string;
    status: DomainStatus;
    assignee: string;
    snooze_until: string | null;
    notes: string;
  }>,
): Promise<DomainRow | null> {
  if (!usesPostgres()) {
    const idx = memoryStore.findIndex((r) => r.id === id);
    if (idx === -1) return null;
    const current = memoryStore[idx];
    const next: DomainRow = {
      ...current,
      ...patch,
      domain: patch.domain ? normalizeDomain(patch.domain) : current.domain,
      updated_at: new Date().toISOString(),
    };
    memoryStore[idx] = next;
    return next;
  }

  const fields: string[] = [];
  const values: unknown[] = [];
  let i = 1;

  const entries: [string, unknown][] = Object.entries(patch).filter(([, v]) => v !== undefined);
  for (const [key, value] of entries) {
    if (key === "domain" && typeof value === "string") {
      fields.push(`domain = $${i}`);
      values.push(normalizeDomain(value));
    } else {
      fields.push(`${key} = $${i}`);
      values.push(value);
    }
    i++;
  }
  if (fields.length === 0) return getDomainById(id);

  fields.push(`updated_at = now()`);
  values.push(id);

  const result = await getPool().query<DomainRow>(
    `UPDATE domains SET ${fields.join(", ")} WHERE id = $${i} RETURNING *`,
    values,
  );
  return result.rows[0] ?? null;
}

export async function deleteDomain(id: string): Promise<boolean> {
  if (!usesPostgres()) {
    const idx = memoryStore.findIndex((r) => r.id === id);
    if (idx === -1) return false;
    memoryStore.splice(idx, 1);
    return true;
  }
  const result: QueryResult = await getPool().query("DELETE FROM domains WHERE id = $1", [id]);
  return (result.rowCount ?? 0) > 0;
}

export async function importDomains(
  rows: Array<{
    domain: string;
    client_label?: string;
    niche?: string;
    vercel_project?: string;
    github_repo?: string;
    status?: DomainStatus;
    assignee?: string;
    notes?: string;
  }>,
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;
  for (const row of rows) {
    try {
      await createDomain(row);
      created++;
    } catch {
      skipped++;
    }
  }
  return { created, skipped };
}