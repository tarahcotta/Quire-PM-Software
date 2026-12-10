/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  linkWithPopup,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize Firebase App singleton
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);

// Unified session-level token storage for single sign-on persistence
const SESSION_STORAGE_KEY = 'nexus_g_access_token';

function readStoredSessionToken(): string | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // Graceful fallback if sessionStorage restricted
  }
  return null;
}

function persistStoredSessionToken(token: string | null): void {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      if (token) {
        window.sessionStorage.setItem(SESSION_STORAGE_KEY, token);
      } else {
        window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
      }
    }
  } catch {
    // Graceful fallback
  }
}

// In-memory token cache backed by browser session storage
let inMemoryAccessToken: string | null = readStoredSessionToken();
let tokenExpiryListeners: Array<() => void> = [];

export const GOOGLE_WORKSPACE_SCOPES = [
  // Gmail scopes
  'https://mail.google.com/',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.compose',
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/gmail.labels',
  // Google Calendar scopes
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/calendar.settings.readonly',
  // Google Drive scopes
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
  // Google Sheets scopes
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/spreadsheets.readonly',
  // Google Docs scopes
  'https://www.googleapis.com/auth/documents',
  'https://www.googleapis.com/auth/documents.readonly',
  // Google Slides scopes
  'https://www.googleapis.com/auth/presentations',
  'https://www.googleapis.com/auth/presentations.readonly',
  // Google Tasks scopes
  'https://www.googleapis.com/auth/tasks',
  'https://www.googleapis.com/auth/tasks.readonly',
  // Google Chat scopes
  'https://www.googleapis.com/auth/chat.spaces',
  'https://www.googleapis.com/auth/chat.spaces.readonly',
  'https://www.googleapis.com/auth/chat.spaces.create',
  'https://www.googleapis.com/auth/chat.messages',
  'https://www.googleapis.com/auth/chat.messages.readonly',
  'https://www.googleapis.com/auth/chat.messages.create',
  'https://www.googleapis.com/auth/chat.memberships',
  'https://www.googleapis.com/auth/chat.memberships.readonly',
  // Google Forms scopes
  'https://www.googleapis.com/auth/forms.body',
  'https://www.googleapis.com/auth/forms.body.readonly',
  'https://www.googleapis.com/auth/forms.responses.readonly',
  // Google Meet scopes
  'https://www.googleapis.com/auth/meetings.space.created',
  'https://www.googleapis.com/auth/meetings.space.readonly',
  'https://www.googleapis.com/auth/meetings.space.settings',
  // Google Contacts & People API scopes
  'https://www.googleapis.com/auth/contacts',
  'https://www.googleapis.com/auth/contacts.other.readonly',
  'https://www.googleapis.com/auth/contacts.readonly',
  'https://www.googleapis.com/auth/directory.readonly',
  'https://www.googleapis.com/auth/user.addresses.read',
  'https://www.googleapis.com/auth/user.birthday.read',
  'https://www.googleapis.com/auth/user.emails.read',
  'https://www.googleapis.com/auth/user.gender.read',
  'https://www.googleapis.com/auth/user.organization.read',
  'https://www.googleapis.com/auth/user.phonenumbers.read',
  // Google Classroom scopes
  'https://www.googleapis.com/auth/classroom.addons.student',
  'https://www.googleapis.com/auth/classroom.addons.teacher',
  'https://www.googleapis.com/auth/classroom.announcements',
  'https://www.googleapis.com/auth/classroom.announcements.readonly',
  'https://www.googleapis.com/auth/classroom.courses',
  'https://www.googleapis.com/auth/classroom.courses.readonly',
  'https://www.googleapis.com/auth/classroom.coursework.me',
  'https://www.googleapis.com/auth/classroom.coursework.me.readonly',
  'https://www.googleapis.com/auth/classroom.coursework.students',
  'https://www.googleapis.com/auth/classroom.coursework.students.readonly',
  'https://www.googleapis.com/auth/classroom.courseworkmaterials',
  'https://www.googleapis.com/auth/classroom.courseworkmaterials.readonly',
  'https://www.googleapis.com/auth/classroom.guardianlinks.me.readonly',
  'https://www.googleapis.com/auth/classroom.guardianlinks.students',
  'https://www.googleapis.com/auth/classroom.guardianlinks.students.readonly',
  'https://www.googleapis.com/auth/classroom.profile.emails',
  'https://www.googleapis.com/auth/classroom.profile.photos',
  'https://www.googleapis.com/auth/classroom.push-notifications',
  'https://www.googleapis.com/auth/classroom.rosters',
  'https://www.googleapis.com/auth/classroom.rosters.readonly',
  'https://www.googleapis.com/auth/classroom.student-submissions.me.readonly',
  'https://www.googleapis.com/auth/classroom.student-submissions.students.readonly',
  'https://www.googleapis.com/auth/classroom.topics',
  'https://www.googleapis.com/auth/classroom.topics.readonly',
];

