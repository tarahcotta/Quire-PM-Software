/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useId } from 'react';
import {
  Calendar as CalendarIcon,
  Clock,
  Globe,
  AlertTriangle,
  Plus,
  RefreshCw,
  CheckCircle2,
  MapPin,
  Users,
  X,
  Trash2,
  ExternalLink,
  ShieldCheck,
  Check,
  AlertCircle,
} from 'lucide-react';
import { CalendarEvent } from '../types';
import { getAccessToken, signInWithGoogle, subscribeToAuthState, isGoogleAuthenticated } from '../services/googleAuth';
import {
  listGoogleEvents,
  createGoogleEvent,
  deleteGoogleEvent,
  mapGoogleEventToCalendarEvent,
} from '../services/calendarService';
import {
  saveCalendarEventToFirestore,
  deleteCalendarEventFromFirestore,
} from '../services/firebase';

interface CalendarViewProps {
  events: CalendarEvent[];
  onUpdateEvents: (events: CalendarEvent[]) => void;
  openAddModal?: boolean;
  onCloseAddModal?: () => void;
}

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  events,
  onUpdateEvents,
  openAddModal = false,
  onCloseAddModal,
}) => {
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'day'>('week');
  const [timezone, setTimezone] = useState('America/New_York (UTC-5)');
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'synced' | 'syncing' | 'error'>('synced');
  const [hasGoogleAuth, setHasGoogleAuth] = useState<boolean>(isGoogleAuthenticated());

  // Add Event Form State
  const [showAddModal, setShowAddModal] = useState(openAddModal);

  useEffect(() => {
    if (openAddModal) {
      setShowAddModal(true);
    }
  }, [openAddModal]);

  const handleCloseModal = () => {
    setShowAddModal(false);
    onCloseAddModal?.();
  };
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState(new Date().toISOString().split('T')[0]);
  const [newStartTime, setNewStartTime] = useState('10:00');
  const [newEndTime, setNewEndTime] = useState('11:00');
  const [newProvider, setNewProvider] = useState<'google' | 'outlook' | 'internal'>('google');
  const [newLocation, setNewLocation] = useState('Conference Room B');
  const [newAttendees, setNewAttendees] = useState('team@nexuspm.enterprise');

  // Explicit Confirmation Modals
  const [showGoogleCreateConfirm, setShowGoogleCreateConfirm] = useState(false);
  const [pendingGooglePayload, setPendingGooglePayload] = useState<{
    title: string;
    start: string;
    end: string;
    location: string;
    attendees: string[];
  } | null>(null);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState<CalendarEvent | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Unique IDs for accessibility
  const titleInputId = useId();
  const dateInputId = useId();
  const providerInputId = useId();
  const startInputId = useId();
  const endInputId = useId();
  const locInputId = useId();
  const attendeesInputId = useId();

  const addToast = (type: 'success' | 'error' | 'info', text: string) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  // Monitor Google Auth state
  useEffect(() => {
    const unsubscribe = subscribeToAuthState((user, hasToken) => {
      setHasGoogleAuth(hasToken || Boolean(user));
    });
    return () => unsubscribe();
  }, []);

  // Keyboard shortcut for modals
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showGoogleCreateConfirm) setShowGoogleCreateConfirm(false);
        else if (showDeleteConfirm) setShowDeleteConfirm(null);
        else if (showAddModal) handleCloseModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showAddModal, showGoogleCreateConfirm, showDeleteConfirm]);

  // Connect Google Account if not yet authenticated
  const handleConnectGoogle = async () => {
    try {
      await signInWithGoogle();
      setHasGoogleAuth(true);
      addToast('success', 'Google Workspace & Calendar connected!');
    } catch (err: any) {
      addToast('error', err?.message || 'Failed to authenticate with Google.');
    }
  };

  // Live Sync with Google Calendar REST API
  const handleSyncProviders = async () => {
    setIsSyncing(true);
    setSyncStatus('syncing');

    if (!hasGoogleAuth) {
      // Internal simulated sync if Google not connected
      setTimeout(() => {
        setIsSyncing(false);
        setSyncStatus('synced');
        addToast('info', 'Internal calendar schedule synchronized.');
      }, 800);
      return;
    }

    try {
      const gEvents = await listGoogleEvents('primary', { maxResults: 30 });
      const mapped = gEvents.map(mapGoogleEventToCalendarEvent);

      // Merge with non-Google internal events and deduplicate
      const nonGoogleEvents = events.filter((e) => !e.id.startsWith('gcal_'));
      const combined = [...mapped, ...nonGoogleEvents];

      // Save synced events to Firestore
      for (const ev of mapped.slice(0, 10)) {
        saveCalendarEventToFirestore(ev).catch(() => {});
      }

      onUpdateEvents(combined);
      setSyncStatus('synced');
      addToast('success', `Synced ${mapped.length} events from Google Calendar!`);
    } catch (err: any) {
      console.error('Google Calendar Sync Error:', err);
      setSyncStatus('error');
      addToast('error', err?.message || 'Failed to sync with Google Calendar.');
    } finally {
      setIsSyncing(false);
    }
  };

  // Pre-schedule submit handler
  const handlePreScheduleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      addToast('error', 'Event title is required.');
      return;
    }

    const start = new Date(`${newDate}T${newStartTime}:00Z`).toISOString();
    const end = new Date(`${newDate}T${newEndTime}:00Z`).toISOString();

    const attendeeList = newAttendees
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean);

    if (newProvider === 'google') {
      // Require explicit confirmation dialog before sending to Google Calendar
      setPendingGooglePayload({
        title: newTitle.trim(),
        start,
        end,
        location: newLocation.trim(),
        attendees: attendeeList,
      });
      setShowGoogleCreateConfirm(true);
    } else {
      // Internal or Outlook event
      createLocalEvent(newTitle.trim(), start, end, newLocation.trim(), attendeeList, newProvider);
    }
  };

  const createLocalEvent = (
    title: string,
    start: string,
    end: string,
    location: string,
    attendees: string[],
    provider: 'google' | 'outlook' | 'internal'
  ) => {
    const hasConflict = events.some((ev) => ev.startTime < end && ev.endTime > start);

    const newEvent: CalendarEvent = {
      id: `ev_${Date.now()}`,
      title,
      startTime: start,
      endTime: end,
      provider,
      attendees: attendees.length > 0 ? attendees : ['alex.vance@nexuspm.enterprise'],
      location,
      conflictWarning: hasConflict,
      color:
        provider === 'google'
          ? 'bg-indigo-600 text-white'
          : provider === 'outlook'
          ? 'bg-emerald-600 text-white'
          : 'bg-blue-600 text-white',
    };

    const updated = [newEvent, ...events];
    onUpdateEvents(updated);
    saveCalendarEventToFirestore(newEvent).catch(() => {});

    handleCloseModal();
    setNewTitle('');
    addToast('success', `Scheduled "${title}" successfully.`);
  };

  // Execute Google Calendar Event Creation after Explicit Confirmation
  const handleConfirmGoogleCreate = async () => {
    if (!pendingGooglePayload) return;
    setIsSubmitting(true);

    try {
      if (!hasGoogleAuth) {
        await handleConnectGoogle();
      }

      const created = await createGoogleEvent({
        calendarId: 'primary',
        summary: pendingGooglePayload.title,
        startTime: pendingGooglePayload.start,
        endTime: pendingGooglePayload.end,
        location: pendingGooglePayload.location,
        attendees: pendingGooglePayload.attendees,
      });

      const newEvent = mapGoogleEventToCalendarEvent(created);
      onUpdateEvents([newEvent, ...events]);
      saveCalendarEventToFirestore(newEvent).catch(() => {});

      setShowGoogleCreateConfirm(false);
      handleCloseModal();
      setNewTitle('');
      setPendingGooglePayload(null);
      addToast('success', `Event created on your primary Google Calendar!`);
    } catch (err: any) {
      addToast('error', `Failed to create Google Calendar event: ${err?.message || 'Unknown'}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Execute Event Deletion with Confirmation
  const handleConfirmDelete = async () => {
    if (!showDeleteConfirm) return;
    setIsDeleting(true);

    try {
      const target = showDeleteConfirm;

      // If it's a Google event, delete via Google Calendar API
      if (target.provider === 'google' && target.id.startsWith('gcal_')) {
        const rawGoogleId = target.id.replace('gcal_', '');
        await deleteGoogleEvent('primary', rawGoogleId);
      }

      // Delete from Firestore & local state
      await deleteCalendarEventFromFirestore(target.id).catch(() => {});
      onUpdateEvents(events.filter((e) => e.id !== target.id));

      addToast('success', `Removed "${target.title}" from calendar.`);
      setShowDeleteConfirm(null);
    } catch (err: any) {
      addToast('error', `Failed to delete event: ${err?.message || 'Unknown error'}`);
    } finally {
      setIsDeleting(false);
    }
  };

  const conflictCount = events.filter((e) => e.conflictWarning).length;

  return (
    <div className="flex-1 flex flex-col bg-slate-50 dark:bg-slate-950 overflow-hidden relative">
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
              <span>{toast.text}</span>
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

      {/* Top Header Bar */}
      <div className="px-4 sm:px-6 py-3.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <CalendarIcon className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              Calendar & Google Sync
            </h1>
            {hasGoogleAuth ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                <Check className="w-3 h-3" />
                Google Connected
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                Local Only
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Bi-directional synchronization with Google Calendar, Outlook, and Firestore database.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {/* Timezone Selector */}
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
            <Globe className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="bg-transparent text-slate-700 dark:text-slate-300 focus:outline-hidden cursor-pointer"
              aria-label="Select timezone"
            >
              <option value="America/New_York (UTC-5)">America/New_York (UTC-5)</option>
              <option value="Europe/London (UTC+0)">Europe/London (UTC+0)</option>
              <option value="Asia/Tokyo (UTC+9)">Asia/Tokyo (UTC+9)</option>
              <option value="UTC (GMT)">UTC (GMT)</option>
            </select>
          </div>

          {/* Connect / Sync Google Calendar Button */}
          {!hasGoogleAuth ? (
            <button
              type="button"
              onClick={handleConnectGoogle}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-xs"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z" />
                <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z" />
              </svg>
              <span>Connect Google</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSyncProviders}
              disabled={isSyncing}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-xs"
              title="Sync with Google Calendar"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Syncing...' : 'Sync Google Calendar'}</span>
            </button>
          )}

          {/* Schedule Event Button */}
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors shadow-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <Plus className="w-4 h-4" />
            <span>Schedule Event</span>
          </button>
        </div>
      </div>

      {/* Conflict Alert Banner */}
      {conflictCount > 0 && (
        <div
          role="alert"
          className="bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900/60 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-300"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
            <span>
              <strong>Scheduling Conflict Detected:</strong> {conflictCount} overlapping events found in your calendar schedule.
            </span>
          </div>
        </div>
      )}

      {/* View Switcher Bar */}
      <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-slate-200/60 dark:bg-slate-800 rounded-lg" role="group" aria-label="Calendar view switcher">
            <button
              type="button"
              aria-pressed={viewMode === 'month'}
              onClick={() => setViewMode('month')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                viewMode === 'month'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Month View
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'week'}
              onClick={() => setViewMode('week')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                viewMode === 'week'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Week View
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'day'}
              onClick={() => setViewMode('day')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                viewMode === 'day'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Day Agenda
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-600" aria-hidden="true" /> Google Calendar
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" aria-hidden="true" /> Outlook 365
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600" aria-hidden="true" /> Internal Task Deadlines
            </span>
          </div>
        </div>

        {/* Events Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {events.length === 0 ? (
            <div className="col-span-full py-12 text-center text-slate-400 space-y-2">
              <CalendarIcon className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-700" />
              <p className="text-sm font-semibold">No calendar events scheduled</p>
              <p className="text-xs">Schedule an event or sync with Google Calendar above.</p>
            </div>
          ) : (
            events.map((ev) => {
              const startDate = new Date(ev.startTime);
              return (
                <div
                  key={ev.id}
                  className={`p-4 rounded-xl border transition-all shadow-xs space-y-3 relative group ${
                    ev.conflictWarning
                      ? 'border-amber-300 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-md uppercase tracking-wider ${ev.color}`}>
                        {ev.provider}
                      </span>
                      <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {ev.title}
                      </h2>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {ev.conflictWarning && (
                        <span className="p-1 rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-400" title="Conflict Warning" aria-label="Conflict warning">
                          <AlertTriangle className="w-4 h-4" />
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowDeleteConfirm(ev)}
                        aria-label={`Delete event ${ev.title}`}
                        className="p-1 text-slate-400 hover:text-red-500 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 opacity-0 group-hover:opacity-100 transition-opacity"
                        title="Delete event"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                    <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                      <span className="font-mono">
                        {startDate.toLocaleDateString()} · {startDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    {ev.location && (
                      <div className="flex items-center gap-2 truncate">
                        <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                        <span className="truncate">{ev.location}</span>
                      </div>
                    )}
                    {ev.attendees && ev.attendees.length > 0 && (
                      <div className="flex items-center gap-2">
                        <Users className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                        <span className="truncate">{ev.attendees.join(', ')}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* =========================================================
          Schedule Event Modal
          ========================================================= */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="calendar-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 space-y-4 my-8 animate-scale-in">
            <div className="flex items-center justify-between">
              <h2 id="calendar-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
                Schedule Calendar Event
              </h2>
              <button
                type="button"
                onClick={handleCloseModal}
                aria-label="Close dialog"
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePreScheduleSubmit} className="space-y-4">
              <div>
                <label htmlFor={titleInputId} className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Event Title <span className="text-indigo-600 dark:text-indigo-400">*</span>
                </label>
                <input
                  id={titleInputId}
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Executive Strategy Review"
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor={dateInputId} className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Date
                  </label>
                  <input
                    id={dateInputId}
                    type="date"
                    required
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-mono"
                  />
                </div>
                <div>
                  <label htmlFor={providerInputId} className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Provider
                  </label>
                  <select
                    id={providerInputId}
                    value={newProvider}
                    onChange={(e) => setNewProvider(e.target.value as any)}
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="google">Google Calendar (Syncs Live)</option>
                    <option value="internal">Internal Task Deadlines</option>
                    <option value="outlook">Outlook 365</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor={startInputId} className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Start Time
                  </label>
                  <input
                    id={startInputId}
                    type="time"
                    required
                    value={newStartTime}
                    onChange={(e) => setNewStartTime(e.target.value)}
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-mono"
                  />
                </div>
                <div>
                  <label htmlFor={endInputId} className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    End Time
                  </label>
                  <input
                    id={endInputId}
                    type="time"
                    required
                    value={newEndTime}
                    onChange={(e) => setNewEndTime(e.target.value)}
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-mono"
                  />
                </div>
              </div>

              <div>
                <label htmlFor={locInputId} className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Location / Meeting Link
                </label>
                <input
                  id={locInputId}
                  type="text"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  placeholder="e.g. Google Meet or Room A-102"
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label htmlFor={attendeesInputId} className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Attendees (comma-separated emails)
                </label>
                <input
                  id={attendeesInputId}
                  type="text"
                  value={newAttendees}
                  onChange={(e) => setNewAttendees(e.target.value)}
                  placeholder="user@example.com, colleague@example.com"
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors shadow-sm"
                >
                  Schedule Event
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================
          MANDATORY CONFIRMATION MODAL: Create on Google Calendar
          ========================================================= */}
      {showGoogleCreateConfirm && pendingGooglePayload && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="google-create-confirm-title"
          className="fixed inset-0 z-60 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 space-y-4 animate-scale-in">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <CalendarIcon className="w-5 h-5" />
              </div>
              <div>
                <h3 id="google-create-confirm-title" className="text-sm font-bold text-slate-900 dark:text-white">
                  Confirm Google Calendar Sync
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  This action will write an event to your live Google Calendar.
                </p>
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3.5 space-y-2 border border-slate-200 dark:border-slate-700/60 text-xs">
              <div>
                <span className="text-slate-400 font-medium">Event: </span>
                <span className="font-semibold text-slate-900 dark:text-white">{pendingGooglePayload.title}</span>
              </div>
              <div>
                <span className="text-slate-400 font-medium">Start: </span>
                <span className="font-mono text-slate-700 dark:text-slate-300">
                  {new Date(pendingGooglePayload.start).toLocaleString()}
                </span>
              </div>
              <div>
                <span className="text-slate-400 font-medium">End: </span>
                <span className="font-mono text-slate-700 dark:text-slate-300">
                  {new Date(pendingGooglePayload.end).toLocaleString()}
                </span>
              </div>
              {pendingGooglePayload.location && (
                <div>
                  <span className="text-slate-400 font-medium">Location: </span>
                  <span className="text-slate-700 dark:text-slate-300">{pendingGooglePayload.location}</span>
                </div>
              )}
              {pendingGooglePayload.attendees.length > 0 && (
                <div>
                  <span className="text-slate-400 font-medium">Attendees: </span>
                  <span className="text-slate-700 dark:text-slate-300">
                    {pendingGooglePayload.attendees.join(', ')}
                  </span>
                </div>
              )}
              <div className="pt-1 text-[11px] text-indigo-600 dark:text-indigo-400">
                Destination: Primary Google Calendar
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowGoogleCreateConfirm(false)}
                disabled={isSubmitting}
                className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmGoogleCreate}
                disabled={isSubmitting}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors shadow-sm disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Syncing with Google...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Confirm & Create</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          MANDATORY CONFIRMATION MODAL: Delete Event
          ========================================================= */}
      {showDeleteConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-confirm-title"
          className="fixed inset-0 z-60 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 space-y-4 animate-scale-in">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-950 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 id="delete-confirm-title" className="text-sm font-bold text-slate-900 dark:text-white">
                  Delete Calendar Event?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {showDeleteConfirm.provider === 'google'
                    ? 'This event will be removed from your Google Calendar and workspace schedule.'
                    : 'This event will be permanently deleted from your workspace calendar.'}
                </p>
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3 border border-slate-200 dark:border-slate-700/60 text-xs">
              <div className="font-semibold text-slate-900 dark:text-white">{showDeleteConfirm.title}</div>
              <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                {new Date(showDeleteConfirm.startTime).toLocaleString()}
              </div>
              <div className="text-[10px] text-indigo-600 dark:text-indigo-400 mt-1 uppercase font-semibold">
                Provider: {showDeleteConfirm.provider}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(null)}
                disabled={isDeleting}
                className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors shadow-sm disabled:opacity-50"
              >
                {isDeleting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Event</span>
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
