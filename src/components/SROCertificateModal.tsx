/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  X,
  Check,
  Copy,
  CheckCircle2,
  Lock,
  Unlock,
  AlertTriangle,
  Octagon,
  Circle,
  FileText,
  ArrowRight,
} from 'lucide-react';
import { SROOverrideEvent, PlantOperationalState, SROOverrideAction } from '../types';

interface SROCertificateModalProps {
  isOpen: boolean;
  onClose: () => void;
  event: SROOverrideEvent | null;
}

export const SROCertificateModal: React.FC<SROCertificateModalProps> = ({
  isOpen,
  onClose,
  event,
}) => {
  const [copiedHash, setCopiedHash] = useState(false);

  if (!isOpen || !event) return null;

  const handleCopyHash = () => {
    navigator.clipboard.writeText(event.sha256Hash);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 2000);
  };

  const renderStateBadge = (state: PlantOperationalState) => {
    switch (state) {
      case 'NOMINAL':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300">
            <Circle className="w-2.5 h-2.5 fill-emerald-600 text-emerald-600" aria-hidden="true" />
            <span>NOMINAL</span>
          </span>
        );
      case 'ADVISORY':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300">
            <AlertTriangle className="w-2.5 h-2.5 text-amber-600" aria-hidden="true" />
            <span>ADVISORY</span>
          </span>
        );
      case 'WARNING':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-orange-100 dark:bg-orange-950 text-orange-800 dark:text-orange-300 border border-orange-300">
            <ShieldAlert className="w-2.5 h-2.5 text-orange-600" aria-hidden="true" />
            <span>WARNING</span>
          </span>
        );
      case 'PASSIVE_SCRAM':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 border border-rose-300">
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
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
            <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Bypass Engaged</span>
          </span>
        );
      case 'OVERRIDE_DEACTIVATED':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Lock Restored</span>
          </span>
        );
      case 'PARAM_SAFETY_BYPASS':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Param Bypass</span>
          </span>
        );
      case 'SCRAM_MANUAL_TRIP':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
            <Octagon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Manual Trip Drill</span>
          </span>
        );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="audit-cert-modal-title"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in text-slate-900 dark:text-white"
      onClick={onClose}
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
              <h3 id="audit-cert-modal-title" className="text-sm font-bold text-slate-900 dark:text-white">
                10 CFR 50 QA Audit Certificate
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                Record ID: {event.id}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close certificate dialog"
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2 p-3 bg-slate-50 dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 font-mono text-[11px]">
            <div>
              <span className="text-slate-400 uppercase text-[10px] font-sans">Operator &amp; Badge</span>
              <div className="font-bold text-slate-900 dark:text-white mt-0.5">{event.operatorName}</div>
              <div className="text-amber-600 dark:text-amber-400">Badge: {event.badgeId}</div>
            </div>
            <div>
              <span className="text-slate-400 uppercase text-[10px] font-sans">Timestamp (UTC)</span>
              <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                {new Date(event.timestamp).toISOString()}
              </div>
              <div className="text-slate-500">Duration: {event.durationMinutes ?? 'N/A'} min</div>
            </div>
            <div>
              <span className="text-slate-400 uppercase text-[10px] font-sans">Plant State Transition</span>
              <div className="mt-1 font-mono text-[11px]">
                {event.stateTransition || `${event.previousPlantState || 'NOMINAL'} ➔ ${event.plantState}`}
              </div>
            </div>
            <div>
              <span className="text-slate-400 uppercase text-[10px] font-sans">Action Type</span>
              <div className="mt-1">{renderActionBadge(event.action)}</div>
            </div>
          </div>

          <div>
            <span className="block font-semibold text-slate-700 dark:text-slate-300 text-[11px] mb-1">
              Full Technical Justification &amp; Rationale:
            </span>
            <div className="p-3 bg-slate-50 dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-700 text-xs leading-relaxed text-slate-800 dark:text-slate-200">
              {event.justification}
            </div>
          </div>

          <div>
            <span className="block font-semibold text-slate-700 dark:text-slate-300 text-[11px] mb-1">
              Cryptographic Integrity Hash (SHA-256):
            </span>
            <div className="p-2.5 bg-black/10 dark:bg-black/40 rounded-lg font-mono text-[11px] break-all border border-slate-200 dark:border-slate-800 select-all">
              {event.sha256Hash}
            </div>
          </div>

          <div className="p-2 bg-emerald-50 dark:bg-emerald-950/40 rounded-lg border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 flex items-center justify-between text-[11px]">
            <div className="flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Compliance Status: {event.complianceStatus}</span>
            </div>
            <span className="font-mono text-[10px]">10 CFR 50 GDC 10/19</span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={handleCopyHash}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center gap-1.5 focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            {copiedHash ? (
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
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            Close Certificate
          </button>
        </div>
      </div>
    </div>
  );
};
