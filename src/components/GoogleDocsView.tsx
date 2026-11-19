/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  FileText,
  Plus,
  RefreshCw,
  ExternalLink,
  Search,
  Save,
  CheckCircle2,
  AlertCircle,
  FilePlus,
  Layers,
  ShieldCheck,
  Edit3,
  Eye,
  X,
  Sparkles,
  Download,
  BookOpen,
  AlignLeft,
  Clock
} from 'lucide-react';
import { GoogleDocSummary, GoogleDocDetail, DocumentItem, Workspace } from '../types';
import {
  listGoogleDocs,
  getGoogleDocDetails,
  createGoogleDoc,
  updateGoogleDocContent
} from '../services/docsService';
import { signInWithGoogle, getAccessToken, subscribeToAuthState, isGoogleAuthenticated, onTokenExpiry } from '../services/googleAuth';

interface GoogleDocsViewProps {
  documents?: DocumentItem[];
  workspaces?: Workspace[];
}

export const GoogleDocsView: React.FC<GoogleDocsViewProps> = ({
  documents = [],
  workspaces = []
}) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(isGoogleAuthenticated());
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Docs list state
  const [docsList, setDocsList] = useState<GoogleDocSummary[]>([]);
  const [isLoadingList, setIsLoadingList] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Selected Doc & Editor State
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [docDetail, setDocDetail] = useState<GoogleDocDetail | null>(null);
  const [editorText, setEditorText] = useState<string>('');
  const [originalText, setOriginalText] = useState<string>('');
  const [isLoadingDetail, setIsLoadingDetail] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'editor' | 'preview'>('editor');

  // Create Modal State
  const [createModalOpen, setCreateModalOpen] = useState<boolean>(false);
  const [newDocTitle, setNewDocTitle] = useState<string>('');
  const [newDocTemplate, setNewDocTemplate] = useState<'blank' | 'adr' | 'prd' | 'security_policy' | 'status_report'>('adr');
  const [isCreatingDoc, setIsCreatingDoc] = useState<boolean>(false);

  // Export NexusPM Doc State
  const [exportModalOpen, setExportModalOpen] = useState<boolean>(false);
  const [selectedNexusDocId, setSelectedNexusDocId] = useState<string>('');

  // Confirmation Modal for mutating operations (MANDATORY)
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    confirmButtonText: string;
    onConfirm: () => Promise<void>;
  }>({
    isOpen: false,
    title: '',
    description: '',
    confirmButtonText: 'Confirm',
    onConfirm: async () => {},
  });

  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Centralized Auth state listener
  useEffect(() => {
    const unsub = subscribeToAuthState((user, hasToken) => {
      const authed = hasToken || Boolean(user);
      setIsAuthenticated(authed);
      if (!authed) {
        setAuthError(null);
      }
    });
    return () => unsub();
  }, []);

  // Load docs when authenticated
  useEffect(() => {
    if (isAuthenticated) {
      loadDocsList();
    }
  }, [isAuthenticated]);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
      setIsAuthenticated(true);
    } catch (err: any) {
      console.error('Google Sign In failed:', err);
      setAuthError(err.message || 'Failed to authenticate with Google.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const loadDocsList = async () => {
    setIsLoadingList(true);
    setStatusMessage(null);
    try {
      const docs = await listGoogleDocs(40);
      setDocsList(docs);
      if (docs.length > 0 && !selectedDocId) {
        handleSelectDoc(docs[0].id);
      }
    } catch (err: any) {
      console.error('Error listing Google Docs:', err);
      setStatusMessage({ type: 'error', text: err.message || 'Failed to list Google Docs.' });
    } finally {
      setIsLoadingList(false);
    }
  };

  const handleSelectDoc = async (docId: string) => {
    setSelectedDocId(docId);
    setIsLoadingDetail(true);
    try {
      const detail = await getGoogleDocDetails(docId);
      setDocDetail(detail);
      setEditorText(detail.bodyText);
      setOriginalText(detail.bodyText);
    } catch (err: any) {
      console.error('Error loading Google Doc:', err);
      setStatusMessage({ type: 'error', text: err.message || 'Failed to load document content.' });
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const hasUnsavedChanges = editorText !== originalText;

  // Explicit confirmation before saving document changes
  const requestSaveChanges = () => {
    if (!selectedDocId || !docDetail) return;

    setConfirmModal({
      isOpen: true,
      title: 'Update Google Doc Content',
      description: `You are about to save changes to "${docDetail.title}". This will replace the document body in Google Docs with your current editor content (${editorText.length} characters).`,
      confirmButtonText: 'Save to Google Docs',
      onConfirm: async () => {
        try {
          await updateGoogleDocContent(selectedDocId, editorText);
          setOriginalText(editorText);
          const updated = await getGoogleDocDetails(selectedDocId);
          setDocDetail(updated);
          setStatusMessage({ type: 'success', text: `Document "${docDetail.title}" saved successfully.` });
        } catch (err: any) {
          console.error('Save failed:', err);
          setStatusMessage({ type: 'error', text: err.message || 'Failed to save document.' });
        }
      },
    });
  };

  // Explicit confirmation before creating a new Google Doc
  const requestCreateDoc = () => {
    if (!newDocTitle.trim()) return;

    let initialBody = '';
    if (newDocTemplate === 'adr') {
      initialBody = `# Architecture Decision Record: ${newDocTitle.trim()}\n\nStatus: Proposed\nDate: ${new Date().toISOString().split('T')[0]}\nDeciders: Core Engineering Team\n\n## Context and Problem Statement\nDescribe the architectural challenge, constraints, and why a decision is necessary.\n\n## Decision Drivers\n- Enterprise SLA and 99.99% availability\n- Global multi-region data residency (GDPR, SOC2)\n- Developer velocity and cost efficiency\n\n## Considered Options\n1. Option A: Native distributed microservices\n2. Option B: Event-driven cloud mesh\n\n## Decision Outcome\nChosen option: Option B, because it satisfies our low-latency residency requirements with minimal operational overhead.\n\n## Consequences\n- Positive: Zero vendor lock-in for data pipeline\n- Negative: Requires initial observability dashboard setup\n`;
    } else if (newDocTemplate === 'prd') {
      initialBody = `# Product Requirements Document: ${newDocTitle.trim()}\n\nTarget Release: Q3\nAuthor: NexusPM Product Team\nExecutive Sponsor: VP of Engineering\n\n## 1. Executive Summary\nHigh-level product overview, goals, and business justification.\n\n## 2. User Personas & Pain Points\n- Enterprise Architect: Needs multi-cloud residency compliance\n- Project Manager: Needs cross-workspace bridge synchronization\n\n## 3. Key Requirements & Acceptance Criteria\n- [ ] Real-time bi-directional synchronization\n- [ ] Role-based access control with granular permission matrices\n- [ ] Automated SLA breach alerting\n\n## 4. Security & Compliance\nAll data transmitted must adhere to TLS 1.3 in-transit and AES-256 at-rest.\n`;
    } else if (newDocTemplate === 'security_policy') {
      initialBody = `# Enterprise Information Security Policy: ${newDocTitle.trim()}\n\nClassification: Confidential\nScope: All NexusPM Workspaces & Personnel\nReview Frequency: Annual\n\n## 1. Access Control & Identity\nAll accounts require multi-factor authentication (MFA) and least-privilege RBAC assignment.\n\n## 2. Data Classification & Residency\n- Level 1: Public\n- Level 2: Internal Business Data\n- Level 3: Restricted Customer Data (Must remain in regional compliance zones)\n\n## 3. Incident Response & Reporting\nSecurity incidents must be logged and escalated to the Security Operations Center within 15 minutes.\n`;
    } else if (newDocTemplate === 'status_report') {
      initialBody = `# Executive Project Status Report: ${newDocTitle.trim()}\n\nReporting Period: Current Sprint\nOverall Health: GREEN (On Track)\nLead: Technical Project Lead\n\n## Key Milestones Completed\n- Completed Google Workspace OAuth integration\n- Multi-Region residency mapping activated\n- Zero-trust RBAC policy audit passed\n\n## Current Risks & Mitigation\n- Risk: Regional latency spike during peak backup hours\n- Mitigation: Scheduled off-peak backup windows\n\n## Upcoming Sprint Focus\n1. Finalize cross-workspace bridge mesh\n2. Conduct enterprise penetration testing\n`;
    }

    setConfirmModal({
      isOpen: true,
      title: 'Create Google Document',
      description: `Create a new Google Doc titled "${newDocTitle.trim()}" in your Google Drive using the "${newDocTemplate.replace('_', ' ').toUpperCase()}" template?`,
      confirmButtonText: 'Create Document',
      onConfirm: async () => {
        setIsCreatingDoc(true);
        try {
          const created = await createGoogleDoc(newDocTitle.trim(), initialBody);
          setCreateModalOpen(false);
          setNewDocTitle('');
          await loadDocsList();
          handleSelectDoc(created.documentId);
          setStatusMessage({ type: 'success', text: `Created document "${newDocTitle.trim()}".` });
        } catch (err: any) {
          console.error('Creation failed:', err);
          setStatusMessage({ type: 'error', text: err.message || 'Failed to create document.' });
        } finally {
          setIsCreatingDoc(false);
        }
      },
    });
  };

  // Export NexusPM Document to Google Docs
  const requestExportNexusDoc = () => {
    const docToExport = documents.find((d) => d.id === selectedNexusDocId);
    if (!docToExport) return;

    setConfirmModal({
      isOpen: true,
      title: 'Export NexusPM Document to Google Docs',
      description: `Export "${docToExport.title}" into a new Google Doc in your Google Drive?`,
      confirmButtonText: 'Export to Google Docs',
      onConfirm: async () => {
        try {
          const title = `[NexusPM] ${docToExport.title}`;
          const content = `# ${docToExport.title}\n\nAuthor: ${docToExport.author || 'Admin'}\nTags: ${docToExport.tags?.join(', ') || 'None'}\nLast Modified: ${docToExport.updatedAt || new Date().toISOString()}\n\n${docToExport.content || 'No content.'}`;
          const created = await createGoogleDoc(title, content);
          setExportModalOpen(false);
          await loadDocsList();
          handleSelectDoc(created.documentId);
          setStatusMessage({ type: 'success', text: `Exported "${docToExport.title}" to Google Docs.` });
        } catch (err: any) {
          console.error('Export failed:', err);
          setStatusMessage({ type: 'error', text: err.message || 'Failed to export document.' });
        }
      },
    });
  };

  const filteredDocs = docsList.filter((d) =>
    d.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-slate-50 dark:bg-slate-950">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 rounded-lg">
              <FileText className="w-5 h-5" />
            </span>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Google Docs Enterprise Integration
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Create, view, edit, and synchronize executive documentation, ADRs, PRDs, and specs directly with Google Docs.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-3">
          {isAuthenticated ? (
            <>
              {documents.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedNexusDocId(documents[0].id);
                    setExportModalOpen(true);
                  }}
                  className="flex items-center gap-2 px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg transition-colors border border-slate-200 dark:border-slate-700"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Spec to Docs
                </button>
              )}
              <button
                type="button"
                onClick={() => setCreateModalOpen(true)}
                className="flex items-center gap-2 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors"
              >
                <Plus className="w-4 h-4" />
                New Google Doc
              </button>
              <button
                type="button"
                onClick={loadDocsList}
                disabled={isLoadingList}
                className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 transition-colors"
                title="Refresh Documents"
              >
                <RefreshCw className={`w-4 h-4 ${isLoadingList ? 'animate-spin' : ''}`} />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              disabled={isSigningIn}
              className="gsi-material-button inline-flex items-center justify-center p-0.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 shadow-xs hover:bg-slate-50 dark:hover:bg-slate-700 transition-all cursor-pointer"
            >
              <div className="flex items-center gap-2.5 px-3 py-1.5">
                <svg className="w-4 h-4" viewBox="0 0 48 48">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  {isSigningIn ? 'Connecting...' : 'Sign in with Google'}
                </span>
              </div>
            </button>
          )}
        </div>
      </div>

      {/* Status Notification */}
      {statusMessage && (
        <div
          className={`px-6 py-2.5 text-xs flex items-center justify-between border-b ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
              : 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Layout */}
      {!isAuthenticated ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <div className="w-16 h-16 bg-blue-100 dark:bg-blue-950/60 rounded-2xl flex items-center justify-center text-blue-600 dark:text-blue-400 mb-4 shadow-sm">
            <FileText className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
            Connect to Google Docs
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mb-6 leading-relaxed">
            Link your Google account to read, draft, update, and manage enterprise architecture decision records and project specifications in Google Docs.
          </p>
          <button
            type="button"
            onClick={handleSignIn}
            disabled={isSigningIn}
            className="gsi-material-button inline-flex items-center justify-center p-1 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 shadow-md hover:bg-slate-50 dark:hover:bg-slate-700 transition-all cursor-pointer"
          >
            <div className="flex items-center gap-3 px-4 py-2">
              <svg className="w-5 h-5" viewBox="0 0 48 48">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
              </svg>
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {isSigningIn ? 'Signing in...' : 'Sign in with Google'}
              </span>
            </div>
          </button>
          {authError && (
            <p className="text-xs text-rose-500 mt-4 max-w-sm">{authError}</p>
          )}
        </div>
      ) : (
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden p-6 gap-6">
          {/* Left Column: Documents Directory */}
          <div className="w-full lg:w-80 flex flex-col gap-4 overflow-hidden shrink-0">
            {/* Search card */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 shadow-xs">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search Google Docs..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Docs List */}
            <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 shadow-xs overflow-y-auto space-y-2">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-2 py-1">
                Your Documents ({filteredDocs.length})
              </div>

              {isLoadingList ? (
                <div className="p-8 text-center text-xs text-slate-400">Loading documents...</div>
              ) : filteredDocs.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400 space-y-2">
                  <p>No Google Docs found.</p>
                  <button
                    type="button"
                    onClick={() => setCreateModalOpen(true)}
                    className="text-blue-600 hover:underline font-semibold"
                  >
                    Create a new Google Doc
                  </button>
                </div>
              ) : (
                filteredDocs.map((doc) => {
                  const isSelected = selectedDocId === doc.id;
                  return (
                    <div
                      key={doc.id}
                      onClick={() => handleSelectDoc(doc.id)}
                      className={`p-3 rounded-lg border cursor-pointer transition-all ${
                        isSelected
                          ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/40 shadow-xs'
                          : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-xs text-slate-900 dark:text-white flex items-center gap-1.5 truncate">
                          <FileText className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-blue-600' : 'text-slate-400'}`} />
                          <span className="truncate">{doc.title}</span>
                        </div>
                      </div>
                      {doc.modifiedTime && (
                        <div className="text-[10px] text-slate-400 mt-1 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Updated {new Date(doc.modifiedTime).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Document Reader & Editor */}
          <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
            {selectedDocId && docDetail ? (
              <>
                {/* Document Top Toolbar */}
                <div className="border-b border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/50">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 rounded-lg">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                          {docDetail.title}
                        </h2>
                        {docDetail.webViewLink && (
                          <a
                            href={docDetail.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-slate-400 hover:text-blue-600 transition-colors"
                            title="Open in Google Docs"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-3">
                        <span>{docDetail.wordCount} words</span>
                        <span>•</span>
                        <span>{docDetail.characterCount} characters</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Mode Toggle */}
                    <div className="flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
                      <button
                        type="button"
                        onClick={() => setActiveTab('editor')}
                        className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                          activeTab === 'editor'
                            ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
                            : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <Edit3 className="w-3 h-3" />
                        Editor
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('preview')}
                        className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                          activeTab === 'preview'
                            ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
                            : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <Eye className="w-3 h-3" />
                        Formatted Preview
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={requestSaveChanges}
                      disabled={!hasUnsavedChanges}
                      className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-all ${
                        hasUnsavedChanges
                          ? 'bg-blue-600 hover:bg-blue-700 text-white animate-pulse'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <Save className="w-3.5 h-3.5" />
                      Save Changes
                    </button>
                  </div>
                </div>

                {/* Editor or Preview Pane */}
                <div className="flex-1 overflow-auto p-6 bg-slate-50/30 dark:bg-slate-950/30">
                  {isLoadingDetail ? (
                    <div className="h-64 flex items-center justify-center text-xs text-slate-400">
                      Loading document content...
                    </div>
                  ) : activeTab === 'editor' ? (
                    <textarea
                      value={editorText}
                      onChange={(e) => setEditorText(e.target.value)}
                      placeholder="Start typing your document text here..."
                      className="w-full h-full min-h-[450px] p-4 text-xs font-mono leading-relaxed bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none shadow-xs"
                    />
                  ) : (
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 max-w-3xl mx-auto shadow-sm prose dark:prose-invert text-xs leading-relaxed">
                      {editorText ? (
                        <div className="space-y-3 whitespace-pre-wrap font-sans text-slate-800 dark:text-slate-200">
                          {editorText.split('\n\n').map((paragraph, idx) => (
                            <p key={idx} className="leading-relaxed">
                              {paragraph}
                            </p>
                          ))}
                        </div>
                      ) : (
                        <div className="text-slate-400 italic">This document has no content yet.</div>
                      )}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400 text-xs">
                <FileText className="w-10 h-10 text-slate-300 dark:text-slate-700 mb-2" />
                <p>Select a Google Doc from the sidebar to inspect and edit its content.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirmation Modal (MANDATORY FOR MUTATING OPERATIONS) */}
      {confirmModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 rounded-xl">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {confirmModal.title}
              </h3>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {confirmModal.description}
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmModal((prev) => ({ ...prev, isOpen: false }));
                  await confirmModal.onConfirm();
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors"
              >
                {confirmModal.confirmButtonText}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Google Doc Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FilePlus className="w-5 h-5 text-blue-600" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Create Google Document
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Document Title
                </label>
                <input
                  type="text"
                  placeholder="e.g., NexusPM Distributed Architecture ADR"
                  value={newDocTitle}
                  onChange={(e) => setNewDocTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Enterprise Template
                </label>
                <div className="space-y-1.5">
                  {[
                    { id: 'adr', name: 'Architecture Decision Record (ADR)', desc: 'Context, decision drivers, considered options, and outcome.' },
                    { id: 'prd', name: 'Product Requirements Document (PRD)', desc: 'Executive summary, user personas, and acceptance criteria.' },
                    { id: 'security_policy', name: 'Information Security & Compliance Policy', desc: 'Classification, access control, and incident response.' },
                    { id: 'status_report', name: 'Executive Status Report', desc: 'Health status, completed milestones, and upcoming sprints.' },
                    { id: 'blank', name: 'Blank Document', desc: 'Start with an empty Google Doc.' },
                  ].map((tpl) => (
                    <label
                      key={tpl.id}
                      className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-all ${
                        newDocTemplate === tpl.id
                          ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/40'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <input
                        type="radio"
                        name="docTemplate"
                        value={tpl.id}
                        checked={newDocTemplate === tpl.id}
                        onChange={() => setNewDocTemplate(tpl.id as any)}
                        className="mt-0.5 text-blue-600 focus:ring-blue-500"
                      />
                      <div>
                        <div className="text-xs font-semibold text-slate-900 dark:text-white">
                          {tpl.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {tpl.desc}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={requestCreateDoc}
                disabled={!newDocTitle.trim() || isCreatingDoc}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors disabled:opacity-50"
              >
                {isCreatingDoc ? 'Creating...' : 'Continue'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Export NexusPM Document Modal */}
      {exportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Download className="w-5 h-5 text-blue-600" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Export Spec to Google Docs
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setExportModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Select NexusPM Document
              </label>
              <select
                value={selectedNexusDocId}
                onChange={(e) => setSelectedNexusDocId(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {documents.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title} ({d.author || 'Spec'})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setExportModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={requestExportNexusDoc}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors"
              >
                Export Document
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
