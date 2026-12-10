/**
 * Shared accessible modal dialog.
 *
 * Every modal in the app should render through this component so keyboard and
 * screen reader users get the same, predictable behaviour everywhere:
 *
 * - Focus moves into the dialog when it opens (WCAG 2.4.3 Focus Order).
 * - Tab / Shift+Tab cycle inside the dialog and never land on the page behind
 *   it (WAI-ARIA APG modal dialog pattern).
 * - Escape closes it, so a keyboard user is never stuck (WCAG 2.1.2 No
 *   Keyboard Trap).
 * - Focus returns to the control that opened it when it closes, so the user
 *   keeps their place (WCAG 2.4.3).
 * - The page behind is made `inert` and scroll-locked, and the dialog carries
 *   role="dialog", aria-modal="true" and an accessible name (WCAG 4.1.2).
 *
 * Dialogs can stack (for example the command palette opening another modal):
 * only the top-most open dialog reacts to Escape and Tab.
 */
import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

const TABBABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'audio[controls]',
  'video[controls]',
  'summary',
  '[contenteditable=""]',
  '[contenteditable="true"]',
  '[tabindex]',
].join(',');

/** Elements inside `container` that a keyboard user can reach with Tab, in DOM order. */
export function getTabbableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(TABBABLE_SELECTOR)).filter(
    (el) =>
      el.tabIndex >= 0 &&
      !el.closest('[inert]') &&
      // Skip elements that are hidden (display: none, collapsed sections, etc.)
      el.getClientRects().length > 0
  );
}

// ---------------------------------------------------------------------------
// Module-level state shared by every open dialog
// ---------------------------------------------------------------------------

/** Panels of the dialogs that are open right now, bottom to top. */
const openDialogStack: HTMLElement[] = [];

let backgroundLockCount = 0;
let savedBodyOverflow = '';

/** The app's React root: everything behind a portalled dialog. */
function getAppRoot(): HTMLElement | null {
  return document.getElementById('root');
}

function lockBackground() {
  backgroundLockCount += 1;
  if (backgroundLockCount > 1) return;
  savedBodyOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  // `inert` hides the page from assistive tech and blocks focus and clicks on
  // it. aria-modal alone is not honoured consistently by every screen reader.
  getAppRoot()?.setAttribute('inert', '');
}

function unlockBackground() {
  backgroundLockCount = Math.max(0, backgroundLockCount - 1);
  if (backgroundLockCount > 0) return;
  document.body.style.overflow = savedBodyOverflow;
  getAppRoot()?.removeAttribute('inert');
}

