/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Mail,
  HardDrive,
  FileSpreadsheet,
  FileText,
  Presentation,
  ListTodo,
  MessageSquare,
  Video,
  ListChecks,
  Contact,
  GraduationCap,
  CheckCircle2,
  ChevronDown,
  LogOut,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { User as FirebaseUser } from 'firebase/auth';
import {
  signInWithGoogle,
  signOutGoogle,
  subscribeToAuthState,
  getAccessToken,
  getGoogleUser,
} from '../services/googleAuth';
import { ViewMode } from '../types';

interface CentralGoogleAuthProps {
  onSelectView?: (view: ViewMode) => void;
  className?: string;
}

export const CentralGoogleAuth: React.FC<CentralGoogleAuthProps> = ({
  onSelectView,
  className = '',
}) => {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(getGoogleUser());
  const [hasToken, setHasToken] = useState<boolean>(Boolean(getAccessToken()));
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [isSigningOut, setIsSigningOut] = useState<boolean>(false);
  const [dropdownOpen, setDropdownOpen] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const dropdownRef = useRef<HTMLDivElement | null>(null);

  // Subscribe to global Google auth state changes
  useEffect(() => {
    const unsub = subscribeToAuthState((user, tokenActive) => {
      setCurrentUser(user);
      setHasToken(tokenActive);
    });
    return () => unsub();
  }, []);

  // Handle outside click and ESC key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dropdownOpen) {
        setDropdownOpen(false);
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };

    if (dropdownOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [dropdownOpen]);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setErrorMessage(null);
    try {
      await signInWithGoogle();
      setDropdownOpen(false);
    } catch (err: any) {
      console.warn('Central Google Sign-in error:', err);
      setErrorMessage(err.message || 'Google Sign-in failed. Please try again.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOutGoogle();
      setDropdownOpen(false);
    } catch (err: any) {
      console.warn('Sign out error:', err);
    } finally {
      setIsSigningOut(false);
    }
  };

  const googleWorkspaceServices: Array<{
    id: ViewMode;
    name: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
    accentColor: string;
  }> = [
    { id: 'gmail', name: 'Gmail', description: 'Emails & Communications', icon: Mail, accentColor: 'text-red-500' },
    { id: 'drive', name: 'Google Drive', description: 'Cloud Storage & Files', icon: HardDrive, accentColor: 'text-amber-500' },
    { id: 'docs', name: 'Google Docs', description: 'Documents & Specifications', icon: FileText, accentColor: 'text-blue-500' },
    { id: 'sheets', name: 'Google Sheets', description: 'Spreadsheets & Models', icon: FileSpreadsheet, accentColor: 'text-emerald-500' },
    { id: 'slides', name: 'Google Slides', description: 'Decks & Presentations', icon: Presentation, accentColor: 'text-amber-600' },
    { id: 'tasks', name: 'Google Tasks', description: 'Task Lists & Action Items', icon: ListTodo, accentColor: 'text-blue-600' },
    { id: 'chat', name: 'Google Chat', description: 'Spaces & Direct Messages', icon: MessageSquare, accentColor: 'text-emerald-600' },
    { id: 'meet', name: 'Google Meet', description: 'Video Conferences & Spaces', icon: Video, accentColor: 'text-teal-500' },
    { id: 'forms', name: 'Google Forms', description: 'Audits & Form Responses', icon: ListChecks, accentColor: 'text-purple-500' },
    { id: 'contacts', name: 'Google Contacts', description: 'People & Directory', icon: Contact, accentColor: 'text-blue-400' },
    { id: 'classroom', name: 'Google Classroom', description: 'Courses & Curriculum', icon: GraduationCap, accentColor: 'text-amber-500' },
  ];

  return (
    <div className={`relative inline-block ${className}`} ref={dropdownRef}>
      {/* Trigger Button in Navigation */}
      {hasToken && currentUser ? (
        <button
          type="button"
          onClick={() => setDropdownOpen(!dropdownOpen)}
          aria-expanded={dropdownOpen}
          aria-haspopup="true"
          aria-label="Google Workspace Account Menu"
          className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs font-medium transition-all shadow-2xs group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
        >
          <div className="relative">
            {currentUser.photoURL ? (
              <img
                src={currentUser.photoURL}
                alt={currentUser.displayName || 'Google Account'}
                className="w-5 h-5 rounded-full object-cover border border-emerald-400/40"
              />
            ) : (
              <div className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-[10px]">
                {currentUser.displayName ? currentUser.displayName[0] : 'G'}
              </div>
            )}
            <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500 border border-white dark:border-slate-900" />
          </div>

          <div className="text-left hidden sm:block max-w-[140px] truncate">
            <span className="font-semibold block truncate leading-tight">
              {currentUser.displayName || currentUser.email?.split('@')[0]}
            </span>
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 block font-mono truncate leading-none">
              11 Google APIs
            </span>
          </div>

          <ChevronDown
            className={`w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 transition-transform ${
              dropdownOpen ? 'rotate-180' : ''
            }`}
          />
        </button>
      ) : (
        <button
          type="button"
          onClick={handleSignIn}
          disabled={isSigningIn}
          aria-label="Central Google Workspace Sign-In"
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/80 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-2xs transition-all disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          title="Central Google Workspace Sign-In for Gmail, Drive, Docs, Sheets, Slides, Tasks, Chat, Meet, Forms, Contacts, Classroom"
        >
          {isSigningIn ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-500" />
              <span>Connecting Google...</span>
            </>
          ) : (
            <>
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
              </svg>
              <span className="hidden sm:inline">Sign in with Google</span>
              <span className="sm:hidden">Google</span>
            </>
          )}
        </button>
      )}

      {/* Central Google Workspace Control Dropdown */}
      {dropdownOpen && currentUser && (
        <div
          role="dialog"
          aria-label="Google Workspace Central Account Menu"
          className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-4 z-50 animate-scale-in space-y-4"
        >
          {/* Header Account Info */}
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3 min-w-0">
              {currentUser.photoURL ? (
                <img
                  src={currentUser.photoURL}
                  alt={currentUser.displayName || 'Google Account'}
                  className="w-10 h-10 rounded-full object-cover ring-2 ring-emerald-500/30 shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-sm shrink-0">
                  {currentUser.displayName ? currentUser.displayName[0] : 'G'}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {currentUser.displayName || 'Authorized Google User'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                  {currentUser.email}
                </div>
                <div className="flex items-center gap-1.5 mt-1">
                  <span className="inline-flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-medium bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-500/30">
                    <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                    Single Sign-On Active
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={isSigningOut}
              title="Sign out of Google Workspace"
              aria-label="Sign out of Google Workspace"
              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          {/* Centralized Workspace Integration Banner */}
          <div className="bg-slate-50 dark:bg-slate-950/60 rounded-xl p-3 border border-slate-200/80 dark:border-slate-800 space-y-1">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-white">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-indigo-500" />
                <span>Centralized Workspace Session</span>
              </span>
              <span className="text-[10px] font-mono text-indigo-600 dark:text-indigo-400">11 of 11 Connected</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Your single sign-on authenticates all Google Workspace modules in NexusPM simultaneously.
            </p>
          </div>

          {/* Service Matrix List */}
          <div className="space-y-1 max-h-60 overflow-y-auto pr-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1 py-1">
              Active Workspace Modules
            </div>
            {googleWorkspaceServices.map((service) => {
              const Icon = service.icon;
              return (
                <div
                  key={service.id}
                  className="flex items-center justify-between p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="p-1.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0">
                      <Icon className={`w-3.5 h-3.5 ${service.accentColor}`} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 leading-tight">
                        {service.name}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate leading-tight">
                        {service.description}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" title="Active & Authenticated" />
                    {onSelectView && (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectView(service.id);
                          setDropdownOpen(false);
                        }}
                        className="opacity-0 group-hover:opacity-100 p-1 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 rounded text-[11px] transition-all flex items-center gap-0.5"
                        title={`Open ${service.name}`}
                      >
                        <span>Open</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Footer Controls */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={handleSignIn}
              disabled={isSigningIn}
              className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 flex items-center gap-1.5 text-[11px]"
              title="Refresh access token"
            >
              <RefreshCw className={`w-3 h-3 ${isSigningIn ? 'animate-spin' : ''}`} />
              <span>Refresh Token</span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={isSigningOut}
              className="text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1 text-[11px] font-medium"
            >
              <LogOut className="w-3 h-3" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}

      {/* Error alert toast */}
      {errorMessage && (
        <div className="absolute right-0 mt-2 w-72 bg-rose-50 dark:bg-rose-950/80 border border-rose-200 dark:border-rose-900 rounded-xl p-3 shadow-lg z-50 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2 animate-fade-in">
          <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-semibold">Sign-in Notice</p>
            <p className="text-[11px] mt-0.5 text-rose-600 dark:text-rose-400">{errorMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-rose-400 hover:text-rose-600"
          >
            &times;
          </button>
        </div>
      )}
    </div>
  );
};
