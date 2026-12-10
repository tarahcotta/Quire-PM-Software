import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const auth: { currentUser: unknown } = { currentUser: null };
  class GoogleAuthProvider {
    static PROVIDER_ID = 'google.com';
    static credentialFromResult = vi.fn(() => ({ accessToken: 'google-token' }));
    addScope = vi.fn();
    setCustomParameters = vi.fn();
  }
  return {
    auth,
    GoogleAuthProvider,
    signInWithPopup: vi.fn(),
    linkWithPopup: vi.fn(),
  };
});

vi.mock('firebase/app', () => ({ initializeApp: vi.fn(() => ({})), getApps: () => [], getApp: vi.fn() }));
vi.mock('firebase/auth', () => ({
  getAuth: () => mocks.auth,
  GoogleAuthProvider: mocks.GoogleAuthProvider,
  signInWithPopup: mocks.signInWithPopup,
  linkWithPopup: mocks.linkWithPopup,
  signOut: vi.fn(),
  onAuthStateChanged: vi.fn(),
}));

import { isGoogleAuthenticated, setAccessToken, signInWithGoogle } from './googleAuth';

beforeEach(() => {
  mocks.signInWithPopup.mockReset().mockResolvedValue({ user: { uid: 'google-user' } });
  mocks.linkWithPopup.mockReset().mockResolvedValue({ user: { uid: 'email-user' } });
  mocks.auth.currentUser = null;
  setAccessToken(null);
});

describe('signInWithGoogle', () => {
  it('signs in with a popup when nobody is signed in', async () => {
    await signInWithGoogle();
    expect(mocks.signInWithPopup).toHaveBeenCalled();
    expect(mocks.linkWithPopup).not.toHaveBeenCalled();
  });

  it('links Google to an email-link account so the uid stays the same', async () => {
    const user = { uid: 'email-user', providerData: [{ providerId: 'password' }] };
    mocks.auth.currentUser = user;

    const result = await signInWithGoogle();

    expect(mocks.linkWithPopup).toHaveBeenCalledWith(user, expect.any(mocks.GoogleAuthProvider));
    expect(mocks.signInWithPopup).not.toHaveBeenCalled();
    expect(result.user.uid).toBe('email-user');
  });

  it('keeps the plain popup for a user who already signed in with Google', async () => {
    mocks.auth.currentUser = { uid: 'google-user', providerData: [{ providerId: 'google.com' }] };
    await signInWithGoogle();
    expect(mocks.signInWithPopup).toHaveBeenCalled();
    expect(mocks.linkWithPopup).not.toHaveBeenCalled();
  });
});

describe('isGoogleAuthenticated', () => {
  it('is false for a signed-in user without a Google access token', () => {
    mocks.auth.currentUser = { uid: 'email-user', providerData: [] };
    expect(isGoogleAuthenticated()).toBe(false);
    setAccessToken('t');
    expect(isGoogleAuthenticated()).toBe(true);
  });
});
