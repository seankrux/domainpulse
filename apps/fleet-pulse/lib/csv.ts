import type { DomainStatus } from "@/lib/types";

const STATUS_SET = new Set<DomainStatus>(["ok", "watch", "broken"]);

export type CsvDomainRow = {
  domain: string;
  client_label?: string;
  niche?: string;
  vercel_project?: string;
  github_repo?: string;
  status?: DomainStatus;
  assignee?: string;
  notes?: string;
};

function parseLine(line: string): string[] {
  const out: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === "," && !inQuotes) {
      out.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  out.push(current.trim());
  return out;
}

export function parseDomainsCsv(text: string): CsvDomainRow[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) return [];

  const header = parseLine(lines[0]).map((h) => h.toLowerCase());
  const domainIdx = header.indexOf("domain");
  if (domainIdx === -1) return [];

  const index = (name: string) => header.indexOf(name);

  const rows: CsvDomainRow[] = [];
  for (const line of lines.slice(1)) {
    const cols = parseLine(line);
    const domain = cols[domainIdx]?.trim();
    if (!domain) continue;
    const statusRaw = index("status") >= 0 ? cols[index("status")]?.toLowerCase() : undefined;
    const status = STATUS_SET.has(statusRaw as DomainStatus) ? (statusRaw as DomainStatus) : undefined;
    rows.push({
      domain,
      client_label: index("client_label") >= 0 ? cols[index("client_label")] : undefined,
      niche: index("niche") >= 0 ? cols[index("niche")] : undefined,
      vercel_project: index("vercel_project") >= 0 ? cols[index("vercel_project")] : undefined,
      github_repo: index("github_repo") >= 0 ? cols[index("github_repo")] : undefined,
      status,
      assignee: index("assignee") >= 0 ? cols[index("assignee")] : undefined,
      notes: index("notes") >= 0 ? cols[index("notes")] : undefined,
    });
  }
  return rows;
}