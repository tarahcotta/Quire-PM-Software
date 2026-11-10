/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Calendar as CalendarIcon, Clock, Globe, AlertTriangle, Plus, RefreshCw, CheckCircle2, MapPin, Users, X } from 'lucide-react';
import { CalendarEvent } from '../types';

interface CalendarViewProps {
  events: CalendarEvent[];
  onUpdateEvents: (events: CalendarEvent[]) => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({ events, onUpdateEvents }) => {
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'day'>('week');
  const [timezone, setTimezone] = useState('America/New_York (UTC-5)');
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'synced' | 'syncing' | 'error'>('synced');
  const [showAddModal, setShowAddModal] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState(new Date().toISOString().split('T')[0]);
  const [newStartTime, setNewStartTime] = useState('10:00');
  const [newEndTime, setNewEndTime] = useState('11:00');
  const [newProvider, setNewProvider] = useState<'google' | 'outlook' | 'internal'>('google');
  const [newLocation, setNewLocation] = useState('Conference Room B');

  // ESC key listener for modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showAddModal) {
        setShowAddModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showAddModal]);

  const handleSyncProviders = () => {
    setIsSyncing(true);
    setSyncStatus('syncing');
    setTimeout(() => {
      setIsSyncing(false);
      setSyncStatus('synced');
    }, 1200);
  };

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const start = new Date(`${newDate}T${newStartTime}:00Z`).toISOString();
    const end = new Date(`${newDate}T${newEndTime}:00Z`).toISOString();

    // Check conflict against existing events
    const hasConflict = events.some((ev) => {
      return ev.startTime < end && ev.endTime > start;
    });

    const newEvent: CalendarEvent = {
      id: `ev_${Date.now()}`,
      title: newTitle,
      startTime: start,
      endTime: end,
      provider: newProvider,
      attendees: ['alex.vance@nexuspm.enterprise'],
      location: newLocation,
      conflictWarning: hasConflict,
      color: newProvider === 'google' ? 'bg-indigo-600 text-white' : newProvider === 'outlook' ? 'bg-emerald-600 text-white' : 'bg-blue-600 text-white',
    };

    onUpdateEvents([newEvent, ...events]);
    setShowAddModal(false);
    setNewTitle('');
  };

  const conflictCount = events.filter((e) => e.conflictWarning).length;

  return (
    <div className="flex-1 flex flex-col bg-slate-50 dark:bg-slate-950 overflow-hidden">
      {/* Top Bar for Calendar */}
      <div className="px-4 sm:px-6 py-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h1 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <CalendarIcon className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
            Bi-directional Calendar Sync & Availability
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Real-time synchronization with Google Calendar, Outlook, and internal task deadlines.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Timezone Selector */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
            <Globe className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
            <label htmlFor="calendar-tz" className="sr-only">Timezone</label>
            <select
              id="calendar-tz"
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

          {/* Sync Button */}
          <button
            type="button"
            onClick={handleSyncProviders}
            disabled={isSyncing}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
            aria-label={isSyncing ? 'Syncing calendars' : 'Sync external calendar providers'}
          >
            <RefreshCw className={`w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Syncing...' : 'Sync Providers'}</span>
          </button>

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

      {/* Conflict Warning Banner if conflicts detected */}
      {conflictCount > 0 && (
        <div
          role="alert"
          className="bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900/60 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-300"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
            <span><strong>Scheduling Conflict Detected:</strong> {conflictCount} overlapping events found in your calendar schedule.</span>
          </div>
          <span className="font-mono text-[11px] underline cursor-pointer text-amber-800 dark:text-amber-300">View Conflict Details</span>
        </div>
      )}

      {/* View Switcher & Calendar Grid */}
      <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-slate-200/60 dark:bg-slate-800 rounded-lg" role="group" aria-label="Calendar view switcher">
            <button
              type="button"
              aria-pressed={viewMode === 'month'}
              onClick={() => setViewMode('month')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                viewMode === 'month' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs' : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              Month View
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'week'}
              onClick={() => setViewMode('week')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                viewMode === 'week' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs' : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              Week View
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'day'}
              onClick={() => setViewMode('day')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                viewMode === 'day' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs' : 'text-slate-700 dark:text-slate-300'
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

        {/* Events List / Interactive Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {events.map((ev) => {
            const startDate = new Date(ev.startTime);
            return (
              <div
                key={ev.id}
                className={`p-4 rounded-xl border transition-all shadow-xs space-y-3 ${
                  ev.conflictWarning
                    ? 'border-amber-300 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-md uppercase tracking-wider ${ev.color}`}>
                      {ev.provider}
                    </span>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">{ev.title}</h2>
                  </div>
                  {ev.conflictWarning && (
                    <span className="p-1 rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-400" title="Conflict Warning" aria-label="Conflict warning">
                      <AlertTriangle className="w-4 h-4" />
                    </span>
                  )}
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
                  <div className="flex items-center gap-2">
                    <Users className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                    <span className="truncate">{ev.attendees.join(', ')}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Schedule Event Modal */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="calendar-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h2 id="calendar-modal-title" className="text-base font-bold text-slate-900 dark:text-white">Schedule Calendar Event</h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Close schedule event dialog"
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddEvent} className="space-y-4">
              <div>
                <label htmlFor="event-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Event Title</label>
                <input
                  id="event-title"
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Q1 Architecture Review"
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="event-date" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Date</label>
                  <input
                    id="event-date"
                    type="date"
                    required
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="event-provider" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Provider</label>
                  <select
                    id="event-provider"
                    value={newProvider}
                    onChange={(e) => setNewProvider(e.target.value as any)}
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="google">Google Calendar</option>
                    <option value="outlook">Outlook 365</option>
                    <option value="internal">Internal Task</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="event-start-time" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Start Time</label>
                  <input
                    id="event-start-time"
                    type="time"
                    required
                    value={newStartTime}
                    onChange={(e) => setNewStartTime(e.target.value)}
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="event-end-time" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">End Time</label>
                  <input
                    id="event-end-time"
                    type="time"
                    required
                    value={newEndTime}
                    onChange={(e) => setNewEndTime(e.target.value)}
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-mono"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="event-location" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Location / Video Link</label>
                <input
                  id="event-location"
                  type="text"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors shadow-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  Confirm Schedule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
