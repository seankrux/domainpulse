import { requireAdmin, requireViewer } from "@/lib/auth";
import { deleteDomain, getDomainById, updateDomain } from "@/lib/db";
import { json } from "@/lib/http";
import type { DomainStatus } from "@/lib/types";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await context.params;
  const row = await getDomainById(id);
  if (!row) return json({ error: "not_found" }, { status: 404 });
  return json({ row });
}

export async function PATCH(request: Request, context: RouteContext) {
  const admin = await requireAdmin(request);
  if (admin instanceof Response) return admin;
  const { id } = await context.params;
  const body = (await request.json()) as Partial<{
    domain: string;
    client_label: string;
    niche: string;
    vercel_project: string;
    github_repo: string;
    status: DomainStatus;
    assignee: string;
    snooze_until: string | null;
    notes: string;
  }>;

  const row = await updateDomain(id, body);
  if (!row) return json({ error: "not_found" }, { status: 404 });
  return json({ row });
}

export async function DELETE(request: Request, context: RouteContext) {
  const admin = await requireAdmin(request);
  if (admin instanceof Response) return admin;
  const { id } = await context.params;
  const ok = await deleteDomain(id);
  if (!ok) return json({ error: "not_found" }, { status: 404 });
  return new Response(null, { status: 204 });
}