function isTopDialog(panel: HTMLElement) {
  return openDialogStack[openDialogStack.length - 1] === panel;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

type DialogLabel =
  /** id of a visible heading inside the dialog (preferred). */
  | { labelledBy: string; ariaLabel?: never }
  /** Use only when the dialog has no visible title. */
  | { ariaLabel: string; labelledBy?: never };

export type DialogProps = DialogLabel & {
  isOpen: boolean;
  /** Called for Escape, backdrop clicks (if enabled) and nothing else. */
  onClose: () => void;
  children: React.ReactNode;
  /** id of the element that describes the dialog's purpose. */
  describedBy?: string;
  /** Element to focus on open. Defaults to the first focusable element. */
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  /**
   * Runs before Escape closes the dialog. Call `event.preventDefault()` to
   * keep it open, e.g. to dismiss an inline sub-panel or error first.
   */
  onEscapeKeyDown?: (event: KeyboardEvent) => void;
  /**
   * Close when the dimmed backdrop is clicked. Default true. Turn off for
   * forms where an accidental click would throw away typed input.
   */
  closeOnBackdropClick?: boolean;
  /** `alertdialog` for urgent confirmations that interrupt the user. */
  role?: 'dialog' | 'alertdialog';
  /** Classes for the full-screen backdrop (positioning, dimming, padding). */
  overlayClassName?: string;
  /** Classes for the dialog panel itself. */
  className?: string;
  onKeyDown?: React.KeyboardEventHandler<HTMLDivElement>;
  /**
   * Close automatically while this media query matches. Use it for drawers
   * that only exist on small screens (e.g. "(min-width: 768px)" with an
   * `md:hidden` overlay), so widening the window can't leave an invisible
   * dialog holding the rest of the page inert.
   */
  closeWhenMediaMatches?: string;
};

const DEFAULT_OVERLAY_CLASS =
  'fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fade-in';

export const Dialog: React.FC<DialogProps> = ({
  isOpen,
  onClose,
  children,
  labelledBy,
  ariaLabel,
  describedBy,
  initialFocusRef,
  onEscapeKeyDown,
  closeOnBackdropClick = true,
  role = 'dialog',
  overlayClassName = DEFAULT_OVERLAY_CLASS,
  className,
  onKeyDown,
  closeWhenMediaMatches,
}) => {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const pointerDownOnBackdrop = useRef(false);

  // Keep the latest callbacks without re-running the open/close effect, which
  // would steal focus back to the initial element on every parent render.
  const onCloseRef = useRef(onClose);
  const onEscapeRef = useRef(onEscapeKeyDown);
  useLayoutEffect(() => {
    onCloseRef.current = onClose;
    onEscapeRef.current = onEscapeKeyDown;
  });

  useLayoutEffect(() => {
    if (!isOpen) return;
    const panel = panelRef.current;
    if (!panel) return;

    // Remember who opened us so focus can go back there on close.
    const active = document.activeElement;
    const opener =
      active instanceof HTMLElement && active !== document.body && !panel.contains(active)
        ? active
        : null;

    openDialogStack.push(panel);
    lockBackground();

    const focusInitial = () => {
      const target = initialFocusRef?.current ?? getTabbableElements(panel)[0] ?? panel;
      target.focus();
    };
    focusInitial();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isTopDialog(panel)) return;

      if (e.key === 'Escape') {
        if (e.isComposing) return; // let IME users cancel composition
        onEscapeRef.current?.(e);
        if (e.defaultPrevented) return;
        e.preventDefault();
        onCloseRef.current();
        return;
      }

      if (e.key === 'Tab') {
        const tabbables = getTabbableElements(panel);
        if (tabbables.length === 0) {
          e.preventDefault();
          panel.focus();
          return;
        }
        const first = tabbables[0];
        const last = tabbables[tabbables.length - 1];
        const current = document.activeElement;
        const outside = !current || !panel.contains(current);

        if (e.shiftKey && (outside || current === first || current === panel)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (outside || current === last)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    // Safety net: if focus escapes some other way (script, mouse), pull it back.
    const handleFocusIn = (e: FocusEvent) => {
      if (!isTopDialog(panel)) return;
      if (e.target instanceof Node && !panel.contains(e.target)) focusInitial();
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('focusin', handleFocusIn);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('focusin', handleFocusIn);
      const index = openDialogStack.lastIndexOf(panel);
      if (index !== -1) openDialogStack.splice(index, 1);
      // Un-inert the page first: an element inside an inert tree can't take focus.
      unlockBackground();
      if (opener && opener.isConnected) opener.focus();
    };
    // Only isOpen matters: callbacks live in refs, and initialFocusRef is read
    // at open time on purpose.
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !closeWhenMediaMatches) return;
    const mql = window.matchMedia(closeWhenMediaMatches);
    const check = () => {
      if (mql.matches) onCloseRef.current();
    };
    check();
    mql.addEventListener('change', check);
    return () => mql.removeEventListener('change', check);
  }, [isOpen, closeWhenMediaMatches]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className={overlayClassName}
      onPointerDown={(e) => {
        pointerDownOnBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        // Only close if the press both started and ended on the backdrop, so
        // drag-selecting text inside the panel and releasing outside doesn't.
        if (closeOnBackdropClick && pointerDownOnBackdrop.current && e.target === e.currentTarget) {
          onClose();
        }
        pointerDownOnBackdrop.current = false;
      }}
    >
      <div
        ref={panelRef}
        role={role}
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-label={ariaLabel}
        aria-describedby={describedBy}
        // Lets the panel itself hold focus when it has no focusable children,
        // without adding it to the Tab order.
        tabIndex={-1}
        className={`focus:outline-none ${className ?? ''}`}
        onKeyDown={onKeyDown}
      >
        {children}
      </div>
    </div>,
    document.body
  );
};
