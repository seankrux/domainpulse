import { useCallback, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { GroupManager } from '../../components/GroupManager';

function openFromLauncher() {
  function Fixture() {
    const [open, setOpen] = useState(false);
    const close = useCallback(() => setOpen(false), []);
    return (
      <>
        <button onClick={() => setOpen(true)}>Open groups</button>
        {open && (
          <GroupManager
            groups={[]}
            onAddGroup={vi.fn()}
            onUpdateGroup={vi.fn()}
            onRemoveGroup={vi.fn()}
            onClose={close}
          />
        )}
      </>
    );
  }

  render(<Fixture />);
  const launcher = screen.getByRole('button', { name: 'Open groups' });
  launcher.focus();
  fireEvent.click(launcher);
  return launcher;
}

describe('GroupManager keyboard navigation', () => {
  it('opens as a named modal with focus on its close button', () => {
    openFromLauncher();
    expect(screen.getByRole('dialog', { name: 'Manage Groups' })).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
  });

  it('cycles focus in both directions within the dialog', () => {
    openFromLauncher();
    const first = screen.getByRole('button', { name: 'Close' });
    const last = screen.getByRole('button', { name: 'Add New Group' });
    first.focus();
    fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
    expect(last).toHaveFocus();
    fireEvent.keyDown(last, { key: 'Tab' });
    expect(first).toHaveFocus();
  });

  it('closes on Escape and restores focus to its launcher', () => {
    const launcher = openFromLauncher();
    const close = screen.getByRole('button', { name: 'Close' });
    close.focus();
    fireEvent.keyDown(close, { key: 'Escape' });
    expect(screen.queryByTestId('group-manager-modal')).not.toBeInTheDocument();
    expect(launcher).toHaveFocus();
  });

  it('still closes by clicking the backdrop', () => {
    openFromLauncher();
    fireEvent.click(screen.getByTestId('group-manager-modal'));
    expect(screen.queryByTestId('group-manager-modal')).not.toBeInTheDocument();
  });
});
