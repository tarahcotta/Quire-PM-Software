import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const authMock = vi.hoisted(() => ({ listener: null as null | ((user: unknown) => void) }));
vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (_auth: unknown, cb: (user: unknown) => void) => {
    authMock.listener = cb;
    return () => {
      authMock.listener = null;
    };
  },
}));
vi.mock('../services/googleAuth', () => ({ auth: {}, signInWithGoogle: vi.fn() }));
vi.mock('../services/accountAuth', () => ({
  completeEmailLinkSignIn: vi.fn(),
  describeAuthError: () => 'error',
  discardEmailSignInLink: vi.fn(),
  getPendingSignInEmail: vi.fn(),
  isEmailSignInLink: () => false,
  sendEmailSignInLink: vi.fn(),
}));

import { AuthGate } from './AuthGate';

beforeEach(() => {
  vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(
    () => [{}] as unknown as DOMRectList
  );
});

function renderGate() {
  const root = document.createElement('div');
  root.id = 'root';
  document.body.appendChild(root);
  return render(
    <AuthGate>
      <p>The app</p>
    </AuthGate>,
    { container: root }
  );
}

afterEach(() => {
  document.getElementById('root')?.remove();
});

describe('AuthGate', () => {
  it('shows neither the app nor the landing page until Firebase has restored the session', () => {
    renderGate();
    expect(screen.getByText('Checking your sign-in…').closest('[role="status"]')).toBeTruthy();
    expect(screen.queryByText('The app')).toBeNull();
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  });

  it('shows the landing page, not the app, to signed-out visitors', async () => {
    const user = userEvent.setup();
    renderGate();
    act(() => authMock.listener?.(null));

    expect(screen.getByRole('heading', { level: 1, name: 'Run your workspace in one place' })).toBeTruthy();
    expect(screen.queryByText('The app')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Sign in to Quire' }));
    expect(screen.getByRole('dialog', { name: 'Sign in to Quire' })).toBeTruthy();
  });

  it('shows the app once signed in, and the landing page again after sign-out', () => {
    renderGate();
    act(() => authMock.listener?.({ uid: 'u1' }));
    expect(screen.getByText('The app')).toBeTruthy();

    act(() => authMock.listener?.(null));
    expect(screen.queryByText('The app')).toBeNull();
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
  });
});