let authListeners: Array<(user: FirebaseUser | null, hasToken: boolean) => void> = [];

function notifyAuthListeners(): void {
  const user = auth.currentUser;
  // Google Workspace counts as connected only with an access token. A user who
  // signed in by email link (or whose tab lost its token) is signed in to
  // Quire but still has to connect Google before the Workspace views work.
  const hasToken = Boolean(getAccessToken());
  authListeners.forEach((listener) => {
    try {
      listener(user, hasToken);
    } catch (err) {
      console.warn('Error in Google auth listener:', err);
    }
  });
}

// Keep Firebase auth state in sync with listeners and restore session token if active
onAuthStateChanged(auth, (user) => {
  if (!user) {
    inMemoryAccessToken = null;
    persistStoredSessionToken(null);
  } else if (!inMemoryAccessToken) {
    inMemoryAccessToken = readStoredSessionToken();
  }
  notifyAuthListeners();
});

export const GMAIL_SCOPES = GOOGLE_WORKSPACE_SCOPES;

export function getAccessToken(): string | null {
  if (!inMemoryAccessToken) {
    inMemoryAccessToken = readStoredSessionToken();
  }
  return inMemoryAccessToken;
}

export function getGoogleUser(): FirebaseUser | null {
  return auth.currentUser;
}

/** True when the Google Workspace views have an access token to call Google APIs with. */
export function isGoogleAuthenticated(): boolean {
  return Boolean(getAccessToken());
}

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
  persistStoredSessionToken(token);
  notifyAuthListeners();
}

export function notifyAuthRequired(): void {
  inMemoryAccessToken = null;
  persistStoredSessionToken(null);
  notifyAuthListeners();
  tokenExpiryListeners.forEach((listener) => listener());
}

export function onTokenExpiry(callback: () => void): () => void {
  tokenExpiryListeners.push(callback);
  return () => {
    tokenExpiryListeners = tokenExpiryListeners.filter((l) => l !== callback);
  };
}

export async function signInWithGoogle(): Promise<{
  user: FirebaseUser;
  accessToken: string;
}> {
  const provider = new GoogleAuthProvider();
  GOOGLE_WORKSPACE_SCOPES.forEach((scope) => {
    provider.addScope(scope);
  });
  // Prompt user to select account and ensure fresh consent
  provider.setCustomParameters({
    prompt: 'consent select_account',
    access_type: 'online',
  });

  // Someone already signed in another way (email link) connects Google to the
  // same Quire account, so their uid (and the rows they own) stay the same.
  const existing = auth.currentUser;
  const hasGoogle = existing?.providerData.some((p) => p.providerId === GoogleAuthProvider.PROVIDER_ID);
  // Anyone else (signed out, or already a Google user refreshing the token)
  // keeps the original behaviour.
  const result =
    existing && !hasGoogle
      ? await linkWithPopup(existing, provider)
      : await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const accessToken = credential?.accessToken;

  if (!accessToken) {
    throw new Error('Could not obtain an access token with Google Workspace permissions from Google Sign-In.');
  }

  inMemoryAccessToken = accessToken;
  persistStoredSessionToken(accessToken);
  notifyAuthListeners();

  return {
    user: result.user,
    accessToken,
  };
}

export async function signOutGoogle(): Promise<void> {
  inMemoryAccessToken = null;
  persistStoredSessionToken(null);
  await signOut(auth);
  notifyAuthListeners();
  tokenExpiryListeners.forEach((l) => l());
}

export function subscribeToAuthState(
  callback: (user: FirebaseUser | null, hasToken: boolean) => void
): () => void {
  authListeners.push(callback);
  // Synchronously deliver the current auth state immediately
  try {
    callback(auth.currentUser, isGoogleAuthenticated());
  } catch (err) {
    console.warn('Error in initial auth callback:', err);
  }

  return () => {
    authListeners = authListeners.filter((l) => l !== callback);
  };
}
