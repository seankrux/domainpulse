import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { DomainStatus } from '../../types';
import { loadDomains, saveDomains, loadSettings, saveSettings } from '../../utils/storage';

describe('storage', () => {
  const mockDomains = [
    {
      id: 'test-1',
      url: 'google.com',
      status: 'ALIVE',
      statusCode: 200,
      latency: 45,
      addedAt: new Date('2024-01-01').toISOString(),
      history: [],
      tags: []
    }
  ];

  const mockSettings = {
    darkMode: true,
    autoRefresh: true,
    refreshInterval: 300000,
    enableNotifications: false,
    playSound: false,
    webhooks: [],
    maxHistoryRecords: 100,
    customUserAgent: '',
    checkTimeout: 15000
  };

  beforeEach(() => {
    // Mock localStorage with proper this binding
    const store = new Map<string, string>();
    const localStorageMock = {
      getItem: vi.fn((key: string) => store.get(key) || null),
      setItem: vi.fn((key: string, value: string) => { store.set(key, value); }),
      removeItem: vi.fn((key: string) => { store.delete(key); }),
      clear: vi.fn(() => { store.clear(); })
    };
    Object.defineProperty(window, 'localStorage', { value: localStorageMock, writable: true });
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('saveDomains', () => {
    it('should save domains to localStorage', () => {
      saveDomains(mockDomains as any);
      expect(window.localStorage.setItem).toHaveBeenCalledWith(
        'domainpulse_domains',
        expect.any(String)
      );
    });

    it('should handle quota exceeded error', () => {
      const localStorageMock = window.localStorage as any;
      localStorageMock.setItem.mockImplementation(() => {
        throw new Error('QuotaExceededError');
      });

      expect(() => saveDomains(mockDomains as any)).not.toThrow();
    });

    it('should persist incoming domains (not stale storage) on quota fallback', () => {
      const localStorageMock = window.localStorage as any;
      const stale = JSON.stringify([{
        id: 'old',
        url: 'stale.com',
        status: 'ALIVE',
        statusCode: 200,
        latency: 1,
        addedAt: '2024-01-01T00:00:00.000Z',
        history: [{ timestamp: '2024-01-02T00:00:00.000Z', status: 'ALIVE', statusCode: 200, latency: 1 }],
        tags: []
      }]);
      localStorageMock.getItem.mockReturnValue(stale);

      let callCount = 0;
      localStorageMock.setItem.mockImplementation((_key: string, value: string) => {
        callCount += 1;
        if (callCount === 1) {
          const err = new Error('QuotaExceededError');
          err.name = 'QuotaExceededError';
          throw err;
        }
        const parsed = JSON.parse(value);
        expect(parsed).toHaveLength(1);
        expect(parsed[0].url).toBe('google.com');
        expect(parsed[0].history).toEqual([]);
      });

      saveDomains(mockDomains as any);
      expect(localStorageMock.setItem).toHaveBeenCalledTimes(2);
    });
  });

  describe('loadDomains', () => {
    it('should return sample domains when no domains saved', () => {
      const { domains, loadFailed } = loadDomains();
      expect(loadFailed).toBe(false);
      expect(domains.length).toBeGreaterThan(0); // Returns sample domains by default
    });

    it('should load domains from localStorage', () => {
      const storedData = JSON.stringify([{
        id: 'test-1',
        url: 'google.com',
        status: 'ALIVE',
        statusCode: 200,
        latency: 45,
        addedAt: '2024-01-01T00:00:00.000Z',
        history: [],
        tags: []
      }]);
      (window.localStorage.getItem as any).mockReturnValue(storedData);

      const { domains, loadFailed } = loadDomains();
      expect(loadFailed).toBe(false);
      expect(domains.length).toBe(1);
      expect(domains[0]?.url).toBe('google.com');
    });

    it('should signal loadFailed on corrupt JSON without wiping storage', () => {
      (window.localStorage.getItem as any).mockReturnValue('{not valid json');

      const { domains, loadFailed } = loadDomains();
      expect(loadFailed).toBe(true);
      expect(domains).toEqual([]);
      expect(window.localStorage.setItem).not.toHaveBeenCalled();
    });

    it('restores an interrupted check as unknown and keeps its previous history', () => {
      const lastChecked = '2024-01-02T00:00:00.000Z';
      vi.mocked(window.localStorage.getItem).mockReturnValue(JSON.stringify([{
        ...mockDomains[0],
        url: 'pending.example.test',
        status: DomainStatus.Checking,
        lastChecked,
        history: [{
          timestamp: lastChecked,
          status: DomainStatus.Alive,
          statusCode: 200,
          latency: 45
        }]
      }]));

      const { domains, loadFailed } = loadDomains();

      expect(loadFailed).toBe(false);
      expect(domains).toMatchObject([{
        status: DomainStatus.Unknown,
        lastChecked: new Date(lastChecked),
        history: [{ timestamp: new Date(lastChecked), status: DomainStatus.Alive }]
      }]);
      expect(window.localStorage.setItem).not.toHaveBeenCalled();
    });

    it('preserves saved statuses without an in-flight check', () => {
      const statuses = [DomainStatus.Alive, DomainStatus.Down, DomainStatus.Error, DomainStatus.Unknown];
      vi.mocked(window.localStorage.getItem).mockReturnValue(JSON.stringify(
        statuses.map((status, id) => ({ ...mockDomains[0], id: String(id), status }))
      ));

      expect(loadDomains().domains.map(domain => domain.status)).toEqual(statuses);
    });
  });

  describe('saveSettings', () => {
    it('should save settings to localStorage', () => {
      saveSettings(mockSettings as any);
      expect(window.localStorage.setItem).toHaveBeenCalledWith(
        'domainpulse_settings',
        expect.any(String)
      );
    });
  });

  describe('loadSettings', () => {
    it('should return default settings when none saved', () => {
      const settings = loadSettings();
      expect(settings).toBeDefined();
      expect(settings.darkMode).toBe(false);
      expect(settings.autoRefresh).toBe(false); // Default is false
    });

    it('should load settings from localStorage', () => {
      const storedData = JSON.stringify({
        darkMode: true,
        autoRefresh: false,
        refreshInterval: 60000
      });
      (window.localStorage.getItem as any).mockReturnValue(storedData);

      const settings = loadSettings();
      expect(settings.darkMode).toBe(true);
      expect(settings.autoRefresh).toBe(false);
      expect(settings.refreshInterval).toBe(60000);
    });
  });
});
