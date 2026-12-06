import { requireViewer } from "@/lib/auth";
import { getDomainById } from "@/lib/db";
import { json } from "@/lib/http";
import { loadIntegrationSignals } from "@/lib/integrations";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;

  const { id } = await context.params;
  const row = await getDomainById(id);
  if (!row) return json({ error: "not_found" }, { status: 404 });

  const signals = await loadIntegrationSignals(row.domain);
  return json({ domain: row.domain, signals });
}