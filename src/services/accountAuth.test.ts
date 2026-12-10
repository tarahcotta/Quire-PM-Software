import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const firebaseAuth = vi.hoisted(() => ({
  isSignInWithEmailLink: vi.fn(),
  sendSignInLinkToEmail: vi.fn(),
  signInWithEmailLink: vi.fn(),
}));
vi.mock('firebase/auth', () => firebaseAuth);
vi.mock('./googleAuth', () => ({ auth: { name: 'test-auth' } }));

import {
  EMAIL_FOR_SIGN_IN_KEY,
  completeEmailLinkSignIn,
  describeAuthError,
  emailLinkReturnUrl,
  getPendingSignInEmail,
  sendEmailSignInLink,
  stripEmailLinkParams,
} from './accountAuth';

beforeEach(() => {
  Object.values(firebaseAuth).forEach((fn) => fn.mockReset());
  window.localStorage.clear();
});

afterEach(() => {
  window.history.replaceState(null, '', '/');
});

describe('sendEmailSignInLink', () => {
  it('sends a link back to this page and remembers the address', async () => {
    window.history.replaceState(null, '', '/app/?x=1#/calendar');
    firebaseAuth.sendSignInLinkToEmail.mockResolvedValue(undefined);

    await sendEmailSignInLink('  ada@example.com ');

    expect(firebaseAuth.sendSignInLinkToEmail).toHaveBeenCalledWith(
      { name: 'test-auth' },
      'ada@example.com',
      { url: `${window.location.origin}/app/`, handleCodeInApp: true }
    );
    expect(getPendingSignInEmail()).toBe('ada@example.com');
  });

  it('does not remember the address when sending fails', async () => {
    firebaseAuth.sendSignInLinkToEmail.mockRejectedValue({ code: 'auth/invalid-email' });
    await expect(sendEmailSignInLink('nope')).rejects.toEqual({ code: 'auth/invalid-email' });
    expect(getPendingSignInEmail()).toBeNull();
  });
});

describe('emailLinkReturnUrl', () => {
  it('drops the query and hash', () => {
    expect(emailLinkReturnUrl({ origin: 'https://quire.app', pathname: '/w/' })).toBe('https://quire.app/w/');
  });
});

describe('stripEmailLinkParams', () => {
  it('removes only the Firebase link parameters and keeps the hash route', () => {
    expect(
      stripEmailLinkParams('https://quire.app/?apiKey=k&oobCode=c&mode=signIn&lang=en&keep=1#/calendar')
    ).toBe('https://quire.app/?keep=1#/calendar');
  });
});

describe('completeEmailLinkSignIn', () => {
  it('signs in, forgets the stored address and cleans the address bar', async () => {
    window.localStorage.setItem(EMAIL_FOR_SIGN_IN_KEY, 'ada@example.com');
    window.history.replaceState(null, '', '/?apiKey=k&oobCode=c&mode=signIn');
    const href = window.location.href;
    firebaseAuth.signInWithEmailLink.mockResolvedValue({ user: { uid: 'u1' } });

    const user = await completeEmailLinkSignIn('ada@example.com');

    expect(firebaseAuth.signInWithEmailLink).toHaveBeenCalledWith({ name: 'test-auth' }, 'ada@example.com', href);
    expect(user).toEqual({ uid: 'u1' });
    expect(getPendingSignInEmail()).toBeNull();
    expect(window.location.search).toBe('');
  });

  it('keeps the link in place when sign-in fails so the user can retry', async () => {
    window.history.replaceState(null, '', '/?apiKey=k&oobCode=c&mode=signIn');
    firebaseAuth.signInWithEmailLink.mockRejectedValue({ code: 'auth/invalid-email' });

    await expect(completeEmailLinkSignIn('wrong@example.com')).rejects.toBeTruthy();
    expect(window.location.search).toContain('oobCode=c');
  });
});

describe('describeAuthError', () => {
  it('explains an expired or used link', () => {
    expect(describeAuthError({ code: 'auth/invalid-action-code' })).toMatch(/expired or was already used/);
  });

  it('never shows raw Firebase messages', () => {
    const err = Object.assign(new Error('Firebase: Error (auth/internal-error).'), { code: 'auth/internal-error' });
    expect(describeAuthError(err)).toBe('Sign-in failed. Please try again.');
  });

  it('keeps our own error messages', () => {
    expect(describeAuthError(new Error('Could not obtain an access token'))).toBe(
      'Could not obtain an access token'
    );
  });
});
