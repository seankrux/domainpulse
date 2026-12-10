import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { DomainTable } from '../../components/DomainTable';
import { DomainStatus } from '../../types';

it('keeps copy feedback visible for two seconds after the latest successful copy', async () => {
  vi.useFakeTimers();
  const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  try {
    const domains = ['alpha', 'bravo'].map((id) => ({
      id, url: `${id}.example`, status: DomainStatus.Alive, addedAt: new Date(0), history: [], tags: [],
    }));
    render(<DomainTable
      domains={domains} selectedIds={new Set()} onToggleSelect={vi.fn()} onToggleAll={vi.fn()}
      onRemove={vi.fn()} onUpdate={vi.fn()} onCheck={vi.fn()}
    />);
    const alpha = screen.getByRole('button', { name: 'Copy alpha.example to clipboard' });
    const bravo = screen.getByRole('button', { name: 'Copy bravo.example to clipboard' });

    await act(async () => { fireEvent.click(alpha); });
    act(() => { vi.advanceTimersByTime(1000); });
    await act(async () => { fireEvent.click(bravo); });
    expect(writeText).toHaveBeenNthCalledWith(2, 'bravo.example');
    expect(bravo.querySelector('.lucide-check-check')).toBeInTheDocument();

    act(() => { vi.advanceTimersByTime(1000); });
    expect(Boolean(bravo.querySelector('.lucide-check-check')), 'confirmation after first copy expires').toBe(true);
    act(() => { vi.advanceTimersByTime(1000); });
    expect(bravo.querySelector('.lucide-check-check')).not.toBeInTheDocument();
  } finally {
    if (originalClipboard) Object.defineProperty(navigator, 'clipboard', originalClipboard);
    else Reflect.deleteProperty(navigator, 'clipboard');
    vi.useRealTimers();
  }
});
