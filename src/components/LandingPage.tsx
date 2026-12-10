/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { CalendarSync, FolderTree, LogIn, Mail, ShieldCheck, Workflow } from 'lucide-react';
import { SignInDialog } from './SignInDialog';

const FEATURES: Array<{ title: string; body: string; icon: React.ComponentType<{ className?: string }> }> = [
  {
    title: 'Documents, organised',
    body: 'Keep specs, runbooks and plans in one document tree your whole team can find their way around.',
    icon: FolderTree,
  },
  {
    title: 'A calendar that syncs both ways',
    body: 'Plan in Quire or in Google Calendar. Changes show up in both.',
    icon: CalendarSync,
  },
  {
    title: 'Automation workflows',
    body: 'Set rules that act when work changes, so routine follow-ups happen on their own.',
    icon: Workflow,
  },
  {
    title: 'Access you control',
    body: 'Give each person the role they need, from viewer to admin.',
    icon: ShieldCheck,
  },
  {
    title: 'Google Workspace built in',
    body: 'Gmail, Drive, Docs, Sheets, Meet and more, next to your projects.',
    icon: Mail,
  },
];

const PRIMARY_CTA =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 px-5 py-3 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950';

/** What signed-out visitors see: what Quire is, and a way to sign in. */
export const LandingPage: React.FC = () => {
  const [signInOpen, setSignInOpen] = useState(false);
  const openSignIn = () => setSignInOpen(true);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white">
      <header className="flex items-center justify-between px-4 sm:px-8 py-4 border-b border-slate-200 dark:border-slate-800">
        <span className="text-xl font-bold tracking-tight">Quire</span>
        <button
          type="button"
          onClick={openSignIn}
          aria-haspopup="dialog"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 px-3 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <LogIn className="w-4 h-4" aria-hidden="true" />
          Sign in
        </button>
      </header>

      <main className="flex-1">
        <section aria-labelledby="landing-title" className="px-4 sm:px-8 py-16 sm:py-24 max-w-3xl mx-auto text-center">
          <h1 id="landing-title" className="text-4xl sm:text-5xl font-bold tracking-tight">
            Run your workspace in one place
          </h1>
          <p className="mt-5 text-lg text-slate-600 dark:text-slate-300">
            Quire brings documents, calendars, automation and team access together, connected to your Google
            Workspace.
          </p>
          <div className="mt-8 flex flex-col items-center gap-3">
            <button type="button" onClick={openSignIn} aria-haspopup="dialog" className={PRIMARY_CTA}>
              Sign in to Quire
            </button>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Use your Google account or a one-time link sent to your email.
            </p>
          </div>
        </section>

        <section aria-labelledby="landing-features" className="px-4 sm:px-8 pb-20 max-w-5xl mx-auto">
          <h2 id="landing-features" className="sr-only">
            What you can do in Quire
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ title, body, icon: Icon }) => (
              <li
                key={title}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
              >
                <Icon className="w-5 h-5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                <h3 className="mt-3 font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{body}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="px-4 sm:px-8 py-6 text-sm text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800">
        © {new Date().getFullYear()} Quire
      </footer>

      <SignInDialog isOpen={signInOpen} onClose={() => setSignInOpen(false)} />
    </div>
  );
};
