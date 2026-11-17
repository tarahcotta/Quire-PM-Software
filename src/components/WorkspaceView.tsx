/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useMemo } from 'react';
import {
  Folder,
  FolderOpen,
  FileText,
  Plus,
  ChevronRight,
  ChevronDown,
  Star,
  MessageSquare,
  Clock,
  Tag,
  Edit3,
  Save,
  Trash2,
  Sidebar as SidebarIcon,
  LayoutList,
  LayoutGrid,
  ChevronLeft,
  Columns,
  Search,
  ArrowUpRight,
  Sparkles,
  WifiOff,
  Database,
  CheckCircle2,
  RefreshCw,
  History,
  RotateCcw,
  Eye,
  X,
  FileClock,
  Check,
  GitCompare,
  Split,
  ShieldCheck,
} from 'lucide-react';
import { FolderItem, DocumentItem, DocumentVersion, VerificationGateStatus } from '../types';
import { saveDocumentToFirestore, logWorkspaceActivity } from '../services/firebase';
import { computeCharDiff, DiffResult } from '../lib/diffUtils';

interface WorkspaceViewProps {
  folders: FolderItem[];
  documents: DocumentItem[];
  onUpdateFolders: (folders: FolderItem[]) => void;
  onUpdateDocuments: (docs: DocumentItem[]) => void;
  selectedDocId: string | null;
  onSelectDocId: (id: string | null) => void;
}

