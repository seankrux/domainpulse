import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pinnedLookup } from '../../api/_utils/ssrfGuard';

describe('pinnedLookup', () => {
  let server: http.Server;
  let port = 0;
  beforeAll(async () => {
    server = http.createServer((_req, res) => res.end('ok'));
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    port = (server.address() as AddressInfo).port;
  });
  afterAll(() => new Promise<void>(resolve => { server.close(() => resolve()); }));

  // autoSelectFamily is what makes Node ask for a list; it is on by default from Node 20.
  it.each([true, false])('connects a hostname to the pinned address (autoSelectFamily %s)', async autoSelectFamily => {
    const status = await new Promise<number | undefined>((resolve, reject) => {
      const options: http.RequestOptions & { autoSelectFamily: boolean } = {
        host: 'pinned.invalid', port, agent: false, autoSelectFamily, lookup: pinnedLookup('127.0.0.1'),
      };
      http.get(options, res => { res.resume(); resolve(res.statusCode); }).on('error', reject);
    });
    expect(status).toBe(200);
  });

  it('answers in the form Node asked for, with the right family', () => {
    const seen: unknown[][] = [];
    const callback = (...args: unknown[]) => { seen.push(args); };
    pinnedLookup('2606:4700::1111')('host.invalid', { all: true }, callback);
    pinnedLookup('1.1.1.1')('host.invalid', {}, callback);
    expect(seen).toEqual([[null, [{ address: '2606:4700::1111', family: 6 }]], [null, '1.1.1.1', 4]]);
  });
});
