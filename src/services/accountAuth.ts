/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Passwordless sign-in by email for Quire accounts.
 *
 * Firebase Authentication has no emailed numeric code. Its native one-time
 * credential is the email sign-in link: Firebase emails a single-use link, and
 * opening it signs the user in. Google sign-in lives in googleAuth.ts because
 * it also grants the Google Workspace token the Gmail/Drive/... views need.
 */

import { isSignInWithEmailLink, sendSignInLinkToEmail, signInWithEmailLink, type User } from 'firebase/auth';
import { auth } from './googleAuth';

/** Where we remember the address between sending the link and opening it. */
export const EMAIL_FOR_SIGN_IN_KEY = 'quire_email_for_sign_in';

/** Query parameters Firebase adds to the link that lands back in the app. */
const EMAIL_LINK_PARAMS = ['apiKey', 'oobCode', 'mode', 'lang', 'continueUrl', 'tenantId'];

function readStoredEmail(): string | null {
  try {
    return window.localStorage.getItem(EMAIL_FOR_SIGN_IN_KEY);
  } catch {
    return null;
  }
}

function writeStoredEmail(email: string | null): void {
  try {
    if (email) window.localStorage.setItem(EMAIL_FOR_SIGN_IN_KEY, email);
    else window.localStorage.removeItem(EMAIL_FOR_SIGN_IN_KEY);
  } catch {
    // Storage blocked: the user will be asked to confirm their email instead.
  }
}

/**
 * The page the emailed link returns to. Origin + path only: Firebase appends
 * its own query string, and a hash route (#/calendar) would end up before it.
 */
export function emailLinkReturnUrl(
  location: Pick<Location, 'origin' | 'pathname'> = window.location,
): string {
  return `${location.origin}${location.pathname}`;
}

/** Sends a single-use sign-in link to `email`. */
export async function sendEmailSignInLink(email: string): Promise<void> {
  const address = email.trim();
  await sendSignInLinkToEmail(auth, address, {
    url: emailLinkReturnUrl(),
    handleCodeInApp: true,
  });
  writeStoredEmail(address);
}

/** True when the current page was opened from a Quire sign-in email. */
export function isEmailSignInLink(href: string = window.location.href): boolean {
  return isSignInWithEmailLink(auth, href);
}

/**
 * The address the link was sent to, if this browser sent it. When the link is
 * opened on another device this is null and the user has to type it again
 * (Firebase requires it, so a forwarded link can't sign someone else in).
 */
export function getPendingSignInEmail(): string | null {
  return readStoredEmail();
}

/** Removes Firebase's link parameters from a URL, keeping the rest (including the hash). */
export function stripEmailLinkParams(href: string): string {
  const url = new URL(href);
  EMAIL_LINK_PARAMS.forEach((param) => url.searchParams.delete(param));
  return url.toString();
}

/** Completes sign-in from the link in the address bar. */
export async function completeEmailLinkSignIn(
  email: string,
  href: string = window.location.href,
): Promise<User> {
  const result = await signInWithEmailLink(auth, email.trim(), href);
  writeStoredEmail(null);
  // The oobCode is single-use; drop it so a reload or a shared URL doesn't retry it.
  if (typeof window !== 'undefined' && href === window.location.href) {
    window.history.replaceState(window.history.state, '', stripEmailLinkParams(href));
  }
  return result.user;
}

/** Drops the link parameters without signing in (user dismissed the prompt). */
export function discardEmailSignInLink(): void {
  window.history.replaceState(window.history.state, '', stripEmailLinkParams(window.location.href));
}

/** Plain-language messages for the Firebase errors a person can act on. */
export function describeAuthError(error: unknown): string {
  const code = (error as { code?: string } | null)?.code ?? '';
  switch (code) {
    case 'auth/invalid-email':
    case 'auth/missing-email':
      return 'Enter an email address like name@example.com.';
    case 'auth/invalid-action-code':
    case 'auth/expired-action-code':
      return 'This sign-in link has expired or was already used. Request a new one.';
    case 'auth/too-many-requests':
    case 'auth/quota-exceeded':
      return 'Too many attempts. Wait a few minutes, then try again.';
    case 'auth/network-request-failed':
      return 'Could not reach the sign-in service. Check your connection and try again.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method is not turned on for Quire yet. Ask your administrator.';
    case 'auth/unauthorized-continue-uri':
    case 'auth/unauthorized-domain':
      return 'Sign-in is not set up for this web address yet. Ask your administrator.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'The Google window was closed before sign-in finished.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google window. Allow pop-ups for this site and try again.';
    case 'auth/credential-already-in-use':
      return 'That Google account already has its own Quire account. Sign out, then choose Continue with Google.';
    default:
      // Firebase's own messages ("Firebase: Error (auth/...)") aren't written for people.
      return code.startsWith('auth/') || !(error instanceof Error) || !error.message
        ? 'Sign-in failed. Please try again.'
        : error.message;
  }
}
