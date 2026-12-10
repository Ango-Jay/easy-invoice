import { fireEvent, render, screen } from '@testing-library/react';
import { ConfirmPrompt } from './ConfirmPrompt';

describe('ConfirmPrompt', () => {
  it('confirms and cancels', () => {
    const onConfirm = jest.fn();
    const onClose = jest.fn();
    render(
      <ConfirmPrompt isOpen onClose={onClose} onConfirm={onConfirm} title="Cancel invoice?" description="Sure?" confirmLabel="Yes" />,
    );
    expect(screen.getByRole('dialog', { name: 'Cancel invoice?' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('cannot be dismissed while busy', () => {
    const onClose = jest.fn();
    render(<ConfirmPrompt isOpen busy onClose={onClose} onConfirm={jest.fn()} title="Pay?" description="…" confirmLabel="Pay" />);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
    expect((screen.getByRole('button', { name: /Pay/ }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('renders nothing when closed', () => {
    render(<ConfirmPrompt isOpen={false} onClose={jest.fn()} onConfirm={jest.fn()} title="x" description="y" confirmLabel="z" />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
