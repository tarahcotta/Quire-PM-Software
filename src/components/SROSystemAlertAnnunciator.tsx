/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  Unlock,
  Lock,
  AlertTriangle,
  Octagon,
  Circle,
  X,
  Check,
  ExternalLink,
  Volume2,
  VolumeX,
  Clock,
  UserCheck,
  Radio,
  FileCheck,
  ChevronRight,
  Bell,
  Sparkles,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { SROOverrideEvent, SROAlertNotification, ViewMode, PlantOperationalState } from '../types';

interface SROSystemAlertAnnunciatorProps {
  notifications: SROAlertNotification[];
  onAcknowledge: (notificationId: string) => void;
  onAcknowledgeAll: () => void;
  onNavigateToLog: () => void;
  onInspectEvent: (event: SROOverrideEvent) => void;
  onSimulateRemoteOverride?: (action: 'OVERRIDE_ENGAGED' | 'OVERRIDE_DEACTIVATED') => void;
}

// Web Audio API soft dual-tone annunciator chime conforming to control-room human factors
const playAnnunciatorChime = (severity: 'warning' | 'nominal' | 'critical') => {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'sine';

    if (severity === 'critical') {
      osc1.frequency.setValueAtTime(880, now); // A5
      osc2.frequency.setValueAtTime(659.25, now + 0.15); // E5
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    } else if (severity === 'warning') {
      osc1.frequency.setValueAtTime(587.33, now); // D5
      osc2.frequency.setValueAtTime(880, now + 0.12); // A5
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    } else {
      // Nominal lock restored
      osc1.frequency.setValueAtTime(523.25, now); // C5
      osc2.frequency.setValueAtTime(659.25, now + 0.12); // E5
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    }

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc1.stop(now + 0.4);
    osc2.start(now + 0.12);
    osc2.stop(now + 0.5);
  } catch {
    // AudioContext might be blocked until user gesture, ignore silently
  }
};

