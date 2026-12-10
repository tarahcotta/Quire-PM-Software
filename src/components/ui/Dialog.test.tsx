import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React, { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Dialog, getTabbableElements } from './Dialog';

/*
 * jsdom does no layout, so every element reports zero client rects and
 * Dialog's "is it visible?" filter would treat everything as hidden. Report a
 * rect for anything that isn't inside a `hidden` or `display: none` subtree.
 */
beforeEach(() => {
  vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(function (this: Element) {
    const hidden = this.closest('[hidden], [style*="display: none"]');
    return (hidden ? [] : [{}]) as unknown as DOMRectList;
  });
});

/** Mirrors index.html: the app renders into #root, dialogs portal to <body>. */
function renderInApp(ui: React.ReactElement) {
  const root = document.createElement('div');
  root.id = 'root';
  document.body.appendChild(root);
  return render(ui, { container: root });
}

afterEach(() => {
  document.getElementById('root')?.remove();
});

function Harness({
  closeOnBackdropClick,
  onEscapeKeyDown,
}: {
  closeOnBackdropClick?: boolean;
  onEscapeKeyDown?: (e: KeyboardEvent) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open settings</button>
      <button>Behind the dialog</button>
      <Dialog
        isOpen={open}
        onClose={() => setOpen(false)}
        labelledBy="dlg-title"
        closeOnBackdropClick={closeOnBackdropClick}
        onEscapeKeyDown={onEscapeKeyDown}
      >
        <h2 id="dlg-title">Settings</h2>
        <input aria-label="Name" />
        <button disabled>Disabled</button>
        <div hidden>
          <button>Hidden</button>
        </div>
        <button onClick={() => setOpen(false)}>Save</button>
      </Dialog>
    </>
  );
}

async function openDialog(props: React.ComponentProps<typeof Harness> = {}) {
  const user = userEvent.setup();
  renderInApp(<Harness {...props} />);
  const opener = screen.getByRole('button', { name: 'Open settings' });
  await user.click(opener);
  return { user, opener, dialog: screen.getByRole('dialog', { name: 'Settings' }) };
}

describe('Dialog semantics', () => {
  it('is a labelled modal dialog rendered outside the app root', async () => {
    const { dialog } = await openDialog();
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleName('Settings');
    expect(document.getElementById('root')).not.toContainElement(dialog);
  });

  it('makes the page behind inert and locks scrolling while open', async () => {
    const { user } = await openDialog();
    expect(document.getElementById('root')).toHaveAttribute('inert');
    expect(document.body.style.overflow).toBe('hidden');

    await user.keyboard('{Escape}');
    expect(document.getElementById('root')).not.toHaveAttribute('inert');
    expect(document.body.style.overflow).toBe('');
  });

  it('supports aria-label when there is no visible title', () => {
    renderInApp(
      <Dialog isOpen onClose={() => {}} ariaLabel="Command palette">
        <input aria-label="Search" />
      </Dialog>
    );
    expect(screen.getByRole('dialog', { name: 'Command palette' })).toBeInTheDocument();
  });

  it('can be an alertdialog', () => {
    renderInApp(
      <Dialog isOpen onClose={() => {}} ariaLabel="Delete file?" role="alertdialog">
        <button>Delete</button>
      </Dialog>
    );
    expect(screen.getByRole('alertdialog', { name: 'Delete file?' })).toBeInTheDocument();
  });
});

