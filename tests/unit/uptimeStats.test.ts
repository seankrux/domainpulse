import { describe, it, expect } from 'vitest';
import { DomainStatus } from '../../types';
import {
  filterHistoryByWindow,
  computeUptimePercent,
  formatDuration,
  formatMonitoringDuration,
  computeIncidents,
  computeUptimeSummary,
} from '../../utils/uptimeStats';

const makeRecord = (status: DomainStatus, offsetMs: number, base: Date) => ({
  timestamp: new Date(base.getTime() + offsetMs),
  status,
  statusCode: status === DomainStatus.Alive ? 200 : 0,
  latency: 100,
});

describe('uptimeStats', () => {
  const addedAt = new Date('2025-01-01T00:00:00Z');
  const now = new Date('2025-02-01T00:00:00Z');

  const history = [
    makeRecord(DomainStatus.Alive, 0, addedAt),
    makeRecord(DomainStatus.Alive, 60000, addedAt),
    makeRecord(DomainStatus.Down, 120000, addedAt),
    makeRecord(DomainStatus.Down, 180000, addedAt),
    makeRecord(DomainStatus.Alive, 240000, addedAt),
  ];

  it('filters history by since_added window', () => {
    const filtered = filterHistoryByWindow(history, addedAt, 'since_added', now);
    expect(filtered).toHaveLength(5);
  });


  it('excludes future records from bounded uptime windows', () => {
    const lastDay = [
      makeRecord(DomainStatus.Alive, -24 * 60 * 60 * 1000, now),
      makeRecord(DomainStatus.Down, 0, now),
      makeRecord(DomainStatus.Alive, 60_000, now),
    ];
    expect(filterHistoryByWindow(lastDay, addedAt, '24h', now)).toEqual(lastDay.slice(0, 2));
    expect(filterHistoryByWindow(lastDay, addedAt, 'since_added', now)).toEqual(lastDay.slice(0, 2));
    expect(filterHistoryByWindow(lastDay, addedAt, 'all', now)).toBe(lastDay);
  });

  it('computes uptime percent', () => {
    expect(computeUptimePercent(history)).toBe(60);
    expect(computeUptimePercent([])).toBeNull();
  });

  it('formats duration', () => {
    expect(formatDuration(90 * 60 * 1000)).toBe('1h 30m');
    expect(formatDuration(2 * 24 * 60 * 60 * 1000)).toBe('2d 0h');
  });

  it('formats monitoring duration', () => {
    const oneMonthAgo = new Date(now.getTime() - 35 * 24 * 60 * 60 * 1000);
    expect(formatMonitoringDuration(oneMonthAgo, now)).toMatch(/1mo/);
  });

  it('detects incidents', () => {
    const incidents = computeIncidents(history);
    expect(incidents).toHaveLength(1);
    expect(incidents[0]!.status).toBe(DomainStatus.Down);
  });

  it('keeps unknown readings out of an outage streak', () => {
    const base = new Date('2026-11-29T00:00:00Z');
    const now = new Date(base.getTime() + 300_000);
    const history = [
      makeRecord(DomainStatus.Down, 60_000, base),
      makeRecord(DomainStatus.Unknown, 120_000, base),
    ];
    expect(computeUptimeSummary(history, base, 'all', now)).toMatchObject({
      currentStreakStatus: 'unknown',
      currentStreakMs: 0,
    });
    expect(computeUptimeSummary([
      ...history,
      makeRecord(DomainStatus.Error, 180_000, base),
      makeRecord(DomainStatus.Down, 240_000, base),
    ], base, 'all', now)).toMatchObject({
      currentStreakStatus: 'down',
      currentStreakMs: 120_000,
    });
  });

  it('computes uptime summary', () => {
    const summary = computeUptimeSummary(history, addedAt, 'since_added', now);
    expect(summary.uptimePercent).toBe(60);
    expect(summary.totalChecks).toBe(5);
    expect(summary.monitoringDuration).toBeTruthy();
  });

  const hour = 60 * 60 * 1000;
  const lastCheck = makeRecord(DomainStatus.Alive, -hour, now);

  it.each([
    ['24h', 23],
    ['7d', 6 * 24 + 23],
    ['30d', 29 * 24 + 23],
  ] as const)('bounds an uninterrupted streak to the %s window', (window, expectedHours) => {
    const summary = computeUptimeSummary([history[0]!, lastCheck], addedAt, window, now);

    expect(summary.currentStreakStatus).toBe('up');
    expect(summary.currentStreakMs).toBe(expectedHours * hour);
    expect(summary.totalChecks).toBe(1);
  });

  it('starts at the addition date if a domain is newer than the selected window', () => {
    const recentAddedAt = new Date(now.getTime() - 4 * hour);
    const check = makeRecord(DomainStatus.Down, -hour, now);
    const summary = computeUptimeSummary([check], recentAddedAt, '24h', now);

    expect(summary.currentStreakStatus).toBe('down');
    expect(summary.currentStreakMs).toBe(3 * hour);
  });

  it('keeps the prior check as the boundary after a status change inside the window', () => {
    const checks = [makeRecord(DomainStatus.Down, -3 * hour, now), lastCheck];
    const summary = computeUptimeSummary(checks, addedAt, '24h', now);

    expect(summary.currentStreakMs).toBe(2 * hour);
  });

  it.each(['since_added', 'all'] as const)('keeps the full streak for %s', (window) => {
    const summary = computeUptimeSummary([lastCheck], addedAt, window, now);

    expect(summary.currentStreakMs).toBe(lastCheck.timestamp.getTime() - addedAt.getTime());
  });
});
