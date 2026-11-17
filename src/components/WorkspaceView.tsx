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
} from 'lucide-react';
import { FolderItem, DocumentItem } from '../types';
import { saveDocumentToFirestore } from '../services/firebase';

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
        const updatedDoc: DocumentItem = {
          ...activeDoc,
          id: docId,
          title: newTitle,
          content: newContent,
          updatedAt: new Date().toISOString(),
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
    const newDoc: DocumentItem = {
      id: `doc_${Date.now()}`,
      title: 'Untitled Specification',
      folderId: selectedFolderId,
      content: `# Untitled Specification\n\nWrite your document contents here using markdown.`,
      updatedAt: new Date().toISOString(),
      author: 'Alex Vance',
      tags: ['Draft'],
      commentsCount: 0,
      isFavorite: false,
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
      const updatedDoc: DocumentItem = {
        ...activeDoc,
        title: editTitle,
        content: editContent,
        updatedAt: new Date().toISOString(),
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

            {/* Document Body Content */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-8">
              {isEditing ? (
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
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500">
            <FileText className="w-12 h-12 mb-3 text-slate-300 dark:text-slate-700" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">No document selected</h3>
            <p className="text-xs text-slate-500 mt-1">Choose a document from the tree or create a new one.</p>
          </div>
        )}
      </div>
    </div>
  );
};