describe('Dialog keyboard behaviour', () => {
  it('moves focus to the first focusable control on open', async () => {
    await openDialog();
    expect(screen.getByLabelText('Name')).toHaveFocus();
  });

  it('honours initialFocusRef', async () => {
    function WithInitialFocus() {
      const ref = React.useRef<HTMLButtonElement>(null);
      return (
        <Dialog isOpen onClose={() => {}} ariaLabel="Confirm" initialFocusRef={ref}>
          <button>Cancel</button>
          <button ref={ref}>Confirm</button>
        </Dialog>
      );
    }
    renderInApp(<WithInitialFocus />);
    expect(screen.getByRole('button', { name: 'Confirm' })).toHaveFocus();
  });

  it('traps Tab and Shift+Tab inside the dialog, skipping disabled and hidden controls', async () => {
    const { user } = await openDialog();
    const name = screen.getByLabelText('Name');
    const save = screen.getByRole('button', { name: 'Save' });

    await user.tab();
    expect(save).toHaveFocus();
    await user.tab();
    expect(name).toHaveFocus(); // wrapped from last to first
    await user.tab({ shift: true });
    expect(save).toHaveFocus(); // wrapped from first to last
  });

  it('focuses the panel itself when it has nothing focusable, and keeps it there', async () => {
    const user = userEvent.setup();
    renderInApp(
      <Dialog isOpen onClose={() => {}} ariaLabel="Saving">
        <p>Saving…</p>
      </Dialog>
    );
    const dialog = screen.getByRole('dialog', { name: 'Saving' });
    expect(dialog).toHaveFocus();
    await user.tab();
    expect(dialog).toHaveFocus();
  });

  it('closes on Escape and returns focus to the control that opened it', async () => {
    const { user, opener } = await openDialog();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it('returns focus to the opener after closing with a button too', async () => {
    const { user, opener } = await openDialog();
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it('stays open when onEscapeKeyDown calls preventDefault', async () => {
    const { user } = await openDialog({ onEscapeKeyDown: (e) => e.preventDefault() });
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('pulls focus back if something outside tries to take it', async () => {
    await openDialog();
    // The background is inert, so this simulates a script calling focus().
    document.getElementById('root')!.removeAttribute('inert');
    screen.getByRole('button', { name: 'Behind the dialog' }).focus();
    expect(screen.getByLabelText('Name')).toHaveFocus();
  });
});

describe('Dialog backdrop clicks', () => {
  const backdropOf = (dialog: HTMLElement) => dialog.parentElement!;

  it('closes when the backdrop is clicked', async () => {
    const { user, dialog } = await openDialog();
    await user.click(backdropOf(dialog));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('ignores clicks inside the panel', async () => {
    const { user, dialog } = await openDialog();
    await user.click(screen.getByText('Settings'));
    expect(dialog).toBeInTheDocument();
  });

  it('stays open on backdrop click when closeOnBackdropClick is false', async () => {
    const { user, dialog } = await openDialog({ closeOnBackdropClick: false });
    await user.click(backdropOf(dialog));
    expect(dialog).toBeInTheDocument();
  });
});

describe('stacked dialogs', () => {
  function Stack() {
    const [outer, setOuter] = useState(true);
    const [inner, setInner] = useState(false);
    return (
      <Dialog isOpen={outer} onClose={() => setOuter(false)} ariaLabel="Outer">
        <button onClick={() => setInner(true)}>Open inner</button>
        <Dialog isOpen={inner} onClose={() => setInner(false)} ariaLabel="Inner">
          <button>Inner action</button>
        </Dialog>
      </Dialog>
    );
  }

  it('only the top dialog reacts to Escape, and focus goes back one level', async () => {
    const user = userEvent.setup();
    renderInApp(<Stack />);
    const openInner = screen.getByRole('button', { name: 'Open inner' });
    await user.click(openInner);
    expect(screen.getByRole('button', { name: 'Inner action' })).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Inner' })).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Outer' })).toBeInTheDocument();
    expect(openInner).toHaveFocus();
    // The outer dialog still holds the background lock.
    expect(document.getElementById('root')).toHaveAttribute('inert');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.getElementById('root')).not.toHaveAttribute('inert');
  });
});

describe('getTabbableElements', () => {
  it('returns reachable controls in DOM order', () => {
    const container = document.createElement('div');
    container.innerHTML = `
      <a href="#x">link</a>
      <a>no href</a>
      <button>ok</button>
      <button disabled>off</button>
      <input type="hidden" />
      <input aria-label="text" />
      <div tabindex="-1">programmatic only</div>
      <div tabindex="0">custom</div>
      <div inert><button>inert</button></div>
    `;
    document.body.appendChild(container);
    const labels = getTabbableElements(container).map(
      (el) => el.textContent?.trim() || el.getAttribute('aria-label')
    );
    expect(labels).toEqual(['link', 'ok', 'text', 'custom']);
    container.remove();
  });
});
