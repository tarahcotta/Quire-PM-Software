import { useCallback, useEffect, useState } from 'react';
import type { ViewMode } from '../types';

/**
 * Keeps the current top-level view in the URL hash (e.g. `#/calendar`).
 *
 * Hash routing is used instead of path routing because the app is served
 * from AI Studio previews and static hosts where we can't rely on a
 * server-side SPA fallback. Each view change pushes a history entry, so
 * Back/Forward move between views, refresh restores the view, and any view
 * can be linked to directly.
 */

export const DEFAULT_VIEW: ViewMode = 'dashboard';

const APP_NAME = 'Quire';

/** Short, front-loaded tab titles (tabs truncate from the right). */
export const VIEW_TITLES: Record<ViewMode, string> = {
  dashboard: 'Dashboard',
  workspace: 'Workspace & Documents',
  classroom: 'Classroom',
  contacts: 'Contacts',
  meet: 'Meet',
  chat: 'Chat',
  keep: 'Keep',
  forms: 'Forms',
  tasks: 'Tasks',
  docs: 'Docs',
  sheets: 'Sheets',
  slides: 'Slides',
  drive: 'Drive',
  gmail: 'Gmail',
  maps: 'Offices & Maps',
  team: 'Team',
  bridges: 'Workspace Bridges',
  calendar: 'Calendar',
  workflows: 'Automations',
  rbac: 'Access Control',
  sro_log: 'SRO Activity Log',
  settings: 'Settings',
};

const VIEWS = Object.keys(VIEW_TITLES) as ViewMode[];

/** URL slug for a view: `sro_log` -> `sro-log`. */
export const viewToSlug = (view: ViewMode): string => view.replace(/_/g, '-');

export const viewToHash = (view: ViewMode): string => `#/${viewToSlug(view)}`;

/** Parses `#/calendar`, `#calendar` or `#/sro-log`; returns null when unknown. */
export const hashToView = (hash: string): ViewMode | null => {
  const slug = hash.replace(/^#\/?/, '').split(/[/?]/)[0].toLowerCase();
  if (!slug) return null;
  const candidate = slug.replace(/-/g, '_') as ViewMode;
  return VIEWS.includes(candidate) ? candidate : null;
};

const readViewFromLocation = (): ViewMode =>
  (typeof window !== 'undefined' && hashToView(window.location.hash)) || DEFAULT_VIEW;

export const viewDocumentTitle = (view: ViewMode): string => `${VIEW_TITLES[view]} · ${APP_NAME}`;

export interface NavigateOptions {
  /** Replace the current history entry instead of adding one (use for redirects). */
  replace?: boolean;
}

export function useViewRoute() {
  const [currentView, setView] = useState<ViewMode>(readViewFromLocation);

  // Normalise the URL on first load (unknown or missing hash -> canonical hash)
  // without adding a history entry.
  useEffect(() => {
    const canonical = viewToHash(readViewFromLocation());
    if (window.location.hash !== canonical) {
      window.history.replaceState(window.history.state, '', canonical);
    }
  }, []);

  // Back/Forward (popstate) and manually edited or clicked `#/...` links (hashchange).
  useEffect(() => {
    const sync = () => {
      const view = hashToView(window.location.hash);
      if (view) {
        setView(view);
      } else {
        setView(DEFAULT_VIEW);
        window.history.replaceState(window.history.state, '', viewToHash(DEFAULT_VIEW));
      }
    };
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('hashchange', sync);
    };
  }, []);

  useEffect(() => {
    document.title = viewDocumentTitle(currentView);
  }, [currentView]);

  const navigate = useCallback((view: ViewMode, options: NavigateOptions = {}) => {
    const hash = viewToHash(view);
    if (window.location.hash !== hash) {
      if (options.replace) {
        window.history.replaceState(window.history.state, '', hash);
      } else {
        window.history.pushState(null, '', hash);
      }
    }
    setView(view);
  }, []);

  return [currentView, navigate] as const;
}
