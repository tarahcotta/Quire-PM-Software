/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Presentation,
  Plus,
  RefreshCw,
  ExternalLink,
  Search,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  X,
  Sparkles,
  Download,
  ChevronLeft,
  ChevronRight,
  Layers,
  Layout,
  Maximize2,
  FileSpreadsheet,
  Tv
} from 'lucide-react';
import { GoogleSlideSummary, GooglePresentationDetail, GoogleSlidePage, Workspace } from '../types';
import {
  listGooglePresentations,
  getPresentationDetails,
  createPresentationFromTemplate,
  addSlideToPresentation
} from '../services/slidesService';
import { signInWithGoogle, getAccessToken, subscribeToAuthState, isGoogleAuthenticated, onTokenExpiry } from '../services/googleAuth';

interface GoogleSlidesViewProps {
  workspaces?: Workspace[];
}

export const GoogleSlidesView: React.FC<GoogleSlidesViewProps> = ({
  workspaces = []
}) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(isGoogleAuthenticated());
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Deck Listing State
  const [presentationsList, setPresentationsList] = useState<GoogleSlideSummary[]>([]);
  const [isLoadingList, setIsLoadingList] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Selected Presentation & Slide Inspector
  const [selectedPresentationId, setSelectedPresentationId] = useState<string | null>(null);
  const [presentationDetail, setPresentationDetail] = useState<GooglePresentationDetail | null>(null);
  const [currentSlideIndex, setCurrentSlideIndex] = useState<number>(0);
  const [isLoadingDetail, setIsLoadingDetail] = useState<boolean>(false);

  // Create Modal State
  const [createModalOpen, setCreateModalOpen] = useState<boolean>(false);
  const [newDeckTitle, setNewDeckTitle] = useState<string>('');
  const [newDeckTemplate, setNewDeckTemplate] = useState<'qbr' | 'architecture' | 'security' | 'sprint' | 'blank'>('qbr');
  const [isCreatingDeck, setIsCreatingDeck] = useState<boolean>(false);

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

  // Central auth state listener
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

  // Load presentations when authenticated
  useEffect(() => {
    if (isAuthenticated) {
      loadPresentations();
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

  const loadPresentations = async () => {
    setIsLoadingList(true);
    setStatusMessage(null);
    try {
      const decks = await listGooglePresentations(40);
      setPresentationsList(decks);
      if (decks.length > 0 && !selectedPresentationId) {
        handleSelectPresentation(decks[0].id);
      }
    } catch (err: any) {
      console.error('Error listing presentations:', err);
      setStatusMessage({ type: 'error', text: err.message || 'Failed to list presentations.' });
    } finally {
      setIsLoadingList(false);
    }
  };

  const handleSelectPresentation = async (presentationId: string) => {
    setSelectedPresentationId(presentationId);
    setIsLoadingDetail(true);
    setCurrentSlideIndex(0);
    try {
      const detail = await getPresentationDetails(presentationId);
      setPresentationDetail(detail);
    } catch (err: any) {
      console.error('Error loading presentation:', err);
      setStatusMessage({ type: 'error', text: err.message || 'Failed to load presentation slides.' });
    } finally {
      setIsLoadingDetail(false);
    }
  };

  // Explicit user confirmation before creating a presentation
  const requestCreatePresentation = () => {
    if (!newDeckTitle.trim()) return;

    setConfirmModal({
      isOpen: true,
      title: 'Create Google Slide Deck',
      description: `Create a new presentation titled "${newDeckTitle.trim()}" in your Google Drive using the "${newDeckTemplate.toUpperCase()}" template?`,
      confirmButtonText: 'Create Slide Deck',
      onConfirm: async () => {
        setIsCreatingDeck(true);
        try {
          const created = await createPresentationFromTemplate(
            newDeckTitle.trim(),
            newDeckTemplate,
            workspaces
          );
          setCreateModalOpen(false);
          setNewDeckTitle('');
          await loadPresentations();
          handleSelectPresentation(created.presentationId);
          setStatusMessage({ type: 'success', text: `Created presentation "${newDeckTitle.trim()}".` });
        } catch (err: any) {
          console.error('Creation failed:', err);
          setStatusMessage({ type: 'error', text: err.message || 'Failed to create presentation.' });
        } finally {
          setIsCreatingDeck(false);
        }
      },
    });
  };

  // Explicit user confirmation before adding a slide
  const requestAddSlide = () => {
    if (!selectedPresentationId || !presentationDetail) return;

    setConfirmModal({
      isOpen: true,
      title: 'Append Slide to Deck',
      description: `Add a new slide (TITLE_AND_BODY) to "${presentationDetail.title}"?`,
      confirmButtonText: 'Append Slide',
      onConfirm: async () => {
        try {
          await addSlideToPresentation(selectedPresentationId, 'TITLE_AND_BODY');
          const updated = await getPresentationDetails(selectedPresentationId);
          setPresentationDetail(updated);
          setCurrentSlideIndex(updated.slides.length - 1);
          setStatusMessage({ type: 'success', text: 'New slide appended successfully.' });
        } catch (err: any) {
          console.error('Add slide failed:', err);
          setStatusMessage({ type: 'error', text: err.message || 'Failed to add slide.' });
        }
      },
    });
  };

  // Export NexusPM Workspaces to Slide Deck
  const requestExportWorkspaceDeck = () => {
    setConfirmModal({
      isOpen: true,
      title: 'Export NexusPM Workspaces to Slide Deck',
      description: `Create a dedicated Executive Quarterly Business Review presentation covering all ${workspaces.length} active workspaces and residency zones?`,
      confirmButtonText: 'Generate Deck',
      onConfirm: async () => {
        try {
          const title = `NexusPM Executive Architecture Deck (${new Date().toLocaleDateString()})`;
          const created = await createPresentationFromTemplate(title, 'qbr', workspaces);
          await loadPresentations();
          handleSelectPresentation(created.presentationId);
          setStatusMessage({ type: 'success', text: `Generated presentation "${title}".` });
        } catch (err: any) {
          console.error('Export deck failed:', err);
          setStatusMessage({ type: 'error', text: err.message || 'Failed to generate slide deck.' });
        }
      },
    });
  };

  const filteredDecks = presentationsList.filter((d) =>
    d.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const activeSlide: GoogleSlidePage | undefined =
    presentationDetail?.slides[currentSlideIndex];

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-slate-50 dark:bg-slate-950">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 rounded-lg">
              <Presentation className="w-5 h-5" />
            </span>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Google Slides Enterprise Integration
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Browse, inspect, draft, and present executive business review decks and sprint presentations directly in Google Slides.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-3">
          {isAuthenticated ? (
            <>
              <button
                type="button"
                onClick={requestExportWorkspaceDeck}
                className="flex items-center gap-2 px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg transition-colors border border-slate-200 dark:border-slate-700"
              >
                <Download className="w-3.5 h-3.5" />
                Export Workspaces Deck
              </button>
              <button
                type="button"
                onClick={() => setCreateModalOpen(true)}
                className="flex items-center gap-2 px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors"
              >
                <Plus className="w-4 h-4" />
                New Slide Deck
              </button>
              <button
                type="button"
                onClick={loadPresentations}
                disabled={isLoadingList}
                className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 transition-colors"
                title="Refresh Presentations"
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

      {/* Status Banner */}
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
            className="text-slate-400 hover:text-slate-600"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Content Layout */}
      {!isAuthenticated ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <div className="w-16 h-16 bg-amber-100 dark:bg-amber-950/60 rounded-2xl flex items-center justify-center text-amber-600 dark:text-amber-400 mb-4 shadow-sm">
            <Presentation className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
            Connect to Google Slides
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mb-6 leading-relaxed">
            Link your Google account to browse, create, and present executive presentation decks, quarterly business reviews, and sprint retrospectives.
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
          {/* Left Column: Presentations Directory */}
          <div className="w-full lg:w-80 flex flex-col gap-4 overflow-hidden shrink-0">
            {/* Search card */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 shadow-xs">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search slide decks..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            {/* Decks List */}
            <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 shadow-xs overflow-y-auto space-y-2">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-2 py-1">
                Your Slide Decks ({filteredDecks.length})
              </div>

              {isLoadingList ? (
                <div className="p-8 text-center text-xs text-slate-400">Loading presentations...</div>
              ) : filteredDecks.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400 space-y-2">
                  <p>No presentations found.</p>
                  <button
                    type="button"
                    onClick={() => setCreateModalOpen(true)}
                    className="text-amber-600 hover:underline font-semibold"
                  >
                    Create a new slide deck
                  </button>
                </div>
              ) : (
                filteredDecks.map((deck) => {
                  const isSelected = selectedPresentationId === deck.id;
                  return (
                    <div
                      key={deck.id}
                      onClick={() => handleSelectPresentation(deck.id)}
                      className={`p-3 rounded-lg border cursor-pointer transition-all ${
                        isSelected
                          ? 'border-amber-500 bg-amber-50/60 dark:bg-amber-950/40 shadow-xs'
                          : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-xs text-slate-900 dark:text-white flex items-center gap-1.5 truncate">
                          <Presentation className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-amber-600' : 'text-slate-400'}`} />
                          <span className="truncate">{deck.title}</span>
                        </div>
                      </div>
                      {deck.modifiedTime && (
                        <div className="text-[10px] text-slate-400 mt-1">
                          Updated {new Date(deck.modifiedTime).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Slide Stage & Inspector */}
          <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
            {selectedPresentationId && presentationDetail ? (
              <>
                {/* Deck Toolbar */}
                <div className="border-b border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/50">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 rounded-lg">
                      <Presentation className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                          {presentationDetail.title}
                        </h2>
                        {presentationDetail.webViewLink && (
                          <a
                            href={presentationDetail.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-slate-400 hover:text-amber-600 transition-colors"
                            title="Open in Google Slides"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2">
                        <span>{presentationDetail.slides.length} slides</span>
                        <span>•</span>
                        <span>Viewing slide {currentSlideIndex + 1} of {presentationDetail.slides.length}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={requestAddSlide}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg transition-colors border border-slate-200 dark:border-slate-700"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Slide
                    </button>
                    <a
                      href={presentationDetail.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors"
                    >
                      <Tv className="w-3.5 h-3.5" />
                      Present in Slides
                    </a>
                  </div>
                </div>

                {/* Slides Main Stage */}
                <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
                  {/* Slide Stage Canvas */}
                  <div className="flex-1 flex flex-col items-center justify-center p-6 bg-slate-100/70 dark:bg-slate-950/70 overflow-auto">
                    {isLoadingDetail ? (
                      <div className="text-xs text-slate-400">Loading slide deck...</div>
                    ) : activeSlide ? (
                      <div className="w-full max-w-2xl aspect-[16/9] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl shadow-lg p-8 flex flex-col justify-between relative overflow-hidden">
                        {/* Slide Top Banner / Indicator */}
                        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                          <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 tracking-wider uppercase flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
                            NexusPM Slide {currentSlideIndex + 1}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">
                            {activeSlide.elementsCount} elements
                          </span>
                        </div>

                        {/* Slide Content Rendering */}
                        <div className="my-auto space-y-4">
                          <h3 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                            {activeSlide.title}
                          </h3>
                          <div className="text-xs md:text-sm text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto">
                            {activeSlide.bodySnippet}
                          </div>
                        </div>

                        {/* Slide Footer */}
                        <div className="border-t border-slate-100 dark:border-slate-800 pt-3 flex items-center justify-between text-[10px] text-slate-400">
                          <span>{presentationDetail.title}</span>
                          <span className="font-mono">{currentSlideIndex + 1} / {presentationDetail.slides.length}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-400">No slides found in this presentation.</div>
                    )}

                    {/* Stage Navigation Arrows */}
                    {presentationDetail.slides.length > 1 && (
                      <div className="flex items-center gap-4 mt-6">
                        <button
                          type="button"
                          onClick={() => setCurrentSlideIndex((prev) => Math.max(0, prev - 1))}
                          disabled={currentSlideIndex === 0}
                          className="p-2 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-30 shadow-xs transition-colors"
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Slide {currentSlideIndex + 1} of {presentationDetail.slides.length}
                        </span>
                        <button
                          type="button"
                          onClick={() => setCurrentSlideIndex((prev) => Math.min(presentationDetail.slides.length - 1, prev + 1))}
                          disabled={currentSlideIndex === presentationDetail.slides.length - 1}
                          className="p-2 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-30 shadow-xs transition-colors"
                        >
                          <ChevronRight className="w-5 h-5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Right Thumbnails Strip */}
                  <div className="w-full md:w-56 border-t md:border-t-0 md:border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 overflow-y-auto space-y-2.5">
                    <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider px-1">
                      Slides Overview ({presentationDetail.slides.length})
                    </div>
                    {presentationDetail.slides.map((s, idx) => {
                      const isCurrent = idx === currentSlideIndex;
                      return (
                        <div
                          key={s.objectId}
                          onClick={() => setCurrentSlideIndex(idx)}
                          className={`p-2.5 rounded-lg border cursor-pointer transition-all aspect-[16/10] flex flex-col justify-between ${
                            isCurrent
                              ? 'border-amber-500 bg-amber-50/50 dark:bg-amber-950/30 ring-1 ring-amber-500'
                              : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[9px] font-bold text-slate-400">#{idx + 1}</span>
                            <span className="text-[8px] px-1 py-0.2 bg-slate-100 dark:bg-slate-800 text-slate-500 rounded">
                              {s.elementsCount} el
                            </span>
                          </div>
                          <div className="text-[10px] font-bold text-slate-800 dark:text-slate-100 line-clamp-2 my-auto">
                            {s.title}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400 text-xs">
                <Presentation className="w-10 h-10 text-slate-300 dark:text-slate-700 mb-2" />
                <p>Select a presentation from the sidebar to inspect its slides.</p>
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
              <div className="p-2 bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 rounded-xl">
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
                className="px-4 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg shadow-sm transition-colors"
              >
                {confirmModal.confirmButtonText}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Slide Deck Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Presentation className="w-5 h-5 text-amber-600" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Create Google Slide Deck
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
                  Presentation Title
                </label>
                <input
                  type="text"
                  placeholder="e.g., NexusPM Q3 Executive Review"
                  value={newDeckTitle}
                  onChange={(e) => setNewDeckTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Enterprise Deck Template
                </label>
                <div className="space-y-1.5">
                  {[
                    { id: 'qbr', name: 'Executive Business Review (QBR)', desc: 'Executive summary, performance metrics, and goals.' },
                    { id: 'architecture', name: 'Product Roadmap & Architecture Deck', desc: 'System topologies, components, and rollout schedule.' },
                    { id: 'security', name: 'Cloud Residency & Security Briefing', desc: 'Compliance status, GDPR/SOC2 zones, and audit findings.' },
                    { id: 'sprint', name: 'Sprint Demo & Milestones', desc: 'Accomplishments, demo highlights, and next sprint backlog.' },
                    { id: 'blank', name: 'Blank Presentation', desc: 'Start with a standard 1-slide Google presentation.' },
                  ].map((tpl) => (
                    <label
                      key={tpl.id}
                      className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-all ${
                        newDeckTemplate === tpl.id
                          ? 'border-amber-500 bg-amber-50/50 dark:bg-amber-950/40'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <input
                        type="radio"
                        name="deckTemplate"
                        value={tpl.id}
                        checked={newDeckTemplate === tpl.id}
                        onChange={() => setNewDeckTemplate(tpl.id as any)}
                        className="mt-0.5 text-amber-600 focus:ring-amber-500"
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
                onClick={requestCreatePresentation}
                disabled={!newDeckTitle.trim() || isCreatingDeck}
                className="px-4 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg shadow-sm transition-colors disabled:opacity-50"
              >
                {isCreatingDeck ? 'Creating...' : 'Continue'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
