/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useId, useRef, useState } from 'react';
import { MailCheck, RefreshCw } from 'lucide-react';
import { Dialog } from './ui/Dialog';
import { signInWithGoogle } from '../services/googleAuth';
import {
  completeEmailLinkSignIn,
  describeAuthError,
  discardEmailSignInLink,
  getPendingSignInEmail,
  isEmailSignInLink,
  sendEmailSignInLink,
} from '../services/accountAuth';

const INPUT_CLASS =
  'w-full rounded-lg border bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500';
const PRIMARY_BUTTON_CLASS =
  'w-full inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900';
const SECONDARY_BUTTON_CLASS =
  'w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 px-4 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500';
const PANEL_CLASS =
  'w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5 animate-scale-in';

export const GoogleLogo: React.FC = () => (
  <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
    <path
      fill="#EA4335"
      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
    />
    <path
      fill="#4285F4"
      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
    />
    <path
      fill="#FBBC05"
      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
    />
    <path
      fill="#34A853"
      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
    />
  </svg>
);

type EmailFieldProps = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  error: string | null;
  errorId: string;
  inputRef?: React.RefObject<HTMLInputElement | null>;
};

/** Labelled email input whose error is tied to it with aria-describedby. */
const EmailField: React.FC<EmailFieldProps> = ({ id, value, onChange, error, errorId, inputRef }) => (
  <div className="space-y-1.5">
    <label htmlFor={id} className="block text-sm font-medium text-slate-800 dark:text-slate-200">
      Email address
    </label>
    <input
      ref={inputRef}
      id={id}
      type="email"
      name="email"
      autoComplete="email"
      inputMode="email"
      spellCheck={false}
      required
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? errorId : undefined}
      className={`${INPUT_CLASS} ${error ? 'border-rose-500' : 'border-slate-300 dark:border-slate-700'}`}
    />
    {error && (
      <p id={errorId} role="alert" className="text-sm text-rose-700 dark:text-rose-400">
        {error}
      </p>
    )}
  </div>
);

type SignInPanelProps = {
  titleId: string;
  descriptionId: string;
  /** h1 on the full-page sign-in screen, h2 inside a dialog. */
  headingLevel?: 'h1' | 'h2';
  /** Called after Google sign-in succeeds. */
  onSignedIn?: () => void;
  /** Shows Cancel / Done buttons that call this (dialog use only). */
  onCancel?: () => void;
};

/** "Sign in to Quire": Google, or a one-time sign-in link sent by email. */
export const SignInPanel: React.FC<SignInPanelProps> = ({
  titleId,
  descriptionId,
  headingLevel = 'h2',
  onSignedIn,
  onCancel,
}) => {
  const Heading = headingLevel;
  const emailId = useId();
  const emailErrorId = useId();
  const googleErrorId = useId();

  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isGoogleBusy, setIsGoogleBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const sentHeadingRef = useRef<HTMLHeadingElement | null>(null);

  // Move focus to the confirmation so screen readers announce it.
  useEffect(() => {
    if (sentTo) sentHeadingRef.current?.focus();
  }, [sentTo]);

  const handleGoogle = async () => {
    setIsGoogleBusy(true);
    setGoogleError(null);
    try {
      await signInWithGoogle();
      onSignedIn?.();
    } catch (err) {
      setGoogleError(describeAuthError(err));
    } finally {
      setIsGoogleBusy(false);
    }
  };

  const handleSendLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const address = email.trim();
    if (!address) {
      setEmailError('Enter your email address.');
      emailInputRef.current?.focus();
      return;
    }
    setIsSending(true);
    setEmailError(null);
    try {
      await sendEmailSignInLink(address);
      setSentTo(address);
    } catch (err) {
      setEmailError(describeAuthError(err));
      emailInputRef.current?.focus();
    } finally {
      setIsSending(false);
    }
  };

  const busy = isSending || isGoogleBusy;

  return (
    <>
      {sentTo ? (
        <div className="space-y-4 text-center">
          <MailCheck className="w-10 h-10 mx-auto text-indigo-500" aria-hidden="true" />
          <Heading
            id={titleId}
            ref={sentHeadingRef}
            tabIndex={-1}
            className="text-lg font-semibold text-slate-900 dark:text-white focus-visible:outline-none"
          >
            Check your email
          </Heading>
          <p id={descriptionId} className="text-sm text-slate-600 dark:text-slate-300">
            We sent a sign-in link to <strong className="break-all">{sentTo}</strong>. Open it on this device
            to finish signing in. The link works once.
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            No email? Check your spam folder, or send it again.
          </p>
          <div className="space-y-2">
            <button type="button" onClick={() => setSentTo(null)} className={SECONDARY_BUTTON_CLASS}>
              Use a different email
            </button>
            {onCancel && (
              <button type="button" onClick={onCancel} className={PRIMARY_BUTTON_CLASS}>
                Done
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="space-y-1">
            <Heading id={titleId} className="text-lg font-semibold text-slate-900 dark:text-white">
              Sign in to Quire
            </Heading>
            <p id={descriptionId} className="text-sm text-slate-600 dark:text-slate-300">
              Use your Google account, or get a one-time sign-in link by email. No password needed.
            </p>
          </div>

          <div className="space-y-1.5">
            <button
              type="button"
              onClick={handleGoogle}
              disabled={busy}
              aria-describedby={googleError ? googleErrorId : undefined}
              className={SECONDARY_BUTTON_CLASS}
            >
              {isGoogleBusy ? (
                <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <GoogleLogo />
              )}
              <span>{isGoogleBusy ? 'Waiting for Google…' : 'Continue with Google'}</span>
            </button>
            {googleError && (
              <p id={googleErrorId} role="alert" className="text-sm text-rose-700 dark:text-rose-400">
                {googleError}
              </p>
            )}
          </div>

          <div
            className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400"
            aria-hidden="true"
          >
            <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
            or
            <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
          </div>

          <form onSubmit={handleSendLink} noValidate className="space-y-3">
            <EmailField
              id={emailId}
              value={email}
              onChange={setEmail}
              error={emailError}
              errorId={emailErrorId}
              inputRef={emailInputRef}
            />
            <button type="submit" disabled={busy} className={PRIMARY_BUTTON_CLASS}>
              {isSending && <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{isSending ? 'Sending link…' : 'Email me a sign-in link'}</span>
            </button>
          </form>

          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="w-full text-sm text-slate-600 dark:text-slate-300 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded"
            >
              Cancel
            </button>
          )}
        </>
      )}
    </>
  );
};

