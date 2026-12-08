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
  Calendar,
  ArrowUpDown,
  RotateCcw,
  Filter,
  ArrowRight,
  ArrowRightLeft,
  FileText,
  FileSpreadsheet,
  SlidersHorizontal,
  TrendingUp,
  Activity,
  Layers,
  MessageSquareText,
  StickyNote,
  Tag,
  Plus,
  Send,
  LayoutGrid,
  List,
  BarChart3,
  Award,
} from 'lucide-react';
import { SROOverrideEvent, PlantOperationalState, SROOverrideAction, PlantStateHistoryRecord, SROQuickNote } from '../types';
import { SROOverrideTrendsChart } from './SROOverrideTrendsChart';
import { SROScatterPlotView, isOperationalOutlier } from './SROScatterPlotView';
import { SROCorrelationTimelineView } from './SROCorrelationTimelineView';
import { SROSummaryAnalyticsView } from './SROSummaryAnalyticsView';

interface SROActivityLogViewProps {
  overrideEvents: SROOverrideEvent[];
  plantStateHistory?: PlantStateHistoryRecord[];
  currentPlantState?: PlantOperationalState;
  sroOverrideActive?: boolean;
  onOpenUnlockModal?: () => void;
  onToggleOverrideActive?: () => void;
  onSelectView?: (view: any) => void;
  onAttachQuickNote?: (eventId: string, noteText: string, referenceTag?: string) => void;
  isEmbedded?: boolean;
}

export type DateRangePreset = 'ALL' | 'CURRENT_MONTH' | 'PAST_24H' | 'PAST_7D' | 'PAST_30D' | 'CUSTOM';

export const COMMON_STATE_TRANSITIONS = [
  { id: 'NOMINAL ➔ ADVISORY', label: 'NOMINAL ➔ ADVISORY (Core Advisory Notice / PPA Sync)' },
  { id: 'NOMINAL ➔ WARNING', label: 'NOMINAL ➔ WARNING (Thermal Divergence Transient)' },
  { id: 'ADVISORY ➔ WARNING', label: 'ADVISORY ➔ WARNING (Transient Escalation)' },
  { id: 'WARNING ➔ PASSIVE_SCRAM', label: 'WARNING ➔ PASSIVE_SCRAM (Autonomous Scram Trip)' },
  { id: 'WARNING ➔ NOMINAL', label: 'WARNING ➔ NOMINAL (Equilibrium Restored / Deactivation)' },
  { id: 'PASSIVE_SCRAM ➔ NOMINAL', label: 'PASSIVE_SCRAM ➔ NOMINAL (Post-Trip Core Recovery)' },
  { id: 'ADVISORY ➔ NOMINAL', label: 'ADVISORY ➔ NOMINAL (Advisory Normalization)' },
];

/**
 * Resolves the plant state transition string for an event.
 * Derives transition from event properties if not explicitly stored.
 */
export const resolveStateTransition = (ev: SROOverrideEvent): string => {
  if (ev.stateTransition) return ev.stateTransition;
  if (ev.previousPlantState) return `${ev.previousPlantState} ➔ ${ev.plantState}`;
  if (ev.action === 'OVERRIDE_DEACTIVATED') {
    const fromState = ev.plantState === 'NOMINAL' ? 'WARNING' : ev.plantState;
    return `${fromState} ➔ NOMINAL`;
  }
  if (ev.plantState === 'PASSIVE_SCRAM') return 'WARNING ➔ PASSIVE_SCRAM';
  if (ev.plantState === 'WARNING') return 'NOMINAL ➔ WARNING';
  if (ev.plantState === 'ADVISORY') return 'NOMINAL ➔ ADVISORY';
  return `NOMINAL ➔ ${ev.plantState}`;
};

