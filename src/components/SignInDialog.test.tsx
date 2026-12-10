import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const services = vi.hoisted(() => ({
  signInWithGoogle: vi.fn(),
  sendEmailSignInLink: vi.fn(),
  completeEmailLinkSignIn: vi.fn(),
  discardEmailSignInLink: vi.fn(),
  getPendingSignInEmail: vi.fn(),
  isEmailSignInLink: vi.fn(),
}));
vi.mock('../services/googleAuth', () => ({ signInWithGoogle: services.signInWithGoogle }));
vi.mock('../services/accountAuth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/accountAuth')>();
  return { describeAuthError: actual.describeAuthError, ...services };
});

import { EmailLinkSignInHandler, SignInDialog } from './SignInDialog';

// jsdom does no layout; see Dialog.test.tsx.
beforeEach(() => {
  vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(function (this: Element) {
    return (this.closest('[hidden]') ? [] : [{}]) as unknown as DOMRectList;
  });
  Object.values(services).forEach((fn) => fn.mockReset());
});

function renderInApp(ui: React.ReactElement) {
  const root = document.createElement('div');
  root.id = 'root';
  document.body.appendChild(root);
  return render(ui, { container: root });
}

afterEach(() => {
  document.getElementById('root')?.remove();
});

describe('SignInDialog', () => {
  it('is a labelled dialog offering Google and an email link', () => {
    renderInApp(<SignInDialog isOpen onClose={() => {}} />);
    expect(screen.getByRole('dialog', { name: 'Sign in to Quire' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeTruthy();
    expect(screen.getByLabelText('Email address')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Email me a sign-in link' })).toBeTruthy();
  });

  it('flags an empty email on the field and keeps focus there', async () => {
    const user = userEvent.setup();
    renderInApp(<SignInDialog isOpen onClose={() => {}} />);

    await user.click(screen.getByRole('button', { name: 'Email me a sign-in link' }));

    const input = screen.getByLabelText('Email address');
    expect(screen.getByRole('alert').textContent).toBe('Enter your email address.');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe(screen.getByRole('alert').id);
    expect(document.activeElement).toBe(input);
    expect(services.sendEmailSignInLink).not.toHaveBeenCalled();
  });

  it('confirms where the link went and moves focus to the confirmation', async () => {
    const user = userEvent.setup();
    services.sendEmailSignInLink.mockResolvedValue(undefined);
    renderInApp(<SignInDialog isOpen onClose={() => {}} />);

    await user.type(screen.getByLabelText('Email address'), 'ada@example.com{Enter}');

    const heading = await screen.findByRole('heading', { name: 'Check your email' });
    expect(services.sendEmailSignInLink).toHaveBeenCalledWith('ada@example.com');
    expect(screen.getByRole('dialog', { name: 'Check your email' }).textContent).toContain('ada@example.com');
    expect(document.activeElement).toBe(heading);
  });

  it('shows a readable error when Google sign-in is cancelled', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    services.signInWithGoogle.mockRejectedValue({ code: 'auth/popup-closed-by-user' });
    renderInApp(<SignInDialog isOpen onClose={onClose} />);

    await user.click(screen.getByRole('button', { name: 'Continue with Google' }));

    expect((await screen.findByRole('alert')).textContent).toMatch(/closed before sign-in finished/);
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('EmailLinkSignInHandler', () => {
  it('does nothing on a normal page load', () => {
    services.isEmailSignInLink.mockReturnValue(false);
    renderInApp(<EmailLinkSignInHandler />);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(services.completeEmailLinkSignIn).not.toHaveBeenCalled();
  });

  it('signs in without asking when this browser sent the link', async () => {
    services.isEmailSignInLink.mockReturnValue(true);
    services.getPendingSignInEmail.mockReturnValue('ada@example.com');
    services.completeEmailLinkSignIn.mockResolvedValue({ uid: 'u1' });
    renderInApp(<EmailLinkSignInHandler />);

    await waitFor(() => expect(services.completeEmailLinkSignIn).toHaveBeenCalledWith('ada@example.com'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('asks for the email when the link was opened on another device', async () => {
    const user = userEvent.setup();
    services.isEmailSignInLink.mockReturnValue(true);
    services.getPendingSignInEmail.mockReturnValue(null);
    services.completeEmailLinkSignIn.mockResolvedValue({ uid: 'u1' });
    renderInApp(<EmailLinkSignInHandler />);

    expect(screen.getByRole('dialog', { name: 'Confirm your email' })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByLabelText('Email address'));

    await user.type(screen.getByLabelText('Email address'), 'ada@example.com{Enter}');

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(services.completeEmailLinkSignIn).toHaveBeenCalledWith('ada@example.com');
  });

  it('cancelling with Escape drops the link and announces it', async () => {
    const user = userEvent.setup();
    services.isEmailSignInLink.mockReturnValue(true);
    services.getPendingSignInEmail.mockReturnValue(null);
    renderInApp(<EmailLinkSignInHandler />);

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(services.discardEmailSignInLink).toHaveBeenCalled();
    expect(screen.getByRole('status').textContent).toMatch(/Sign-in cancelled/);
  });
});
