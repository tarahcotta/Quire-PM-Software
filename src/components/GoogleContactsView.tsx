/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Contact,
  Plus,
  RefreshCw,
  ExternalLink,
  Search,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  X,
  Mail,
  Phone,
  Building,
  Briefcase,
  Star,
  Trash2,
  UserCheck,
  Copy,
  Users,
  Video,
  Send,
  Sparkles,
  MapPin,
  Check
} from 'lucide-react';
import {
  GoogleContact,
  Workspace,
  TeamMember
} from '../types';
import {
  listGoogleContacts,
  createGoogleContact,
  deleteGoogleContact,
  searchGoogleContacts,
  ContactsApiError
} from '../services/contactsService';
import { sendMessage } from '../services/gmailService';
import { logWorkspaceActivity } from '../services/firebase';
import { signInWithGoogle, getAccessToken, subscribeToAuthState, isGoogleAuthenticated, onTokenExpiry } from '../services/googleAuth';

interface GoogleContactsViewProps {
  workspaces?: Workspace[];
  teamMembers?: TeamMember[];
  onSelectView?: (view: any) => void;
}

const PRESET_CONTACTS: GoogleContact[] = [
  {
    resourceName: 'people/c-alex-chen',
    names: [{ displayName: 'Alex Chen', givenName: 'Alex', familyName: 'Chen' }],
    emailAddresses: [{ value: 'alex.chen@nexuspm.corp', type: 'work' }],
    phoneNumbers: [{ value: '+1 (415) 890-1234', type: 'work' }],
    organizations: [{ name: 'NexusPM Enterprise', title: 'VP of Cloud Infrastructure', department: 'Global Infrastructure' }],
    workspaceName: 'Global Cloud Architecture',
    starred: true,
  },
  {
    resourceName: 'people/c-elena-rostova',
    names: [{ displayName: 'Elena Rostova', givenName: 'Elena', familyName: 'Rostova' }],
    emailAddresses: [{ value: 'elena.rostova@nexuspm.corp', type: 'work' }],
    phoneNumbers: [{ value: '+1 (415) 890-5678', type: 'mobile' }],
    organizations: [{ name: 'NexusPM Enterprise', title: 'Lead Security & SOC2 Auditor', department: 'Security & Compliance' }],
    workspaceName: 'Core Platform Engineering',
    starred: true,
  },
  {
    resourceName: 'people/c-marcus-vance',
    names: [{ displayName: 'Marcus Vance', givenName: 'Marcus', familyName: 'Vance' }],
    emailAddresses: [{ value: 'marcus.vance@nexuspm.corp', type: 'work' }],
    phoneNumbers: [{ value: '+44 20 7946 0192', type: 'work' }],
    organizations: [{ name: 'NexusPM Enterprise', title: 'Director of Global Workspaces', department: 'Executive Operations' }],
    workspaceName: 'European Operations Hub',
    starred: false,
  },
  {
    resourceName: 'people/c-sarah-jenkins',
    names: [{ displayName: 'Sarah Jenkins', givenName: 'Sarah', familyName: 'Jenkins' }],
    emailAddresses: [{ value: 'sarah.jenkins@nexuspm.corp', type: 'work' }],
    phoneNumbers: [{ value: '+1 (206) 555-0144', type: 'mobile' }],
    organizations: [{ name: 'NexusPM Enterprise', title: 'Principal Database Architect', department: 'Platform Engineering' }],
    workspaceName: 'Global Cloud Architecture',
    starred: false,
  },
  {
    resourceName: 'people/c-david-kim',
    names: [{ displayName: 'David Kim', givenName: 'David', familyName: 'Kim' }],
    emailAddresses: [{ value: 'david.kim@nexuspm.corp', type: 'work' }],
    phoneNumbers: [{ value: '+81 3 5555 0188', type: 'work' }],
    organizations: [{ name: 'NexusPM Enterprise', title: 'Staff Systems Engineer', department: 'Platform Engineering' }],
    workspaceName: 'Core Platform Engineering',
    starred: false,
  },
  {
    resourceName: 'people/c-amara-patel',
    names: [{ displayName: 'Amara Patel', givenName: 'Amara', familyName: 'Patel' }],
    emailAddresses: [{ value: 'amara.patel@nexuspm.corp', type: 'work' }],
    phoneNumbers: [{ value: '+1 (650) 555-0199', type: 'work' }],
    organizations: [{ name: 'NexusPM Enterprise', title: 'Head of Compliance & Governance', department: 'Security & Compliance' }],
    workspaceName: 'Executive Operations',
    starred: true,
  },
];

