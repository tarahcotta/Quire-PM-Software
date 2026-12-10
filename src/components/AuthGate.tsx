/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { RefreshCw } from 'lucide-react';
import { auth } from '../services/googleAuth';
import { EmailLinkSignInHandler } from './SignInDialog';
import { LandingPage } from './LandingPage';

type AuthState = 'checking' | 'signedOut' | 'signedIn';

/**
 * Quire requires sign-in: nothing inside `children` mounts (no Firestore
 * listeners, no API calls) until Firebase reports a signed-in user. Signing
 * out anywhere in the app brings this screen back.
 */
export const AuthGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AuthState>('checking');

  // onAuthStateChanged fires once Firebase has restored any saved session, so
  // a returning user never sees the sign-in screen flash up.
  useEffect(() => onAuthStateChanged(auth, (user) => setState(user ? 'signedIn' : 'signedOut')), []);

  useEffect(() => {
    if (state === 'signedOut') document.title = 'Quire';
  }, [state]);

  return (
    <>
      {/* Finishes sign-in when Quire is opened from a sign-in email. */}
      <EmailLinkSignInHandler />

      {state === 'signedIn' && children}

      {state === 'checking' && (
        <div
          role="status"
          className="min-h-screen flex items-center justify-center gap-2 bg-slate-50 dark:bg-slate-950 text-sm text-slate-600 dark:text-slate-300"
        >
          <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
          <span>Checking your sign-in…</span>
        </div>
      )}

      {state === 'signedOut' && <LandingPage />}
    </>
  );
};
