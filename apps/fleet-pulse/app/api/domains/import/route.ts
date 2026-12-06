import { requireAdmin } from "@/lib/auth";
import { parseDomainsCsv } from "@/lib/csv";
import { importDomains } from "@/lib/db";
import { json } from "@/lib/http";

export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (admin instanceof Response) return admin;

  const contentType = request.headers.get("content-type") ?? "";
  let csvText = "";

  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return json({ error: "file_required" }, { status: 400 });
    }
    csvText = await file.text();
  } else {
    const body = (await request.json()) as { csv?: string };
    if (!body.csv?.trim()) {
      return json({ error: "csv_required" }, { status: 400 });
    }
    csvText = body.csv;
  }

  const rows = parseDomainsCsv(csvText);
  if (rows.length === 0) {
    return json({ error: "no_rows", hint: "CSV must include a domain column header." }, { status: 400 });
  }

  const result = await importDomains(rows);
  return json({ ...result, received: rows.length });
}