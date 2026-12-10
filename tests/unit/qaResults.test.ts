import { describe, expect, it, vi } from 'vitest';
import { CallCheckStatus, FormCheckStatus } from '../../types';
import { loadQaResults } from '../../utils/qaResults';

const generatedAt = '2026-12-03T00:00:00.000Z';

const reportFor = (url: string) => ({
  url,
  formStatus: FormCheckStatus.Pass,
  callStatus: CallCheckStatus.NoButtons,
  forms: [],
  calls: [],
});

function respondWith(payload: unknown) {
  vi.mocked(fetch).mockResolvedValueOnce(new Response(JSON.stringify(payload)));
}

describe('loadQaResults', () => {
  it.each([null, {}, { url: 42 }])('keeps reports after an invalid row (%j)', async (invalidRow) => {
    respondWith({
      generatedAt,
      reports: [reportFor('first.example'), invalidRow, reportFor(' HTTPS://WWW.Last.Example/path ')],
    });

    const results = await loadQaResults();

    expect([...results.keys()]).toEqual(['first.example', 'last.example']);
    expect(results.get('last.example')).toEqual({
      formCheck: { status: FormCheckStatus.Pass, lastRun: new Date(generatedAt), results: [] },
      callCheck: { status: CallCheckStatus.NoButtons, lastRun: new Date(generatedAt), results: [] },
    });
  });

  it('skips URLs with empty normalized keys', async () => {
    respondWith({ reports: [reportFor('   '), reportFor('https://'), reportFor('example.com')] });

    expect([...(await loadQaResults()).keys()]).toEqual(['example.com']);
  });

  it.each([null, {}, { reports: 'invalid' }])('returns an empty map without a reports array (%j)', async (snapshot) => {
    respondWith(snapshot);

    expect(await loadQaResults()).toEqual(new Map());
  });

  it('returns an empty map when the snapshot is unavailable', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 404 }));

    expect(await loadQaResults()).toEqual(new Map());
  });
});
