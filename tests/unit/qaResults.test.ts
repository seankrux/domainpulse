import { afterEach, describe, expect, it, vi } from 'vitest';
import { CallCheckStatus, DomainStatus, FormCheckStatus, type Domain } from '../../types';
import { loadQaResults, mergeQaResults } from '../../utils/qaResults';

afterEach(() => vi.unstubAllGlobals());

describe('loadQaResults', () => {
  it('loads valid QA reports after malformed URLs', async () => {
    const generatedAt = '2026-01-02T00:00:00Z';
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({
      generatedAt,
      reports: [
        null,
        { url: 123 },
        {
          url: ' HTTPS://WWW.First.test/path ',
          formStatus: FormCheckStatus.Pass,
          callStatus: CallCheckStatus.Unknown,
          forms: [],
          calls: [],
        },
        { url: ' ' },
        { url: 'second.test', formStatus: 'unrecognized' },
      ],
    })));

    const results = await loadQaResults();
    expect([...results.keys()], 'valid QA reports after malformed rows').toEqual(['first.test', 'second.test']);

    const domain: Domain = {
      id: 'first',
      url: 'https://first.test',
      status: DomainStatus.Unknown,
      addedAt: new Date(generatedAt),
      history: [],
      tags: [],
    };
    const [merged] = mergeQaResults([domain], results);
    expect(merged).toEqual(expect.objectContaining({
      formCheck: { status: FormCheckStatus.Pass, lastRun: new Date(generatedAt), results: [] },
      callCheck: { status: CallCheckStatus.Unknown, lastRun: new Date(generatedAt), results: [] },
    }));
    expect(results.get('second.test')?.formCheck?.status).toBe(FormCheckStatus.Unknown);
  });
});
