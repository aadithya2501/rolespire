import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { ConfirmDialog } from './ConfirmDialog/ConfirmDialog';
import { Sheet } from './Sheet/Sheet';

function Toggle({ unmountOnClose = false, kind = 'confirm' }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const dialog =
    kind === 'confirm' ? (
      <ConfirmDialog open={unmountOnClose || open} title="Remove it?" confirmLabel="Remove" onConfirm={close} onCancel={close} />
    ) : (
      <Sheet open={unmountOnClose || open} title="Filters" onClose={close}>
        <p>Body</p>
      </Sheet>
    );
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      {unmountOnClose ? open && dialog : dialog}
    </>
  );
}

describe('dialogs give focus back to what opened them (WCAG 2.4.3)', () => {
  it.each([
    ['a confirm dialog that closes', { kind: 'confirm' }, 'Cancel'],
    ['a confirm dialog removed from the page', { kind: 'confirm', unmountOnClose: true }, 'Cancel'],
    ['a sheet that closes', { kind: 'sheet' }, 'Close'],
    ['a sheet removed from the page', { kind: 'sheet', unmountOnClose: true }, 'Close'],
  ])('%s', async (_, props, closeLabel) => {
    const user = userEvent.setup();
    render(<Toggle {...props} />);

    const opener = screen.getByRole('button', { name: 'Open' });
    await user.click(opener);
    await user.click(screen.getByRole('button', { name: closeLabel }));

    expect(opener).toHaveFocus();
  });
});
