/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  FileSpreadsheet,
  Plus,
  RefreshCw,
  ExternalLink,
  Table,
  Search,
  Save,
  CheckCircle2,
  AlertCircle,
  FilePlus,
  Layers,
  ArrowRight,
  ShieldCheck,
  Edit2,
  X,
  PlusCircle,
  Sparkles,
  Download
} from 'lucide-react';
import { GoogleSheetSummary, GoogleSpreadsheetDetail, GoogleSheetTab, Workspace, DocumentItem } from '../types';
import {
  listGoogleSheets,
  getSpreadsheetDetails,
  getSheetValues,
  updateSheetValues,
  appendSheetRow,
  createGoogleSpreadsheet,
  addSheetTab
} from '../services/sheetsService';
import { signInWithGoogle, getAccessToken, subscribeToAuthState, isGoogleAuthenticated, onTokenExpiry } from '../services/googleAuth';

interface GoogleSheetsViewProps {
  workspaces?: Workspace[];
  documents?: DocumentItem[];
}

export const GoogleSheetsView: React.FC<GoogleSheetsViewProps> = ({
  workspaces = [],
  documents = []
}) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(isGoogleAuthenticated());
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Sheets Listing State
  const [sheetsList, setSheetsList] = useState<GoogleSheetSummary[]>([]);
  const [isLoadingList, setIsLoadingList] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Selected Spreadsheet & Active Tab State
  const [selectedSheetId, setSelectedSheetId] = useState<string | null>(null);
  const [sheetDetails, setSheetDetails] = useState<GoogleSpreadsheetDetail | null>(null);
  const [activeTabTitle, setActiveTabTitle] = useState<string>('');
  const [isLoadingDetails, setIsLoadingDetails] = useState<boolean>(false);

  // Grid Data State
  const [gridData, setGridData] = useState<string[][]>([]);
  const [originalGridData, setOriginalGridData] = useState<string[][]>([]);
  const [isLoadingGrid, setIsLoadingGrid] = useState<boolean>(false);
  const [gridSearch, setGridSearch] = useState<string>('');

  // Create Spreadsheet Modal
  const [createModalOpen, setCreateModalOpen] = useState<boolean>(false);
  const [newSheetTitle, setNewSheetTitle] = useState<string>('');
  const [newSheetTemplate, setNewSheetTemplate] = useState<'blank' | 'project_portfolio' | 'resource_allocation' | 'cloud_costs'>('project_portfolio');
  const [isCreatingSheet, setIsCreatingSheet] = useState<boolean>(false);

  // Add Row Modal
  const [addRowModalOpen, setAddRowModalOpen] = useState<boolean>(false);
  const [newRowValues, setNewRowValues] = useState<string[]>([]);

  // Confirmation Modal for mutating actions
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    confirmButtonText: string;
    isDestructive?: boolean;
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

  // Load sheets when authenticated
  useEffect(() => {
    if (isAuthenticated) {
      loadSheetsList();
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

  const loadSheetsList = async () => {
    setIsLoadingList(true);
    setStatusMessage(null);
    try {
      const sheets = await listGoogleSheets(40);
      setSheetsList(sheets);
      if (sheets.length > 0 && !selectedSheetId) {
        handleSelectSheet(sheets[0].id);
      }
    } catch (err: any) {
      console.error('Error listing sheets:', err);
      setStatusMessage({ type: 'error', text: err.message || 'Failed to list Google Sheets.' });
    } finally {
      setIsLoadingList(false);
    }
  };

  const handleSelectSheet = async (sheetId: string) => {
    setSelectedSheetId(sheetId);
    setIsLoadingDetails(true);
    setGridData([]);
    setOriginalGridData([]);
    try {
      const details = await getSpreadsheetDetails(sheetId);
      setSheetDetails(details);
      if (details.sheets.length > 0) {
        const firstTab = details.sheets[0].title;
        setActiveTabTitle(firstTab);
        await loadGridData(sheetId, firstTab);
      }
    } catch (err: any) {
      console.error('Error fetching spreadsheet details:', err);
      setStatusMessage({ type: 'error', text: err.message || 'Failed to load spreadsheet details.' });
    } finally {
      setIsLoadingDetails(false);
    }
  };

  const loadGridData = async (sheetId: string, tabTitle: string) => {
    setIsLoadingGrid(true);
    try {
      const range = `${tabTitle}!A1:Z60`;
      const result = await getSheetValues(sheetId, range);
      const rows = result.values || [];

      // Ensure at least a minimal default 5x5 grid if sheet is empty
      if (rows.length === 0) {
        setGridData([
          ['Column A', 'Column B', 'Column C', 'Column D'],
          ['', '', '', ''],
          ['', '', '', ''],
        ]);
        setOriginalGridData([
          ['Column A', 'Column B', 'Column C', 'Column D'],
          ['', '', '', ''],
          ['', '', '', ''],
        ]);
      } else {
        setGridData(rows);
        setOriginalGridData(JSON.parse(JSON.stringify(rows)));
      }
    } catch (err: any) {
      console.error('Error loading grid data:', err);
      setStatusMessage({ type: 'error', text: err.message || 'Failed to read sheet cells.' });
    } finally {
      setIsLoadingGrid(false);
    }
  };

  const handleTabChange = async (tabTitle: string) => {
    setActiveTabTitle(tabTitle);
    if (selectedSheetId) {
      await loadGridData(selectedSheetId, tabTitle);
    }
  };

  const handleCellChange = (rowIndex: number, colIndex: number, val: string) => {
    const updated = [...gridData.map((row) => [...row])];
    while (updated.length <= rowIndex) {
      updated.push([]);
    }
    while (updated[rowIndex].length <= colIndex) {
      updated[rowIndex].push('');
    }
    updated[rowIndex][colIndex] = val;
    setGridData(updated);
  };

  const hasUnsavedChanges = JSON.stringify(gridData) !== JSON.stringify(originalGridData);

  // Explicit confirmation before saving spreadsheet changes
  const requestSaveChanges = () => {
    if (!selectedSheetId || !activeTabTitle) return;

    setConfirmModal({
      isOpen: true,
      title: 'Update Google Sheet Cells',
      description: `You are about to save changes to tab "${activeTabTitle}" in "${sheetDetails?.title || 'Spreadsheet'}". This will overwrite cell values in Google Sheets with your edits.`,
      confirmButtonText: 'Save to Google Sheets',
      onConfirm: async () => {
        try {
          const range = `${activeTabTitle}!A1`;
          await updateSheetValues(selectedSheetId, range, gridData);
          setOriginalGridData(JSON.parse(JSON.stringify(gridData)));
          setStatusMessage({ type: 'success', text: 'Spreadsheet updated successfully in Google Sheets.' });
        } catch (err: any) {
          console.error('Save failed:', err);
          setStatusMessage({ type: 'error', text: err.message || 'Failed to save spreadsheet.' });
        }
      },
    });
  };

  // Explicit confirmation before adding a new row
  const requestAddRow = (rowVals: string[]) => {
    if (!selectedSheetId || !activeTabTitle) return;

    setConfirmModal({
      isOpen: true,
      title: 'Append New Row',
      description: `Append a new row to "${activeTabTitle}" with values: [${rowVals.join(', ')}]?`,
      confirmButtonText: 'Append Row',
      onConfirm: async () => {
        try {
          const range = `${activeTabTitle}!A1`;
          await appendSheetRow(selectedSheetId, range, rowVals);
          await loadGridData(selectedSheetId, activeTabTitle);
          setAddRowModalOpen(false);
          setStatusMessage({ type: 'success', text: 'Row successfully appended to Google Sheet.' });
        } catch (err: any) {
          console.error('Append failed:', err);
          setStatusMessage({ type: 'error', text: err.message || 'Failed to append row.' });
        }
      },
    });
  };

  // Explicit confirmation before creating an enterprise sheet
  const requestCreateSheet = () => {
    if (!newSheetTitle.trim()) return;

    let headers: string[] = ['ID', 'Title', 'Status', 'Owner', 'Priority'];
    let rows: string[][] = [
      ['NEX-101', 'Cloud Infrastructure Migration', 'In Progress', 'Sarah Jenkins', 'High'],
      ['NEX-102', 'Zero-Trust Security Audit', 'Approved', 'Marcus Vance', 'Critical'],
      ['NEX-103', 'Multi-Region Residency Setup', 'Planned', 'Elena Rostova', 'Medium'],
    ];

    if (newSheetTemplate === 'blank') {
      headers = ['Column A', 'Column B', 'Column C', 'Column D'];
      rows = [['', '', '', '']];
    } else if (newSheetTemplate === 'resource_allocation') {
      headers = ['Role', 'Assigned Hub', 'Weekly Capacity', 'Allocated Hours', 'Utilization'];
      rows = [
        ['Lead Architect', 'San Francisco HQ', '40 hrs', '36 hrs', '90%'],
        ['Security Engineer', 'Frankfurt Data Hub', '40 hrs', '40 hrs', '100%'],
        ['DevOps Lead', 'London Campus', '40 hrs', '32 hrs', '80%'],
      ];
    } else if (newSheetTemplate === 'cloud_costs') {
      headers = ['Region', 'Residency Zone', 'Compute ($/mo)', 'Storage ($/mo)', 'Total Budget'];
      rows = [
        ['us-west1', 'North America Core', '$4,200', '$850', '$5,050'],
        ['europe-west3', 'Frankfurt GDPR', '$3,800', '$920', '$4,720'],
        ['asia-northeast1', 'Tokyo Pacific', '$2,900', '$640', '$3,540'],
      ];
    }

    setConfirmModal({
      isOpen: true,
      title: 'Create New Google Spreadsheet',
      description: `Create a new Google Spreadsheet titled "${newSheetTitle.trim()}" in your Google Drive with the "${newSheetTemplate.replace('_', ' ')}" template?`,
      confirmButtonText: 'Create Spreadsheet',
      onConfirm: async () => {
        setIsCreatingSheet(true);
        try {
          const created = await createGoogleSpreadsheet(
            newSheetTitle.trim(),
            'Portfolio Overview',
            headers,
            rows
          );
          setCreateModalOpen(false);
          setNewSheetTitle('');
          await loadSheetsList();
          handleSelectSheet(created.spreadsheetId);
          setStatusMessage({ type: 'success', text: `Created spreadsheet "${newSheetTitle.trim()}".` });
        } catch (err: any) {
          console.error('Creation failed:', err);
          setStatusMessage({ type: 'error', text: err.message || 'Failed to create spreadsheet.' });
        } finally {
          setIsCreatingSheet(false);
        }
      },
    });
  };

  // Export NexusPM Workspaces into Google Sheets
  const requestExportWorkspaces = () => {
    if (!selectedSheetId) return;

    setConfirmModal({
      isOpen: true,
      title: 'Export NexusPM Workspaces to Sheet',
      description: `Create a new sheet tab "NexusPM_Workspaces" and export all ${workspaces.length} active workspaces?`,
      confirmButtonText: 'Export to Sheet',
      onConfirm: async () => {
        try {
          const tabTitle = `Workspaces_${Date.now().toString().slice(-4)}`;
          await addSheetTab(selectedSheetId, tabTitle);

          const headers = ['Workspace ID', 'Name', 'Region', 'Description', 'Created At'];
          const rows = workspaces.map((ws) => [
            ws.id,
            ws.name,
            ws.region,
            ws.description || '',
            ws.createdAt || new Date().toISOString(),
          ]);

          await updateSheetValues(selectedSheetId, `${tabTitle}!A1`, [headers, ...rows]);
          const details = await getSpreadsheetDetails(selectedSheetId);
          setSheetDetails(details);
          handleTabChange(tabTitle);
          setStatusMessage({ type: 'success', text: `Workspaces exported to tab "${tabTitle}".` });
        } catch (err: any) {
          console.error('Export failed:', err);
          setStatusMessage({ type: 'error', text: err.message || 'Failed to export workspaces.' });
        }
      },
    });
  };

  // Filter sheets for search query
  const filteredSheets = sheetsList.filter((s) =>
    s.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Filter grid rows for search
  const displayedRows = gridData.filter((row, idx) => {
    if (idx === 0) return true; // keep header
    if (!gridSearch.trim()) return true;
    return row.some((cell) => cell.toLowerCase().includes(gridSearch.toLowerCase()));
  });

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-slate-50 dark:bg-slate-950">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 rounded-lg">
              <FileSpreadsheet className="w-5 h-5" />
            </span>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Google Sheets Enterprise Integration
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Browse, manage, edit, and sync your enterprise spreadsheets and portfolio reports directly with Google Sheets.
          </p>
        </div>

        {/* Authentication State / Action */}
        <div className="flex items-center gap-3">
          {isAuthenticated ? (
            <>
              <button
                type="button"
                onClick={() => setCreateModalOpen(true)}
                className="flex items-center gap-2 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors"
              >
                <Plus className="w-4 h-4" />
                New Spreadsheet
              </button>
              <button
                type="button"
                onClick={loadSheetsList}
                disabled={isLoadingList}
                className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 transition-colors"
                title="Refresh Spreadsheets"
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

      {/* Global Status Banner */}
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

      {/* Main Content Layout */}
      {!isAuthenticated ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-950/60 rounded-2xl flex items-center justify-center text-emerald-600 dark:text-emerald-400 mb-4 shadow-sm">
            <FileSpreadsheet className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
            Connect to Google Sheets
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mb-6 leading-relaxed">
            Link your Google account to read, write, and synchronize enterprise spreadsheets, project portfolios, and financial matrices with NexusPM.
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
          {/* Left Column: Spreadsheet Directory */}
          <div className="w-full lg:w-80 flex flex-col gap-4 overflow-hidden shrink-0">
            {/* Search card */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 shadow-xs">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search your spreadsheets..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            {/* Spreadsheets List */}
            <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 shadow-xs overflow-y-auto space-y-2">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-2 py-1">
                Your Spreadsheets ({filteredSheets.length})
              </div>

              {isLoadingList ? (
                <div className="p-8 text-center text-xs text-slate-400">Loading spreadsheets...</div>
              ) : filteredSheets.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400 space-y-2">
                  <p>No Google Sheets found.</p>
                  <button
                    type="button"
                    onClick={() => setCreateModalOpen(true)}
                    className="text-emerald-600 hover:underline font-semibold"
                  >
                    Create your first spreadsheet
                  </button>
                </div>
              ) : (
                filteredSheets.map((sheet) => {
                  const isSelected = selectedSheetId === sheet.id;
                  return (
                    <div
                      key={sheet.id}
                      onClick={() => handleSelectSheet(sheet.id)}
                      className={`p-3 rounded-lg border cursor-pointer transition-all ${
                        isSelected
                          ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/40 shadow-xs'
                          : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-xs text-slate-900 dark:text-white flex items-center gap-1.5 truncate">
                          <FileSpreadsheet className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-emerald-600' : 'text-slate-400'}`} />
                          <span className="truncate">{sheet.name}</span>
                        </div>
                      </div>
                      {sheet.modifiedTime && (
                        <div className="text-[10px] text-slate-400 mt-1">
                          Updated {new Date(sheet.modifiedTime).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Quick Export Card */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-xs space-y-2">
              <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-emerald-600" />
                Export NexusPM Data
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Sync active workspaces directly into a dedicated tab in the selected sheet.
              </p>
              <button
                type="button"
                onClick={requestExportWorkspaces}
                disabled={!selectedSheetId}
                className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                Export Workspaces to Tab
              </button>
            </div>
          </div>

          {/* Right Column: Spreadsheet Grid & Editor */}
          <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
            {selectedSheetId && sheetDetails ? (
              <>
                {/* Spreadsheet Top Toolbar */}
                <div className="border-b border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/50">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 rounded-lg">
                      <FileSpreadsheet className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                          {sheetDetails.title}
                        </h2>
                        {sheetDetails.spreadsheetUrl && (
                          <a
                            href={sheetDetails.spreadsheetUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-slate-400 hover:text-emerald-600 transition-colors"
                            title="Open in Google Sheets"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2">
                        <span>Tab: <strong className="text-slate-700 dark:text-slate-200">{activeTabTitle}</strong></span>
                        <span>•</span>
                        <span>{gridData.length} rows loaded</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Search cells..."
                        value={gridSearch}
                        onChange={(e) => setGridSearch(e.target.value)}
                        className="pl-8 pr-2.5 py-1 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder-slate-400 w-36 focus:w-48 transition-all focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const colsCount = gridData[0]?.length || 4;
                        setNewRowValues(new Array(colsCount).fill(''));
                        setAddRowModalOpen(true);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Row
                    </button>

                    <button
                      type="button"
                      onClick={requestSaveChanges}
                      disabled={!hasUnsavedChanges}
                      className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-all ${
                        hasUnsavedChanges
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white animate-pulse'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <Save className="w-3.5 h-3.5" />
                      Save Changes
                    </button>
                  </div>
                </div>

                {/* Sheet Tabs Bar */}
                {sheetDetails.sheets.length > 0 && (
                  <div className="flex items-center gap-1 px-4 py-2 bg-slate-100 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
                    {sheetDetails.sheets.map((tab) => {
                      const isActive = activeTabTitle === tab.title;
                      return (
                        <button
                          type="button"
                          key={tab.sheetId}
                          onClick={() => handleTabChange(tab.title)}
                          className={`px-3 py-1 text-xs font-medium rounded-t-md transition-all shrink-0 flex items-center gap-1.5 ${
                            isActive
                              ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 border-t-2 border-emerald-500 font-semibold shadow-xs'
                              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-850'
                          }`}
                        >
                          <Table className="w-3 h-3" />
                          <span>{tab.title}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Interactive Spreadsheet Grid */}
                <div className="flex-1 overflow-auto bg-slate-100/50 dark:bg-slate-950/50 p-4">
                  {isLoadingGrid ? (
                    <div className="h-64 flex items-center justify-center text-xs text-slate-400">
                      Loading sheet cells...
                    </div>
                  ) : displayedRows.length === 0 ? (
                    <div className="h-64 flex items-center justify-center text-xs text-slate-400">
                      Empty sheet or no matching search results.
                    </div>
                  ) : (
                    <div className="inline-block min-w-full align-middle border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden bg-white dark:bg-slate-900 shadow-xs">
                      <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                        {/* Header Row */}
                        <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                          <tr>
                            <th className="w-10 px-2 py-2 text-center text-[10px] font-mono text-slate-400 border-r border-slate-200 dark:border-slate-700">
                              #
                            </th>
                            {displayedRows[0].map((headerCell, colIdx) => (
                              <th
                                key={colIdx}
                                className="px-3 py-2 text-left font-bold text-slate-800 dark:text-slate-100 border-r border-slate-200 dark:border-slate-700 min-w-[140px]"
                              >
                                {headerCell || String.fromCharCode(65 + colIdx)}
                              </th>
                            ))}
                          </tr>
                        </thead>

                        {/* Body Rows */}
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                          {displayedRows.slice(1).map((row, rowIdx) => {
                            const actualRowIdx = rowIdx + 1;
                            return (
                              <tr key={rowIdx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                <td className="px-2 py-1.5 text-center text-[10px] text-slate-400 bg-slate-50 dark:bg-slate-800/60 border-r border-slate-200 dark:border-slate-700 select-none">
                                  {actualRowIdx + 1}
                                </td>
                                {displayedRows[0].map((_, colIdx) => {
                                  const cellValue = row[colIdx] || '';
                                  return (
                                    <td
                                      key={colIdx}
                                      className="p-0 border-r border-slate-100 dark:border-slate-800 min-w-[140px]"
                                    >
                                      <input
                                        type="text"
                                        value={cellValue}
                                        onChange={(e) => handleCellChange(actualRowIdx, colIdx, e.target.value)}
                                        className="w-full h-full px-2.5 py-1.5 bg-transparent text-slate-900 dark:text-slate-100 focus:outline-none focus:bg-emerald-50/50 dark:focus:bg-emerald-950/30 focus:ring-1 focus:ring-emerald-500 font-sans text-xs"
                                      />
                                    </td>
                                  );
                                })}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400 text-xs">
                <Table className="w-10 h-10 text-slate-300 dark:text-slate-700 mb-2" />
                <p>Select a spreadsheet from the sidebar to inspect and edit its cells.</p>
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
              <div className="p-2 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 rounded-xl">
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
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm transition-colors"
              >
                {confirmModal.confirmButtonText}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Spreadsheet Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FilePlus className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Create Google Spreadsheet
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
                  Spreadsheet Title
                </label>
                <input
                  type="text"
                  placeholder="e.g., NexusPM Q3 Enterprise Roadmap"
                  value={newSheetTitle}
                  onChange={(e) => setNewSheetTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Enterprise Template
                </label>
                <div className="space-y-1.5">
                  {[
                    { id: 'project_portfolio', name: 'Project Portfolio & Sprint Tracker', desc: 'Milestones, status, owners, and priorities.' },
                    { id: 'resource_allocation', name: 'Resource & Capacity Allocation', desc: 'Team headcount, hub assignment, and utilization.' },
                    { id: 'cloud_costs', name: 'Cloud Residency & Infrastructure Budget', desc: 'Multi-region compute, storage, and budgets.' },
                    { id: 'blank', name: 'Blank Spreadsheet', desc: 'Clean 4-column starting grid.' },
                  ].map((tpl) => (
                    <label
                      key={tpl.id}
                      className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-all ${
                        newSheetTemplate === tpl.id
                          ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/40'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <input
                        type="radio"
                        name="template"
                        value={tpl.id}
                        checked={newSheetTemplate === tpl.id}
                        onChange={() => setNewSheetTemplate(tpl.id as any)}
                        className="mt-0.5 text-emerald-600 focus:ring-emerald-500"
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
                onClick={requestCreateSheet}
                disabled={!newSheetTitle.trim() || isCreatingSheet}
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm transition-colors disabled:opacity-50"
              >
                {isCreatingSheet ? 'Creating...' : 'Continue'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Row Modal */}
      {addRowModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <PlusCircle className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Add Row to {activeTabTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAddRowModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {(gridData[0] || []).map((header, colIdx) => (
                <div key={colIdx}>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {header || `Column ${String.fromCharCode(65 + colIdx)}`}
                  </label>
                  <input
                    type="text"
                    value={newRowValues[colIdx] || ''}
                    onChange={(e) => {
                      const updated = [...newRowValues];
                      updated[colIdx] = e.target.value;
                      setNewRowValues(updated);
                    }}
                    className="w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setAddRowModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => requestAddRow(newRowValues)}
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm transition-colors"
              >
                Confirm & Append
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
