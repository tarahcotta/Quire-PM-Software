import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ViewMode } from '../types';
import {
  DEFAULT_VIEW,
  VIEW_TITLES,
  hashToView,
  useViewRoute,
  viewDocumentTitle,
  viewToHash,
  viewToSlug,
} from './viewRoute';

const ALL_VIEWS = Object.keys(VIEW_TITLES) as ViewMode[];

/** Sets the URL hash without firing hashchange, like a fresh page load. */
const loadAt = (hash: string) => window.history.replaceState(null, '', `/${hash}`);

describe('view slugs and hashes', () => {
  it('turns underscores into hyphens', () => {
    expect(viewToSlug('sro_log')).toBe('sro-log');
    expect(viewToHash('sro_log')).toBe('#/sro-log');
    expect(viewToHash('calendar')).toBe('#/calendar');
  });

  it('round-trips every view through its hash', () => {
    for (const view of ALL_VIEWS) {
      expect(hashToView(viewToHash(view))).toBe(view);
    }
  });

  it.each([
    ['#/calendar', 'calendar'],
    ['#calendar', 'calendar'],
    ['#/CALENDAR', 'calendar'],
    ['#/sro-log', 'sro_log'],
    ['#/calendar/2026-12', 'calendar'],
    ['#/calendar?week=50', 'calendar'],
  ])('parses %s as %s', (hash, view) => {
    expect(hashToView(hash)).toBe(view);
  });

  it.each(['', '#', '#/', '#/nope', '#/__proto__', '#/constructor'])(
    'returns null for unknown hash %j',
    (hash) => {
      expect(hashToView(hash)).toBeNull();
    }
  );

  it('builds short, front-loaded tab titles', () => {
    expect(viewDocumentTitle('calendar')).toBe('Calendar · Quire');
    expect(viewDocumentTitle('sro_log')).toBe('SRO Activity Log · Quire');
  });
});

describe('useViewRoute', () => {
  beforeEach(() => {
    loadAt('');
    document.title = '';
  });

  it('opens the view named in the URL and sets the tab title', () => {
    loadAt('#/team');
    const { result } = renderHook(() => useViewRoute());
    expect(result.current[0]).toBe('team');
    expect(document.title).toBe('Team · Quire');
  });

  it('falls back to the dashboard and fixes the URL for an unknown hash, without a history entry', () => {
    loadAt('#/does-not-exist');
    const lengthBefore = window.history.length;
    const { result } = renderHook(() => useViewRoute());
    expect(result.current[0]).toBe(DEFAULT_VIEW);
    expect(window.location.hash).toBe('#/dashboard');
    expect(window.history.length).toBe(lengthBefore);
  });

  it('canonicalises a legacy hash like #sro-log', () => {
    loadAt('#sro-log');
    renderHook(() => useViewRoute());
    expect(window.location.hash).toBe('#/sro-log');
  });

  it('pushes a history entry when navigating', () => {
    loadAt('#/dashboard');
    const { result } = renderHook(() => useViewRoute());
    const lengthBefore = window.history.length;

    act(() => result.current[1]('calendar'));

    expect(result.current[0]).toBe('calendar');
    expect(window.location.hash).toBe('#/calendar');
    expect(window.history.length).toBe(lengthBefore + 1);
    expect(document.title).toBe('Calendar · Quire');
  });

  it('replaces the history entry when asked (redirects)', () => {
    loadAt('#/dashboard');
    const { result } = renderHook(() => useViewRoute());
    const lengthBefore = window.history.length;

    act(() => result.current[1]('settings', { replace: true }));

    expect(window.location.hash).toBe('#/settings');
    expect(window.history.length).toBe(lengthBefore);
  });

  it('does not add a history entry when navigating to the current view', () => {
    loadAt('#/calendar');
    const { result } = renderHook(() => useViewRoute());
    const lengthBefore = window.history.length;

    act(() => result.current[1]('calendar'));

    expect(window.history.length).toBe(lengthBefore);
  });

  it('follows Back/Forward and hand-edited links', () => {
    loadAt('#/dashboard');
    const { result } = renderHook(() => useViewRoute());

    act(() => {
      loadAt('#/tasks');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(result.current[0]).toBe('tasks');

    act(() => {
      loadAt('#/meet');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(result.current[0]).toBe('meet');
  });

  it('sends an unknown hash typed into the address bar back to the dashboard', () => {
    loadAt('#/calendar');
    const { result } = renderHook(() => useViewRoute());

    act(() => {
      loadAt('#/typo');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });

    expect(result.current[0]).toBe(DEFAULT_VIEW);
    expect(window.location.hash).toBe('#/dashboard');
  });

  it('stops listening after unmount', () => {
    loadAt('#/dashboard');
    const { result, unmount } = renderHook(() => useViewRoute());
    unmount();

    loadAt('#/tasks');
    window.dispatchEvent(new PopStateEvent('popstate'));

    expect(result.current[0]).toBe('dashboard');
  });
});