export const WorkspaceView: React.FC<WorkspaceViewProps> = ({
  folders,
  documents,
  onUpdateFolders,
  onUpdateDocuments,
  selectedDocId,
  onSelectDocId,
}) => {
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>('f_1');
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [mobileTreeOpen, setMobileTreeOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'editor' | 'gallery'>('editor');
  const [galleryLayout, setGalleryLayout] = useState<'stack' | 'grid' | 'scroll'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [showFavoritesOnly, setShowFavoritesOnly] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const galleryScrollRef = useRef<HTMLDivElement | null>(null);

  // Auto-saving & Firestore sync state
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Version History states
  const [showHistoryPanel, setShowHistoryPanel] = useState<boolean>(false);
  const [previewVersion, setPreviewVersion] = useState<DocumentVersion | null>(null);
  const [revertConfirmId, setRevertConfirmId] = useState<string | null>(null);
  const [diffVersion, setDiffVersion] = useState<DocumentVersion | null>(null);
  const [diffLayout, setDiffLayout] = useState<'unified' | 'split'>('unified');

  // Verification Gate Modal State
  const [showVerificationModal, setShowVerificationModal] = useState<boolean>(false);
  const [selectedNewGate, setSelectedNewGate] = useState<VerificationGateStatus>('DRAFT');
  const [verificationNotes, setVerificationNotes] = useState<string>('');

  const activeDoc = documents.find((d) => d.id === selectedDocId) || documents[0];
  const lastSavedRef = useRef<{ id: string; title: string; content: string }>({
    id: activeDoc?.id || '',
    title: activeDoc?.title || '',
    content: activeDoc?.content || '',
  });

  const favoritesCount = useMemo(
    () => documents.filter((d) => Boolean(d.isFavorite)).length,
    [documents]
  );

  const docVersions = useMemo<DocumentVersion[]>(() => {
    if (activeDoc?.versions && activeDoc.versions.length > 0) {
      return activeDoc.versions;
    }
    if (!activeDoc) return [];
    return [
      {
        id: `ver_init_${activeDoc.id}`,
        timestamp: activeDoc.updatedAt || new Date().toISOString(),
        title: activeDoc.title,
        content: activeDoc.content,
        author: activeDoc.author || 'Alex Vance',
        changeType: 'initial',
        summary: 'Baseline specification snapshot',
        charCount: activeDoc.content.length,
      },
    ];
  }, [activeDoc]);

  // Reactive character-by-character diff computations against current document state
  const currentContentForDiff = isEditing ? editContent : (activeDoc?.content || '');
  const currentTitleForDiff = isEditing ? editTitle : (activeDoc?.title || '');

  const contentDiffResult = useMemo<DiffResult | null>(() => {
    if (!diffVersion) return null;
    return computeCharDiff(diffVersion.content, currentContentForDiff);
  }, [diffVersion, currentContentForDiff]);

  const titleDiffResult = useMemo<DiffResult | null>(() => {
    if (!diffVersion || diffVersion.title === currentTitleForDiff) return null;
    return computeCharDiff(diffVersion.title, currentTitleForDiff);
  }, [diffVersion, currentTitleForDiff]);

  const filteredDocuments = useMemo(() => {
    return documents.filter((d) => {
      const matchesFav = !showFavoritesOnly || Boolean(d.isFavorite);
      const matchesSearch = !searchQuery || d.title.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesFav && matchesSearch;
    });
  }, [documents, showFavoritesOnly, searchQuery]);

  React.useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  React.useEffect(() => {
    if (activeDoc) {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      setEditContent(activeDoc.content);
      setEditTitle(activeDoc.title);
      setPreviewVersion(null);
      setDiffVersion(null);
      setRevertConfirmId(null);
      lastSavedRef.current = {
        id: activeDoc.id,
        title: activeDoc.title,
        content: activeDoc.content,
      };
      setSaveStatus('saved');
    }
  }, [activeDoc?.id]);

  React.useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, []);

  const triggerAutoSave = (newTitle: string, newContent: string) => {
    if (!activeDoc) return;
    const docId = activeDoc.id;

    if (
      newTitle === lastSavedRef.current.title &&
      newContent === lastSavedRef.current.content &&
      docId === lastSavedRef.current.id
    ) {
      return;
    }

    setSaveStatus('saving');

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    autoSaveTimerRef.current = setTimeout(async () => {
      try {
        const existingVersions: DocumentVersion[] =
          activeDoc.versions && activeDoc.versions.length > 0
            ? [...activeDoc.versions]
            : [
                {
                  id: `ver_init_${docId}`,
                  timestamp: activeDoc.updatedAt || new Date().toISOString(),
                  title: lastSavedRef.current.title || activeDoc.title,
                  content: lastSavedRef.current.content || activeDoc.content,
                  author: activeDoc.author || 'Alex Vance',
                  changeType: 'initial',
                  summary: 'Baseline specification snapshot',
                  charCount: (lastSavedRef.current.content || activeDoc.content).length,
                },
              ];

        const newVersion: DocumentVersion = {
          id: `ver_${Date.now()}`,
          timestamp: new Date().toISOString(),
          title: newTitle,
          content: newContent,
          author: activeDoc.author || 'Alex Vance',
          changeType: 'auto_save',
          summary: `Auto-saved snapshot (${newContent.length} chars)`,
          charCount: newContent.length,
        };

        const updatedVersions = [newVersion, ...existingVersions].slice(0, 30);

        const updatedDoc: DocumentItem = {
          ...activeDoc,
          id: docId,
          title: newTitle,
          content: newContent,
          updatedAt: new Date().toISOString(),
          versions: updatedVersions,
        };

        // Persist to Firestore (IndexedDB persistence commits immediately even offline)
        await saveDocumentToFirestore(updatedDoc);

        onUpdateDocuments(
          documents.map((d) => (d.id === docId ? updatedDoc : d))
        );

        lastSavedRef.current = {
          id: docId,
          title: newTitle,
          content: newContent,
        };
        setSaveStatus('saved');
      } catch (err) {
        console.warn('Auto-save sync error:', err);
        setSaveStatus(navigator.onLine ? 'error' : 'saved');
      }
    }, 800);
  };

  const handleTitleChange = (newTitle: string) => {
    setEditTitle(newTitle);
    triggerAutoSave(newTitle, editContent);
  };

  const handleContentChange = (newContent: string) => {
    setEditContent(newContent);
    triggerAutoSave(editTitle, newContent);
  };

  const toggleFolder = (folderId: string) => {
    onUpdateFolders(
      folders.map((f) => (f.id === folderId ? { ...f, expanded: !f.expanded } : f))
    );
  };

  const handleCreateDocument = () => {
    const docId = `doc_${Date.now()}`;
    const initialContent = `# Untitled Specification\n\nWrite your document contents here using markdown.`;
    const initialVersion: DocumentVersion = {
      id: `ver_${Date.now()}`,
      timestamp: new Date().toISOString(),
      title: 'Untitled Specification',
      content: initialContent,
      author: 'Alex Vance',
      changeType: 'initial',
      summary: 'Baseline specification initialized',
      charCount: initialContent.length,
    };

    const newDoc: DocumentItem = {
      id: docId,
      title: 'Untitled Specification',
      folderId: selectedFolderId,
      content: initialContent,
      updatedAt: new Date().toISOString(),
      author: 'Alex Vance',
      tags: ['Draft'],
      commentsCount: 0,
      isFavorite: false,
      versions: [initialVersion],
    };
    onUpdateDocuments([newDoc, ...documents]);
    onSelectDocId(newDoc.id);
    setIsEditing(true);
    setMobileTreeOpen(false);
  };

  const handleSaveDoc = async () => {
    if (!activeDoc) return;
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    setSaveStatus('saving');
    try {
      const existingVersions: DocumentVersion[] =
        activeDoc.versions && activeDoc.versions.length > 0
          ? [...activeDoc.versions]
          : [
              {
                id: `ver_init_${activeDoc.id}`,
                timestamp: activeDoc.updatedAt || new Date().toISOString(),
                title: activeDoc.title,
                content: activeDoc.content,
                author: activeDoc.author || 'Alex Vance',
                changeType: 'initial',
                summary: 'Baseline specification snapshot',
                charCount: activeDoc.content.length,
              },
            ];

      const newVersion: DocumentVersion = {
        id: `ver_${Date.now()}`,
        timestamp: new Date().toISOString(),
        title: editTitle,
        content: editContent,
        author: activeDoc.author || 'Alex Vance',
        changeType: 'manual_save',
        summary: `Manual revision commit (${editContent.length} chars)`,
        charCount: editContent.length,
      };

      const updatedVersions = [newVersion, ...existingVersions].slice(0, 30);

      const updatedDoc: DocumentItem = {
        ...activeDoc,
        title: editTitle,
        content: editContent,
        updatedAt: new Date().toISOString(),
        versions: updatedVersions,
      };
      await saveDocumentToFirestore(updatedDoc);
      onUpdateDocuments(
        documents.map((d) => (d.id === activeDoc.id ? updatedDoc : d))
      );
      lastSavedRef.current = {
        id: activeDoc.id,
        title: editTitle,
        content: editContent,
      };
      setSaveStatus('saved');
    } catch (err) {
      console.warn('Manual save error:', err);
      setSaveStatus(navigator.onLine ? 'error' : 'saved');
    }
    setIsEditing(false);
  };

  const handleCommitVerification = async () => {
    if (!activeDoc) return;
    const currentVersions = activeDoc.versions || [];
    const verificationSnapshot: DocumentVersion = {
      id: `ver_gate_${Date.now()}`,
      timestamp: new Date().toISOString(),
      title: isEditing ? editTitle : activeDoc.title,
      content: isEditing ? editContent : activeDoc.content,
      author: 'Alex Vance (Lead Systems Architect)',
      changeType: 'manual_save',
      summary: `Verification Gate transitioned to ${selectedNewGate}. Notes: ${verificationNotes.trim() || 'Technical verification criteria satisfied per NUREG-0711.'}`,
      charCount: (isEditing ? editContent : activeDoc.content).length,
    };

    const updatedDoc: DocumentItem = {
      ...activeDoc,
      title: isEditing ? editTitle : activeDoc.title,
      content: isEditing ? editContent : activeDoc.content,
      updatedAt: new Date().toISOString(),
      verificationStatus: selectedNewGate,
      verifiedBy: 'Alex Vance (Lead Systems Architect)',
      verifiedAt: new Date().toISOString(),
      versions: [verificationSnapshot, ...currentVersions],
    };

    onUpdateDocuments(
      documents.map((d) => (d.id === activeDoc.id ? updatedDoc : d))
    );

    saveDocumentToFirestore(updatedDoc).catch(() => {});
    logWorkspaceActivity({
      type: 'document_change',
      title: `Verification Gate: ${selectedNewGate}`,
      description: `Specification "${updatedDoc.title}" sign-off committed by Alex Vance`,
      workspaceName: 'Engineering Repository',
      actorName: 'Alex Vance',
      severity: selectedNewGate === 'ITAAC_CLOSED' || selectedNewGate === 'NRC_AUDIT_READY' ? 'success' : 'info',
    }).catch(() => {});

    setShowVerificationModal(false);
    setVerificationNotes('');
  };

  const handleRevertVersion = async (version: DocumentVersion) => {
    if (!activeDoc) return;
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    setSaveStatus('saving');
    try {
      const existingVersions: DocumentVersion[] =
        activeDoc.versions && activeDoc.versions.length > 0
          ? [...activeDoc.versions]
          : [
              {
                id: `ver_init_${activeDoc.id}`,
                timestamp: activeDoc.updatedAt || new Date().toISOString(),
                title: activeDoc.title,
                content: activeDoc.content,
                author: activeDoc.author || 'Alex Vance',
                changeType: 'initial',
                summary: 'Baseline specification snapshot',
                charCount: activeDoc.content.length,
              },
            ];

      const revertSnapshot: DocumentVersion = {
        id: `ver_${Date.now()}`,
        timestamp: new Date().toISOString(),
        title: version.title,
        content: version.content,
        author: activeDoc.author || 'Alex Vance',
        changeType: 'revert',
        summary: `Restored snapshot from ${new Date(version.timestamp).toLocaleString([], {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })}`,
        charCount: version.content.length,
      };

      const updatedVersions = [revertSnapshot, ...existingVersions].slice(0, 30);

      const updatedDoc: DocumentItem = {
        ...activeDoc,
        title: version.title,
        content: version.content,
        updatedAt: new Date().toISOString(),
        versions: updatedVersions,
      };

      await saveDocumentToFirestore(updatedDoc);
      onUpdateDocuments(
        documents.map((d) => (d.id === activeDoc.id ? updatedDoc : d))
      );

      setEditTitle(version.title);
      setEditContent(version.content);
      lastSavedRef.current = {
        id: activeDoc.id,
        title: version.title,
        content: version.content,
      };
      setPreviewVersion(null);
      setDiffVersion(null);
      setRevertConfirmId(null);
      setIsEditing(false);
      setSaveStatus('saved');
    } catch (err) {
      console.warn('Revert error:', err);
      setSaveStatus(navigator.onLine ? 'error' : 'saved');
    }
  };

  const handleDeleteDoc = (docId: string) => {
    if (confirm('Are you sure you want to delete this document?')) {
      onUpdateDocuments(documents.filter((d) => d.id !== docId));
      if (selectedDocId === docId) {
        const remaining = documents.filter((d) => d.id !== docId);
        onSelectDocId(remaining[0]?.id || null);
      }
    }
  };

  const handleToggleFavorite = async (docId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const target = documents.find((d) => d.id === docId);
    if (!target) return;
    const updatedDoc: DocumentItem = {
      ...target,
      isFavorite: !target.isFavorite,
      updatedAt: new Date().toISOString(),
    };
    try {
      await saveDocumentToFirestore(updatedDoc);
    } catch (err) {
      console.warn('Failed to persist favorite toggle to Firestore:', err);
    }
    onUpdateDocuments(
      documents.map((d) => (d.id === docId ? updatedDoc : d))
    );
  };

  const renderFolderTree = (parentId: string | null) => {
    const childFolders = folders.filter((f) => f.parentId === parentId);
    return childFolders.map((folder) => {
      const isSelected = selectedFolderId === folder.id;
      const subFolders = folders.filter((f) => f.parentId === folder.id);
      const folderDocs = documents
        .filter((d) => d.folderId === folder.id)
        .filter((d) => !showFavoritesOnly || Boolean(d.isFavorite));

      return (
        <div key={folder.id} className="space-y-1">
          <div
            className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              isSelected
                ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
            }`}
          >
            <div className="flex items-center gap-1.5 flex-1 min-w-0">
              {subFolders.length > 0 ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFolder(folder.id);
                  }}
                  aria-expanded={folder.expanded}
                  aria-label={folder.expanded ? `Collapse ${folder.name}` : `Expand ${folder.name}`}
                  className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 text-slate-500 shrink-0"
                >
                  {folder.expanded ? <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" /> : <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />}
                </button>
              ) : (
                <span className="w-5 shrink-0" aria-hidden="true" />
              )}
              <button
                type="button"
                onClick={() => setSelectedFolderId(folder.id)}
                className="flex items-center gap-2 truncate text-left flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded py-0.5"
                aria-label={`Folder: ${folder.name}`}
              >
                {folder.expanded ? (
                  <FolderOpen className={`w-4 h-4 shrink-0 ${folder.color || 'text-indigo-500'}`} aria-hidden="true" />
                ) : (
                  <Folder className={`w-4 h-4 shrink-0 ${folder.color || 'text-indigo-500'}`} aria-hidden="true" />
                )}
                <span className="truncate">{folder.name}</span>
              </button>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono ml-2 shrink-0">{folderDocs.length}</span>
          </div>

          {folder.expanded && (
            <div className="pl-4 space-y-1">
              {renderFolderTree(folder.id)}
              {folderDocs.map((doc) => {
                const isDocSelected = activeDoc?.id === doc.id;
                return (
                  <div
                    key={doc.id}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors text-left ${
                      isDocSelected
                        ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-white font-medium shadow-xs'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectDocId(doc.id);
                        setIsEditing(false);
                        setMobileTreeOpen(false);
                      }}
                      className="flex items-center gap-2 truncate flex-1 min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded py-0.5"
                    >
                      <FileText className="w-3.5 h-3.5 text-indigo-400 shrink-0" aria-hidden="true" />
                      <span className="truncate">{doc.title}</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleToggleFavorite(doc.id, e)}
                      className="p-1 rounded hover:bg-slate-200/50 dark:hover:bg-slate-700 transition-colors ml-1 shrink-0"
                      title={doc.isFavorite ? 'Remove from favorites' : 'Mark as favorite'}
                      aria-label={doc.isFavorite ? 'Remove from favorites' : 'Mark as favorite'}
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${
                          doc.isFavorite
                            ? 'text-amber-400 fill-amber-400'
                            : isDocSelected
                            ? 'text-slate-400 hover:text-amber-400'
                            : 'text-slate-300 dark:text-slate-600 hover:text-amber-400'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      );
    });
  };

  const treeContent = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900">
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div>
          <div className="text-xs font-semibold text-slate-900 dark:text-white uppercase tracking-wider">Workspace Tree</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Arbitrary depth folders & docs</div>
        </div>
        <button
          type="button"
          onClick={handleCreateDocument}
          className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[36px]"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>New Doc</span>
        </button>
      </div>

      {/* Document List Filter: All vs Favorites */}
      <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/30 flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => setShowFavoritesOnly(false)}
          aria-pressed={!showFavoritesOnly}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1 px-2 rounded-lg text-xs transition-all ${
            !showFavoritesOnly
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold shadow-2xs border border-slate-200 dark:border-slate-700'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <span>All Docs</span>
          <span className="font-mono text-[10px] opacity-70">({documents.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setShowFavoritesOnly(true)}
          aria-pressed={showFavoritesOnly}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1 px-2 rounded-lg text-xs transition-all ${
            showFavoritesOnly
              ? 'bg-amber-50 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 font-semibold shadow-2xs border border-amber-300 dark:border-amber-700'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Star className={`w-3.5 h-3.5 ${showFavoritesOnly ? 'fill-amber-400 text-amber-500' : 'text-slate-400'}`} />
          <span>Favorites</span>
          <span className="font-mono text-[10px] opacity-80">({favoritesCount})</span>
        </button>
      </div>

      <nav aria-label="Document Tree" className="flex-1 overflow-y-auto p-3 space-y-1">
        {showFavoritesOnly && favoritesCount === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2 px-2">
            <Star className="w-6 h-6 mx-auto text-slate-300 dark:text-slate-600" />
            <p className="font-medium">No favorite documents yet</p>
            <p className="text-[11px] text-slate-400">Click the star icon on any document to add it to your favorites.</p>
            <button
              type="button"
              onClick={() => setShowFavoritesOnly(false)}
              className="text-indigo-600 dark:text-indigo-400 hover:underline text-xs font-semibold pt-1"
            >
              Show all documents
            </button>
          </div>
        ) : (
          <>
            {renderFolderTree(null)}
            {/* Unfiled documents */}
            {documents
              .filter((d) => !d.folderId || !folders.some((f) => f.id === d.folderId))
              .filter((d) => !showFavoritesOnly || Boolean(d.isFavorite))
              .map((doc) => {
                const isDocSelected = activeDoc?.id === doc.id;
                return (
                  <div
                    key={doc.id}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors text-left ${
                      isDocSelected
                        ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-white font-medium shadow-xs'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectDocId(doc.id);
                        setIsEditing(false);
                        setMobileTreeOpen(false);
                      }}
                      className="flex items-center gap-2 truncate flex-1 min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded py-0.5"
                    >
                      <FileText className="w-3.5 h-3.5 text-indigo-400 shrink-0" aria-hidden="true" />
                      <span className="truncate">{doc.title}</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleToggleFavorite(doc.id, e)}
                      className="p-1 rounded hover:bg-slate-200/50 dark:hover:bg-slate-700 transition-colors ml-1 shrink-0"
                      title={doc.isFavorite ? 'Remove from favorites' : 'Mark as favorite'}
                      aria-label={doc.isFavorite ? 'Remove from favorites' : 'Mark as favorite'}
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${
                          doc.isFavorite
                            ? 'text-amber-400 fill-amber-400'
                            : isDocSelected
                            ? 'text-slate-400 hover:text-amber-400'
                            : 'text-slate-300 dark:text-slate-600 hover:text-amber-400'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
          </>
        )}
      </nav>
    </div>
  );

  return (
    <div className="flex-1 flex overflow-hidden bg-slate-50 dark:bg-slate-950 relative">
      {/* Desktop Left Pane: Folder & Document Tree */}
      <div className="w-72 lg:w-80 border-r border-slate-200 dark:border-slate-800 hidden md:flex flex-col shrink-0">
        {treeContent}
      </div>

      {/* Mobile Drawer Backdrop for Folder Tree */}
      {mobileTreeOpen && (
        <div
          className="fixed inset-0 z-40 md:hidden bg-slate-900/60 backdrop-blur-xs flex"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace document folder navigation"
        >
          <div className="w-80 max-w-[85vw] h-full shadow-2xl">
            {treeContent}
          </div>
          <div className="flex-1" onClick={() => setMobileTreeOpen(false)} aria-hidden="true" />
        </div>
      )}

      {/* Right Pane: Document Editor & Viewer or Document Cards Gallery */}
      <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 overflow-hidden">
        {/* Top View Mode Bar (Editor vs Cards Gallery) */}
        <div className="px-4 sm:px-6 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-950/40 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileTreeOpen(true)}
              className="md:hidden p-1 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              aria-label="Toggle Document Tree"
            >
              <SidebarIcon className="w-4 h-4" aria-hidden="true" />
            </button>
            <span className="font-semibold text-slate-700 dark:text-slate-300 hidden sm:inline">Workspace View:</span>
            <div className="inline-flex rounded-lg bg-slate-200/80 dark:bg-slate-800 p-0.5" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'editor'}
                onClick={() => setViewMode('editor')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all ${
                  viewMode === 'editor'
                    ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Document Editor</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'gallery'}
                onClick={() => setViewMode('gallery')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all ${
                  viewMode === 'gallery'
                    ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cards Gallery ({documents.length})</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
              aria-pressed={showFavoritesOnly}
              title={showFavoritesOnly ? 'Showing favorites only (Click to show all)' : 'Filter document list by favorites'}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all border ${
                showFavoritesOnly
                  ? 'bg-amber-50 dark:bg-amber-950/70 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 shadow-2xs'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${showFavoritesOnly ? 'fill-amber-400 text-amber-500' : 'text-slate-400'}`} />
              <span className="hidden sm:inline">Favorites</span>
              <span className="font-mono text-[10px]">({favoritesCount})</span>
            </button>
          </div>

          {viewMode === 'gallery' && (
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 hidden md:inline">Layout:</span>
              <div className="flex items-center bg-slate-200/80 dark:bg-slate-800 p-0.5 rounded-lg" role="group" aria-label="Gallery layout mode">
                <button
                  type="button"
                  onClick={() => setGalleryLayout('grid')}
                  aria-pressed={galleryLayout === 'grid'}
                  title="Responsive Grid Layout with min-width constraints"
                  className={`p-1 rounded text-xs transition-all ${
                    galleryLayout === 'grid'
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setGalleryLayout('stack')}
                  aria-pressed={galleryLayout === 'stack'}
                  title="Vertical Stack Layout (Stacked rows for narrow viewports)"
                  className={`p-1 rounded text-xs transition-all ${
                    galleryLayout === 'stack'
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <LayoutList className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setGalleryLayout('scroll')}
                  aria-pressed={galleryLayout === 'scroll'}
                  title="Horizontal Scrolling Carousel with overflow"
                  className={`p-1 rounded text-xs transition-all ${
                    galleryLayout === 'scroll'
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Columns className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {viewMode === 'editor' && (
            <div className="flex items-center gap-2">
              {isOnline ? (
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 text-[11px] font-medium"
                  title="Firestore IndexedDB offline persistence is active"
                >
                  <Database className="w-3 h-3 text-emerald-500" />
                  <span className="hidden sm:inline">IndexedDB Cache Active</span>
                  <span className="sm:hidden">Cached</span>
                </span>
              ) : (
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800 text-[11px] font-medium animate-pulse"
                  title="Internet connection interrupted. Documents can still be viewed and edited offline."
                >
                  <WifiOff className="w-3 h-3 text-amber-500" />
                  <span>Offline (IndexedDB Preserved)</span>
                </span>
              )}
            </div>
          )}
        </div>

        {viewMode === 'gallery' ? (
          /* Cards Gallery with Min-Width Constraints, Horizontal Scroll & Vertical Stack */
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-6 bg-slate-50/50 dark:bg-slate-950/30">
            {/* Gallery Control Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
              <div className="space-y-0.5">
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>Document Specifications Gallery</span>
                  <span className="text-xs font-mono font-medium text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/80 px-2 py-0.5 rounded">
                    {filteredDocuments.length} {showFavoritesOnly ? 'favorites' : 'items'}
                  </span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Responsive card containers with min-width constraints, horizontal scrolling for overflow, and vertical stack adaptation.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
                  aria-pressed={showFavoritesOnly}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
                    showFavoritesOnly
                      ? 'bg-amber-50 dark:bg-amber-950/70 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 shadow-2xs'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-750'
                  }`}
                  title={showFavoritesOnly ? 'Showing favorites only (Click to show all)' : 'Filter gallery by favorites'}
                >
                  <Star className={`w-3.5 h-3.5 ${showFavoritesOnly ? 'fill-amber-400 text-amber-500' : 'text-slate-400'}`} />
                  <span>Favorites Only</span>
                  <span className="font-mono text-[10px] opacity-75">({favoritesCount})</span>
                </button>

                <div className="relative min-w-[180px] sm:min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search specifications..."
                    aria-label="Search specifications"
                    className="w-full text-xs pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleCreateDocument}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors shadow-xs shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>New Spec</span>
                </button>
              </div>
            </div>

            {/* Document Card Container based on galleryLayout */}
            {galleryLayout === 'scroll' ? (
              /* TECHNIQUE 1: Horizontal Scrolling for Overflow with Min-Width Constraints */
              <div className="space-y-3 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      Horizontal Overflow Scroll Row
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">
                      (min-width: 290px per card)
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => galleryScrollRef.current?.scrollBy({ left: -320, behavior: 'smooth' })}
                      aria-label="Scroll gallery left"
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => galleryScrollRef.current?.scrollBy({ left: 320, behavior: 'smooth' })}
                      aria-label="Scroll gallery right"
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div
                  ref={galleryScrollRef}
                  tabIndex={0}
                  aria-label="Horizontally scrollable document cards list"
                  className="overflow-x-auto flex gap-4 pb-4 pt-1 snap-x snap-mandatory scroll-smooth min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-xl"
                >
                  {filteredDocuments.length === 0 ? (
                    <div className="py-12 px-4 text-center text-xs text-slate-500 dark:text-slate-400 w-full space-y-2">
                      <Star className="w-6 h-6 mx-auto text-slate-300 dark:text-slate-600" />
                      <p className="font-semibold text-slate-700 dark:text-slate-300">
                        {showFavoritesOnly ? 'No favorite documents found' : 'No documents match your search'}
                      </p>
                      {showFavoritesOnly && (
                        <button
                          type="button"
                          onClick={() => setShowFavoritesOnly(false)}
                          className="text-indigo-600 dark:text-indigo-400 hover:underline font-semibold"
                        >
                          View all documents
                        </button>
                      )}
                    </div>
                  ) : (
                    filteredDocuments.map((doc) => (
                      <div
                        key={doc.id}
                        onClick={() => {
                          onSelectDocId(doc.id);
                          setViewMode('editor');
                        }}
                        className="group relative bg-slate-50 dark:bg-slate-950/60 hover:bg-white dark:hover:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500 p-4 transition-all duration-200 shadow-2xs hover:shadow-md cursor-pointer flex flex-col justify-between gap-3 min-w-[290px] sm:min-w-[320px] max-w-[360px] flex-1 shrink-0 snap-start"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/60 flex items-center justify-center shrink-0 group-hover:scale-105 group-hover:bg-indigo-600 group-hover:text-white transition-all">
                              <FileText className="w-4 h-4" />
                            </div>
                            <button
                              type="button"
                              onClick={(e) => handleToggleFavorite(doc.id, e)}
                              className="p-1.5 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition-colors shrink-0"
                              title={doc.isFavorite ? 'Remove from favorites' : 'Mark as favorite'}
                              aria-label={doc.isFavorite ? 'Remove from favorites' : 'Mark as favorite'}
                            >
                              <Star
                                className={`w-4 h-4 transition-transform hover:scale-110 ${
                                  doc.isFavorite
                                    ? 'text-amber-500 fill-amber-500'
                                    : 'text-slate-300 dark:text-slate-600 hover:text-amber-500'
                                }`}
                              />
                            </button>
                          </div>
                          <div>
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                              {doc.title}
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1 leading-relaxed">
                              {doc.content.replace(/^#+ .*\n*/, '').slice(0, 85)}...
                            </p>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-medium text-slate-700 dark:text-slate-300 truncate max-w-[120px]">{doc.author}</span>
                            <span>{new Date(doc.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-1">
                            <div className="flex items-center gap-1 truncate">
                              {doc.tags.slice(0, 2).map((tag) => (
                                <span key={tag} className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/50">
                                  {tag}
                                </span>
                              ))}
                            </div>
                            <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 flex items-center gap-1 group-hover:underline">
                              <span>Open</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono text-right">
                  Scroll horizontally to browse specs →
                </div>
              </div>
            ) : galleryLayout === 'stack' ? (
              /* TECHNIQUE 2: Vertical Stack Layout (Adapts when viewport width is reduced) */
              <div className="space-y-3 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs min-w-0" role="feed" aria-label="Vertical stack document cards">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 pb-2 border-b border-slate-100 dark:border-slate-800">
                  Vertical Stack Layout
                </div>
                {filteredDocuments.length === 0 ? (
                  <div className="py-12 px-4 text-center text-xs text-slate-500 dark:text-slate-400 w-full space-y-2">
                    <Star className="w-6 h-6 mx-auto text-slate-300 dark:text-slate-600" />
                    <p className="font-semibold text-slate-700 dark:text-slate-300">
                      {showFavoritesOnly ? 'No favorite documents found' : 'No documents match your search'}
                    </p>
                    {showFavoritesOnly && (
                      <button
                        type="button"
                        onClick={() => setShowFavoritesOnly(false)}
                        className="text-indigo-600 dark:text-indigo-400 hover:underline font-semibold"
                      >
                        View all documents
                      </button>
                    )}
                  </div>
                ) : (
                  filteredDocuments.map((doc) => (
                    <div
                      key={doc.id}
                      onClick={() => {
                        onSelectDocId(doc.id);
                        setViewMode('editor');
                      }}
                      className="group bg-slate-50 dark:bg-slate-950/50 hover:bg-white dark:hover:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500 p-4 transition-all duration-200 shadow-2xs hover:shadow-md cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/60 flex items-center justify-center shrink-0 group-hover:scale-105 group-hover:bg-indigo-600 group-hover:text-white transition-all mt-0.5">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                              {doc.title}
                            </h3>
                            <button
                              type="button"
                              onClick={(e) => handleToggleFavorite(doc.id, e)}
                              className="p-1 rounded hover:bg-slate-200/60 dark:hover:bg-slate-700 transition-colors shrink-0"
                              title={doc.isFavorite ? 'Remove from favorites' : 'Mark as favorite'}
                              aria-label={doc.isFavorite ? 'Remove from favorites' : 'Mark as favorite'}
                            >
                              <Star
                                className={`w-3.5 h-3.5 transition-transform hover:scale-110 ${
                                  doc.isFavorite
                                    ? 'text-amber-500 fill-amber-500'
                                    : 'text-slate-300 dark:text-slate-600 hover:text-amber-500'
                                }`}
                              />
                            </button>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-medium text-slate-700 dark:text-slate-300">By {doc.author}</span>
                            <span>•</span>
                            <span>Updated {new Date(doc.updatedAt).toLocaleDateString()}</span>
                            <span>•</span>
                            <span>{doc.commentsCount} threads</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200 dark:border-slate-800">
                        <div className="flex items-center gap-1.5">
                          {doc.tags.map((t) => (
                            <span key={t} className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                              {t}
                            </span>
                          ))}
                        </div>
                        <button
                          type="button"
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/80 hover:bg-indigo-600 hover:text-white transition-colors"
                        >
                          Open Spec
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            ) : (
              /* TECHNIQUE 3: Responsive Multi-Column Grid with Min-Width Constraints */
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 min-w-0">
                {filteredDocuments.length === 0 ? (
                  <div className="py-12 px-4 text-center text-xs text-slate-500 dark:text-slate-400 col-span-full space-y-2">
                    <Star className="w-6 h-6 mx-auto text-slate-300 dark:text-slate-600" />
                    <p className="font-semibold text-slate-700 dark:text-slate-300">
                      {showFavoritesOnly ? 'No favorite documents found' : 'No documents match your search'}
                    </p>
                    {showFavoritesOnly && (
                      <button
                        type="button"
                        onClick={() => setShowFavoritesOnly(false)}
                        className="text-indigo-600 dark:text-indigo-400 hover:underline font-semibold"
                      >
                        View all documents
                      </button>
                    )}
                  </div>
                ) : (
                  filteredDocuments.map((doc) => (
                    <div
                      key={doc.id}
                      onClick={() => {
                        onSelectDocId(doc.id);
                        setViewMode('editor');
                      }}
                      className="group bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500 p-4 sm:p-5 transition-all duration-200 shadow-2xs hover:shadow-md cursor-pointer flex flex-col justify-between gap-3 min-w-[260px]"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/60 flex items-center justify-center shrink-0 group-hover:scale-105 group-hover:bg-indigo-600 group-hover:text-white transition-all">
                            <FileText className="w-4 h-4" />
                          </div>
                          <button
                            type="button"
                            onClick={(e) => handleToggleFavorite(doc.id, e)}
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                            title={doc.isFavorite ? 'Remove from favorites' : 'Mark as favorite'}
                            aria-label={doc.isFavorite ? 'Remove from favorites' : 'Mark as favorite'}
                          >
                            <Star
                              className={`w-4 h-4 transition-transform hover:scale-110 ${
                                doc.isFavorite
                                  ? 'text-amber-500 fill-amber-500'
                                  : 'text-slate-300 dark:text-slate-600 hover:text-amber-500'
                              }`}
                            />
                          </button>
                        </div>
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                            {doc.title}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1 leading-relaxed">
                            {doc.content.replace(/^#+ .*\n*/, '').slice(0, 90)}...
                          </p>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-medium text-slate-700 dark:text-slate-300 truncate max-w-[130px]">{doc.author}</span>
                          <span className="flex items-center gap-1 text-[11px]">
                            <Clock className="w-3 h-3 text-slate-400" />
                            <span>{new Date(doc.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <div className="flex items-center gap-1 truncate">
                            {doc.tags.slice(0, 2).map((t) => (
                              <span key={t} className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                                {t}
                              </span>
                            ))}
                          </div>
                          <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 flex items-center gap-1 group-hover:underline">
                            <span>Open</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        ) : activeDoc ? (
          /* Document Editor View */
          <>
            {!isOnline && (
              <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 sm:px-8 py-2 text-xs text-amber-700 dark:text-amber-300 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <WifiOff className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>
                    <strong>Offline:</strong> Internet connection interrupted. You can continue viewing and editing documents. All modifications are cached in IndexedDB and will synchronize to Firestore once reconnected.
                  </span>
                </div>
              </div>
            )}

            {/* Historical Snapshot Preview Notification Banner */}
            {previewVersion && (
              <div className="bg-amber-500/10 border-b border-amber-500/30 px-4 sm:px-8 py-2.5 text-xs text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
                <div className="flex items-center gap-2 min-w-0">
                  <FileClock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span className="truncate">
                    <strong>Historical Snapshot Preview:</strong> Showing snapshot from{' '}
                    {new Date(previewVersion.timestamp).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}{' '}
                    · {previewVersion.author} ({previewVersion.changeType || 'snapshot'}) · Read-only
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setDiffVersion(previewVersion);
                      setPreviewVersion(null);
                      setShowHistoryPanel(true);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold text-xs shadow-xs transition-colors"
                    title="Compare character-by-character differences against current document"
                  >
                    <GitCompare className="w-3.5 h-3.5" />
                    <span>View Diff</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRevertVersion(previewVersion)}
                    className="flex items-center gap-1.5 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold text-xs shadow-xs transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Revert to this version</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewVersion(null)}
                    className="flex items-center gap-1 px-2.5 py-1 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg font-medium text-xs border border-amber-300 dark:border-amber-700 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Exit Preview</span>
                  </button>
                </div>
              </div>
            )}

            {/* Document Header */}
            <div className="px-4 sm:px-8 py-3 sm:py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-950/50">
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMobileTreeOpen(true)}
                    className="md:hidden p-1.5 text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                    aria-label="Toggle Document Tree"
                  >
                    <SidebarIcon className="w-4 h-4" aria-hidden="true" />
                  </button>

                  {isEditing ? (
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 min-w-0">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => handleTitleChange(e.target.value)}
                        aria-label="Document title"
                        className="text-base sm:text-lg font-bold text-slate-900 dark:text-white bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1 flex-1 min-w-0 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <div
                        className="flex items-center gap-1.5 text-xs shrink-0 select-none py-1"
                        role="status"
                        aria-live="polite"
                        title={
                          saveStatus === 'saving'
                            ? 'Syncing changes to Firestore...'
                            : isOnline
                            ? 'All changes synchronized to Firestore cloud'
                            : 'All changes saved locally to IndexedDB offline storage'
                        }
                      >
                        {saveStatus === 'saving' ? (
                          <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-medium">
                            <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-500 shrink-0" aria-hidden="true" />
                            <span>Auto-saving...</span>
                          </span>
                        ) : saveStatus === 'error' ? (
                          <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400 font-medium">
                            <span>Sync pending</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
                            <span>Saved</span>
                            {!isOnline && (
                              <span className="text-[11px] font-normal text-slate-400 dark:text-slate-500 font-mono">
                                · Offline
                              </span>
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3 truncate">
                      <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-3 truncate">
                        <span className="truncate">{activeDoc.title}</span>
                        <button
                          type="button"
                          onClick={(e) => handleToggleFavorite(activeDoc.id, e)}
                          className="p-1 rounded-md hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 shrink-0"
                          title={activeDoc.isFavorite ? 'Remove from favorites' : 'Mark as favorite'}
                          aria-label={activeDoc.isFavorite ? 'Remove from favorites' : 'Mark as favorite'}
                        >
                          <Star
                            className={`w-4 h-4 shrink-0 transition-transform hover:scale-110 ${
                              activeDoc.isFavorite
                                ? 'text-amber-500 fill-amber-500'
                                : 'text-slate-400 hover:text-amber-500'
                            }`}
                          />
                        </button>
                      </h1>
                      <div
                        className="flex items-center gap-1.5 text-xs shrink-0 select-none"
                        role="status"
                        aria-live="polite"
                        title={
                          saveStatus === 'saving'
                            ? 'Syncing changes to Firestore...'
                            : isOnline
                            ? 'All changes synchronized to Firestore cloud'
                            : 'All changes saved locally to IndexedDB offline storage'
                        }
                      >
                        {saveStatus === 'saving' ? (
                          <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-medium">
                            <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-500 shrink-0" aria-hidden="true" />
                            <span>Auto-saving...</span>
                          </span>
                        ) : saveStatus === 'error' ? (
                          <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400 font-medium">
                            <span>Sync pending</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
                            <span>Saved</span>
                            {!isOnline && (
                              <span className="text-[11px] font-normal text-slate-400 dark:text-slate-500 font-mono">
                                · Offline
                              </span>
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs text-slate-600 dark:text-slate-400">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Updated {new Date(activeDoc.updatedAt).toLocaleDateString()}</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Author: {activeDoc.author}</span>
                  <span aria-hidden="true">·</span>
                  <span className="flex items-center gap-1">
                    <MessageSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{activeDoc.commentsCount} comments</span>
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {/* NUREG-0711 Verification Lifecycle Sign-Off Gate Button */}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedNewGate(activeDoc.verificationStatus || 'DRAFT');
                    setShowVerificationModal(true);
                  }}
                  className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-semibold rounded-lg transition-colors border shadow-xs min-h-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    activeDoc.verificationStatus === 'ITAAC_CLOSED'
                      ? 'bg-emerald-50 dark:bg-emerald-950/80 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
                      : activeDoc.verificationStatus === 'NRC_AUDIT_READY'
                      ? 'bg-amber-50 dark:bg-amber-950/80 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300'
                      : activeDoc.verificationStatus === 'INDEPENDENT_VERIFICATION'
                      ? 'bg-indigo-50 dark:bg-indigo-950/80 border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300'
                      : activeDoc.verificationStatus === 'PEER_REVIEW'
                      ? 'bg-blue-50 dark:bg-blue-950/80 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300'
                      : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                  title="NUREG-0711 Verification Sign-Off Gate"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">Gate:</span>
                  <span>
                    {activeDoc.verificationStatus === 'ITAAC_CLOSED'
                      ? 'ITAAC Closed'
                      : activeDoc.verificationStatus === 'NRC_AUDIT_READY'
                      ? 'NRC Ready'
                      : activeDoc.verificationStatus === 'INDEPENDENT_VERIFICATION'
                      ? 'Ind. Verified'
                      : activeDoc.verificationStatus === 'PEER_REVIEW'
                      ? 'Peer Review'
                      : 'Draft Spec'}
                  </span>
                </button>

                {/* Version History Toggle Button */}
                <button
                  type="button"
                  onClick={() => setShowHistoryPanel(!showHistoryPanel)}
                  aria-pressed={showHistoryPanel}
                  aria-expanded={showHistoryPanel}
                  className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors border shadow-xs min-h-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    showHistoryPanel
                      ? 'bg-indigo-50 dark:bg-indigo-950/80 border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300'
                      : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                  title="Toggle document version history and snapshots log"
                >
                  <History className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  <span>History</span>
                  <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                    ({docVersions.length})
                  </span>
                </button>

                {isEditing ? (
                  <button
                    type="button"
                    onClick={handleSaveDoc}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 min-h-[36px]"
                  >
                    <Save className="w-4 h-4" aria-hidden="true" />
                    <span>Save Changes</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[36px]"
                  >
                    <Edit3 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                    <span>Edit Document</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleDeleteDoc(activeDoc.id)}
                  className="p-2 text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 min-h-[36px] min-w-[36px] flex items-center justify-center"
                  aria-label="Delete document"
                  title="Delete Document"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Document Tags */}
            <div className="px-4 sm:px-8 py-2 bg-slate-50 dark:bg-slate-900/40 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <Tag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="font-semibold">Tags:</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {activeDoc.tags.map((tag) => (
                  <span key={tag} className="px-2 py-0.5 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 rounded-md font-medium text-[11px]">
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Document Content & Version History Container */}
            <div className="flex-1 flex overflow-hidden relative">
              {/* Document Body Content */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-8">
                {diffVersion && contentDiffResult ? (
                  /* Character-by-Character Diff Comparison View */
                  <div className="space-y-6 max-w-4xl">
                    {/* Top Diff Header & Controls */}
                    <div className="bg-indigo-50/70 dark:bg-slate-900 border border-indigo-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-indigo-600 text-white shadow-2xs">
                              <GitCompare className="w-3.5 h-3.5" />
                              <span>Character Diff View</span>
                            </span>
                            <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              Comparing against {diffVersion.title}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs text-slate-600 dark:text-slate-400">
                            <span>Snapshot: {new Date(diffVersion.timestamp).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                            <span>·</span>
                            <span>Author: {diffVersion.author}</span>
                            <span>·</span>
                            <span className="text-emerald-700 dark:text-emerald-400 font-semibold font-mono">
                              +{contentDiffResult.stats.addedChars} added
                            </span>
                            <span>·</span>
                            <span className="text-rose-700 dark:text-rose-400 font-semibold font-mono">
                              -{contentDiffResult.stats.removedChars} removed
                            </span>
                            <span>·</span>
                            <span className="font-mono text-slate-700 dark:text-slate-300 font-semibold">
                              Net {contentDiffResult.stats.netDelta >= 0 ? `+${contentDiffResult.stats.netDelta}` : contentDiffResult.stats.netDelta} chars
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {/* Layout Toggle */}
                          <div className="inline-flex rounded-lg bg-slate-200/80 dark:bg-slate-800 p-0.5" role="group" aria-label="Diff view layout">
                            <button
                              type="button"
                              onClick={() => setDiffLayout('unified')}
                              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                                diffLayout === 'unified'
                                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs font-semibold'
                                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                              }`}
                              title="Unified character-by-character comparison stream"
                            >
                              <GitCompare className="w-3.5 h-3.5" />
                              <span>Unified</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDiffLayout('split')}
                              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                                diffLayout === 'split'
                                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs font-semibold'
                                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                              }`}
                              title="Side-by-side split comparison"
                            >
                              <Columns className="w-3.5 h-3.5" />
                              <span>Split</span>
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRevertVersion(diffVersion)}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold text-xs shadow-xs transition-colors"
                            title="Rollback document state to this historical snapshot"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Revert to this</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setDiffVersion(null)}
                            className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                            title="Exit Diff View"
                            aria-label="Exit Diff View"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Title Mutation Diff (if title changed) */}
                    {titleDiffResult && diffVersion.title !== currentTitleForDiff && (
                      <div className="p-3.5 rounded-xl bg-slate-100/90 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-700 dark:text-slate-300">Title Mutation:</span>
                          <div className="font-mono text-xs">
                            {titleDiffResult.chunks.map((c, i) => (
                              <span
                                key={i}
                                className={
                                  c.type === 'added'
                                    ? 'bg-emerald-150 text-emerald-950 dark:bg-emerald-950/90 dark:text-emerald-200 px-1 py-0.5 rounded-2xs font-bold border-b border-emerald-500'
                                    : c.type === 'removed'
                                    ? 'bg-rose-150 text-rose-950 dark:bg-rose-950/90 dark:text-rose-200 px-1 py-0.5 rounded-2xs line-through opacity-85 border-b border-rose-500'
                                    : 'text-slate-900 dark:text-white'
                                }
                              >
                                {c.text}
                              </span>
                            ))}
                          </div>
                        </div>
                        <span className="text-[11px] text-slate-500 font-mono">Title Modified</span>
                      </div>
                    )}

                    {/* Colorblind-Safe WCAG Legend */}
                    <div className="flex flex-wrap items-center gap-4 py-2 px-1 text-xs text-slate-600 dark:text-slate-400 select-none border-b border-slate-200 dark:border-slate-800">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">Legend:</span>
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
                        <span className="w-3.5 h-3.5 rounded-xs bg-emerald-100 dark:bg-emerald-950 border-b-2 border-emerald-500 inline-block" />
                        <span className="text-emerald-800 dark:text-emerald-300 font-semibold">[+] Added in Current</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
                        <span className="w-3.5 h-3.5 rounded-xs bg-rose-100 dark:bg-rose-950 border-b-2 border-rose-500 line-through inline-block" />
                        <span className="text-rose-800 dark:text-rose-300 font-semibold">[-] Removed from Snapshot</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
                        <span className="w-3.5 h-3.5 rounded-xs bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 inline-block" />
                        <span>Unmodified Content</span>
                      </span>
                    </div>

                    {/* Diff Layout Container */}
                    {diffLayout === 'unified' ? (
                      /* Unified Character-by-Character Stream */
                      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-5 sm:p-6 shadow-2xs">
                        <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500">
                          <span className="font-semibold text-slate-700 dark:text-slate-300">
                            Unified Character-by-Character Comparison
                          </span>
                          <span className="font-mono text-[11px]">
                            {contentDiffResult.chunks.length} semantic chunks
                          </span>
                        </div>
                        <div className="font-mono text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words text-slate-800 dark:text-slate-200">
                          {contentDiffResult.chunks.map((chunk, idx) => {
                            if (chunk.type === 'added') {
                              return (
                                <mark
                                  key={idx}
                                  className="bg-emerald-100 text-emerald-950 dark:bg-emerald-950/90 dark:text-emerald-200 border-b-2 border-emerald-500 font-semibold px-0.5 rounded-2xs"
                                  title="Added in current document"
                                >
                                  {chunk.text}
                                </mark>
                              );
                            }
                            if (chunk.type === 'removed') {
                              return (
                                <del
                                  key={idx}
                                  className="bg-rose-100 text-rose-950 dark:bg-rose-950/90 dark:text-rose-200 border-b-2 border-rose-500 line-through opacity-85 px-0.5 rounded-2xs"
                                  title="Removed from historical snapshot"
                                >
                                  {chunk.text}
                                </del>
                              );
                            }
                            return (
                              <span key={idx} className="text-slate-800 dark:text-slate-200">
                                {chunk.text}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      /* Side-by-Side Split View */
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Left: Historical Snapshot */}
                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex flex-col overflow-hidden shadow-2xs">
                          <div className="px-4 py-3 bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 truncate">
                              <FileClock className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                              <span className="truncate">Snapshot: {diffVersion.title}</span>
                            </span>
                            <span className="font-mono text-[10px] text-slate-500 shrink-0 ml-2">
                              {new Date(diffVersion.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <div className="p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words flex-1 text-slate-800 dark:text-slate-200">
                            {contentDiffResult.chunks
                              .filter((c) => c.type !== 'added')
                              .map((chunk, idx) =>
                                chunk.type === 'removed' ? (
                                  <del
                                    key={idx}
                                    className="bg-rose-100 text-rose-950 dark:bg-rose-950/90 dark:text-rose-200 border-b-2 border-rose-500 line-through font-semibold px-0.5 rounded-2xs"
                                    title="Removed from previous version"
                                  >
                                    {chunk.text}
                                  </del>
                                ) : (
                                  <span key={idx} className="text-slate-700 dark:text-slate-300">
                                    {chunk.text}
                                  </span>
                                )
                              )}
                          </div>
                        </div>

                        {/* Right: Current Document State */}
                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex flex-col overflow-hidden shadow-2xs">
                          <div className="px-4 py-3 bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 truncate">
                              <FileText className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                              <span className="truncate">Current: {currentTitleForDiff}</span>
                            </span>
                            <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold shrink-0 ml-2">
                              Active State
                            </span>
                          </div>
                          <div className="p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words flex-1 text-slate-800 dark:text-slate-200">
                            {contentDiffResult.chunks
                              .filter((c) => c.type !== 'removed')
                              .map((chunk, idx) =>
                                chunk.type === 'added' ? (
                                  <mark
                                    key={idx}
                                    className="bg-emerald-100 text-emerald-950 dark:bg-emerald-950/90 dark:text-emerald-200 border-b-2 border-emerald-500 font-semibold px-0.5 rounded-2xs"
                                    title="Added in current document"
                                  >
                                    {chunk.text}
                                  </mark>
                                ) : (
                                  <span key={idx} className="text-slate-700 dark:text-slate-300">
                                    {chunk.text}
                                  </span>
                                )
                              )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : previewVersion ? (
                  <div className="max-w-3xl space-y-4">
                    <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 flex items-center justify-between text-xs text-amber-900 dark:text-amber-200">
                      <div className="flex items-center gap-2 truncate">
                        <FileClock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                        <span className="truncate">
                          Snapshot: <strong>{previewVersion.title}</strong>
                          {previewVersion.summary && ` · ${previewVersion.summary}`}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setDiffVersion(previewVersion);
                            setPreviewVersion(null);
                          }}
                          className="flex items-center gap-1.5 px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-md font-semibold text-xs transition-colors shadow-2xs"
                          title="Compare differences with current document"
                        >
                          <GitCompare className="w-3.5 h-3.5" />
                          <span>View Diff</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRevertVersion(previewVersion)}
                          className="flex items-center gap-1.5 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md font-semibold text-xs transition-colors shrink-0 shadow-2xs"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Restore this version</span>
                        </button>
                      </div>
                    </div>
                    <div className="prose dark:prose-invert space-y-4 text-slate-800 dark:text-slate-200 leading-relaxed font-sans text-sm md:text-base whitespace-pre-wrap">
                      {previewVersion.content}
                    </div>
                  </div>
                ) : isEditing ? (
                  <textarea
                    value={editContent}
                    onChange={(e) => handleContentChange(e.target.value)}
                    aria-label="Document markdown content"
                    className="w-full h-full min-h-[400px] p-4 font-mono text-sm bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 leading-relaxed"
                  />
                ) : (
                  <div className="max-w-3xl prose dark:prose-invert space-y-4 text-slate-800 dark:text-slate-200 leading-relaxed">
                    <div className="whitespace-pre-wrap font-sans text-sm md:text-base">
                      {activeDoc.content}
                    </div>
                  </div>
                )}
              </div>

              {/* Version History Slide-Over Side Panel */}
              {showHistoryPanel && (
                <aside
                  className="w-80 sm:w-96 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col shrink-0 overflow-hidden shadow-lg z-10"
                  aria-label="Version history panel"
                >
                  <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-950/60">
                    <div className="flex items-center gap-2">
                      <History className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                      <div>
                        <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                          Version History
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {docVersions.length} tracked {docVersions.length === 1 ? 'snapshot' : 'snapshots'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowHistoryPanel(false);
                        setPreviewVersion(null);
                        setDiffVersion(null);
                        setRevertConfirmId(null);
                      }}
                      className="p-1 rounded-md text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
                      aria-label="Close version history panel"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Active Diff Banner inside History Drawer */}
                  {diffVersion && (
                    <div className="px-4 py-2 bg-indigo-50 dark:bg-indigo-950/60 border-b border-indigo-200 dark:border-indigo-800 text-[11px] text-indigo-800 dark:text-indigo-300 flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-semibold truncate">
                        <GitCompare className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                        <span className="truncate">Diff: vs. {diffVersion.title}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setDiffVersion(null)}
                        className="text-xs font-semibold hover:underline text-indigo-700 dark:text-indigo-300 shrink-0 ml-2"
                      >
                        Exit Diff
                      </button>
                    </div>
                  )}

                  <div className="px-4 py-2 bg-slate-100/60 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 flex items-center justify-between">
                    <span>Audit Log · Snapshots</span>
                    <span className="font-mono text-[10px] text-slate-500">IndexedDB & Cloud</span>
                  </div>

                  {/* Versions List */}
                  <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                    {docVersions.map((version, index) => {
                      const isCurrent = index === 0 && !previewVersion && !diffVersion;
                      const isPreviewing = previewVersion?.id === version.id;
                      const isDiffing = diffVersion?.id === version.id;
                      const isConfirmingRevert = revertConfirmId === version.id;
                      const prevVersion = docVersions[index + 1];
                      const charCount = version.charCount ?? version.content.length;
                      const charDiff = prevVersion
                        ? charCount - (prevVersion.charCount ?? prevVersion.content.length)
                        : 0;

                      return (
                        <div
                          key={version.id}
                          className={`p-3 rounded-xl border transition-all text-xs ${
                            isDiffing
                              ? 'bg-indigo-50/90 dark:bg-indigo-950/60 border-indigo-300 dark:border-indigo-700 shadow-xs'
                              : isPreviewing
                              ? 'bg-amber-50/80 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700 shadow-xs'
                              : isCurrent
                              ? 'bg-indigo-50/40 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-800/60'
                              : 'bg-white dark:bg-slate-850 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2 mb-1.5">
                            <div className="space-y-0.5 min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {version.changeType === 'initial' && (
                                  <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/80 px-1.5 py-0.5 rounded">
                                    Initial Baseline
                                  </span>
                                )}
                                {version.changeType === 'manual_save' && (
                                  <span className="text-[10px] font-semibold text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/80 px-1.5 py-0.5 rounded">
                                    Manual Save
                                  </span>
                                )}
                                {version.changeType === 'auto_save' && (
                                  <span className="text-[10px] font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                                    Auto-Save
                                  </span>
                                )}
                                {version.changeType === 'revert' && (
                                  <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/80 px-1.5 py-0.5 rounded">
                                    Reverted
                                  </span>
                                )}
                                {isCurrent && (
                                  <span className="text-[10px] font-semibold text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/80 px-1.5 py-0.5 rounded">
                                    Current Draft
                                  </span>
                                )}
                                {isDiffing && (
                                  <span className="text-[10px] font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-100 dark:bg-indigo-900/80 px-1.5 py-0.5 rounded flex items-center gap-1">
                                    <GitCompare className="w-2.5 h-2.5" />
                                    <span>Diff Active</span>
                                  </span>
                                )}
                              </div>
                              <p className="font-semibold text-slate-900 dark:text-white truncate pt-0.5">
                                {version.title}
                              </p>
                            </div>
                            <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                              {new Date(version.timestamp).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 mb-2">
                            <span>{new Date(version.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span>
                            <span>·</span>
                            <span>{version.author}</span>
                            <span>·</span>
                            <span className="font-mono text-[10px]">
                              {charCount} chars
                              {charDiff !== 0 && (
                                <span
                                  className={`ml-1 ${
                                    charDiff > 0
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-rose-600 dark:text-rose-400'
                                  }`}
                                >
                                  ({charDiff > 0 ? `+${charDiff}` : charDiff})
                                </span>
                              )}
                            </span>
                          </div>

                          {version.summary && (
                            <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 mb-2 bg-slate-50 dark:bg-slate-900/50 p-1.5 rounded border border-slate-100 dark:border-slate-800">
                              {version.summary}
                            </p>
                          )}

                          {/* Active Diff Stats Badge on Card */}
                          {isDiffing && contentDiffResult && (
                            <div className="mb-2.5 p-2 rounded-lg bg-indigo-100/70 dark:bg-indigo-950/70 border border-indigo-200 dark:border-indigo-800/80 flex items-center justify-between text-[11px] text-indigo-900 dark:text-indigo-200">
                              <span className="flex items-center gap-1 font-medium">
                                <GitCompare className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />
                                <span>Diff against current</span>
                              </span>
                              <span className="font-mono text-[10px]">
                                <span className="text-emerald-600 dark:text-emerald-400 font-bold">+{contentDiffResult.stats.addedChars}</span>
                                {' · '}
                                <span className="text-rose-600 dark:text-rose-400 font-bold">-{contentDiffResult.stats.removedChars}</span>
                              </span>
                            </div>
                          )}

                          {/* Action Row with Diff, Preview, Revert */}
                          <div className="pt-2 flex items-center justify-between border-t border-slate-100 dark:border-slate-800/80 gap-1.5 flex-wrap">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  if (isDiffing) {
                                    setDiffVersion(null);
                                  } else {
                                    setDiffVersion(version);
                                    setPreviewVersion(null);
                                  }
                                }}
                                className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold transition-colors ${
                                  isDiffing
                                    ? 'bg-indigo-600 text-white shadow-2xs'
                                    : 'text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200/60 dark:border-indigo-800/60'
                                }`}
                                title="Compare character-by-character differences against current document"
                              >
                                <GitCompare className="w-3 h-3" />
                                <span>{isDiffing ? 'Exit Diff' : 'Diff'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  if (isPreviewing) {
                                    setPreviewVersion(null);
                                  } else {
                                    setPreviewVersion(version);
                                    setDiffVersion(null);
                                  }
                                }}
                                className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors ${
                                  isPreviewing
                                    ? 'bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200'
                                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`}
                              >
                                <Eye className="w-3 h-3" />
                                <span>{isPreviewing ? 'Exit Preview' : 'Preview'}</span>
                              </button>
                            </div>

                            {isConfirmingRevert ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleRevertVersion(version)}
                                  className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-semibold transition-colors shadow-2xs"
                                >
                                  Confirm Revert
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRevertConfirmId(null)}
                                  className="px-1.5 py-1 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 text-[11px]"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setRevertConfirmId(version.id)}
                                disabled={isCurrent && !previewVersion && !diffVersion}
                                className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold transition-colors ${
                                  isCurrent && !previewVersion && !diffVersion
                                    ? 'text-slate-400 dark:text-slate-600 cursor-not-allowed opacity-50'
                                    : 'text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50'
                                }`}
                                title={isCurrent && !previewVersion && !diffVersion ? 'Already on this version' : 'Restore this historical version'}
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Revert</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-[10px] text-slate-500 leading-tight">
                    Restoring a version creates an audit snapshot. All snapshots persist across sessions via Firestore & IndexedDB offline cache.
                  </div>
                </aside>
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500">
            <FileText className="w-12 h-12 mb-3 text-slate-300 dark:text-slate-700" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">No document selected</h3>
            <p className="text-xs text-slate-500 mt-1">Choose a document from the tree or create a new one.</p>
          </div>
        )}
      </div>

      {/* NUREG-0711 Verification Lifecycle Sign-Off Modal */}
      {showVerificationModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in text-slate-900 dark:text-white"
          role="dialog"
          aria-modal="true"
          aria-labelledby="verification-gate-modal-title"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg p-5 sm:p-6 space-y-4 animate-scale-in">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 id="verification-gate-modal-title" className="text-sm font-bold text-slate-900 dark:text-white">
                    NUREG-0711 Verification Lifecycle Sign-Off
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Formal engineering gate transition &amp; regulatory audit record.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowVerificationModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-slate-50 dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400 font-mono">Specification Under Review</span>
                <div className="font-bold text-slate-900 dark:text-white truncate">{activeDoc.title}</div>
                {activeDoc.verifiedBy && (
                  <div className="text-[11px] text-slate-500 font-mono pt-1">
                    Current Gate: {activeDoc.verificationStatus || 'DRAFT'} · Signed by {activeDoc.verifiedBy}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Advance to Target Verification Gate:
                </label>
                <div className="grid grid-cols-1 gap-1.5">
                  {[
                    { id: 'DRAFT', title: '1. DRAFT', desc: 'Internal working draft. Uncontrolled engineering notes.' },
                    { id: 'PEER_REVIEW', title: '2. PEER REVIEW', desc: 'Cross-functional engineering review & thermal/neutronic critique.' },
                    { id: 'INDEPENDENT_VERIFICATION', title: '3. INDEPENDENT VERIFICATION', desc: 'Formal verification by independent lead systems engineer.' },
                    { id: 'NRC_AUDIT_READY', title: '4. NRC AUDIT READY', desc: 'Package docketed for NRC formal safety evaluation review.' },
                    { id: 'ITAAC_CLOSED', title: '5. ITAAC CLOSED', desc: 'Inspections, Tests, Analyses & Acceptance Criteria closed and sealed.' },
                  ].map((gate) => (
                    <button
                      key={gate.id}
                      type="button"
                      onClick={() => setSelectedNewGate(gate.id as VerificationGateStatus)}
                      className={`p-2 rounded-xl border text-left transition-all ${
                        selectedNewGate === gate.id
                          ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/50 dark:border-indigo-500 ring-2 ring-indigo-500/20'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-850'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900 dark:text-white text-xs">{gate.title}</span>
                        {selectedNewGate === gate.id && <Check className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />}
                      </div>
                      <p className="text-[10.5px] text-slate-500 dark:text-slate-400">{gate.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Verification Comments &amp; Technical Justification:
                </label>
                <textarea
                  value={verificationNotes}
                  onChange={(e) => setVerificationNotes(e.target.value)}
                  placeholder="e.g. Verified thermal margins > 250% above critical heat flux limits under NUREG-0711 baseline..."
                  rows={2}
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="text-[11px] text-slate-400 font-mono">Signer: Alex Vance</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowVerificationModal(false)}
                    className="px-3 py-1.5 text-xs text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleCommitVerification}
                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm flex items-center gap-1.5"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Commit Gate Sign-Off</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