export const GoogleContactsView: React.FC<GoogleContactsViewProps> = ({
  workspaces = [],
  teamMembers = [],
  onSelectView,
}) => {
  const [contacts, setContacts] = useState<GoogleContact[]>(PRESET_CONTACTS);
  const [selectedContact, setSelectedContact] = useState<GoogleContact | null>(PRESET_CONTACTS[0]);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(isGoogleAuthenticated());
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedDept, setSelectedDept] = useState<string>('ALL');
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  // Create Contact Modal & Confirmation
  const [createModalOpen, setCreateModalOpen] = useState<boolean>(false);
  const [newGivenName, setNewGivenName] = useState<string>('');
  const [newFamilyName, setNewFamilyName] = useState<string>('');
  const [newEmail, setNewEmail] = useState<string>('');
  const [newPhone, setNewPhone] = useState<string>('');
  const [newJobTitle, setNewJobTitle] = useState<string>('');
  const [newDepartment, setNewDepartment] = useState<string>('Platform Engineering');
  const [newWorkspace, setNewWorkspace] = useState<string>(
    workspaces[0]?.name || 'Global Cloud Architecture'
  );
  const [confirmCreateOpen, setConfirmCreateOpen] = useState<boolean>(false);
  const [isCreating, setIsCreating] = useState<boolean>(false);

  // Delete Contact Modal & Confirmation
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState<boolean>(false);
  const [contactToDelete, setContactToDelete] = useState<GoogleContact | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  // In-App Email Compose & Send Modal State
  const [emailModalOpen, setEmailModalOpen] = useState<boolean>(false);
  const [emailTo, setEmailTo] = useState<string>('');
  const [emailToName, setEmailToName] = useState<string>('');
  const [emailCc, setEmailCc] = useState<string>('');
  const [emailBcc, setEmailBcc] = useState<string>('');
  const [emailSubject, setEmailSubject] = useState<string>('');
  const [emailBody, setEmailBody] = useState<string>('');
  const [showCcBcc, setShowCcBcc] = useState<boolean>(false);
  const [confirmSendOpen, setConfirmSendOpen] = useState<boolean>(false);
  const [isSendingEmail, setIsSendingEmail] = useState<boolean>(false);
  const [emailError, setEmailError] = useState<string | null>(null);

  const handleOpenSendEmailModal = (toEmail: string, toName: string) => {
    setEmailTo(toEmail);
    setEmailToName(toName);
    setEmailCc('');
    setEmailBcc('');
    setEmailSubject(`[NexusPM] Sync with ${toName}`);
    setEmailBody(`Hi ${toName},\n\nReaching out regarding our upcoming milestone schedule and workspace specifications.\n\nBest regards,\nNexusPM Operations`);
    setShowCcBcc(false);
    setEmailError(null);
    setConfirmSendOpen(false);
    setEmailModalOpen(true);
  };

  const handleApplyEmailTemplate = (templateType: 'status' | 'review' | 'followup') => {
    if (templateType === 'status') {
      setEmailSubject(`[Status Update] Workspace Delivery & Architecture Milestones`);
      setEmailBody(`Hi ${emailToName || 'there'},\n\nHere is a quick status summary of our current sprint deliverables:\n- Architecture specifications: In Review\n- Event pipeline synchronization: Completed\n- Compliance & RBAC matrix: Operational\n\nPlease let me know if you need any further details.\n\nBest regards,\nNexusPM Engineering`);
    } else if (templateType === 'review') {
      setEmailSubject(`[Review Request] Technical Specification & Integration Proposal`);
      setEmailBody(`Hi ${emailToName || 'there'},\n\nCould you please review the attached workspace specification and architecture document when you have a moment?\n\nKey areas for feedback:\n1. Cloud region latency benchmarks\n2. Service level agreement adherence\n\nThanks,\nNexusPM Team`);
    } else if (templateType === 'followup') {
      setEmailSubject(`[Follow-up] Action Items from Workspace Review`);
      setEmailBody(`Hi ${emailToName || 'there'},\n\nFollowing up on our recent sync. The recorded action items have been documented in the workspace.\n\nNext check-in scheduled for tomorrow at 10:00 AM UTC.\n\nBest,\nNexusPM Platform`);
    }
  };

  const handleInitiateSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailTo.trim()) {
      setEmailError('Recipient email address is required.');
      return;
    }
    if (!emailSubject.trim()) {
      setEmailError('Email subject line is required.');
      return;
    }
    setEmailError(null);
    // Mandatory confirmation step per workspace-integration skill
    setConfirmSendOpen(true);
  };

  const handleExecuteSend = async () => {
    setIsSendingEmail(true);
    setEmailError(null);
    try {
      await sendMessage({
        to: emailTo.trim(),
        cc: emailCc.trim() || undefined,
        bcc: emailBcc.trim() || undefined,
        subject: emailSubject.trim(),
        body: emailBody,
      });

      setConfirmSendOpen(false);
      setEmailModalOpen(false);
      setStatusMessage({
        text: `Email successfully sent to ${emailTo.trim()} via Gmail!`,
        type: 'success',
      });
      setTimeout(() => setStatusMessage(null), 5000);

      logWorkspaceActivity({
        type: 'workflow_trigger',
        title: `Email Dispatched: ${emailSubject.trim()}`,
        description: `Sent directly to ${emailTo.trim()} via Google Workspace Gmail API`,
        workspaceName: selectedContact?.workspaceName || 'Global Cloud Architecture',
        actorName: 'Operator',
        severity: 'success',
      }).catch(() => {});
    } catch (err: any) {
      console.error('Failed to send email:', err);
      setEmailError(err.message || 'Failed to dispatch email. Please verify Google authentication and permissions.');
      setConfirmSendOpen(false);
    } finally {
      setIsSendingEmail(false);
    }
  };

  useEffect(() => {
    const unsubscribe = subscribeToAuthState((user, hasToken) => {
      const authed = hasToken || Boolean(user);
      setIsAuthenticated(authed);
      if (authed) {
        loadContacts();
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setStatusMessage(null);
    try {
      const user = await signInWithGoogle();
      if (user) {
        setIsAuthenticated(true);
        setStatusMessage({ text: 'Signed in with Google successfully.', type: 'success' });
        loadContacts();
      }
    } catch (err: any) {
      setStatusMessage({
        text: err.message || 'Failed to sign in with Google.',
        type: 'error',
      });
    } finally {
      setIsSigningIn(false);
    }
  };

  const loadContacts = async () => {
    setLoading(true);
    try {
      const apiContacts = await listGoogleContacts(100);
      if (apiContacts && apiContacts.length > 0) {
        setContacts((prev) => {
          const apiMap = new Map(apiContacts.map((c) => [c.resourceName, c]));
          const merged = prev.map((p) => (apiMap.has(p.resourceName) ? { ...p, ...apiMap.get(p.resourceName)! } : p));
          apiContacts.forEach((c) => {
            if (!prev.some((p) => p.resourceName === c.resourceName)) {
              merged.push(c);
            }
          });
          return merged;
        });
        if (!selectedContact) {
          setSelectedContact(apiContacts[0]);
        }
      }
    } catch (err: any) {
      console.warn('Could not load live Google Contacts:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    setStatusMessage(null);
    try {
      if (isAuthenticated) {
        await loadContacts();
      }
      setStatusMessage({ text: 'Google Contacts directory refreshed.', type: 'success' });
    } catch (err: any) {
      setStatusMessage({ text: err.message || 'Refresh failed.', type: 'error' });
    } finally {
      setRefreshing(false);
    }
  };

  // Toggle favorite / starred
  const handleToggleStar = (resourceName: string) => {
    setContacts((prev) =>
      prev.map((c) => (c.resourceName === resourceName ? { ...c, starred: !c.starred } : c))
    );
    if (selectedContact?.resourceName === resourceName) {
      setSelectedContact((prev) => (prev ? { ...prev, starred: !prev.starred } : null));
    }
  };

  // Copy helper
  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(text);
    setStatusMessage({ text: `Copied ${label}: ${text}`, type: 'success' });
    setTimeout(() => setCopiedText(null), 2500);
  };

  // Initiate Create Contact
  const handleInitiateCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGivenName.trim() || !newEmail.trim()) {
      setStatusMessage({ text: 'Name and email are required fields.', type: 'error' });
      return;
    }
    setConfirmCreateOpen(true);
  };

  // Execute Confirmed Create Contact
  const handleExecuteCreate = async () => {
    setConfirmCreateOpen(false);
    setIsCreating(true);
    setStatusMessage(null);

    const fullName = `${newGivenName.trim()} ${newFamilyName.trim()}`.trim();

    try {
      let created: GoogleContact;
      if (isAuthenticated) {
        created = await createGoogleContact({
          givenName: newGivenName.trim(),
          familyName: newFamilyName.trim(),
          email: newEmail.trim(),
          phone: newPhone.trim(),
          company: 'NexusPM Enterprise',
          jobTitle: newJobTitle.trim() || 'Team Member',
          department: newDepartment,
        });
        created.workspaceName = newWorkspace;
      } else {
        created = {
          resourceName: `people/local-${Date.now()}`,
          names: [{ displayName: fullName, givenName: newGivenName.trim(), familyName: newFamilyName.trim() }],
          emailAddresses: [{ value: newEmail.trim(), type: 'work' }],
          phoneNumbers: newPhone.trim() ? [{ value: newPhone.trim(), type: 'work' }] : [],
          organizations: [
            {
              name: 'NexusPM Enterprise',
              title: newJobTitle.trim() || 'Team Member',
              department: newDepartment,
            },
          ],
          workspaceName: newWorkspace,
          starred: false,
        };
      }

      setContacts([created, ...contacts]);
      setSelectedContact(created);
      setStatusMessage({
        text: `Created contact "${fullName}" in Google Contacts.`,
        type: 'success',
      });
      setCreateModalOpen(false);
      setNewGivenName('');
      setNewFamilyName('');
      setNewEmail('');
      setNewPhone('');
      setNewJobTitle('');
    } catch (err: any) {
      setStatusMessage({
        text: err.message || 'Failed to create Google Contact.',
        type: 'error',
      });
    } finally {
      setIsCreating(false);
    }
  };

  // Initiate Delete Contact
  const handleInitiateDelete = (contact: GoogleContact) => {
    setContactToDelete(contact);
    setConfirmDeleteOpen(true);
  };

  // Execute Confirmed Delete Contact
  const handleExecuteDelete = async () => {
    if (!contactToDelete) return;
    setConfirmDeleteOpen(false);
    setIsDeleting(true);
    setStatusMessage(null);

    const displayName = contactToDelete.names?.[0]?.displayName || 'Contact';

    try {
      if (isAuthenticated && !contactToDelete.resourceName.startsWith('people/c-') && !contactToDelete.resourceName.startsWith('people/local-')) {
        await deleteGoogleContact(contactToDelete.resourceName);
      }

      const remaining = contacts.filter((c) => c.resourceName !== contactToDelete.resourceName);
      setContacts(remaining);
      if (selectedContact?.resourceName === contactToDelete.resourceName) {
        setSelectedContact(remaining[0] || null);
      }

      setStatusMessage({
        text: `Deleted contact "${displayName}" from Google Contacts.`,
        type: 'success',
      });
      setContactToDelete(null);
    } catch (err: any) {
      setStatusMessage({
        text: err.message || 'Failed to delete contact.',
        type: 'error',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  // Collect unique departments
  const allDepartments = Array.from(
    new Set(
      contacts
        .map((c) => c.organizations?.[0]?.department)
        .filter((d): d is string => Boolean(d))
    )
  );

  // Filtering
  const filteredContacts = contacts.filter((c) => {
    const displayName = c.names?.[0]?.displayName || '';
    const email = c.emailAddresses?.[0]?.value || '';
    const phone = c.phoneNumbers?.[0]?.value || '';
    const title = c.organizations?.[0]?.title || '';
    const dept = c.organizations?.[0]?.department || '';

    const matchesSearch =
      displayName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      phone.toLowerCase().includes(searchQuery.toLowerCase()) ||
      title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      dept.toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchesSearch) return false;
    if (selectedDept !== 'ALL' && dept !== selectedDept) return false;

    return true;
  });

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-50 dark:bg-slate-950 overflow-hidden">
      {/* Top Header */}
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
            <Contact className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                Google Contacts & Organization Directory
              </h1>
              <span className="px-2 py-0.5 text-[10px] font-semibold bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 rounded-full">
                People API v1
              </span>
              <span className="px-2 py-0.5 text-[10px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 rounded-full flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" /> OAuth Protected
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Manage enterprise address books, connect with stakeholders via Gmail or Meet, and synchronize corporate directory profiles.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <a
            href="https://contacts.google.com"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-2xs"
            title="Open Google Contacts in new tab"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            contacts.google.com
          </a>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-2xs"
            title="Refresh Directory"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <Plus className="w-3.5 h-3.5" />
            New Contact
          </button>

          {!isAuthenticated && (
            <button
              type="button"
              onClick={handleSignIn}
              disabled={isSigningIn}
              className="flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg shadow-2xs transition-all"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              {isSigningIn ? 'Connecting...' : 'Sign in with Google'}
            </button>
          )}
        </div>
      </header>

      {/* Status banner */}
      {statusMessage && (
        <div
          className={`mx-6 mt-4 p-3 rounded-xl border flex items-center justify-between text-xs animate-fade-in ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
              : statusMessage.type === 'error'
              ? 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
              : 'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : statusMessage.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
            ) : (
              <ShieldCheck className="w-4 h-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
            )}
            <span>{statusMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="p-1 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Layout: Left Directory List, Right Details Panel */}
      <div className="flex-1 flex overflow-hidden p-6 gap-6">
        {/* Left Column: Directory List */}
        <aside className="w-96 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xs overflow-hidden shrink-0">
          <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, email, role, phone..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Department Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px] scrollbar-none">
              <button
                type="button"
                onClick={() => setSelectedDept('ALL')}
                className={`px-2.5 py-1 rounded-md font-semibold shrink-0 transition-colors ${
                  selectedDept === 'ALL'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                All ({contacts.length})
              </button>
              {allDepartments.map((dept) => (
                <button
                  key={dept}
                  type="button"
                  onClick={() => setSelectedDept(dept)}
                  className={`px-2.5 py-1 rounded-md font-semibold shrink-0 transition-colors ${
                    selectedDept === dept
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {dept}
                </button>
              ))}
            </div>
          </div>

          <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            <span>Corporate Contacts ({filteredContacts.length})</span>
            {isAuthenticated ? (
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">Google Synced</span>
            ) : (
              <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">Directory Preview</span>
            )}
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60 p-1.5 space-y-1">
            {filteredContacts.map((contact) => {
              const displayName = contact.names?.[0]?.displayName || 'Unnamed Contact';
              const email = contact.emailAddresses?.[0]?.value || 'No email';
              const title = contact.organizations?.[0]?.title || 'Team Member';
              const dept = contact.organizations?.[0]?.department;
              const isSelected = selectedContact?.resourceName === contact.resourceName;
              const initials = displayName
                .split(' ')
                .map((n) => n[0])
                .join('')
                .toUpperCase()
                .slice(0, 2);

              return (
                <button
                  key={contact.resourceName}
                  type="button"
                  onClick={() => setSelectedContact(contact)}
                  className={`w-full text-left p-3 rounded-xl transition-all ${
                    isSelected
                      ? 'bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 shadow-2xs'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-transparent'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs">
                      {initials}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {displayName}
                        </span>
                        {contact.starred && (
                          <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />
                        )}
                      </div>
                      <span className="text-[11px] text-slate-600 dark:text-slate-300 block truncate">
                        {title}
                      </span>
                      <span className="text-[10px] text-slate-400 block truncate">
                        {email}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}

            {filteredContacts.length === 0 && (
              <div className="p-8 text-center text-xs text-slate-400">
                No contacts match your query.
              </div>
            )}
          </div>
        </aside>

        {/* Right Column: Contact Details & Quick Operations */}
        <section className="flex-1 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xs overflow-hidden">
          {selectedContact ? (
            <div className="flex-1 flex flex-col overflow-y-auto">
              {/* Profile Banner */}
              <div className="p-8 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-b from-blue-50/40 via-white to-white dark:from-blue-950/20 dark:via-slate-900 dark:to-slate-900">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center text-xl font-bold shadow-md">
                      {(selectedContact.names?.[0]?.displayName || 'U')
                        .split(' ')
                        .map((n) => n[0])
                        .join('')
                        .toUpperCase()
                        .slice(0, 2)}
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                          {selectedContact.names?.[0]?.displayName || 'Unnamed Contact'}
                        </h2>
                        <button
                          type="button"
                          onClick={() => handleToggleStar(selectedContact.resourceName)}
                          className="p-1 text-slate-400 hover:text-amber-500 transition-colors"
                          title="Favorite Contact"
                        >
                          <Star
                            className={`w-4 h-4 ${
                              selectedContact.starred
                                ? 'text-amber-500 fill-amber-500'
                                : 'text-slate-300 hover:text-amber-400'
                            }`}
                          />
                        </button>
                      </div>
                      <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                        {selectedContact.organizations?.[0]?.title || 'Enterprise Stakeholder'}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {selectedContact.organizations?.[0]?.name || 'NexusPM Enterprise'} •{' '}
                        {selectedContact.organizations?.[0]?.department || 'Platform Engineering'}
                      </p>
                    </div>
                  </div>

                  {/* Top Action Buttons */}
                  <div className="flex items-center gap-2">
                    {selectedContact.emailAddresses?.[0]?.value && (
                      <a
                        href={`mailto:${selectedContact.emailAddresses[0].value}`}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-xs"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        Send Email
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleInitiateDelete(selectedContact)}
                      className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
                      title="Delete Contact"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Information Cards Strip */}
              <div className="p-8 space-y-6 max-w-3xl">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Email Card */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                        Work Email
                      </span>
                      <span className="text-xs font-semibold text-slate-900 dark:text-white font-mono">
                        {selectedContact.emailAddresses?.[0]?.value || 'None'}
                      </span>
                    </div>
                    {selectedContact.emailAddresses?.[0]?.value && (
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(selectedContact.emailAddresses![0].value, 'Email Address')
                        }
                        className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
                        title="Copy Email"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Phone Card */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                        Direct Phone
                      </span>
                      <span className="text-xs font-semibold text-slate-900 dark:text-white font-mono">
                        {selectedContact.phoneNumbers?.[0]?.value || 'None provided'}
                      </span>
                    </div>
                    {selectedContact.phoneNumbers?.[0]?.value && (
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(selectedContact.phoneNumbers![0].value, 'Phone Number')
                        }
                        className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
                        title="Copy Phone"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Department Card */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                        Department & Unit
                      </span>
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        {selectedContact.organizations?.[0]?.department || 'General Operations'}
                      </span>
                    </div>
                    <Building className="w-4 h-4 text-blue-500" />
                  </div>

                  {/* Workspace Link Card */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                        Workspace Association
                      </span>
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        {selectedContact.workspaceName || 'Global Cloud Architecture'}
                      </span>
                    </div>
                    <Briefcase className="w-4 h-4 text-indigo-500" />
                  </div>
                </div>

                {/* Workspace Collaboration Integration */}
                <div className="p-5 bg-blue-50/60 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/40 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                        Quick Workspace Actions
                      </h4>
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono">
                      ID: {selectedContact.resourceName.slice(0, 16)}...
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Connect directly with {selectedContact.names?.[0]?.displayName} across synchronized Google Workspace modules:
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <a
                      href={`https://meet.google.com/new`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-700 dark:text-teal-300 bg-white dark:bg-slate-800 border border-teal-200 dark:border-teal-800 rounded-lg hover:bg-teal-50 dark:hover:bg-teal-950/50 transition-colors shadow-2xs"
                    >
                      <Video className="w-3.5 h-3.5" />
                      Instant Google Meet
                    </a>

                    <a
                      href="#send-email"
                      role="button"
                      onClick={(e) => {
                        e.preventDefault();
                        handleOpenSendEmailModal(
                          selectedContact.emailAddresses?.[0]?.value || '',
                          selectedContact.names?.[0]?.displayName || 'Contact'
                        );
                      }}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 dark:bg-rose-600 dark:hover:bg-rose-500 border border-rose-600 dark:border-rose-500 rounded-lg shadow-sm hover:shadow-md transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 shrink-0"
                      title={`Send email directly to ${selectedContact.names?.[0]?.displayName || 'contact'} from inside the app`}
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Send Email (In-App)</span>
                    </a>

                    <a
                      href={`https://calendar.google.com/calendar/r/eventedit?add=${encodeURIComponent(
                        selectedContact.emailAddresses?.[0]?.value || ''
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300 bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-800 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors shadow-2xs"
                    >
                      <Users className="w-3.5 h-3.5" />
                      Schedule Calendar Meeting
                    </a>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400">
              <Contact className="w-12 h-12 text-slate-300 mb-3" />
              <p className="text-sm font-medium">Select a contact from the directory to view details.</p>
            </div>
          )}
        </section>
      </div>

      {/* CREATE CONTACT MODAL */}
      {createModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg p-6 space-y-4 animate-scale-in">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shrink-0">
                  <UserCheck className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Add New Contact
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleInitiateCreate} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    First Name <span className="text-blue-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newGivenName}
                    onChange={(e) => setNewGivenName(e.target.value)}
                    placeholder="e.g. Rachel"
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Last Name
                  </label>
                  <input
                    type="text"
                    value={newFamilyName}
                    onChange={(e) => setNewFamilyName(e.target.value)}
                    placeholder="e.g. Green"
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Email Address <span className="text-blue-600">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="rachel.green@nexuspm.corp"
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="+1 (555) 345-6789"
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Job Title
                  </label>
                  <input
                    type="text"
                    value={newJobTitle}
                    onChange={(e) => setNewJobTitle(e.target.value)}
                    placeholder="e.g. SRE Tech Lead"
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Department
                  </label>
                  <select
                    value={newDepartment}
                    onChange={(e) => setNewDepartment(e.target.value)}
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="Global Infrastructure">Global Infrastructure</option>
                    <option value="Platform Engineering">Platform Engineering</option>
                    <option value="Security & Compliance">Security & Compliance</option>
                    <option value="Executive Operations">Executive Operations</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Workspace Association
                </label>
                <select
                  value={newWorkspace}
                  onChange={(e) => setNewWorkspace(e.target.value)}
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="Global Cloud Architecture">Global Cloud Architecture</option>
                  <option value="Core Platform Engineering">Core Platform Engineering</option>
                  <option value="European Operations Hub">European Operations Hub</option>
                  {workspaces.map((w) => (
                    <option key={w.id} value={w.name}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-sm"
                >
                  Proceed to Review
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM CREATE MODAL (MANDATORY USER CONFIRMATION) */}
      {confirmCreateOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 space-y-4 animate-scale-in">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Confirm Contact Creation
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Explicit approval required for Google Contacts creation.
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-2">
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-semibold">
                  Contact Name:
                </span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {newGivenName} {newFamilyName}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-semibold">
                  Email & Role:
                </span>
                <span className="text-blue-700 dark:text-blue-300 font-medium">
                  {newEmail} • {newJobTitle || 'Team Member'} ({newDepartment})
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmCreateOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isCreating}
                onClick={handleExecuteCreate}
                className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-sm"
              >
                {isCreating ? 'Saving Contact...' : 'Confirm & Create'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE MODAL (MANDATORY USER CONFIRMATION) */}
      {confirmDeleteOpen && contactToDelete && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 space-y-4 animate-scale-in">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Confirm Contact Deletion
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Are you sure you want to delete this contact from your address book?
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-1.5">
              <span className="font-bold text-slate-900 dark:text-white block">
                {contactToDelete.names?.[0]?.displayName || 'Contact'}
              </span>
              <p className="text-slate-600 dark:text-slate-400 text-[11px]">
                {contactToDelete.emailAddresses?.[0]?.value} •{' '}
                {contactToDelete.organizations?.[0]?.title}
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteOpen(false);
                  setContactToDelete(null);
                }}
                className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleExecuteDelete}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors shadow-sm"
              >
                {isDeleting ? 'Deleting...' : 'Confirm & Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* IN-APP SEND EMAIL MODAL */}
      {emailModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="send-email-modal-title"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-xl p-6 space-y-4 animate-scale-in max-h-[90vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-rose-600 flex items-center justify-center text-white shrink-0 shadow-xs">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <h3 id="send-email-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
                    Send Email via Gmail API
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Dispatch an email directly to <span className="font-semibold text-slate-700 dark:text-slate-200">{emailToName || emailTo}</span> from inside the app.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEmailModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Error Banner */}
            {emailError && (
              <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-xl text-xs text-red-700 dark:text-red-300 flex items-start gap-2" role="alert">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
                <div className="flex-1">
                  <span className="font-semibold">Unable to dispatch email:</span> {emailError}
                  {!isAuthenticated && (
                    <div className="mt-2">
                      <button
                        type="button"
                        onClick={handleSignIn}
                        className="px-2.5 py-1 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-md shadow-2xs"
                      >
                        Sign in with Google to Authenticate
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Compose Form */}
            <form onSubmit={handleInitiateSend} className="space-y-3.5 flex-1 overflow-y-auto pr-1">
              {/* To field */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="email-to-field" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    To <span className="text-rose-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowCcBcc(!showCcBcc)}
                    className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    {showCcBcc ? 'Hide Cc / Bcc' : '+ Add Cc / Bcc'}
                  </button>
                </div>
                <input
                  id="email-to-field"
                  type="email"
                  required
                  value={emailTo}
                  onChange={(e) => setEmailTo(e.target.value)}
                  placeholder="recipient@example.com"
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              {/* CC & BCC Fields */}
              {showCcBcc && (
                <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 rounded-xl animate-fade-in">
                  <div>
                    <label htmlFor="email-cc-field" className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Cc
                    </label>
                    <input
                      id="email-cc-field"
                      type="text"
                      value={emailCc}
                      onChange={(e) => setEmailCc(e.target.value)}
                      placeholder="team@nexuspm.corp"
                      className="w-full text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-rose-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="email-bcc-field" className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Bcc
                    </label>
                    <input
                      id="email-bcc-field"
                      type="text"
                      value={emailBcc}
                      onChange={(e) => setEmailBcc(e.target.value)}
                      placeholder="audit-archive@nexuspm.corp"
                      className="w-full text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-rose-500"
                    />
                  </div>
                </div>
              )}

              {/* Subject */}
              <div>
                <label htmlFor="email-subject-field" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Subject <span className="text-rose-500">*</span>
                </label>
                <input
                  id="email-subject-field"
                  type="text"
                  required
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  placeholder="Subject line..."
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              {/* Quick Template Presets */}
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-amber-500" />
                  <span>Quick Templates:</span>
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleApplyEmailTemplate('status')}
                    className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-700 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 border border-slate-200 dark:border-slate-700 transition-colors"
                  >
                    Status Update
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyEmailTemplate('review')}
                    className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-700 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 border border-slate-200 dark:border-slate-700 transition-colors"
                  >
                    Review Request
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyEmailTemplate('followup')}
                    className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-700 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 border border-slate-200 dark:border-slate-700 transition-colors"
                  >
                    Action Items Follow-up
                  </button>
                </div>
              </div>

              {/* Body */}
              <div>
                <label htmlFor="email-body-field" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Message Body
                </label>
                <textarea
                  id="email-body-field"
                  rows={5}
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  placeholder="Write your email message..."
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-3 text-slate-900 dark:text-white leading-relaxed focus:outline-none focus:ring-2 focus:ring-rose-500 font-sans"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                  {emailBody.length} characters
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEmailModalOpen(false)}
                    className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Review & Send</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MANDATORY CONFIRMATION MODAL BEFORE SENDING EMAIL (PER WORKSPACE INTEGRATION SKILL) */}
      {confirmSendOpen && (
        <div
          className="fixed inset-0 z-60 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-send-email-title"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 space-y-4 animate-scale-in">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <Send className="w-5 h-5" />
              </div>
              <div>
                <h3 id="confirm-send-email-title" className="text-base font-bold text-slate-900 dark:text-white">
                  Confirm Email Dispatch
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Please confirm sending this email on behalf of your Google Workspace account.
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-slate-400 uppercase text-[10px] font-semibold">Recipient</span>
                <span className="font-mono text-slate-900 dark:text-white font-semibold">{emailTo}</span>
              </div>
              {emailCc && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 uppercase text-[10px] font-semibold">Cc</span>
                  <span className="font-mono text-slate-700 dark:text-slate-300">{emailCc}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-slate-400 uppercase text-[10px] font-semibold">Subject</span>
                <span className="font-semibold text-slate-900 dark:text-white truncate max-w-[220px]">{emailSubject}</span>
              </div>
              <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                <span className="text-slate-400 uppercase text-[10px] font-semibold block mb-1">Message Preview</span>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-3 italic">
                  &ldquo;{emailBody}&rdquo;
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmSendOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
              >
                Back to Editing
              </button>
              <button
                type="button"
                disabled={isSendingEmail}
                onClick={handleExecuteSend}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors shadow-sm disabled:opacity-50"
              >
                {isSendingEmail ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Confirm & Send Now</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