export const SROSystemAlertAnnunciator: React.FC<SROSystemAlertAnnunciatorProps> = ({
  notifications,
  onAcknowledge,
  onAcknowledgeAll,
  onNavigateToLog,
  onInspectEvent,
  onSimulateRemoteOverride,
}) => {
  const [audioEnabled, setAudioEnabled] = useState<boolean>(true);
  const [isHistoryDrawerOpen, setIsHistoryDrawerOpen] = useState(false);
  const [activeNotification, setActiveNotification] = useState<SROAlertNotification | null>(null);
  const lastProcessedIdRef = useRef<string | null>(null);

  // Pick highest priority unacknowledged notification
  const unacknowledgedList = notifications.filter((n) => !n.acknowledged);

  useEffect(() => {
    if (unacknowledgedList.length > 0) {
      const latest = unacknowledgedList[0];
      if (latest.id !== lastProcessedIdRef.current) {
        lastProcessedIdRef.current = latest.id;
        setActiveNotification(latest);

        if (audioEnabled) {
          const action = latest.event.action;
          const severity =
            action === 'SCRAM_MANUAL_TRIP'
              ? 'critical'
              : action === 'OVERRIDE_ENGAGED'
              ? 'warning'
              : 'nominal';
          playAnnunciatorChime(severity);
        }
      }
    } else {
      setActiveNotification(null);
    }
  }, [unacknowledgedList, audioEnabled]);

  const handleDismissActive = () => {
    if (activeNotification) {
      onAcknowledge(activeNotification.id);
      setActiveNotification(null);
    }
  };

  const renderStateBadge = (state: PlantOperationalState) => {
    switch (state) {
      case 'NOMINAL':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300">
            <Circle className="w-2 h-2 fill-emerald-600 text-emerald-600" aria-hidden="true" />
            <span>NOMINAL</span>
          </span>
        );
      case 'ADVISORY':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300">
            <AlertTriangle className="w-2 h-2 text-amber-600" aria-hidden="true" />
            <span>ADVISORY</span>
          </span>
        );
      case 'WARNING':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold bg-orange-100 dark:bg-orange-950 text-orange-800 dark:text-orange-300 border border-orange-300">
            <ShieldAlert className="w-2 h-2 text-orange-600" aria-hidden="true" />
            <span>WARNING</span>
          </span>
        );
      case 'PASSIVE_SCRAM':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 border border-rose-300">
            <Octagon className="w-2 h-2 fill-rose-600 text-white" aria-hidden="true" />
            <span>SCRAM</span>
          </span>
        );
    }
  };

  return (
    <>
      {/* 1. High-Impact Real-time Floating Annunciator Banner */}
      {activeNotification && (
        <aside
          role="alert"
          aria-live="assertive"
          aria-atomic="true"
          className="fixed top-3 right-3 sm:right-6 z-50 max-w-lg w-[calc(100vw-1.5rem)] animate-slide-in select-none"
        >
          <div
            className={`rounded-2xl shadow-2xl p-4 sm:p-5 border transition-all ${
              activeNotification.event.action === 'OVERRIDE_ENGAGED'
                ? 'bg-slate-900/95 text-white border-amber-400 ring-2 ring-amber-500/40 backdrop-blur-md'
                : activeNotification.event.action === 'OVERRIDE_DEACTIVATED'
                ? 'bg-slate-900/95 text-white border-emerald-400 ring-2 ring-emerald-500/40 backdrop-blur-md'
                : activeNotification.event.action === 'SCRAM_MANUAL_TRIP'
                ? 'bg-slate-900/95 text-white border-rose-500 ring-2 ring-rose-500/50 backdrop-blur-md'
                : 'bg-slate-900/95 text-white border-indigo-400 ring-2 ring-indigo-500/40 backdrop-blur-md'
            }`}
          >
            {/* Top Bar with Status Glyphs and Sound Toggle */}
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-800 gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="relative flex h-3 w-3 shrink-0">
                  <span
                    className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                      activeNotification.event.action === 'OVERRIDE_ENGAGED'
                        ? 'bg-amber-400'
                        : activeNotification.event.action === 'OVERRIDE_DEACTIVATED'
                        ? 'bg-emerald-400'
                        : 'bg-rose-500'
                    }`}
                  />
                  <span
                    className={`relative inline-flex rounded-full h-3 w-3 ${
                      activeNotification.event.action === 'OVERRIDE_ENGAGED'
                        ? 'bg-amber-500'
                        : activeNotification.event.action === 'OVERRIDE_DEACTIVATED'
                        ? 'bg-emerald-500'
                        : 'bg-rose-600'
                    }`}
                  />
                </span>

                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-amber-400 truncate">
                  {activeNotification.event.action === 'OVERRIDE_ENGAGED'
                    ? 'REAL-TIME SRO BYPASS ENGAGED'
                    : activeNotification.event.action === 'OVERRIDE_DEACTIVATED'
                    ? 'REAL-TIME SAFETY LOCK RESTORED'
                    : 'REAL-TIME SRO ACTION ANNOUNCED'}
                </span>

                <span className="px-1.5 py-0.2 rounded text-[9px] font-mono bg-white/10 text-slate-300 border border-white/20 shrink-0">
                  NUREG-0700 §4
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setAudioEnabled(!audioEnabled)}
                  className="p-1 text-slate-400 hover:text-white rounded-md hover:bg-slate-800 transition-colors"
                  title={audioEnabled ? 'Mute annunciator chime' : 'Enable annunciator chime'}
                  aria-label={audioEnabled ? 'Mute sound' : 'Enable sound'}
                >
                  {audioEnabled ? <Volume2 className="w-3.5 h-3.5 text-amber-400" /> : <VolumeX className="w-3.5 h-3.5" />}
                </button>

                <button
                  type="button"
                  onClick={handleDismissActive}
                  className="p-1 text-slate-400 hover:text-white rounded-md hover:bg-slate-800 transition-colors"
                  aria-label="Acknowledge and dismiss notification"
                  title="Acknowledge alert"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Notification Body */}
            <div className="py-3 space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 font-semibold text-white text-sm">
                    {activeNotification.event.action === 'OVERRIDE_ENGAGED' ? (
                      <Unlock className="w-4 h-4 text-amber-400 shrink-0" />
                    ) : (
                      <Lock className="w-4 h-4 text-emerald-400 shrink-0" />
                    )}
                    <span>{activeNotification.event.operatorName}</span>
                  </div>
                  <div className="text-[11px] font-mono text-amber-300 flex items-center gap-2">
                    <span>Badge ID: <strong>{activeNotification.event.badgeId}</strong></span>
                    <span>·</span>
                    <span>Workspace: {activeNotification.event.workspaceName}</span>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  {renderStateBadge(activeNotification.event.plantState)}
                  <div className="text-[10px] font-mono text-slate-400 mt-1 flex items-center justify-end gap-1">
                    <Clock className="w-2.5 h-2.5 text-slate-400" />
                    <span>Just now</span>
                  </div>
                </div>
              </div>

              {/* Justification summary */}
              <div className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700/80 text-[11.5px] leading-relaxed text-slate-200 font-sans">
                <p className="line-clamp-2">{activeNotification.event.justification}</p>
              </div>

              {/* Status Banner */}
              <div className="flex items-center justify-between text-[10.5px] font-mono text-slate-300 pt-0.5">
                <span className="flex items-center gap-1.5 text-emerald-400">
                  <FileCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>10 CFR 50 QA Record Signed ({activeNotification.event.sha256Hash.slice(0, 10)}...)</span>
                </span>
                {activeNotification.event.workOrderRef && (
                  <span className="text-slate-400 font-semibold">{activeNotification.event.workOrderRef}</span>
                )}
              </div>
            </div>

            {/* Action Bar */}
            <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    handleDismissActive();
                    onNavigateToLog();
                  }}
                  className="px-3 py-1.5 rounded-lg font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors flex items-center gap-1 shadow-xs"
                >
                  <span>View in SRO Log</span>
                  <ArrowRight className="w-3 h-3" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onInspectEvent(activeNotification.event);
                    handleDismissActive();
                  }}
                  className="px-2.5 py-1.5 rounded-lg font-medium text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-700 transition-colors"
                >
                  Certificate
                </button>
              </div>

              <button
                type="button"
                onClick={handleDismissActive}
                className="px-3 py-1.5 rounded-lg font-semibold text-emerald-400 hover:text-emerald-300 hover:bg-emerald-950/60 border border-emerald-500/40 transition-colors flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Acknowledge</span>
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* 2. Persistent SRO Alert Notification Bell & Drawer Trigger in Fixed Floating Corner */}
      <div className="fixed bottom-4 right-4 z-40 select-none">
        <button
          type="button"
          onClick={() => setIsHistoryDrawerOpen(!isHistoryDrawerOpen)}
          className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-mono font-bold shadow-xl border transition-all ${
            unacknowledgedList.length > 0
              ? 'bg-amber-600 hover:bg-amber-700 text-white border-amber-400 ring-2 ring-amber-500/50 animate-pulse'
              : 'bg-slate-900/90 hover:bg-slate-800 text-slate-200 border-slate-700 backdrop-blur-md'
          }`}
          title="Open SRO Real-time Annunciator History"
          aria-expanded={isHistoryDrawerOpen}
          aria-label={`SRO System Alerts (${notifications.length} total, ${unacknowledgedList.length} unread)`}
        >
          <Radio className="w-3.5 h-3.5" />
          <span>SRO Annunciator</span>
          {unacknowledgedList.length > 0 ? (
            <span className="px-1.5 py-0.5 rounded-full bg-white text-slate-950 text-[10px] font-bold">
              {unacknowledgedList.length} NEW
            </span>
          ) : (
            <span className="px-1.5 py-0.5 rounded-full bg-slate-800 text-slate-300 text-[10px]">
              {notifications.length}
            </span>
          )}
        </button>
      </div>

      {/* 3. SRO Annunciator History Drawer */}
      {isHistoryDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="SRO Annunciator Log Drawer"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex justify-end animate-fade-in text-slate-900 dark:text-white"
          onClick={() => setIsHistoryDrawerOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-slate-900 h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col animate-slide-in"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-400 flex items-center justify-center">
                  <Radio className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase font-mono tracking-wider">
                    SRO Annunciator Feed
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Real-time supervisory events across all Aurora powerhouse stations
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {unacknowledgedList.length > 0 && (
                  <button
                    type="button"
                    onClick={onAcknowledgeAll}
                    className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400 hover:underline font-semibold"
                  >
                    Acknowledge All
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsHistoryDrawerOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
                  aria-label="Close annunciator drawer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Simulation Helpers Bar */}
            {onSimulateRemoteOverride && (
              <div className="p-3 bg-slate-50 dark:bg-slate-850 border-b border-slate-200 dark:border-slate-800 space-y-1.5 text-xs font-mono">
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span>Multi-Station Simulation Tools:</span>
                  </span>
                  <span className="text-[10px]">Tests Real-Time UI Broadcast</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSimulateRemoteOverride('OVERRIDE_ENGAGED')}
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold transition-colors flex items-center justify-center gap-1 shadow-2xs"
                  >
                    <Unlock className="w-3 h-3" />
                    <span>Engage Remote Bypass</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSimulateRemoteOverride('OVERRIDE_DEACTIVATED')}
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors flex items-center justify-center gap-1 shadow-2xs"
                  >
                    <Lock className="w-3 h-3" />
                    <span>Restore Remote Lock</span>
                  </button>
                </div>
              </div>
            )}

            {/* Notifications Feed */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {notifications.length === 0 ? (
                <div className="py-16 text-center text-slate-400 space-y-2">
                  <ShieldCheck className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Annunciator Channel Quiet
                  </p>
                  <p className="text-[11px] text-slate-400">
                    No SRO operational overrides have been broadcast during this monitoring session.
                  </p>
                </div>
              ) : (
                notifications.map((item) => {
                  const ev = item.event;
                  const isEngaged = ev.action === 'OVERRIDE_ENGAGED';
                  const dateStr = new Date(ev.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  });

                  return (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-xl border text-xs transition-all ${
                        !item.acknowledged
                          ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 shadow-sm'
                          : 'bg-white dark:bg-slate-850/80 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between pb-1.5">
                        <div className="flex items-center gap-1.5">
                          {isEngaged ? (
                            <Unlock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                          ) : (
                            <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          )}
                          <span className="font-bold text-slate-900 dark:text-white font-mono text-[11px]">
                            {isEngaged ? 'BYPASS ENGAGED' : 'LOCK RESTORED'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {renderStateBadge(ev.plantState)}
                          <span className="text-[10px] font-mono text-slate-400">{dateStr}</span>
                        </div>
                      </div>

                      <div className="mt-1 font-semibold text-slate-800 dark:text-slate-200">
                        {ev.operatorName} <span className="font-mono text-amber-600 dark:text-amber-400 text-[10.5px]">({ev.badgeId})</span>
                      </div>

                      <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2">
                        {ev.justification}
                      </p>

                      <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
                        <span className="font-mono text-[10px] text-slate-400">
                          {ev.workOrderRef || ev.id}
                        </span>

                        <div className="flex items-center gap-1.5">
                          {!item.acknowledged && (
                            <button
                              type="button"
                              onClick={() => onAcknowledge(item.id)}
                              className="px-2 py-0.5 text-[10.5px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                            >
                              Acknowledge
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setIsHistoryDrawerOpen(false);
                              onInspectEvent(ev);
                            }}
                            className="px-2 py-0.5 text-[10.5px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                          >
                            Certificate
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Drawer Footer */}
            <div className="p-3 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] font-mono text-slate-500">
              <span>NUREG-0700 §4 Annunciation Ledger</span>
              <button
                type="button"
                onClick={() => {
                  setIsHistoryDrawerOpen(false);
                  onNavigateToLog();
                }}
                className="text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
              >
                Open SRO Log ➔
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
