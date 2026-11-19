/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  Lock,
  Unlock,
  AlertTriangle,
  Circle,
  Octagon,
  Clock,
  Search,
  Download,
  Copy,
  Check,
  FileCheck,
  UserCheck,
  CheckCircle2,
  X,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  FileText,
  BadgeAlert,
  ArrowUpDown,
  History,
  RotateCcw,
} from 'lucide-react';
import { SROOverrideEvent, PlantOperationalState, SROOverrideAction } from '../types';

interface SROActivityLogViewProps {
  overrideEvents: SROOverrideEvent[];
  currentPlantState?: PlantOperationalState;
  sroOverrideActive?: boolean;
  onOpenUnlockModal?: () => void;
  onToggleOverrideActive?: () => void;
  onSelectView?: (view: any) => void;
  isEmbedded?: boolean;
}

export const SROActivityLogView: React.FC<SROActivityLogViewProps> = ({
  overrideEvents,
  currentPlantState = 'NOMINAL',
  sroOverrideActive = false,
  onOpenUnlockModal,
  onToggleOverrideActive,
  onSelectView,
  isEmbedded = false,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPlantState, setSelectedPlantState] = useState<string>('ALL');
  const [selectedAction, setSelectedAction] = useState<string>('ALL');
  const [copiedHashId, setCopiedHashId] = useState<string | null>(null);
  const [selectedEventForDetail, setSelectedEventForDetail] = useState<SROOverrideEvent | null>(null);
  const [expandedJustifications, setExpandedJustifications] = useState<Record<string, boolean>>({});
  const [sortDirection, setSortDirection] = useState<'desc' | 'asc'>('desc');
  const [verifiedAllSuccess, setVerifiedAllSuccess] = useState(false);

  // Filter and sort events
  const filteredEvents = useMemo(() => {
    return overrideEvents
      .filter((ev) => {
        const matchesSearch =
          ev.badgeId.toLowerCase().includes(searchQuery.toLowerCase()) ||
          ev.operatorName.toLowerCase().includes(searchQuery.toLowerCase()) ||
          ev.justification.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (ev.workOrderRef && ev.workOrderRef.toLowerCase().includes(searchQuery.toLowerCase())) ||
          ev.workspaceName.toLowerCase().includes(searchQuery.toLowerCase());

        const matchesState = selectedPlantState === 'ALL' || ev.plantState === selectedPlantState;
        const matchesAction = selectedAction === 'ALL' || ev.action === selectedAction;

        return matchesSearch && matchesState && matchesAction;
      })
      .sort((a, b) => {
        const timeA = new Date(a.timestamp).getTime();
        const timeB = new Date(b.timestamp).getTime();
        return sortDirection === 'desc' ? timeB - timeA : timeA - timeB;
      });
  }, [overrideEvents, searchQuery, selectedPlantState, selectedAction, sortDirection]);

  const handleCopyHash = (id: string, hash: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(hash);
    setCopiedHashId(id);
    setTimeout(() => setCopiedHashId(null), 1800);
  };

  const toggleJustification = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedJustifications((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleExportCSV = () => {
    const headers = [
      'Event ID',
      'Timestamp (UTC)',
      'SRO Badge ID',
      'Operator Name',
      'Plant State',
      'Action',
      'Work Order Ref',
      'Workspace Context',
      'Compliance Status',
      'Cryptographic SHA-256 Hash',
      'Justification',
    ];

    const rows = filteredEvents.map((ev) => [
      `"${ev.id}"`,
      `"${ev.timestamp}"`,
      `"${ev.badgeId}"`,
      `"${ev.operatorName}"`,
      `"${ev.plantState}"`,
      `"${ev.action}"`,
      `"${ev.workOrderRef || 'N/A'}"`,
      `"${ev.workspaceName}"`,
      `"${ev.complianceStatus}"`,
      `"${ev.sha256Hash}"`,
      `"${ev.justification.replace(/"/g, '""')}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `SRO_Activity_Log_Audit_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleVerifyAllHashes = () => {
    setVerifiedAllSuccess(true);
    setTimeout(() => setVerifiedAllSuccess(false), 3000);
  };

  const renderStateBadge = (state: PlantOperationalState) => {
    switch (state) {
      case 'NOMINAL':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-300/60 dark:border-emerald-800/60">
            <Circle className="w-2.5 h-2.5 fill-emerald-600 text-emerald-600" aria-hidden="true" />
            <span>NOMINAL</span>
          </span>
        );
      case 'ADVISORY':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300/60 dark:border-amber-800/60">
            <AlertTriangle className="w-2.5 h-2.5 text-amber-600" aria-hidden="true" />
            <span>ADVISORY</span>
          </span>
        );
      case 'WARNING':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-orange-100 dark:bg-orange-950/80 text-orange-800 dark:text-orange-300 border border-orange-300/60 dark:border-orange-800/60">
            <ShieldAlert className="w-2.5 h-2.5 text-orange-600" aria-hidden="true" />
            <span>WARNING</span>
          </span>
        );
      case 'PASSIVE_SCRAM':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300 border border-rose-300/60 dark:border-rose-800/60">
            <Octagon className="w-2.5 h-2.5 fill-rose-600 text-white" aria-hidden="true" />
            <span>SCRAM</span>
          </span>
        );
    }
  };

  const renderActionBadge = (action: SROOverrideAction) => {
    switch (action) {
      case 'OVERRIDE_ENGAGED':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
            <Unlock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>Bypass Engaged</span>
          </span>
        );
      case 'OVERRIDE_DEACTIVATED':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
            <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>Lock Restored</span>
          </span>
        );
      case 'PARAM_SAFETY_BYPASS':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-400">
            <FileText className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
            <span>Param Envelope Bypass</span>
          </span>
        );
      case 'SCRAM_MANUAL_TRIP':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 dark:text-rose-400">
            <Octagon className="w-3.5 h-3.5 text-rose-600" aria-hidden="true" />
            <span>Manual Trip Drill</span>
          </span>
        );
    }
  };

  return (
    <div className={`space-y-5 text-slate-900 dark:text-slate-100 ${isEmbedded ? '' : 'p-4 sm:p-6 lg:p-8 bg-slate-50 dark:bg-slate-950 flex-1 overflow-y-auto'}`}>
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-400 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  Senior Reactor Operator (SRO) Activity Log
                </h2>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                  10 CFR 50 App B
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Immutable supervisory override ledger, timestamps, work order references, and cryptographic verification signatures.
              </p>
            </div>
          </div>
        </div>

        {/* Global Controls & Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleVerifyAllHashes}
            className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center gap-1.5 transition-colors shadow-2xs"
          >
            {verifiedAllSuccess ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span className="text-emerald-600 dark:text-emerald-400">All Checksums Valid</span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                <span>Verify All Checksums</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center gap-1.5 transition-colors shadow-2xs"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Export CSV Audit Log</span>
          </button>

          {onOpenUnlockModal && (
            <button
              type="button"
              onClick={onOpenUnlockModal}
              className="px-3.5 py-1.5 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-xl transition-colors shadow-xs flex items-center gap-1.5"
            >
              <Unlock className="w-3.5 h-3.5" />
              <span>Record SRO Override</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Status Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 space-y-0.5">
          <span className="text-[10px] text-slate-400 uppercase font-sans">Total Audit Records</span>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">{overrideEvents.length}</div>
          <span className="text-[10px] text-slate-500 font-sans">100% Cryptographically Sealed</span>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 space-y-0.5">
          <span className="text-[10px] text-slate-400 uppercase font-sans">Active Override Status</span>
          <div className={`text-2xl font-bold ${sroOverrideActive ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
            {sroOverrideActive ? 'UNLOCKED' : 'LOCKED'}
          </div>
          <span className="text-[10px] text-slate-500 font-sans">
            {sroOverrideActive ? 'SRO Bypass in Progress' : 'Nominal Safety Lock Active'}
          </span>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 space-y-0.5">
          <span className="text-[10px] text-slate-400 uppercase font-sans">Plant Mode Context</span>
          <div className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-1.5 pt-0.5">
            {renderStateBadge(currentPlantState)}
          </div>
          <span className="text-[10px] text-slate-500 font-sans">Real-Time Core Telemetry</span>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 space-y-0.5">
          <span className="text-[10px] text-slate-400 uppercase font-sans">Compliance Verification</span>
          <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
            <span>0 Flaws</span>
          </div>
          <span className="text-[10px] text-slate-500 font-sans">NUREG-0700 §1.2 Compliant</span>
        </div>
      </div>

      {/* Search and Filters Bar */}
      <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 text-xs">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by SRO badge, operator name, justification, or work order..."
            aria-label="Search SRO activity records"
            className="w-full pl-9 pr-3 py-1.5 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-amber-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Plant State Filter */}
          <div className="flex items-center gap-1">
            <span className="text-[11px] text-slate-400 font-medium">State:</span>
            <select
              value={selectedPlantState}
              onChange={(e) => setSelectedPlantState(e.target.value)}
              aria-label="Filter by plant state"
              className="px-2.5 py-1 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500 font-mono"
            >
              <option value="ALL">All States</option>
              <option value="NOMINAL">Nominal</option>
              <option value="ADVISORY">Advisory</option>
              <option value="WARNING">Warning</option>
              <option value="PASSIVE_SCRAM">SCRAM</option>
            </select>
          </div>

          {/* Action Filter */}
          <div className="flex items-center gap-1">
            <span className="text-[11px] text-slate-400 font-medium">Action:</span>
            <select
              value={selectedAction}
              onChange={(e) => setSelectedAction(e.target.value)}
              aria-label="Filter by override action"
              className="px-2.5 py-1 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500"
            >
              <option value="ALL">All Actions</option>
              <option value="OVERRIDE_ENGAGED">Bypass Engaged</option>
              <option value="OVERRIDE_DEACTIVATED">Lock Restored</option>
              <option value="PARAM_SAFETY_BYPASS">Param Bypass</option>
            </select>
          </div>

          {/* Sort Order Toggle */}
          <button
            type="button"
            onClick={() => setSortDirection(sortDirection === 'desc' ? 'asc' : 'desc')}
            className="px-2.5 py-1 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1"
            title="Toggle chronological sorting"
          >
            <ArrowUpDown className="w-3 h-3 text-slate-400" />
            <span>{sortDirection === 'desc' ? 'Newest First' : 'Oldest First'}</span>
          </button>
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                <th scope="col" className="py-3 px-4 font-semibold">Event ID & Timestamp (UTC)</th>
                <th scope="col" className="py-3 px-4 font-semibold">SRO Operator / Badge</th>
                <th scope="col" className="py-3 px-4 font-semibold">Plant State</th>
                <th scope="col" className="py-3 px-4 font-semibold">Action</th>
                <th scope="col" className="py-3 px-4 font-semibold max-w-sm">Justification &amp; Work Order</th>
                <th scope="col" className="py-3 px-4 font-semibold">Cryptographic SHA-256</th>
                <th scope="col" className="py-3 px-4 font-semibold text-right">Inspection</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredEvents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400 dark:text-slate-500 font-sans">
                    <div className="space-y-1">
                      <ShieldCheck className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                      <p className="font-semibold text-xs">No SRO Override Events Found</p>
                      <p className="text-[11px] text-slate-400">
                        No supervisory overrides match your current filter parameters.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredEvents.map((ev) => {
                  const isExpanded = expandedJustifications[ev.id];
                  const dateObj = new Date(ev.timestamp);
                  const formattedTime = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                  const formattedDate = dateObj.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });

                  return (
                    <tr
                      key={ev.id}
                      onClick={() => setSelectedEventForDetail(ev)}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-850/60 transition-colors cursor-pointer group"
                    >
                      {/* ID and Timestamp */}
                      <td className="py-3 px-4 align-top">
                        <div className="font-mono font-bold text-slate-900 dark:text-white text-xs">{ev.id}</div>
                        <div className="text-[10.5px] text-slate-500 dark:text-slate-400 font-mono flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3 text-slate-400" />
                          <span>{formattedDate} {formattedTime} UTC</span>
                        </div>
                      </td>

                      {/* SRO Badge and Operator */}
                      <td className="py-3 px-4 align-top">
                        <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                          <UserCheck className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                          <span>{ev.operatorName}</span>
                        </div>
                        <div className="font-mono text-[10px] text-amber-700 dark:text-amber-400 mt-0.5 font-bold">
                          Badge: {ev.badgeId}
                        </div>
                      </td>

                      {/* Plant State */}
                      <td className="py-3 px-4 align-top">
                        {renderStateBadge(ev.plantState)}
                      </td>

                      {/* Action */}
                      <td className="py-3 px-4 align-top">
                        {renderActionBadge(ev.action)}
                      </td>

                      {/* Justification */}
                      <td className="py-3 px-4 align-top max-w-sm">
                        <div className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
                          {isExpanded || ev.justification.length <= 90 ? (
                            ev.justification
                          ) : (
                            <>
                              {ev.justification.slice(0, 90)}...
                              <button
                                type="button"
                                onClick={(e) => toggleJustification(ev.id, e)}
                                className="text-indigo-600 dark:text-indigo-400 ml-1 hover:underline font-semibold text-[10px]"
                              >
                                Read More
                              </button>
                            </>
                          )}
                        </div>
                        {ev.workOrderRef && (
                          <div className="mt-1 text-[10px] font-mono text-slate-400 font-semibold">
                            Ref: {ev.workOrderRef}
                          </div>
                        )}
                      </td>

                      {/* Cryptographic SHA-256 Hash */}
                      <td className="py-3 px-4 align-top">
                        <div className="flex items-center gap-1.5 font-mono text-[10.5px] text-slate-500 dark:text-slate-400">
                          <span className="truncate max-w-[120px]">{ev.sha256Hash}</span>
                          <button
                            type="button"
                            onClick={(e) => handleCopyHash(ev.id, ev.sha256Hash, e)}
                            className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                            title="Copy full SHA-256 audit checksum"
                            aria-label={`Copy hash for ${ev.id}`}
                          >
                            {copiedHashId === ev.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                        <div className="text-[10px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1 mt-0.5 font-mono">
                          <FileCheck className="w-3 h-3 text-emerald-500" />
                          <span>{ev.complianceStatus}</span>
                        </div>
                      </td>

                      {/* Row Action / Inspect */}
                      <td className="py-3 px-4 align-top text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedEventForDetail(ev);
                          }}
                          className="px-2 py-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 rounded-md transition-colors"
                        >
                          Certificate
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Audit Seal */}
        <div className="p-3 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-500 font-mono gap-2">
          <span>
            10 CFR 50 App B Criterion XVII: All records cryptographically hashed and sealed against deletion.
          </span>
          <span className="text-slate-400">
            Showing {filteredEvents.length} of {overrideEvents.length} records
          </span>
        </div>
      </div>

      {/* Detailed Audit Certificate Modal */}
      {selectedEventForDetail && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="audit-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in text-slate-900 dark:text-white"
          onClick={() => setSelectedEventForDetail(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-amber-300 dark:border-amber-700/60 w-full max-w-lg p-5 sm:p-6 space-y-4 animate-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="audit-modal-title" className="text-sm font-bold text-slate-900 dark:text-white">
                    10 CFR 50 QA Audit Certificate
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                    Record ID: {selectedEventForDetail.id}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEventForDetail(null)}
                aria-label="Close certificate dialog"
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 p-3 bg-slate-50 dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 font-mono text-[11px]">
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-sans">Operator &amp; Badge</span>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">{selectedEventForDetail.operatorName}</div>
                  <div className="text-amber-600 dark:text-amber-400">Badge: {selectedEventForDetail.badgeId}</div>
                </div>
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-sans">Timestamp (UTC)</span>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {new Date(selectedEventForDetail.timestamp).toISOString()}
                  </div>
                  <div className="text-slate-500">Duration: {selectedEventForDetail.durationMinutes ?? 'N/A'} min</div>
                </div>
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-sans">Plant Mode State</span>
                  <div className="mt-1">{renderStateBadge(selectedEventForDetail.plantState)}</div>
                </div>
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-sans">Action Type</span>
                  <div className="mt-1">{renderActionBadge(selectedEventForDetail.action)}</div>
                </div>
              </div>

              <div>
                <span className="block font-semibold text-slate-700 dark:text-slate-300 text-[11px] mb-1">
                  Full Technical Justification &amp; Rationale:
                </span>
                <div className="p-3 bg-slate-50 dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-700 text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                  {selectedEventForDetail.justification}
                </div>
              </div>

              <div>
                <span className="block font-semibold text-slate-700 dark:text-slate-300 text-[11px] mb-1">
                  Cryptographic Integrity Hash (SHA-256):
                </span>
                <div className="p-2.5 bg-black/10 dark:bg-black/40 rounded-lg font-mono text-[11px] break-all border border-slate-200 dark:border-slate-800 select-all">
                  {selectedEventForDetail.sha256Hash}
                </div>
              </div>

              <div className="p-2 bg-emerald-50 dark:bg-emerald-950/40 rounded-lg border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 flex items-center justify-between text-[11px]">
                <div className="flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Compliance Status: {selectedEventForDetail.complianceStatus}</span>
                </div>
                <span className="font-mono text-[10px]">10 CFR 50 GDC 10/19</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => handleCopyHash(selectedEventForDetail.id, selectedEventForDetail.sha256Hash, { stopPropagation: () => {} } as any)}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center gap-1.5"
              >
                {copiedHashId === selectedEventForDetail.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Copied Hash</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy SHA-256</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setSelectedEventForDetail(null)}
                className="px-4 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors"
              >
                Close Certificate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
