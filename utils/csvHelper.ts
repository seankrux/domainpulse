import { Domain, DomainStatus } from '../types';
import { validateAndNormalizeUrl } from '../services/domainService';

/**
 * Read complete CSV records, including quoted fields with commas or newlines.
 */
function* parseCSVRows(content: string): Generator<string[]> {
  let fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < content.length; i++) {
    const char = content[i]!;

    if (char === '"' && (inQuotes || !current.trim())) {
      if (inQuotes && content[i + 1] === '"') {
        // Escaped quote
        current += '"';
        i++;
      } else {
        // Toggle quote state
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes && (char === ',' || char === '\n')) {
      fields.push(current.trim());
      current = '';
      if (char === '\n') {
        yield fields;
        fields = [];
      }
    } else {
      current += char;
    }
  }

  fields.push(current.trim());
  yield fields;
}

export const parseCSV = (content: string): Partial<Domain>[] => {
  const domains: Partial<Domain>[] = [];
  let firstValue = true;

  for (const [rawUrl = ''] of parseCSVRows(content)) {
    if (!rawUrl) continue;
    const isHeader = firstValue && /^(domain|url)$/i.test(rawUrl);
    firstValue = false;
    if (isHeader) continue;

    const validation = validateAndNormalizeUrl(rawUrl);
    if (validation.valid && validation.url) {
      domains.push({
        url: validation.url,
        status: DomainStatus.Unknown,
        addedAt: new Date(),
      });
    }
  }

  return domains;
};

export const exportToCSV = (domains: Domain[]) => {
  const headers = ['URL', 'Status', 'Status Code', 'Latency (ms)', 'Last Checked', 'Added At'];
  const rows = domains.map(d => [
    d.url,
    d.status,
    d.statusCode || '',
    d.latency || 0,
    d.lastChecked ? d.lastChecked.toISOString() : '',
    d.addedAt.toISOString()
  ]);

  const csvContent = [
    headers.join(','),
    ...rows.map(row => row.join(','))
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `domain_export_${new Date().toISOString().split('T')[0]}.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
};
