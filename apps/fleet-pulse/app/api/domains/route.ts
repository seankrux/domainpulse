import { requireAdmin, requireViewer } from "@/lib/auth";
import { createDomain, listDomains } from "@/lib/db";
import { json } from "@/lib/http";
import type { DomainStatus } from "@/lib/types";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;

  const { searchParams } = new URL(request.url);
  const statusParam = searchParams.get("status") ?? "all";
  const status =
    statusParam === "ok" || statusParam === "watch" || statusParam === "broken" || statusParam === "all"
      ? statusParam
      : "all";

  const result = await listDomains({
    q: searchParams.get("q") ?? undefined,
    status: status as DomainStatus | "all",
    niche: searchParams.get("niche") ?? undefined,
    attention: searchParams.get("attention") === "1",
    limit: Number(searchParams.get("limit") ?? "200"),
    offset: Number(searchParams.get("offset") ?? "0"),
  });

  return json(result);
}

export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (admin instanceof Response) return admin;

  const body = (await request.json()) as {
    domain?: string;
    client_label?: string;
    niche?: string;
    vercel_project?: string;
    github_repo?: string;
    status?: DomainStatus;
    assignee?: string;
    snooze_until?: string | null;
    notes?: string;
  };

  if (!body.domain?.trim()) {
    return json({ error: "domain_required" }, { status: 400 });
  }

  try {
    const row = await createDomain(body as Required<Pick<typeof body, "domain">> & typeof body);
    return json({ row }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "domain_exists") {
      return json({ error: "domain_exists" }, { status: 409 });
    }
    return json({ error: "create_failed" }, { status: 500 });
  }
}