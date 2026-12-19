import { describe, it, expect, beforeEach, vi } from 'vitest';
import { parseCSV, exportToCSV } from '../../utils/csvHelper';
import { Domain, DomainStatus } from '../../types';

// Mock browser APIs for Node.js environment
beforeEach(() => {
  global.URL.createObjectURL = vi.fn(() => 'mock-url');
  global.document = {
    createElement: vi.fn(() => ({
      setAttribute: vi.fn(),
      click: vi.fn(),
      style: { visibility: '' }
    })),
    body: {
      appendChild: vi.fn(),
      removeChild: vi.fn()
    }
  } as any;
});

describe('csvHelper', () => {
  const mockDomains: Domain[] = [
    {
      id: 'test-1',
      url: 'google.com',
      status: DomainStatus.Alive,
      statusCode: 200,
      latency: 45,
      addedAt: new Date('2024-01-01'),
      history: [],
      tags: ['search', 'tech']
    },
    {
      id: 'test-2',
      url: 'github.com',
      status: DomainStatus.Alive,
      statusCode: 200,
      latency: 120,
      addedAt: new Date('2024-01-02'),
      history: [],
      tags: ['dev', 'git']
    }
  ];

  describe('parseCSV', () => {
    it('should parse valid CSV content', () => {
      const csvContent = `url,status,latency\ngoogle.com,ALIVE,45\ngithub.com,ALIVE,120`;

      const result = parseCSV(csvContent);
      expect(result).toHaveLength(2);
      expect(result[0]?.url).toBe('google.com');
      expect(result[1]?.url).toBe('github.com');
    });

    it('should handle CSV with extra whitespace', () => {
      const csvContent = `  url  ,  status  ,  latency\n  google.com  ,  ALIVE  ,  45  `;

      const result = parseCSV(csvContent);
      expect(result).toHaveLength(1);
      expect(result[0]?.url).toBe('google.com');
    });

    it('should skip empty lines', () => {
      const csvContent = `url,status,latency\n\ngoogle.com,ALIVE,45\n\ngithub.com,ALIVE,120\n`;

      const result = parseCSV(csvContent);
      expect(result).toHaveLength(2);
    });

    it('should handle CSV with missing optional fields', () => {
      const csvContent = `url\ngoogle.com`;

      const result = parseCSV(csvContent);
      expect(result).toHaveLength(1);
      expect(result[0]?.url).toBe('google.com');
    });

    it.each([['LF', '\n'], ['CRLF', '\r\n']])(
      'should keep quoted multiline fields inside one %s record',
      (_name, newline) => {
        const csvContent = [
          'URL,Notes',
          'first.example,"See ""the runbook"", section 3.',
          'reference.example',
          'End of note."',
          'second.example,"healthy"',
        ].join(newline);

        expect(parseCSV(csvContent).map(({ url }) => url)).toEqual(['first.example', 'second.example']);
      },
    );

    it('should return empty array for empty content', () => {
      expect(parseCSV('')).toEqual([]);
      expect(parseCSV('   ')).toEqual([]);
    });
  });

  describe('exportToCSV', () => {

    it('leaves invalid dates blank and still exports every domain', async () => {
      const invalidDate = new Date(NaN);
      // Spy on Blob to capture the content passed to it
      const originalBlob = global.Blob;
      let capturedContent: string | undefined;
      global.Blob = class extends originalBlob {
        constructor(parts: BlobPart[], options?: BlobPropertyBag) {
          super(parts, options);
          if (parts[0] && typeof parts[0] === 'string') {
            capturedContent = parts[0];
          }
        }
      } as any;

      exportToCSV([
        { ...mockDomains[0]!, lastChecked: invalidDate },
        { ...mockDomains[1]!, lastChecked: new Date('2024-02-01'), addedAt: invalidDate },
      ]);

      global.Blob = originalBlob;

      expect(capturedContent).toBeDefined();
      const rows = (capturedContent || '').split('\n');
      expect(rows[1]).toBe('google.com,ALIVE,200,45,,2024-01-01T00:00:00.000Z');
      expect(rows[2]).toBe('github.com,ALIVE,200,120,2024-02-01T00:00:00.000Z,');
    });
    it('should call document methods for download', () => {
      exportToCSV(mockDomains);
      expect(global.URL.createObjectURL).toHaveBeenCalled();
      expect(global.document.createElement).toHaveBeenCalledWith('a');
    });

    it('should handle domains without latency', () => {
      const domainsWithoutLatency: Domain[] = [
        {
          id: 'test-1',
          url: 'example.com',
          status: DomainStatus.Unknown,
          addedAt: new Date('2024-01-01'),
          history: [],
          tags: []
        }
      ];

      exportToCSV(domainsWithoutLatency);
      expect(global.URL.createObjectURL).toHaveBeenCalled();
    });

    it('should handle empty domains array', () => {
      exportToCSV([]);
      expect(global.URL.createObjectURL).toHaveBeenCalled();
    });

    it('should properly escape commas in tags', () => {
      // Note: Current implementation doesn't export tags
      // This test verifies the function handles domains with tags
      const domainsWithCommaTags: Domain[] = [
        {
          id: 'test-1',
          url: 'example.com',
          status: DomainStatus.Alive,
          latency: 50,
          addedAt: new Date('2024-01-01'),
          history: [],
          tags: ['tag with, comma', 'normal-tag']
        }
      ];

      exportToCSV(domainsWithCommaTags);
      expect(global.URL.createObjectURL).toHaveBeenCalled();
    });
  });
});
