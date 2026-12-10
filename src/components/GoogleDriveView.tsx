/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useId } from 'react';
import { Dialog } from './ui/Dialog';
import {
  Folder,
  FileText,
  FileCode,
  FileSpreadsheet,
  FileImage,
  File,
  Upload,
  Plus,
  Search,
  RefreshCw,
  Star,
  Trash2,
  ExternalLink,
  HardDrive,
  Download,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  X,
  ArrowLeft,
  ChevronRight,
  ShieldCheck,
  Share2,
  Import,
} from 'lucide-react';
import { GoogleDriveFile, GoogleDriveAbout, DocumentItem } from '../types';
import { getAccessToken, signInWithGoogle, subscribeToAuthState, isGoogleAuthenticated } from '../services/googleAuth';
import {
  fetchDriveFiles,
  fetchDriveAbout,
  createDriveFolder,
  createDriveFile,
  trashDriveFile,
  deleteDriveFilePermanently,
  toggleStarDriveFile,
  getDriveFileText,
} from '../services/driveService';

interface Toast {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface GoogleDriveViewProps {
  onImportDocument?: (doc: Partial<DocumentItem>) => void;
}

export const GoogleDriveView: React.FC<GoogleDriveViewProps> = ({ onImportDocument }) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(isGoogleAuthenticated());
  const [isAuthenticating, setIsAuthenticating] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Drive state
  const [files, setFiles] = useState<GoogleDriveFile[]>([]);
  const [aboutInfo, setAboutInfo] = useState<GoogleDriveAbout | null>(null);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [folderStack, setFolderStack] = useState<{ id: string | null; name: string }[]>([
    { id: null, name: 'My Drive' },
  ]);
  const [activeTab, setActiveTab] = useState<'all' | 'starred' | 'trash'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [submittedQuery, setSubmittedQuery] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [selectedFile, setSelectedFile] = useState<GoogleDriveFile | null>(null);
  const [fileContent, setFileContent] = useState<string | null>(null);
  const [isLoadingContent, setIsLoadingContent] = useState<boolean>(false);

  // Modals state
  const [newFolderOpen, setNewFolderOpen] = useState<boolean>(false);
  const [newFolderName, setNewFolderName] = useState<string>('');
  const [newFileOpen, setNewFileOpen] = useState<boolean>(false);
  const [newFileName, setNewFileName] = useState<string>('');
  const [newFileContent, setNewFileContent] = useState<string>('');

  // Confirmation Modals (Mandatory per Skill guidelines)
  const [confirmCreateOpen, setConfirmCreateOpen] = useState<boolean>(false);
  const [confirmTrashOpen, setConfirmTrashOpen] = useState<boolean>(false);
  const [isOperating, setIsOperating] = useState<boolean>(false);

  // Toasts
  const [toasts, setToasts] = useState<Toast[]>([]);

  // Unique accessible IDs
  const searchInputId = useId();
  const folderInputId = useId();
  const fileNameInputId = useId();
  const fileContentInputId = useId();

  const addToast = (type: 'success' | 'error' | 'info', message: string) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  // Monitor Auth State
  useEffect(() => {
    const unsubscribe = subscribeToAuthState((user, hasToken) => {
      setIsAuthenticated(hasToken || Boolean(user));
    });
    return () => unsubscribe();
  }, []);

  // Handle Google Sign In
  const handleSignIn = async () => {
    setIsAuthenticating(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
      setIsAuthenticated(true);
      addToast('success', 'Connected to Google Drive Workspace!');
    } catch (err: any) {
      const msg = err?.message || 'Failed to authenticate with Google Drive.';
      setAuthError(msg);
      addToast('error', msg);
    } finally {
      setIsAuthenticating(false);
    }
  };