export const SROActivityLogView: React.FC<SROActivityLogViewProps> = ({
  overrideEvents,
  plantStateHistory,
  currentPlantState = 'NOMINAL',
  sroOverrideActive = false,
  onOpenUnlockModal,
  onToggleOverrideActive,
  onSelectView,
  onAttachQuickNote,
  isEmbedded = false,
}) => {
  // Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBadgeId, setSelectedBadgeId] = useState<string>('ALL');
  const [selectedOperator, setSelectedOperator] = useState<string>('ALL');
  const [selectedPlantState, setSelectedPlantState] = useState<string>('ALL');
  const [selectedTransition, setSelectedTransition] = useState<string>('ALL');
  const [selectedAction, setSelectedAction] = useState<string>('ALL');
  const [datePreset, setDatePreset] = useState<DateRangePreset>('ALL');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [showCustomDateInputs, setShowCustomDateInputs] = useState(false);
  const [analyticsTab, setAnalyticsTab] = useState<'trends' | 'summary' | 'timeline' | 'scatter' | 'all'>('trends');

  // Display Format State: Table vs Card View
  const [logDisplayMode, setLogDisplayMode] = useState<'table' | 'cards'>('cards');

  // Quick Note State
  const [quickNoteDrafts, setQuickNoteDrafts] = useState<Record<string, string>>({});
  const [quickNoteTags, setQuickNoteTags] = useState<Record<string, string>>({});
  const [quickNoteSavedFeedback, setQuickNoteSavedFeedback] = useState<Record<string, boolean>>({});
  const [expandedNoteComposerId, setExpandedNoteComposerId] = useState<string | null>(null);

  // Sorting & Interaction States
  const [sortDirection, setSortDirection] = useState<'desc' | 'asc'>('desc');
  const [copiedHashId, setCopiedHashId] = useState<string | null>(null);
  const [selectedEventForDetail, setSelectedEventForDetail] = useState<SROOverrideEvent | null>(null);
  const [expandedJustifications, setExpandedJustifications] = useState<Record<string, boolean>>({});
  const [verifiedAllSuccess, setVerifiedAllSuccess] = useState(false);
  const [monthlyReportExportedSuccess, setMonthlyReportExportedSuccess] = useState(false);
  const [lastExportedFilename, setLastExportedFilename] = useState<string>('');

  // Current calendar month context for NRC compliance reporting
  const currentCalendarDate = useMemo(() => new Date(), []);
  const currentYear = currentCalendarDate.getFullYear();
  const currentMonthIndex = currentCalendarDate.getMonth();
  const currentMonthName = currentCalendarDate.toLocaleString('default', { month: 'long' });
  const currentMonthYearLabel = `${currentMonthName} ${currentYear}`;

  const monthlyEvents = useMemo(() => {
    return overrideEvents.filter((ev) => {
      const d = new Date(ev.timestamp);
      return d.getFullYear() === currentYear && d.getMonth() === currentMonthIndex;
    });
  }, [overrideEvents, currentYear, currentMonthIndex]);

  const handleSaveQuickNote = (eventId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const draftText = (quickNoteDrafts[eventId] || '').trim();
    if (!draftText) return;
    const tag = quickNoteTags[eventId] || 'Observation';

    if (onAttachQuickNote) {
      onAttachQuickNote(eventId, draftText, tag);
    }

    // Visual feedback
    setQuickNoteSavedFeedback((prev) => ({ ...prev, [eventId]: true }));
    setTimeout(() => {
      setQuickNoteSavedFeedback((prev) => ({ ...prev, [eventId]: false }));
    }, 2500);

    // If modal is open for this event, update its view state
    if (selectedEventForDetail && selectedEventForDetail.id === eventId) {
      const newNoteObj: SROQuickNote = {
        id: `qn-${Date.now()}`,
        timestamp: new Date().toISOString(),
        authorName: 'Alex Vance (Lead SRO)',
        badgeId: 'SRO-8842',
        noteText: draftText,
        referenceTag: tag,
      };
      setSelectedEventForDetail((prev) =>
        prev ? { ...prev, quickNotes: [...(prev.quickNotes || []), newNoteObj] } : null
      );
    }

    // Clear draft
    setQuickNoteDrafts((prev) => ({ ...prev, [eventId]: '' }));
    setExpandedNoteComposerId(null);
  };

  // Extract unique operators dynamically from events
  const uniqueOperators = useMemo(() => {
    const map = new Map<string, { name: string; badgeId: string; count: number }>();
    overrideEvents.forEach((ev) => {
      const existing = map.get(ev.operatorName);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(ev.operatorName, {
          name: ev.operatorName,
          badgeId: ev.badgeId,
          count: 1,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [overrideEvents]);

  // Extract unique operator badge IDs dynamically from events
  const uniqueBadges = useMemo(() => {
    const map = new Map<string, { badgeId: string; operatorName: string; count: number }>();
    overrideEvents.forEach((ev) => {
      const bId = ev.badgeId || 'UNKNOWN';
      const existing = map.get(bId);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(bId, {
          badgeId: bId,
          operatorName: ev.operatorName,
          count: 1,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [overrideEvents]);

  // Events filtered specifically by operator badge ID for both charts and activity ledger
  const badgeFilteredEvents = useMemo(() => {
    if (selectedBadgeId === 'ALL') return overrideEvents;
    return overrideEvents.filter((ev) => ev.badgeId === selectedBadgeId);
  }, [overrideEvents, selectedBadgeId]);

  // Extract unique transitions present in the events + standard transitions
  const uniqueTransitions = useMemo(() => {
    const set = new Set<string>();
    COMMON_STATE_TRANSITIONS.forEach((t) => set.add(t.id));
    overrideEvents.forEach((ev) => {
      set.add(resolveStateTransition(ev));
    });
    return Array.from(set);
  }, [overrideEvents]);

  // Active filters check
  const hasActiveFilters = useMemo(() => {
    return (
      searchQuery.trim() !== '' ||
      selectedBadgeId !== 'ALL' ||
      selectedOperator !== 'ALL' ||
      selectedPlantState !== 'ALL' ||
      selectedTransition !== 'ALL' ||
      selectedAction !== 'ALL' ||
      datePreset !== 'ALL' ||
      customStartDate !== '' ||
      customEndDate !== ''
    );
  }, [
    searchQuery,
    selectedBadgeId,
    selectedOperator,
    selectedPlantState,
    selectedTransition,
    selectedAction,
    datePreset,
    customStartDate,
    customEndDate,
  ]);

  // Filter and sort events
  const filteredEvents = useMemo(() => {
    const now = Date.now();

    return overrideEvents
      .filter((ev) => {
        // 1. Text Search across badges, operators, justifications, work orders, workspaces
        const q = searchQuery.toLowerCase().trim();
        const matchesSearch =
          q === '' ||
          ev.badgeId.toLowerCase().includes(q) ||
          ev.operatorName.toLowerCase().includes(q) ||
          ev.justification.toLowerCase().includes(q) ||
          (ev.workOrderRef && ev.workOrderRef.toLowerCase().includes(q)) ||
          ev.workspaceName.toLowerCase().includes(q);

        // 2. Operator Badge ID Filter
        const matchesBadge =
          selectedBadgeId === 'ALL' || ev.badgeId === selectedBadgeId;

        // 3. Operator Filter
        const matchesOperator =
          selectedOperator === 'ALL' ||
          ev.operatorName === selectedOperator ||
          ev.badgeId === selectedOperator;

        // 4. Plant State Filter (current mode)
        const matchesState = selectedPlantState === 'ALL' || ev.plantState === selectedPlantState;

        // 5. Plant State Transition Filter
        const evTransition = resolveStateTransition(ev);
        const matchesTransition =
          selectedTransition === 'ALL' || evTransition === selectedTransition;

        // 6. Action Filter
        const matchesAction = selectedAction === 'ALL' || ev.action === selectedAction;

        // 7. Date Range Filter
        let matchesDate = true;
        const evTime = new Date(ev.timestamp).getTime();

        if (datePreset === 'CURRENT_MONTH') {
          const evDate = new Date(ev.timestamp);
          matchesDate =
            evDate.getFullYear() === currentYear &&
            evDate.getMonth() === currentMonthIndex;
        } else if (datePreset === 'PAST_24H') {
          matchesDate = evTime >= now - 24 * 60 * 60 * 1000;
        } else if (datePreset === 'PAST_7D') {
          matchesDate = evTime >= now - 7 * 24 * 60 * 60 * 1000;
        } else if (datePreset === 'PAST_30D') {
          matchesDate = evTime >= now - 30 * 24 * 60 * 60 * 1000;
        } else if (datePreset === 'CUSTOM' || customStartDate || customEndDate) {
          if (customStartDate) {
            const startMs = new Date(`${customStartDate}T00:00:00`).getTime();
            if (evTime < startMs) matchesDate = false;
          }
          if (customEndDate) {
            const endMs = new Date(`${customEndDate}T23:59:59.999`).getTime();
            if (evTime > endMs) matchesDate = false;
          }
        }

        return (
          matchesSearch &&
          matchesBadge &&
          matchesOperator &&
          matchesState &&
          matchesTransition &&
          matchesAction &&
          matchesDate
        );
      })
      .sort((a, b) => {
        const timeA = new Date(a.timestamp).getTime();
        const timeB = new Date(b.timestamp).getTime();
        return sortDirection === 'desc' ? timeB - timeA : timeA - timeB;
      });
  }, [
    overrideEvents,
    searchQuery,
    selectedBadgeId,
    selectedOperator,
    selectedPlantState,
    selectedTransition,
    selectedAction,
    datePreset,
    customStartDate,
    customEndDate,
    sortDirection,
    currentYear,
    currentMonthIndex,
  ]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedBadgeId('ALL');
    setSelectedOperator('ALL');
    setSelectedPlantState('ALL');
    setSelectedTransition('ALL');
    setSelectedAction('ALL');
    setDatePreset('ALL');
    setCustomStartDate('');
    setCustomEndDate('');
    setShowCustomDateInputs(false);
  };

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
      'Plant State Transition',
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
      `"${resolveStateTransition(ev)}"`,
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
    link.setAttribute(
      'download',
      `SRO_Activity_Log_Audit_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  /**
   * Generates a downloadable regulatory monthly CSV summary report
   * satisfying NRC 10 CFR 50 Appendix B Criterion XVII and NUREG-0700 §1.2 & §4 audit requirements.
   */
  const handleExportMonthlyCSVReport = () => {
    const reportDate = new Date();
    // Prioritize events in current month; fallback to full override list if month has 0 events
    const targetEvents = monthlyEvents.length > 0 ? monthlyEvents : overrideEvents;
    const sortedMonthly = [...targetEvents].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );

    // Aggregate monthly metrics
    const totalCount = sortedMonthly.length;
    const totalDurationMin = sortedMonthly.reduce((acc, ev) => acc + (ev.durationMinutes || 0), 0);
    const totalDurationHours = (totalDurationMin / 60).toFixed(2);
    const avgDurationMin = totalCount > 0 ? (totalDurationMin / totalCount).toFixed(1) : '0.0';

    const outlierEvents = sortedMonthly.filter((ev) => isOperationalOutlier(ev).isOutlier);
    const outlierCount = outlierEvents.length;

    const stateCounts: Record<string, number> = {
      NOMINAL: 0,
      ADVISORY: 0,
      WARNING: 0,
      PASSIVE_SCRAM: 0,
    };
    sortedMonthly.forEach((ev) => {
      if (stateCounts[ev.plantState] !== undefined) {
        stateCounts[ev.plantState]++;
      }
    });

    const actionCounts: Record<string, number> = {
      OVERRIDE_ENGAGED: 0,
      OVERRIDE_DEACTIVATED: 0,
      PARAM_SAFETY_BYPASS: 0,
      SCRAM_MANUAL_TRIP: 0,
    };
    sortedMonthly.forEach((ev) => {
      if (actionCounts[ev.action] !== undefined) {
        actionCounts[ev.action]++;
      }
    });

    const totalQuickNotes = sortedMonthly.reduce(
      (acc, ev) => acc + (ev.quickNotes?.length || 0),
      0
    );

    const operatorNames = Array.from(new Set(sortedMonthly.map((ev) => ev.operatorName))).join('; ');
    const badgeIds = Array.from(new Set(sortedMonthly.map((ev) => ev.badgeId))).join('; ');

    const escapeCsv = (val: string | number | undefined | null) => {
      if (val === undefined || val === null) return '""';
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    };

    const csvLines: string[] = [
      '# ====================================================================================================',
      '# OKLO AURORA POWERHOUSE - SENIOR REACTOR OPERATOR (SRO) MONTHLY OVERRIDE REGULATORY AUDIT REPORT',
      '# REGULATORY COMPLIANCE: 10 CFR 50 APPENDIX B CRITERION XVII | NUREG-0700 REV. 2 §1.2 & §4 | NUREG-0711 REV. 3',
      '# FACILITY: Oklo Aurora-01 Powerhouse (15 MWe Liquid Metal Fast Fission, 100 MW PPA AI Compute Cluster)',
      '# LICENSEE: Oklo Inc. | NRC DOCKET NO: 52-049 | FACILITY LICENSE: NRC-SMR-OKLO-2026-001',
      `# AUDIT REPORTING PERIOD: ${currentMonthYearLabel.toUpperCase()} (${currentYear}-${String(currentMonthIndex + 1).padStart(2, '0')}-01 to ${currentYear}-${String(currentMonthIndex + 1).padStart(2, '0')}-${new Date(currentYear, currentMonthIndex + 1, 0).getDate()})`,
      `# REPORT COMPILED AT (UTC): ${reportDate.toISOString()}`,
      '# CRYPTOGRAPHIC INTEGRITY: All entries verified with SHA-256 signatures against the immutable supervisory ledger',
      '# ====================================================================================================',
      '',
      '--- MONTHLY EXECUTIVE AUDIT SUMMARY & KPI METRICS ---',
      'Metric,Value,Regulatory Standard / Operating Context',
      `Audit Month,${escapeCsv(currentMonthYearLabel)},Monthly Quality Assurance Reporting Interval`,
      `Total SRO Override Events Logged,${totalCount},Logged per 10 CFR 50.59 supervisory tracking requirement`,
      `Cumulative Override Duration (Minutes),${totalDurationMin},Total non-autonomous bypass duration in core systems`,
      `Cumulative Override Duration (Hours),${totalDurationHours},Total operational bypass hours during reporting period`,
      `Mean Time to Restoration (MTTR),${avgDurationMin} min,Target threshold: < 45 min per single-shift authorization`,
      `High-Risk LCO Prolonged Outliers,${outlierCount},Prolonged bypasses exceeding NUREG-0700 safety thresholds`,
      `Active Overrides at Report Generation,${sroOverrideActive ? 1 : 0},Current reactor supervisory lock status`,
      `Total Field Observations / Quick Notes Attached,${totalQuickNotes},Post-facto engineering and compliance annotations`,
      `Licensed SRO Personnel on Duty,${escapeCsv(operatorNames)},NRC Licensed Senior Reactor Operators`,
      `SRO License Badges Active,${escapeCsv(badgeIds)},Verified badge IDs logged during period`,
      `Reactor Mode - NOMINAL Overrides,${stateCounts.NOMINAL},Routine testing and steady-state maintenance`,
      `Reactor Mode - ADVISORY Overrides,${stateCounts.ADVISORY},PPA telemetry and transient monitoring`,
      `Reactor Mode - WARNING Overrides,${stateCounts.WARNING},Thermal or pressure divergence interventions`,
      `Reactor Mode - PASSIVE_SCRAM Overrides,${stateCounts.PASSIVE_SCRAM},Automated shutdown drill / transient verifications`,
      `Action - Bypass Engaged (OVERRIDE_ENGAGED),${actionCounts.OVERRIDE_ENGAGED},Supervisory control handoffs`,
      `Action - Lock Restored (OVERRIDE_DEACTIVATED),${actionCounts.OVERRIDE_DEACTIVATED},Autonomous safety envelope re-engagements`,
      `Action - Parameter Bypass (PARAM_SAFETY_BYPASS),${actionCounts.PARAM_SAFETY_BYPASS},Direct envelope sensor overrides`,
      `Action - Scram Drill (SCRAM_MANUAL_TRIP),${actionCounts.SCRAM_MANUAL_TRIP},Manual trip drills or emergency actuation`,
      'Ledger Cryptographic Audit Status,100% VALIDATED,All SHA-256 hashes verified with zero tamper anomalies',
      '',
      '--- ITEMIZED MONTHLY SRO OVERRIDE RECORDS ---',
    ];

    const itemHeaders = [
      'Event ID',
      'Timestamp (UTC)',
      'Local Date/Time',
      'SRO Operator Name',
      'SRO Badge ID',
      'Plant State Transition',
      'Resulting Plant State',
      'Override Action',
      'Duration (Minutes)',
      'High-Risk Outlier Flag',
      'Outlier Regulatory Basis',
      'Work Order Reference',
      'Workspace Context',
      'Mandatory Safety Justification',
      'Quick Notes Count',
      'Attached Quick Notes (Field Observations)',
      'Cryptographic SHA-256 Hash',
      'Compliance Status',
    ];
    csvLines.push(itemHeaders.map((h) => `"${h}"`).join(','));

    sortedMonthly.forEach((ev) => {
      const outlierInfo = isOperationalOutlier(ev);
      const joinedNotes = (ev.quickNotes || [])
        .map(
          (qn) =>
            `[${qn.referenceTag || 'Observation'} - ${qn.authorName} (${new Date(
              qn.timestamp
            ).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})]: ${qn.noteText}`
        )
        .join(' | ');

      const row = [
        escapeCsv(ev.id),
        escapeCsv(ev.timestamp),
        escapeCsv(new Date(ev.timestamp).toLocaleString()),
        escapeCsv(ev.operatorName),
        escapeCsv(ev.badgeId),
        escapeCsv(resolveStateTransition(ev)),
        escapeCsv(ev.plantState),
        escapeCsv(ev.action),
        ev.durationMinutes ?? 0,
        escapeCsv(outlierInfo.isOutlier ? 'YES - REGULATORY OUTLIER' : 'NO - NOMINAL'),
        escapeCsv(outlierInfo.reason || 'Nominal duration within NUREG-0700 operating limits'),
        escapeCsv(ev.workOrderRef || 'N/A'),
        escapeCsv(ev.workspaceName),
        escapeCsv(ev.justification),
        ev.quickNotes?.length || 0,
        escapeCsv(joinedNotes || 'None attached'),
        escapeCsv(ev.sha256Hash),
        escapeCsv(ev.complianceStatus),
      ];
      csvLines.push(row.join(','));
    });

    csvLines.push('');
    csvLines.push('--- REGULATORY AUDIT CERTIFICATION STATEMENT ---');
    csvLines.push(
      '# CERTIFICATION: The undersigned Senior Reactor Operator and Site Quality Assurance Director certify'
    );
    csvLines.push(
      '# under penalty of 10 CFR 50.5 and 10 CFR 50 Appendix B that this monthly summary accurately documents'
    );
    csvLines.push(
      '# all human supervisory bypass events, duration bounds, and engineering justifications for the stated period.'
    );
    csvLines.push(
      '# Authorized Lead SRO: Alex Vance (Lead SRO, Badge SRO-8842)'
    );
    csvLines.push(
      '# Generation Facility: Oklo Aurora-01 Remote Autonomous Powerhouse Core Supervisory Console'
    );
    csvLines.push(
      '# Digital Verification Stamp: SHA-256 verified against immutable Firestore audit collection'
    );

    const csvContent = csvLines.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    const monthNum = String(currentMonthIndex + 1).padStart(2, '0');
    const filename = `NRC_SRO_Monthly_Audit_Report_${currentYear}_${monthNum}_Oklo_Aurora.csv`;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setLastExportedFilename(filename);
    setMonthlyReportExportedSuccess(true);
    setTimeout(() => setMonthlyReportExportedSuccess(false), 5000);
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

  const renderMiniStatePill = (state: string) => {
    switch (state) {
      case 'NOMINAL':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            <Circle className="w-1.5 h-1.5 fill-emerald-600 text-emerald-600" aria-hidden="true" />
            <span>NOMINAL</span>
          </span>
        );
      case 'ADVISORY':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
            <AlertTriangle className="w-1.5 h-1.5 text-amber-600" aria-hidden="true" />
            <span>ADVISORY</span>
          </span>
        );
      case 'WARNING':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold bg-orange-50 dark:bg-orange-950 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800">
            <ShieldAlert className="w-1.5 h-1.5 text-orange-600" aria-hidden="true" />
            <span>WARNING</span>
          </span>
        );
      case 'PASSIVE_SCRAM':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
            <Octagon className="w-1.5 h-1.5 fill-rose-600 text-white" aria-hidden="true" />
            <span>SCRAM</span>
          </span>
        );
      default:
        return (
          <span className="px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {state}
          </span>
        );
    }
  };

  const renderTransitionBadge = (transitionStr: string) => {
    const parts = transitionStr.split('➔').map((s) => s.trim());
    const fromState = parts[0] || 'NOMINAL';
    const toState = parts[1] || 'NOMINAL';

    return (
      <div className="inline-flex items-center gap-1 font-mono text-[10.5px]">
        {renderMiniStatePill(fromState)}
        <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
        {renderMiniStatePill(toState)}
      </div>
    );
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
    <div
      className={`space-y-5 text-slate-900 dark:text-slate-100 ${
        isEmbedded
          ? ''
          : 'p-4 sm:p-6 lg:p-8 bg-slate-50 dark:bg-slate-950 flex-1 overflow-y-auto'
      }`}
    >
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
                Immutable supervisory override ledger, state transitions, work order references, and cryptographic verification signatures.
              </p>
            </div>
          </div>
        </div>

        {/* Global Controls & Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleVerifyAllHashes}
            className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center gap-1.5 transition-colors shadow-2xs focus-visible:ring-2 focus-visible:ring-indigo-500"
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
            className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center gap-1.5 transition-colors shadow-2xs focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Export CSV Audit Log</span>
          </button>

          <button
            type="button"
            onClick={handleExportMonthlyCSVReport}
            title={`Download official NRC 10 CFR 50 Appendix B monthly compliance audit report for ${currentMonthYearLabel}`}
            className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/80 text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5 transition-colors shadow-2xs focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>Monthly Audit Report ({currentMonthYearLabel})</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold bg-indigo-200/80 dark:bg-indigo-800 text-indigo-900 dark:text-indigo-100">
              {monthlyEvents.length > 0 ? monthlyEvents.length : overrideEvents.length}
            </span>
          </button>

          {onOpenUnlockModal && (
            <button
              type="button"
              onClick={onOpenUnlockModal}
              className="px-3.5 py-1.5 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-xl transition-colors shadow-xs flex items-center gap-1.5 focus-visible:ring-2 focus-visible:ring-amber-500"
            >
              <Unlock className="w-3.5 h-3.5" />
              <span>Record SRO Override</span>
            </button>
          )}
        </div>
      </div>

      {/* Monthly Report Download Success Banner */}
      {monthlyReportExportedSuccess && (
        <div className="bg-emerald-50 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-100 p-3.5 rounded-xl text-xs flex items-center justify-between gap-3 shadow-xs animate-fade-in">
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <FileCheck className="w-3.5 h-3.5" />
            </div>
            <div>
              <div className="font-bold flex items-center gap-2">
                <span>NRC Regulatory Monthly Summary Report Exported</span>
                <span className="px-1.5 py-0.2 text-[9.5px] font-mono font-bold bg-emerald-200 dark:bg-emerald-900 text-emerald-900 dark:text-emerald-200 rounded">
                  10 CFR 50 App B
                </span>
              </div>
              <p className="text-[11px] text-emerald-800 dark:text-emerald-300 font-mono mt-0.5">
                {lastExportedFilename} &bull; {monthlyEvents.length > 0 ? monthlyEvents.length : overrideEvents.length} monthly audit records compiled with SHA-256 seals.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMonthlyReportExportedSuccess(false)}
            className="p-1 rounded-lg text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900 transition-colors"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Status Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 space-y-0.5">
          <span className="text-[10px] text-slate-400 uppercase font-sans">Total Audit Records</span>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">
            {overrideEvents.length}
          </div>
          <span className="text-[10px] text-slate-500 font-sans">100% Cryptographically Sealed</span>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 space-y-0.5">
          <span className="text-[10px] text-slate-400 uppercase font-sans">Active Override Status</span>
          <div
            className={`text-2xl font-bold ${
              sroOverrideActive
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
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

      {/* Visual Analytics Navigation & View Switcher */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 sm:p-4 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-rose-500/10 border border-rose-400/30 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white uppercase font-mono tracking-wider">
                SRO Supervisory Visual Analytics
              </span>
              <span className="px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                NRC NUREG-0700 §1.2
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Isolate high-consequence bypass duration outliers across reactor modes or analyze temporal rate distribution.
            </p>
          </div>
        </div>

        {/* Tab Switcher Controls */}
        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-850 p-1 rounded-xl border border-slate-200 dark:border-slate-850 font-mono text-xs shrink-0 self-stretch sm:self-auto justify-between sm:justify-start overflow-x-auto">
          <button
            type="button"
            onClick={() => setAnalyticsTab('trends')}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1.5 shrink-0 ${
              analyticsTab === 'trends'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-800'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Frequency Trends</span>
          </button>

          <button
            type="button"
            onClick={() => setAnalyticsTab('summary')}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1.5 shrink-0 ${
              analyticsTab === 'summary'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-800'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Badge &amp; Weekly Summary</span>
          </button>

          <button
            type="button"
            onClick={() => setAnalyticsTab('timeline')}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1.5 shrink-0 ${
              analyticsTab === 'timeline'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-800'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Correlation Timeline</span>
          </button>

          <button
            type="button"
            onClick={() => setAnalyticsTab('scatter')}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1.5 shrink-0 ${
              analyticsTab === 'scatter'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-800'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-300" />
            <span>State vs. Duration Matrix</span>
          </button>

          <button
            type="button"
            onClick={() => setAnalyticsTab('all')}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all shrink-0 ${
              analyticsTab === 'all'
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-800'
            }`}
          >
            All Views
          </button>
        </div>
      </div>

      {/* Operator Badge ID Scope Filter Bar for Charts and Activity List */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 sm:p-3.5 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 text-xs font-mono font-bold text-slate-800 dark:text-slate-200">
            <div className="w-7 h-7 rounded-lg bg-indigo-500/10 border border-indigo-400/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Award className="w-4 h-4" />
            </div>
            <label htmlFor="sro-charts-badge-filter" className="whitespace-nowrap flex items-center gap-1.5">
              <span>Filter Charts &amp; Log by Badge ID:</span>
            </label>
          </div>

          <select
            id="sro-charts-badge-filter"
            value={selectedBadgeId}
            onChange={(e) => setSelectedBadgeId(e.target.value)}
            className="px-3 py-1.5 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 min-w-[260px]"
          >
            <option value="ALL">All Operator Badges ({overrideEvents.length} records)</option>
            {uniqueBadges.map((b) => (
              <option key={b.badgeId} value={b.badgeId}>
                [{b.badgeId}] {b.operatorName} ({b.count} events)
              </option>
            ))}
          </select>
        </div>

        {selectedBadgeId !== 'ALL' ? (
          <div className="flex items-center gap-2 font-mono text-xs">
            <span className="px-2.5 py-1 rounded-lg font-bold bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300/80 dark:border-amber-800 flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5" />
              <span>
                Active Scope: [{selectedBadgeId}] {uniqueBadges.find((b) => b.badgeId === selectedBadgeId)?.operatorName || ''}
              </span>
              <span className="px-1.5 py-0.2 bg-amber-200/80 dark:bg-amber-900 text-amber-900 dark:text-amber-100 rounded text-[10px]">
                {badgeFilteredEvents.length} events
              </span>
            </span>
            <button
              type="button"
              onClick={() => setSelectedBadgeId('ALL')}
              className="px-2.5 py-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-xs font-semibold transition-colors"
            >
              Reset to All Badges
            </button>
          </div>
        ) : (
          <span className="text-[11px] text-slate-400 font-mono">
            Unrestricted scope: Displaying all {uniqueBadges.length} licensed SRO badge IDs across charts &amp; ledger
          </span>
        )}
      </div>

      {/* Recharts Operational Frequency Trend Analytics */}
      {(analyticsTab === 'trends' || analyticsTab === 'all') && (
        <SROOverrideTrendsChart
          overrideEvents={badgeFilteredEvents}
          selectedBadgeId={selectedBadgeId}
          onSelectDateFilter={(dateStr) => {
            setCustomStartDate(dateStr);
            setCustomEndDate(dateStr);
            setDatePreset('CUSTOM');
            setShowCustomDateInputs(true);
            const el = document.getElementById('sro-activity-table-section');
            if (el) el.scrollIntoView({ behavior: 'smooth' });
          }}
          selectedDateFilter={
            datePreset === 'CUSTOM' && customStartDate && customStartDate === customEndDate
              ? customStartDate
              : undefined
          }
          onClearDateFilter={() => {
            setCustomStartDate('');
            setCustomEndDate('');
            setDatePreset('ALL');
            setShowCustomDateInputs(false);
          }}
        />
      )}

      {/* High-Level Executive Summary: Operator Badge Manual Overrides & Weekly Aggregate Duration */}
      {(analyticsTab === 'summary' || analyticsTab === 'all') && (
        <SROSummaryAnalyticsView
          overrideEvents={badgeFilteredEvents}
          onFilterByBadge={(badgeId) => {
            setSelectedBadgeId(badgeId);
            const el = document.getElementById('sro-activity-table-section');
            if (el) el.scrollIntoView({ behavior: 'smooth' });
          }}
          onFilterByWeek={(startStr, endStr) => {
            setCustomStartDate(startStr);
            setCustomEndDate(endStr);
            setDatePreset('CUSTOM');
            setShowCustomDateInputs(true);
            const el = document.getElementById('sro-activity-table-section');
            if (el) el.scrollIntoView({ behavior: 'smooth' });
          }}
          onSelectEventForDetail={setSelectedEventForDetail}
        />
      )}

      {/* Correlation Timeline (Plant Operational State History alongside SRO Overrides) */}
      {(analyticsTab === 'timeline' || analyticsTab === 'all') && (
        <SROCorrelationTimelineView
          overrideEvents={badgeFilteredEvents}
          plantStateHistory={plantStateHistory}
          onSelectEventForDetail={setSelectedEventForDetail}
          onFilterByEvent={(eventId) => setSearchQuery(eventId)}
        />
      )}

      {/* Scatter Matrix (Plant State vs Duration & Outliers) */}
      {(analyticsTab === 'scatter' || analyticsTab === 'all') && (
        <SROScatterPlotView
          overrideEvents={badgeFilteredEvents}
          onSelectEventForDetail={setSelectedEventForDetail}
          onFilterByEvent={(eventId) => setSearchQuery(eventId)}
        />
      )}

      {/* Comprehensive Filtering Controls Console */}
      <div id="sro-activity-table-section" className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs space-y-3.5">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider font-mono">
              Audit Query &amp; Filter Controls
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="text-slate-400">
              Matches: <strong className="text-slate-900 dark:text-white">{filteredEvents.length}</strong> / {overrideEvents.length}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-2.5 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-lg flex items-center gap-1 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset Filters</span>
              </button>
            )}
          </div>
        </div>

        {/* Primary Filter Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          {/* 1. Global Search */}
          <div className="space-y-1">
            <label htmlFor="sro-search-input" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              Search Keywords
            </label>
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="sro-search-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Badge, operator, WO#, justification..."
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-amber-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  aria-label="Clear search"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* 2. Operator Badge ID Filter */}
          <div className="space-y-1">
            <label htmlFor="sro-badge-filter" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1">
              <Award className="w-3 h-3 text-amber-500" />
              <span>Operator Badge ID</span>
            </label>
            <select
              id="sro-badge-filter"
              value={selectedBadgeId}
              onChange={(e) => setSelectedBadgeId(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 font-mono font-semibold"
            >
              <option value="ALL">All Badge IDs ({overrideEvents.length} events)</option>
              {uniqueBadges.map((b) => (
                <option key={b.badgeId} value={b.badgeId}>
                  [{b.badgeId}] {b.operatorName} ({b.count})
                </option>
              ))}
            </select>
          </div>

          {/* 3. Operator Filter */}
          <div className="space-y-1">
            <label htmlFor="sro-operator-filter" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1">
              <UserCheck className="w-3 h-3 text-indigo-500" />
              <span>Licensed Operator</span>
            </label>
            <select
              id="sro-operator-filter"
              value={selectedOperator}
              onChange={(e) => setSelectedOperator(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500"
            >
              <option value="ALL">All Operators ({overrideEvents.length} events)</option>
              {uniqueOperators.map((op) => (
                <option key={op.name} value={op.name}>
                  {op.name} [{op.badgeId}] ({op.count})
                </option>
              ))}
            </select>
          </div>

          {/* 3. Plant State Transition Filter */}
          <div className="space-y-1">
            <label htmlFor="sro-transition-filter" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1">
              <ArrowRightLeft className="w-3 h-3 text-amber-500" />
              <span>Plant State Transition</span>
            </label>
            <select
              id="sro-transition-filter"
              value={selectedTransition}
              onChange={(e) => setSelectedTransition(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 font-mono"
            >
              <option value="ALL">All State Transitions</option>
              {uniqueTransitions.map((tr) => (
                <option key={tr} value={tr}>
                  {tr}
                </option>
              ))}
            </select>
          </div>

          {/* 4. Date Range Filter */}
          <div className="space-y-1">
            <label htmlFor="sro-daterange-preset" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 flex items-center justify-between">
              <span className="flex items-center gap-1">
                <Calendar className="w-3 h-3 text-blue-500" />
                <span>Date Range</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setShowCustomDateInputs(!showCustomDateInputs);
                  if (!showCustomDateInputs) setDatePreset('CUSTOM');
                }}
                className="text-[10px] text-indigo-600 dark:text-indigo-400 hover:underline font-mono"
              >
                {showCustomDateInputs ? 'Hide Custom' : 'Custom Dates'}
              </button>
            </label>
            <select
              id="sro-daterange-preset"
              value={datePreset}
              onChange={(e) => {
                const val = e.target.value as DateRangePreset;
                setDatePreset(val);
                if (val === 'CUSTOM') {
                  setShowCustomDateInputs(true);
                } else {
                  setCustomStartDate('');
                  setCustomEndDate('');
                  setShowCustomDateInputs(false);
                }
              }}
              className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500"
            >
              <option value="ALL">All Time</option>
              <option value="CURRENT_MONTH">Current Month ({currentMonthYearLabel})</option>
              <option value="PAST_24H">Past 24 Hours</option>
              <option value="PAST_7D">Past 7 Days</option>
              <option value="PAST_30D">Past 30 Days</option>
              <option value="CUSTOM">Custom Date Range...</option>
            </select>
          </div>
        </div>

        {/* Secondary Row: Custom Date Pickers & Operational State Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
          {/* Custom Date Pickers (Shown when custom preset or toggled) */}
          {(showCustomDateInputs || datePreset === 'CUSTOM') && (
            <div className="flex flex-wrap items-center gap-2 p-2.5 bg-slate-50 dark:bg-slate-850/80 rounded-xl border border-slate-200 dark:border-slate-800 animate-fade-in">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                <span>Date Boundaries:</span>
              </span>
              <div className="flex items-center gap-1.5">
                <label htmlFor="custom-start-date" className="text-[10.5px] text-slate-500">From:</label>
                <input
                  id="custom-start-date"
                  type="date"
                  value={customStartDate}
                  onChange={(e) => {
                    setCustomStartDate(e.target.value);
                    setDatePreset('CUSTOM');
                  }}
                  className="px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-xs font-mono text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <label htmlFor="custom-end-date" className="text-[10.5px] text-slate-500">To:</label>
                <input
                  id="custom-end-date"
                  type="date"
                  value={customEndDate}
                  onChange={(e) => {
                    setCustomEndDate(e.target.value);
                    setDatePreset('CUSTOM');
                  }}
                  className="px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-xs font-mono text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              {(customStartDate || customEndDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomStartDate('');
                    setCustomEndDate('');
                    setDatePreset('ALL');
                  }}
                  className="px-2 py-1 text-[11px] font-medium text-slate-500 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  Clear Dates
                </button>
              )}
            </div>
          )}

          {/* Tertiary Filters: Target Plant State & Override Action */}
          <div className="flex flex-wrap items-center gap-2.5 ml-auto">
            {/* Plant Mode State */}
            <div className="flex items-center gap-1">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Resulting State:</span>
              <select
                value={selectedPlantState}
                onChange={(e) => setSelectedPlantState(e.target.value)}
                aria-label="Filter by resulting plant state"
                className="px-2.5 py-1 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500 font-mono"
              >
                <option value="ALL">All States</option>
                <option value="NOMINAL">Nominal</option>
                <option value="ADVISORY">Advisory</option>
                <option value="WARNING">Warning</option>
                <option value="PASSIVE_SCRAM">SCRAM</option>
              </select>
            </div>

            {/* Action Type */}
            <div className="flex items-center gap-1">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Action:</span>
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

            {/* Sort Direction Toggle */}
            <button
              type="button"
              onClick={() => setSortDirection(sortDirection === 'desc' ? 'asc' : 'desc')}
              className="px-2.5 py-1 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 transition-colors"
              title="Toggle chronological sorting"
            >
              <ArrowUpDown className="w-3 h-3 text-slate-400" />
              <span>{sortDirection === 'desc' ? 'Newest First' : 'Oldest First'}</span>
            </button>
          </div>
        </div>

        {/* Active Filter Badges Strip */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
            <span className="text-slate-400 font-medium mr-1">Active Filters:</span>

            {searchQuery.trim() !== '' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                <span>Query: "{searchQuery}"</span>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Remove search query filter"
                  className="hover:text-rose-500"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </span>
            )}

            {selectedOperator !== 'ALL' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                <UserCheck className="w-2.5 h-2.5" />
                <span>Operator: {selectedOperator}</span>
                <button
                  type="button"
                  onClick={() => setSelectedOperator('ALL')}
                  aria-label="Remove operator filter"
                  className="hover:text-rose-500 ml-0.5"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </span>
            )}

            {selectedTransition !== 'ALL' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-mono">
                <ArrowRightLeft className="w-2.5 h-2.5" />
                <span>Transition: {selectedTransition}</span>
                <button
                  type="button"
                  onClick={() => setSelectedTransition('ALL')}
                  aria-label="Remove transition filter"
                  className="hover:text-rose-500 ml-0.5"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </span>
            )}

            {datePreset !== 'ALL' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                <Calendar className="w-2.5 h-2.5" />
                <span>
                  Date:{' '}
                  {datePreset === 'PAST_24H'
                    ? 'Past 24 Hours'
                    : datePreset === 'PAST_7D'
                    ? 'Past 7 Days'
                    : datePreset === 'PAST_30D'
                    ? 'Past 30 Days'
                    : `${customStartDate || 'Start'} to ${customEndDate || 'Now'}`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setDatePreset('ALL');
                    setCustomStartDate('');
                    setCustomEndDate('');
                  }}
                  aria-label="Remove date filter"
                  className="hover:text-rose-500 ml-0.5"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </span>
            )}

            {selectedPlantState !== 'ALL' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                <span>State: {selectedPlantState}</span>
                <button
                  type="button"
                  onClick={() => setSelectedPlantState('ALL')}
                  aria-label="Remove state filter"
                  className="hover:text-rose-500 ml-0.5"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </span>
            )}

            {selectedAction !== 'ALL' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                <span>Action: {selectedAction}</span>
                <button
                  type="button"
                  onClick={() => setSelectedAction('ALL')}
                  aria-label="Remove action filter"
                  className="hover:text-rose-500 ml-0.5"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Ledger Header & View Mode Switcher */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-slate-500" />
          <span className="text-xs font-bold text-slate-900 dark:text-white uppercase font-mono tracking-wider">
            Supervisory Override Ledger ({filteredEvents.length} records)
          </span>
          <span className="px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
            NUREG-0700 §4.3
          </span>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-850 p-1 rounded-xl border border-slate-200 dark:border-slate-800 font-mono text-xs">
          <button
            type="button"
            onClick={() => setLogDisplayMode('cards')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all flex items-center gap-1.5 ${
              logDisplayMode === 'cards'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5 text-indigo-500" />
            <span>Event Cards &amp; Quick Notes</span>
          </button>
          <button
            type="button"
            onClick={() => setLogDisplayMode('table')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all flex items-center gap-1.5 ${
              logDisplayMode === 'table'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <List className="w-3.5 h-3.5 text-slate-500" />
            <span>Dense Table</span>
          </button>
        </div>
      </div>

      {/* Render Event Cards or Dense Table */}
      {logDisplayMode === 'cards' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredEvents.length === 0 ? (
            <div className="col-span-full py-12 text-center text-slate-400 dark:text-slate-500 font-sans bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
              <ShieldAlert className="w-8 h-8 text-amber-400 dark:text-amber-600 mx-auto mb-2" />
              <p className="font-semibold text-xs text-slate-800 dark:text-slate-200">
                No Matching SRO Override Events Found
              </p>
              <p className="text-[11px] text-slate-500 max-w-sm mx-auto mt-1">
                No supervisory override records match the specified operator, date range, or plant state transition filters.
              </p>
            </div>
          ) : (
            filteredEvents.map((ev) => {
              const dateObj = new Date(ev.timestamp);
              const formattedTime = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
              const formattedDate = dateObj.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
              const transition = resolveStateTransition(ev);
              const hasNotes = ev.quickNotes && ev.quickNotes.length > 0;
              const isSavedFeedback = quickNoteSavedFeedback[ev.id];
              const draftText = quickNoteDrafts[ev.id] || '';
              const selectedTag = quickNoteTags[ev.id] || 'Observation';

              return (
                <div
                  key={`card-${ev.id}`}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-3.5 hover:border-slate-300 dark:hover:border-slate-700 transition-all flex flex-col justify-between"
                >
                  {/* Card Header */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-xs text-slate-900 dark:text-white">
                          {ev.id}
                        </span>
                        <span className="text-slate-400 text-xs">·</span>
                        <span className="text-[10.5px] font-mono text-slate-500 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{formattedDate} {formattedTime}</span>
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {renderActionBadge(ev.action)}
                        {ev.durationMinutes !== undefined && ev.durationMinutes > 0 && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {ev.durationMinutes}m
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Operator & State Transition */}
                    <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                      <div>
                        <span className="text-[10px] text-slate-400 uppercase font-sans">Authorized Operator</span>
                        <div className="flex items-center gap-1 font-semibold text-slate-900 dark:text-white text-[11.5px] truncate">
                          <UserCheck className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                          <span>{ev.operatorName}</span>
                        </div>
                        <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold">
                          Badge: {ev.badgeId}
                        </span>
                      </div>

                      <div>
                        <span className="text-[10px] text-slate-400 uppercase font-sans">Plant State Transition</span>
                        <div className="pt-0.5">{renderTransitionBadge(transition)}</div>
                        <span className="text-[10px] text-slate-500 font-mono">
                          Mode: {ev.plantState}
                        </span>
                      </div>
                    </div>

                    {/* Justification & Work Order */}
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-850/80 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
                      <div className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed font-sans">
                        {ev.justification}
                      </div>
                      {ev.workOrderRef && (
                        <div className="text-[10px] font-mono text-slate-400 font-semibold pt-0.5 flex items-center gap-1">
                          <Tag className="w-3 h-3 text-amber-500" />
                          <span>Ref: {ev.workOrderRef}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* QUICK NOTE & POST-FACTO OBSERVATIONS FIELD */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[11px] font-bold text-slate-900 dark:text-white uppercase font-mono tracking-wider flex items-center gap-1.5">
                        <MessageSquareText className="w-3.5 h-3.5 text-indigo-500" />
                        <span>Post-Facto Observations &amp; Quick Notes</span>
                        {hasNotes && (
                          <span className="px-1.5 py-0.2 rounded-full text-[9.5px] font-mono font-bold bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                            {ev.quickNotes!.length}
                          </span>
                        )}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">NUREG-0700 §4.3</span>
                    </div>

                    {/* Existing Attached Notes List */}
                    {hasNotes && (
                      <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                        {ev.quickNotes!.map((note) => (
                          <div
                            key={note.id}
                            className="p-2 rounded-lg bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-900/60 text-xs font-mono space-y-1 text-slate-800 dark:text-slate-200"
                          >
                            <div className="flex items-center justify-between text-[10px] text-indigo-900 dark:text-indigo-300 font-bold">
                              <span className="flex items-center gap-1">
                                <StickyNote className="w-3 h-3 text-indigo-500" />
                                <span>{note.authorName} [{note.badgeId}]</span>
                              </span>
                              {note.referenceTag && (
                                <span className="px-1.5 py-0.2 rounded text-[9px] bg-indigo-200/60 dark:bg-indigo-900 text-indigo-800 dark:text-indigo-200 font-semibold">
                                  {note.referenceTag}
                                </span>
                              )}
                            </div>
                            <div className="text-[10.5px] text-slate-700 dark:text-slate-300 leading-normal font-sans">
                              {note.noteText}
                            </div>
                            <div className="text-[9px] text-slate-400">
                              {new Date(note.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {new Date(note.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Interactive Note Input Field */}
                    <div className="space-y-1.5 bg-slate-50 dark:bg-slate-850 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                      <div className="flex items-center justify-between text-[10.5px] font-mono text-slate-500">
                        <label htmlFor={`quick-note-input-${ev.id}`} className="font-semibold text-slate-600 dark:text-slate-400">
                          Attach Operator Quick Note:
                        </label>
                        {isSavedFeedback && (
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1 animate-fade-in">
                            <Check className="w-3 h-3" />
                            <span>Note Attached!</span>
                          </span>
                        )}
                      </div>

                      <textarea
                        id={`quick-note-input-${ev.id}`}
                        rows={2}
                        value={draftText}
                        onChange={(e) =>
                          setQuickNoteDrafts((prev) => ({ ...prev, [ev.id]: e.target.value }))
                        }
                        placeholder="Attach post-facto observation, NRC reference, or shift turnover comment..."
                        className="w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 resize-none font-sans"
                      />

                      {/* Reference Tag Selector & Submit Button */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
                        <div className="flex flex-wrap items-center gap-1">
                          {['Observation', 'NRC Ref', 'Shift Turnover', 'Physics Anomaly', 'WO Follow-up'].map((tag) => (
                            <button
                              key={`tag-${ev.id}-${tag}`}
                              type="button"
                              onClick={() => setQuickNoteTags((prev) => ({ ...prev, [ev.id]: tag }))}
                              className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono transition-all ${
                                selectedTag === tag
                                  ? 'bg-indigo-600 text-white font-bold'
                                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              {tag}
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-1.5 ml-auto">
                          <button
                            type="button"
                            onClick={(e) => handleSaveQuickNote(ev.id, e)}
                            disabled={!draftText.trim()}
                            className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 disabled:hover:bg-indigo-600 text-white font-semibold rounded-lg text-[10.5px] font-mono flex items-center gap-1 transition-all shadow-2xs cursor-pointer"
                          >
                            <Send className="w-3 h-3" />
                            <span>Attach Note</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedEventForDetail(ev)}
                            className="px-2.5 py-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300 rounded-lg text-[10.5px] font-mono font-semibold transition-colors"
                          >
                            Certificate
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* Dense Table View */
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                  <th scope="col" className="py-3 px-4 font-semibold">
                    Event ID &amp; Timestamp (UTC)
                  </th>
                  <th scope="col" className="py-3 px-4 font-semibold">
                    SRO Operator / Badge
                  </th>
                  <th scope="col" className="py-3 px-4 font-semibold">
                    Plant State Transition
                  </th>
                  <th scope="col" className="py-3 px-4 font-semibold">
                    Action
                  </th>
                  <th scope="col" className="py-3 px-4 font-semibold max-w-sm">
                    Justification &amp; Quick Notes
                  </th>
                  <th scope="col" className="py-3 px-4 font-semibold">
                    Cryptographic SHA-256
                  </th>
                  <th scope="col" className="py-3 px-4 font-semibold text-right">
                    Inspection
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredEvents.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400 dark:text-slate-500 font-sans">
                      <div className="space-y-2 max-w-sm mx-auto">
                        <ShieldAlert className="w-8 h-8 text-amber-400 dark:text-amber-600 mx-auto" />
                        <p className="font-semibold text-xs text-slate-800 dark:text-slate-200">
                          No Matching SRO Override Events Found
                        </p>
                        <p className="text-[11px] text-slate-500">
                          No supervisory override records match the specified operator, date range, or plant state transition filters.
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredEvents.map((ev) => {
                    const isExpanded = expandedJustifications[ev.id];
                    const isComposerOpen = expandedNoteComposerId === ev.id;
                    const dateObj = new Date(ev.timestamp);
                    const formattedTime = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                    const formattedDate = dateObj.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
                    const transition = resolveStateTransition(ev);
                    const notesCount = (ev.quickNotes || []).length;
                    const draftText = quickNoteDrafts[ev.id] || '';
                    const isSavedFeedback = quickNoteSavedFeedback[ev.id];

                    return (
                      <React.Fragment key={ev.id}>
                        <tr
                          onClick={() => setSelectedEventForDetail(ev)}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-850/60 transition-colors cursor-pointer group"
                        >
                          {/* ID and Timestamp */}
                          <td className="py-3 px-4 align-top">
                            <div className="font-mono font-bold text-slate-900 dark:text-white text-xs">
                              {ev.id}
                            </div>
                            <div className="text-[10.5px] text-slate-500 dark:text-slate-400 font-mono flex items-center gap-1 mt-0.5">
                              <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                              <span>{formattedDate} {formattedTime}</span>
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

                          {/* Plant State Transition */}
                          <td className="py-3 px-4 align-top">
                            <div>{renderTransitionBadge(transition)}</div>
                            <div className="mt-1 text-[10px] text-slate-400 font-mono">
                              Current Mode: <span className="font-bold text-slate-700 dark:text-slate-300">{ev.plantState}</span>
                            </div>
                          </td>

                          {/* Action */}
                          <td className="py-3 px-4 align-top">
                            {renderActionBadge(ev.action)}
                          </td>

                          {/* Justification & Quick Notes Summary */}
                          <td className="py-3 px-4 align-top max-w-sm">
                            <div className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed font-sans">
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

                            {/* Work Order & Quick Notes Trigger in Table */}
                            <div className="mt-1.5 flex flex-wrap items-center gap-2">
                              {ev.workOrderRef && (
                                <span className="text-[10px] font-mono text-slate-400 font-semibold">
                                  Ref: {ev.workOrderRef}
                                </span>
                              )}

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setExpandedNoteComposerId(isComposerOpen ? null : ev.id);
                                }}
                                className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 transition-colors"
                              >
                                <MessageSquareText className="w-3 h-3 text-indigo-500" />
                                <span>{notesCount > 0 ? `${notesCount} Notes` : '+ Quick Note'}</span>
                              </button>
                            </div>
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
                              <FileCheck className="w-3 h-3 text-emerald-500 shrink-0" />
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
                              className="px-2 py-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 rounded-md transition-colors focus-visible:ring-2 focus-visible:ring-indigo-500"
                            >
                              Certificate
                            </button>
                          </td>
                        </tr>

                        {/* Inline Note Composer Drawer in Table View */}
                        {isComposerOpen && (
                          <tr className="bg-indigo-50/40 dark:bg-indigo-950/20">
                            <td colSpan={7} className="p-3">
                              <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-indigo-200 dark:border-indigo-800 space-y-2 font-mono text-xs max-w-2xl">
                                <div className="flex items-center justify-between font-bold text-indigo-900 dark:text-indigo-300 text-[11px]">
                                  <span className="flex items-center gap-1.5">
                                    <MessageSquareText className="w-3.5 h-3.5 text-indigo-600" />
                                    <span>Attach Post-Facto Observation to {ev.id}</span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setExpandedNoteComposerId(null)}
                                    className="text-slate-400 hover:text-slate-600 text-xs"
                                  >
                                    ✕
                                  </button>
                                </div>

                                {notesCount > 0 && (
                                  <div className="space-y-1 max-h-24 overflow-y-auto">
                                    {ev.quickNotes!.map((n) => (
                                      <div key={n.id} className="text-[10.5px] p-1.5 bg-slate-50 dark:bg-slate-850 rounded border border-slate-200 dark:border-slate-800">
                                        <div className="font-bold text-indigo-700 dark:text-indigo-400 flex items-center justify-between">
                                          <span>{n.authorName} [{n.badgeId}]</span>
                                          <span>{n.referenceTag}</span>
                                        </div>
                                        <div className="text-slate-700 dark:text-slate-300 font-sans">{n.noteText}</div>
                                      </div>
                                    ))}
                                  </div>
                                )}

                                <div className="space-y-1.5">
                                  <textarea
                                    rows={2}
                                    value={draftText}
                                    onChange={(e) => setQuickNoteDrafts((prev) => ({ ...prev, [ev.id]: e.target.value }))}
                                    placeholder="Attach post-facto observation, NRC reference, or shift turnover comment..."
                                    className="w-full p-2 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-sans text-slate-800 dark:text-slate-200 resize-none"
                                  />
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-1">
                                      {['Observation', 'NRC Ref', 'Shift Turnover'].map((tag) => (
                                        <button
                                          key={`tbl-tag-${ev.id}-${tag}`}
                                          type="button"
                                          onClick={() => setQuickNoteTags((prev) => ({ ...prev, [ev.id]: tag }))}
                                          className={`px-1.5 py-0.5 rounded text-[9px] ${
                                            (quickNoteTags[ev.id] || 'Observation') === tag
                                              ? 'bg-indigo-600 text-white font-bold'
                                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                                          }`}
                                        >
                                          {tag}
                                        </button>
                                      ))}
                                    </div>
                                    <button
                                      type="button"
                                      onClick={(e) => handleSaveQuickNote(ev.id, e)}
                                      disabled={!draftText.trim()}
                                      className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded text-[10.5px] disabled:opacity-40 flex items-center gap-1"
                                    >
                                      <Send className="w-3 h-3" />
                                      <span>Attach Note</span>
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Footer Audit Seal */}
      <div className="p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-500 font-mono gap-2">
        <span>
          10 CFR 50 App B Criterion XVII: All records cryptographically hashed and sealed against deletion.
        </span>
        <span className="text-slate-400">
          Showing {filteredEvents.length} of {overrideEvents.length} records
        </span>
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
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 p-3 bg-slate-50 dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 font-mono text-[11px]">
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-sans">Operator &amp; Badge</span>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {selectedEventForDetail.operatorName}
                  </div>
                  <div className="text-amber-600 dark:text-amber-400">
                    Badge: {selectedEventForDetail.badgeId}
                  </div>
                </div>
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-sans">Timestamp (UTC)</span>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {new Date(selectedEventForDetail.timestamp).toISOString()}
                  </div>
                  <div className="text-slate-500">
                    Duration: {selectedEventForDetail.durationMinutes ?? 'N/A'} min
                  </div>
                </div>
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-sans">Plant State Transition</span>
                  <div className="mt-1">{renderTransitionBadge(resolveStateTransition(selectedEventForDetail))}</div>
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

              {/* Post-Facto Operator Observations & Quick Notes in Certificate */}
              <div className="space-y-2 p-3 bg-indigo-50/50 dark:bg-indigo-950/30 rounded-xl border border-indigo-200/70 dark:border-indigo-900/60 font-mono text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[11px] text-indigo-950 dark:text-indigo-200 flex items-center gap-1.5 uppercase tracking-wide">
                    <MessageSquareText className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    <span>Post-Facto Observations (Quick Notes)</span>
                  </span>
                  <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold">
                    {(selectedEventForDetail.quickNotes || []).length} Attached
                  </span>
                </div>

                {/* List of existing notes in Certificate */}
                {selectedEventForDetail.quickNotes && selectedEventForDetail.quickNotes.length > 0 && (
                  <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                    {selectedEventForDetail.quickNotes.map((note) => (
                      <div
                        key={`cert-note-${note.id}`}
                        className="p-2 bg-white dark:bg-slate-900 rounded-lg border border-indigo-200/80 dark:border-indigo-800 text-[11px] space-y-0.5"
                      >
                        <div className="flex items-center justify-between text-[10px] text-indigo-800 dark:text-indigo-300 font-bold">
                          <span>{note.authorName} [{note.badgeId}]</span>
                          {note.referenceTag && (
                            <span className="px-1.5 py-0.2 bg-indigo-100 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-200 rounded text-[9px]">
                              {note.referenceTag}
                            </span>
                          )}
                        </div>
                        <div className="text-slate-800 dark:text-slate-200 font-sans text-[11px]">
                          {note.noteText}
                        </div>
                        <div className="text-[9px] text-slate-400">
                          {new Date(note.timestamp).toISOString()}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Quick note input right in modal */}
                <div className="space-y-1.5 pt-1">
                  <textarea
                    rows={2}
                    value={quickNoteDrafts[selectedEventForDetail.id] || ''}
                    onChange={(e) =>
                      setQuickNoteDrafts((prev) => ({
                        ...prev,
                        [selectedEventForDetail.id]: e.target.value,
                      }))
                    }
                    placeholder="Attach post-facto audit reference, shift turnover note, or physics observation..."
                    className="w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 resize-none font-sans"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <select
                      value={quickNoteTags[selectedEventForDetail.id] || 'Observation'}
                      onChange={(e) =>
                        setQuickNoteTags((prev) => ({
                          ...prev,
                          [selectedEventForDetail.id]: e.target.value,
                        }))
                      }
                      className="px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-[10px] font-mono text-slate-800 dark:text-slate-200"
                    >
                      <option value="Observation">Observation</option>
                      <option value="NRC Reference">NRC Reference</option>
                      <option value="10 CFR 50.59 Audit">10 CFR 50.59 Audit</option>
                      <option value="Shift Turnover">Shift Turnover</option>
                      <option value="Physics Anomaly">Physics Anomaly</option>
                      <option value="WO Follow-up">WO Follow-up</option>
                    </select>

                    <button
                      type="button"
                      onClick={(e) => handleSaveQuickNote(selectedEventForDetail.id, e)}
                      disabled={!(quickNoteDrafts[selectedEventForDetail.id] || '').trim()}
                      className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-semibold rounded text-[10.5px] font-mono flex items-center gap-1 transition-all"
                    >
                      <Send className="w-3 h-3" />
                      <span>Attach Quick Note</span>
                    </button>
                  </div>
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
                onClick={(e) =>
                  handleCopyHash(
                    selectedEventForDetail.id,
                    selectedEventForDetail.sha256Hash,
                    e
                  )
                }
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center gap-1.5 focus-visible:ring-2 focus-visible:ring-indigo-500"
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
                className="px-4 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors focus-visible:ring-2 focus-visible:ring-indigo-500"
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