type SignInDialogProps = {
  isOpen: boolean;
  onClose: () => void;
};

/** The sign-in panel in a modal dialog. */
export const SignInDialog: React.FC<SignInDialogProps> = ({ isOpen, onClose }) => {
  const titleId = useId();
  const descriptionId = useId();
  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      labelledBy={titleId}
      describedBy={descriptionId}
      closeOnBackdropClick={false}
      className={PANEL_CLASS}
    >
      {/* Unmounted while closed, so each opening starts fresh. */}
      {isOpen && (
        <SignInPanel titleId={titleId} descriptionId={descriptionId} onSignedIn={onClose} onCancel={onClose} />
      )}
    </Dialog>
  );
};

/**
 * Finishes sign-in when the app is opened from a sign-in email. Mount once.
 * Signs in straight away when this browser sent the link; otherwise (link
 * opened on another device) asks for the address first, as Firebase requires.
 */
export const EmailLinkSignInHandler: React.FC = () => {
  const titleId = useId();
  const descriptionId = useId();
  const emailId = useId();
  const emailErrorId = useId();

  const [needsEmail, setNeedsEmail] = useState(false);
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current || !isEmailSignInLink()) return;
    started.current = true;
    const stored = getPendingSignInEmail();
    if (!stored) {
      setNeedsEmail(true);
      return;
    }
    completeEmailLinkSignIn(stored).catch((err) => {
      // Keep the link in the URL so the user can retry with another address.
      setEmail(stored);
      setError(describeAuthError(err));
      setNeedsEmail(true);
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError('Enter the email address the link was sent to.');
      emailInputRef.current?.focus();
      return;
    }
    setIsBusy(true);
    setError(null);
    try {
      await completeEmailLinkSignIn(email);
      setNeedsEmail(false);
    } catch (err) {
      setError(describeAuthError(err));
      emailInputRef.current?.focus();
    } finally {
      setIsBusy(false);
    }
  };

  const handleCancel = () => {
    discardEmailSignInLink();
    setNeedsEmail(false);
    setNotice('Sign-in cancelled. You can request a new link at any time.');
  };

  return (
    <>
      {/* Polite live region so a silent completion or cancel is still announced. */}
      <p role="status" className="sr-only">
        {notice}
      </p>
      <Dialog
        isOpen={needsEmail}
        onClose={handleCancel}
        labelledBy={titleId}
        describedBy={descriptionId}
        closeOnBackdropClick={false}
        initialFocusRef={emailInputRef}
        className={PANEL_CLASS}
      >
        <div className="space-y-1">
          <h2 id={titleId} className="text-lg font-semibold text-slate-900 dark:text-white">
            Confirm your email
          </h2>
          <p id={descriptionId} className="text-sm text-slate-600 dark:text-slate-300">
            For your security, enter the email address this sign-in link was sent to.
          </p>
        </div>
        <form onSubmit={handleSubmit} noValidate className="space-y-3">
          <EmailField
            id={emailId}
            value={email}
            onChange={setEmail}
            error={error}
            errorId={emailErrorId}
            inputRef={emailInputRef}
          />
          <button type="submit" disabled={isBusy} className={PRIMARY_BUTTON_CLASS}>
            {isBusy && <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>{isBusy ? 'Signing in…' : 'Sign in'}</span>
          </button>
          <button type="button" onClick={handleCancel} className={SECONDARY_BUTTON_CLASS}>
            Cancel
          </button>
        </form>
      </Dialog>
    </>
  );
};
