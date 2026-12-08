import { expect, test, type Page } from '@playwright/test';
import { DomainStatus } from '../types';

test.use({ serviceWorkers: 'block' });

const groupFilterKey = 'domainpulse_group_filter';
const firstDomain = 'first-group.test';
const secondDomain = 'second-group.test';
const downDomain = 'down-in-second-group.test';

async function openDashboard(page: Page, baseURL: string, savedGroup: string) {
  const origin = new URL(baseURL).origin;
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/api/auth-status') {
      return route.fulfill({ json: { authRequired: false } });
    }
    if (url.pathname.startsWith('/api/')) return route.abort();
    return route.continue();
  });

  await page.addInitScript(({ firstDomain, secondDomain, downDomain, savedGroup, groupFilterKey, alive, down }) => {
    if (sessionStorage.getItem('domainpulse_group_filter_fixture')) return;
    sessionStorage.setItem('domainpulse_group_filter_fixture', 'ready');
    localStorage.setItem('domainpulse_groups', JSON.stringify([
      { id: 'first', name: 'First fixture group', color: '#6366f1' },
      { id: 'second', name: 'Second fixture group', color: '#10b981' },
    ]));
    const domain = (url: string, groupId: string, status: string) => ({
      id: url,
      url,
      groupId,
      status,
      addedAt: '2026-01-01T00:00:00.000Z',
      history: [],
      tags: [],
    });
    localStorage.setItem('domainpulse_domains', JSON.stringify([
      domain(firstDomain, 'first', alive),
      domain(secondDomain, 'second', alive),
      domain(downDomain, 'second', down),
    ]));
    localStorage.setItem(groupFilterKey, savedGroup);
    localStorage.setItem('domainpulse_status_filter', alive);
  }, { firstDomain, secondDomain, downDomain, savedGroup, groupFilterKey, alive: DomainStatus.Alive, down: DomainStatus.Down });

  await page.goto('/');
  await expect(page.getByTestId('group-filter')).toBeVisible();
}

async function deleteFirstGroup(page: Page) {
  await page.getByRole('button', { name: 'Manage groups' }).click();
  const modal = page.getByTestId('group-manager-modal');
  const firstGroup = modal.getByText('First fixture group', { exact: true }).locator('..');
  await firstGroup.getByTitle('Delete group').click();
  await modal.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(modal.getByText('First fixture group', { exact: true })).toHaveCount(0);
  await modal.getByRole('button', { name: 'Close', exact: true }).click();
}

async function expectAliveDomains(page: Page) {
  await expect(page.getByTestId(`domain-link-${firstDomain}`)).toBeVisible();
  await expect(page.getByTestId(`domain-link-${secondDomain}`)).toBeVisible();
  await expect(page.getByTestId(`domain-link-${downDomain}`)).toHaveCount(0);
  await expect(page.getByTestId('status-filter')).toHaveValue(DomainStatus.Alive);
  await expect(page.getByTestId('group-filter')).toHaveValue('ALL');
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), groupFilterKey)).toBe('ALL');
}

test('deleting the selected group resets only the group filter and persists that reset', async ({ page, baseURL }) => {
  await openDashboard(page, baseURL!, 'first');
  await expect(page.getByTestId(`domain-link-${firstDomain}`)).toBeVisible();
  await expect(page.getByTestId(`domain-link-${secondDomain}`)).toHaveCount(0);

  await deleteFirstGroup(page);
  await expectAliveDomains(page);

  await page.reload();
  await expectAliveDomains(page);
});

test('startup repairs a saved group selection that no longer exists', async ({ page, baseURL }) => {
  await openDashboard(page, baseURL!, 'missing');
  await expectAliveDomains(page);
});

test('deleting a different group preserves the saved group and status filters', async ({ page, baseURL }) => {
  await openDashboard(page, baseURL!, 'second');
  await deleteFirstGroup(page);
  await expect(page.getByTestId('group-filter')).toHaveValue('second');
  await expect(page.getByTestId('status-filter')).toHaveValue(DomainStatus.Alive);
  await expect(page.getByTestId(`domain-link-${firstDomain}`)).toHaveCount(0);
  await expect(page.getByTestId(`domain-link-${secondDomain}`)).toBeVisible();
  await expect(page.getByTestId(`domain-link-${downDomain}`)).toHaveCount(0);
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), groupFilterKey)).toBe('second');
});