  // Load Drive Files & Quota
  const loadDriveData = useCallback(async () => {
    if (!isAuthenticated) return;
    setIsLoading(true);
    try {
      const [filesData, aboutData] = await Promise.all([
        fetchDriveFiles({
          folderId: currentFolderId,
          query: submittedQuery.trim() || undefined,
          starredOnly: activeTab === 'starred',
          trashedOnly: activeTab === 'trash',
          pageSize: 40,
        }),
        fetchDriveAbout().catch(() => null),
      ]);

      setFiles(filesData.files);
      if (aboutData) setAboutInfo(aboutData);
    } catch (err: any) {
      console.error('Failed to load Google Drive files:', err);
      addToast('error', err.message || 'Failed to fetch files from Google Drive.');
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, currentFolderId, submittedQuery, activeTab]);

  useEffect(() => {
    if (isAuthenticated) {
      loadDriveData();
    }
  }, [isAuthenticated, currentFolderId, submittedQuery, activeTab, loadDriveData]);

  // Navigate into folder
  const handleOpenFolder = (folder: GoogleDriveFile) => {
    setCurrentFolderId(folder.id);
    setFolderStack((prev) => [...prev, { id: folder.id, name: folder.name }]);
    setSelectedFile(null);
    setFileContent(null);
  };

  // Navigate breadcrumb
  const handleNavigateBreadcrumb = (index: number) => {
    const target = folderStack[index];
    setFolderStack((prev) => prev.slice(0, index + 1));
    setCurrentFolderId(target.id);
    setSelectedFile(null);
    setFileContent(null);
  };

  // Select file and preview
  const handleSelectFile = async (file: GoogleDriveFile) => {
    setSelectedFile(file);
    setFileContent(null);

    // If it's a folder, open it on click
    if (file.mimeType === 'application/vnd.google-apps.folder') {
      return;
    }

    // Try reading content if text/doc
    const isTextReadable =
      file.mimeType.startsWith('text/') ||
      file.mimeType === 'application/json' ||
      file.mimeType === 'application/vnd.google-apps.document' ||
      file.name.endsWith('.md') ||
      file.name.endsWith('.txt');

    if (isTextReadable) {
      setIsLoadingContent(true);
      try {
        const text = await getDriveFileText(file.id, file.mimeType);
        setFileContent(text);
      } catch (err: any) {
        setFileContent('(Preview unavailable or file is binary)');
      } finally {
        setIsLoadingContent(false);
      }
    }
  };

  // Toggle Star
  const handleToggleStar = async (file: GoogleDriveFile, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const newStatus = !file.starred;
      await toggleStarDriveFile(file.id, newStatus);
      setFiles((prev) =>
        prev.map((f) => (f.id === file.id ? { ...f, starred: newStatus } : f))
      );
      if (selectedFile?.id === file.id) {
        setSelectedFile({ ...selectedFile, starred: newStatus });
      }
      addToast('info', newStatus ? 'Starred item' : 'Unstarred item');
    } catch (err) {
      addToast('error', 'Failed to update star');
    }
  };

  // Open Create File Confirmation
  const handlePromptCreateFile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFileName.trim()) {
      addToast('error', 'File name is required.');
      return;
    }
    setConfirmCreateOpen(true);
  };

  // Execute Create File after explicit confirmation
  const handleExecuteCreateFile = async () => {
    setIsOperating(true);
    try {
      const created = await createDriveFile({
        name: newFileName.trim(),
        content: newFileContent,
        parentFolderId: currentFolderId || undefined,
        mimeType: newFileName.endsWith('.md') ? 'text/markdown' : 'text/plain',
      });

      addToast('success', `Created "${created.name}" on Google Drive!`);
      setConfirmCreateOpen(false);
      setNewFileOpen(false);
      setNewFileName('');
      setNewFileContent('');
      loadDriveData();
    } catch (err: any) {
      addToast('error', `Failed to upload: ${err.message || 'Unknown error'}`);
    } finally {
      setIsOperating(false);
    }
  };

  // Create Folder
  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    setIsOperating(true);
    try {
      const folder = await createDriveFolder(newFolderName.trim(), currentFolderId || undefined);
      addToast('success', `Created folder "${folder.name}"`);
      setNewFolderOpen(false);
      setNewFolderName('');
      loadDriveData();
    } catch (err: any) {
      addToast('error', `Failed to create folder: ${err.message || 'Unknown error'}`);
    } finally {
      setIsOperating(false);
    }
  };

  // Execute Trash after explicit confirmation
  const handleExecuteTrash = async () => {
    if (!selectedFile) return;
    setIsOperating(true);
    try {
      await trashDriveFile(selectedFile.id, true);
      addToast('success', `Moved "${selectedFile.name}" to Trash.`);
      setConfirmTrashOpen(false);
      setFiles((prev) => prev.filter((f) => f.id !== selectedFile.id));
      setSelectedFile(null);
      setFileContent(null);
    } catch (err: any) {
      addToast('error', `Failed to trash item: ${err.message || 'Unknown error'}`);
    } finally {
      setIsOperating(false);
    }
  };

  // Import to Quire documents
  const handleImportToWorkspace = () => {
    if (!selectedFile || !fileContent) return;
    if (onImportDocument) {
      onImportDocument({
        title: selectedFile.name.replace(/\.[^/.]+$/, ''),
        content: fileContent,
        author: aboutInfo?.user?.displayName || 'Google Drive User',
        tags: ['Google Drive', 'Imported'],
      });
      addToast('success', `Imported "${selectedFile.name}" into Workspace Documents!`);
    }
  };

  // Search
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedQuery(searchQuery);
    setSelectedFile(null);
    setFileContent(null);
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    setSubmittedQuery('');
  };

  // Format bytes helper
  const formatBytes = (bytesStr?: string) => {
    if (!bytesStr) return '0 B';
    const bytes = parseInt(bytesStr, 10);
    if (isNaN(bytes) || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  // Get file icon helper
  const getFileIcon = (mimeType: string) => {
    if (mimeType === 'application/vnd.google-apps.folder') {
      return <Folder className="w-5 h-5 text-amber-500 fill-amber-500/20" />;
    }
    if (mimeType === 'application/vnd.google-apps.document' || mimeType.startsWith('text/')) {
      return <FileText className="w-5 h-5 text-blue-500" />;
    }
    if (mimeType === 'application/vnd.google-apps.spreadsheet') {
      return <FileSpreadsheet className="w-5 h-5 text-emerald-500" />;
    }
    if (mimeType.startsWith('image/')) {
      return <FileImage className="w-5 h-5 text-purple-500" />;
    }
    return <File className="w-5 h-5 text-slate-400" />;
  };

  // ==========================================
  // Render: Unauthenticated / Sign In Screen
  // ==========================================
  if (!isAuthenticated) {
    return (
      <div className="flex-1 h-full overflow-y-auto bg-slate-50 dark:bg-slate-950 p-6 flex flex-col items-center justify-center">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 shadow-xl text-center space-y-6">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/80 flex items-center justify-center text-amber-600 dark:text-amber-400 shadow-sm">
            <HardDrive className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
              Connect Google Drive
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Access your Google Drive files, specifications, and shared team assets directly within Quire.
            </p>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-xl p-4 text-left space-y-2 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span>In-Memory Token Security</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Credentials remain strictly in-memory and all Drive mutations require explicit user confirmation.
            </p>
          </div>

          {authError && (
            <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-lg text-left text-xs text-red-600 dark:text-red-400 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          {/* Branded Sign in with Google Button */}
          <button
            type="button"
            onClick={handleSignIn}
            disabled={isAuthenticating}
            className="w-full inline-flex items-center justify-center gap-3 px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-100 font-semibold text-sm shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50 cursor-pointer"
          >
            {isAuthenticating ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin text-indigo-600 dark:text-indigo-400" />
                <span>Connecting to Google Drive...</span>
              </>
            ) : (
              <>
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z" />
                  <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z" />
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z" />
                </svg>
                <span>Sign in with Google</span>
              </>
            )}
          </button>
        </div>
      </div>
    );
  }

  // ==========================================
  // Render: Authenticated Google Drive View
  // ==========================================
  const storageLimit = aboutInfo?.storageQuota?.limit;
  const storageUsage = aboutInfo?.storageQuota?.usage;
  const storagePercent =
    storageLimit && storageUsage
      ? Math.min(100, Math.round((parseInt(storageUsage, 10) / parseInt(storageLimit, 10)) * 100))
      : null;

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-50 dark:bg-slate-950 overflow-hidden relative">
      {/* Toast Alert stack */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center justify-between gap-3 p-3 rounded-xl shadow-lg border text-xs font-medium animate-slide-in ${
              toast.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                : toast.type === 'error'
                ? 'bg-red-50 dark:bg-red-950 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200'
                : 'bg-slate-900 dark:bg-white border-slate-700 text-white dark:text-slate-900'
            }`}
          >
            <div className="flex items-center gap-2">
              {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
              {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />}
              <span>{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10"
              aria-label="Dismiss toast"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Top Application Bar */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-amber-500 flex items-center justify-center text-white shadow-xs" aria-hidden="true">
            <HardDrive className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold text-slate-900 dark:text-white">Google Drive Integration</h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                Connected
              </span>
            </div>
            {aboutInfo?.user && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                {aboutInfo.user.emailAddress}
              </p>
            )}
          </div>
        </div>

        {/* Global actions: New Folder, Upload/Create Document, Refresh */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setNewFolderOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
          >
            <Folder className="w-3.5 h-3.5 text-amber-500" />
            <span>New Folder</span>
          </button>

          <button
            type="button"
            onClick={() => setNewFileOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shadow-sm transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Document</span>
          </button>

          <button
            type="button"
            onClick={loadDriveData}
            disabled={isLoading}
            aria-label="Refresh Drive files"
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
            title="Refresh files"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Main Content Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Drive Navigation */}
        <nav aria-label="Drive folders and views" className="w-52 lg:w-60 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 p-3 flex flex-col justify-between hidden md:flex shrink-0 overflow-y-auto">
          <div className="space-y-1">
            <div className="px-3 py-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Locations
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveTab('all');
                setCurrentFolderId(null);
                setFolderStack([{ id: null, name: 'My Drive' }]);
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                activeTab === 'all' && currentFolderId === null
                  ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:text-slate-200'
              }`}
            >
              <HardDrive className="w-4 h-4 text-amber-500" />
              <span>My Drive</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('starred');
                setSelectedFile(null);
                setFileContent(null);
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                activeTab === 'starred'
                  ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:text-slate-200'
              }`}
            >
              <Star className="w-4 h-4 text-amber-400" />
              <span>Starred</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('trash');
                setSelectedFile(null);
                setFileContent(null);
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                activeTab === 'trash'
                  ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:text-slate-200'
              }`}
            >
              <Trash2 className="w-4 h-4 text-slate-400" />
              <span>Trash</span>
            </button>
          </div>

          {/* Storage Quota Widget */}
          {storageLimit && (
            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700/60 text-xs space-y-2">
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                <span className="font-semibold">Storage</span>
                <span className="font-mono text-[11px]">{storagePercent}%</span>
              </div>
              <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-600 dark:bg-indigo-500 rounded-full transition-all"
                  style={{ width: `${storagePercent || 0}%` }}
                />
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                {formatBytes(storageUsage)} of {formatBytes(storageLimit)} used
              </div>
            </div>
          )}
        </nav>

        {/* Middle Column: Files and Folders Explorer */}
        <section
          aria-label="Google Drive files list"
          className={`flex flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 ${
            selectedFile ? 'hidden lg:flex lg:w-96 xl:w-[480px] shrink-0' : 'w-full shrink-0'
          }`}
        >
          {/* Breadcrumbs and Search */}
          <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
            {/* Breadcrumb path */}
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 overflow-x-auto whitespace-nowrap">
              {folderStack.map((item, idx) => (
                <React.Fragment key={item.id || 'root'}>
                  {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                  <button
                    type="button"
                    onClick={() => handleNavigateBreadcrumb(idx)}
                    className={`hover:text-indigo-600 dark:hover:text-indigo-400 font-medium ${
                      idx === folderStack.length - 1
                        ? 'text-slate-900 dark:text-white font-bold'
                        : ''
                    }`}
                  >
                    {item.name}
                  </button>
                </React.Fragment>
              ))}
            </div>

            {/* Search Input */}
            <form onSubmit={handleSearchSubmit} className="relative">
              <label htmlFor={searchInputId} className="sr-only">Search Drive files</label>
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                id={searchInputId}
                type="text"
                placeholder="Search files in Google Drive..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-xs pl-9 pr-8 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </form>
          </div>

          {/* Files List */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
            {isLoading ? (
              <div className="p-8 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                <RefreshCw className="w-5 h-5 animate-spin text-indigo-500" />
                <span>Loading Google Drive files...</span>
              </div>
            ) : files.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 space-y-2">
                <Folder className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
                <p>No files or folders found in this location.</p>
                {submittedQuery && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    Clear search filter
                  </button>
                )}
              </div>
            ) : (
              files.map((file) => {
                const isSelected = selectedFile?.id === file.id;
                const isFolder = file.mimeType === 'application/vnd.google-apps.folder';

                return (
                  <div
                    key={file.id}
                    onClick={() => (isFolder ? handleOpenFolder(file) : handleSelectFile(file))}
                    className={`p-3.5 cursor-pointer transition-colors flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-indigo-50/70 dark:bg-indigo-950/40 border-l-4 border-indigo-600'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {getFileIcon(file.mimeType)}
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {file.name}
                        </div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5 font-mono">
                          {file.modifiedTime && (
                            <span>{new Date(file.modifiedTime).toLocaleDateString()}</span>
                          )}
                          {file.size && <span>· {formatBytes(file.size)}</span>}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => handleToggleStar(file, e)}
                        className="p-1 text-slate-300 dark:text-slate-600 hover:text-amber-400"
                        aria-label={file.starred ? 'Unstar' : 'Star'}
                      >
                        <Star className={`w-3.5 h-3.5 ${file.starred ? 'fill-amber-400 text-amber-400' : ''}`} />
                      </button>
                      {isFolder && <ChevronRight className="w-4 h-4 text-slate-400" />}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Right Column: File Detail & Preview Reader */}
        <section
          aria-label="Google Drive file preview and actions"
          className={`flex-1 flex flex-col bg-white dark:bg-slate-900 ${
            selectedFile ? 'flex' : 'hidden lg:flex items-center justify-center'
          }`}
        >
          {!selectedFile ? (
            <div className="p-8 text-center text-slate-400 space-y-2">
              <HardDrive className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-700" />
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">Select a file to preview</h3>
              <p className="text-xs text-slate-400">View file details, import specifications into workspace, or open in Drive</p>
            </div>
          ) : (
            <div className="flex-1 flex flex-col h-full overflow-hidden">
              {/* Header */}
              <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 space-y-3 shrink-0">
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFile(null);
                      setFileContent(null);
                    }}
                    className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                    aria-label="Back to file list"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>

                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {getFileIcon(selectedFile.mimeType)}
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                      {selectedFile.name}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {fileContent && (
                      <button
                        type="button"
                        onClick={handleImportToWorkspace}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold text-xs border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 transition-colors"
                        title="Import markdown into Quire Workspace Documents"
                      >
                        <Import className="w-3.5 h-3.5" />
                        <span>Import Document</span>
                      </button>
                    )}

                    {selectedFile.webViewLink && (
                      <a
                        href={selectedFile.webViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open in Drive</span>
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => setConfirmTrashOpen(true)}
                      className="p-2 text-slate-500 hover:text-red-600 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40"
                      title="Move to Trash"
                      aria-label="Move file to Trash"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                  {selectedFile.size && <span>Size: {formatBytes(selectedFile.size)}</span>}
                  {selectedFile.modifiedTime && (
                    <span>Modified: {new Date(selectedFile.modifiedTime).toLocaleString()}</span>
                  )}
                  <span>Type: {selectedFile.mimeType}</span>
                </div>
              </div>

              {/* Content Viewer */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-50/50 dark:bg-slate-900/50">
                {isLoadingContent ? (
                  <div className="py-12 text-center text-xs text-slate-400 space-y-2">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto text-indigo-500" />
                    <p>Loading document preview...</p>
                  </div>
                ) : fileContent ? (
                  <div className="max-w-3xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xs">
                    <pre className="font-sans text-xs sm:text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                      {fileContent}
                    </pre>
                  </div>
                ) : (
                  <div className="py-16 text-center text-slate-400 space-y-2">
                    <File className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600" />
                    <p className="text-xs">No text preview available for this file type.</p>
                    {selectedFile.webViewLink && (
                      <a
                        href={selectedFile.webViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        View in Google Drive <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* =========================================================
          Create New Folder Dialog
          ========================================================= */}
      {newFolderOpen && (
        <Dialog
          isOpen
          onClose={() => setNewFolderOpen(false)}
          labelledBy="drive-new-folder-title"
          closeOnBackdropClick={false}
          overlayClassName="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 space-y-4 animate-scale-in"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Folder className="w-4 h-4 text-amber-500" />
              <h3 id="drive-new-folder-title" className="text-sm font-bold text-slate-900 dark:text-white">New Folder</h3>
            </div>
            <button
              type="button"
              onClick={() => setNewFolderOpen(false)}
              className="p-1 text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleCreateFolder} className="space-y-4">
            <div>
              <label htmlFor={folderInputId} className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Folder Name
              </label>
              <input
                id={folderInputId}
                type="text"
                required
                placeholder="e.g. Architecture Specifications"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNewFolderOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isOperating}
                className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm"
              >
                Create Folder
              </button>
            </div>
          </form>
        </Dialog>
      )}

      {/* =========================================================
          Upload / Create Document Modal
          ========================================================= */}
      {newFileOpen && (
        <Dialog
          isOpen
          onClose={() => setNewFileOpen(false)}
          labelledBy="drive-new-file-title"
          closeOnBackdropClick={false}
          overlayClassName="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-xl flex flex-col max-h-[90vh] overflow-hidden animate-scale-in"
        >
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60">
            <div className="flex items-center gap-2">
              <Upload className="w-4 h-4 text-indigo-600" />
              <h3 id="drive-new-file-title" className="text-sm font-bold text-slate-900 dark:text-white">
                Upload Document to Google Drive
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setNewFileOpen(false)}
              className="p-1 text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handlePromptCreateFile} className="flex-1 flex flex-col p-5 space-y-3.5 overflow-y-auto">
            <div>
              <label htmlFor={fileNameInputId} className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                File Name <span className="text-indigo-600">*</span>
              </label>
              <input
                id={fileNameInputId}
                type="text"
                required
                placeholder="e.g. System_Design_2026.md"
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex-1 flex flex-col">
              <label htmlFor={fileContentInputId} className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                File Contents
              </label>
              <textarea
                id={fileContentInputId}
                rows={8}
                placeholder="Enter markdown or text content to store in Google Drive..."
                value={newFileContent}
                onChange={(e) => setNewFileContent(e.target.value)}
                className="flex-1 w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-3 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 leading-relaxed font-mono"
              />
            </div>

            <div className="pt-2 flex items-center justify-between border-t border-slate-100 dark:border-slate-800">
              <span className="text-[11px] text-slate-400">
                Target folder: {folderStack[folderStack.length - 1].name}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setNewFileOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm"
                >
                  Upload File
                </button>
              </div>
            </div>
          </form>
        </Dialog>
      )}

      {/* =========================================================
          MANDATORY CONFIRMATION MODAL: Upload to Google Drive
          ========================================================= */}
      {confirmCreateOpen && (
        <Dialog
          isOpen
          onClose={() => setConfirmCreateOpen(false)}
          labelledBy="drive-confirm-create-title"
          closeOnBackdropClick={false}
          overlayClassName="fixed inset-0 z-60 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 space-y-4 animate-scale-in"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <h3 id="drive-confirm-create-title" className="text-sm font-bold text-slate-900 dark:text-white">
                Confirm Google Drive Upload
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                This action will create a new file in your connected Google Drive storage.
              </p>
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3.5 space-y-2 border border-slate-200 dark:border-slate-700/60 text-xs">
            <div>
              <span className="text-slate-400 font-medium">File Name: </span>
              <span className="font-semibold text-slate-900 dark:text-white">{newFileName}</span>
            </div>
            <div>
              <span className="text-slate-400 font-medium">Destination: </span>
              <span className="text-slate-700 dark:text-slate-300">
                {folderStack[folderStack.length - 1].name}
              </span>
            </div>
            <div>
              <span className="text-slate-400 font-medium">Size: </span>
              <span className="font-mono text-slate-700 dark:text-slate-300">
                {newFileContent.length} bytes
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setConfirmCreateOpen(false)}
              disabled={isOperating}
              className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleExecuteCreateFile}
              disabled={isOperating}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm disabled:opacity-50"
            >
              {isOperating ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Uploading...</span>
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" />
                  <span>Confirm & Upload</span>
                </>
              )}
            </button>
          </div>
        </Dialog>
      )}

      {/* =========================================================
          MANDATORY CONFIRMATION MODAL: Trash Google Drive File
          ========================================================= */}
      {confirmTrashOpen && selectedFile && (
        <Dialog
          isOpen
          onClose={() => setConfirmTrashOpen(false)}
          labelledBy="drive-confirm-trash-title"
          closeOnBackdropClick={false}
          overlayClassName="fixed inset-0 z-60 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 space-y-4 animate-scale-in"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-950 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 id="drive-confirm-trash-title" className="text-sm font-bold text-slate-900 dark:text-white">
                Move to Google Drive Trash?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                This item will be moved to your Google Drive Trash folder.
              </p>
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3 border border-slate-200 dark:border-slate-700/60 text-xs">
            <div className="font-semibold text-slate-900 dark:text-white">{selectedFile.name}</div>
            <div className="text-[11px] text-slate-400 font-mono mt-0.5">
              Type: {selectedFile.mimeType}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setConfirmTrashOpen(false)}
              disabled={isOperating}
              className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleExecuteTrash}
              disabled={isOperating}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg shadow-sm disabled:opacity-50"
            >
              {isOperating ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Trashing...</span>
                </>
              ) : (
                <>
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Move to Trash</span>
                </>
              )}
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
};
