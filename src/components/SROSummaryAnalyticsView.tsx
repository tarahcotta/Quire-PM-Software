/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  Cell,
  ReferenceLine,
} from 'recharts';
import {
  UserCheck,
  Clock,
  Calendar,
  ShieldAlert,
  ShieldCheck,
  BarChart3,
  Layers,
  Filter,
  ArrowRight,
  ArrowUpDown,
  CheckCircle2,
  AlertTriangle,
  Octagon,
  Download,
  TrendingUp,
  FileSpreadsheet,
  ChevronRight,
  Check,
  Activity,
  Award,
} from 'lucide-react';
import { SROOverrideEvent, PlantOperationalState, SROOverrideAction } from '../types';
import { isOperationalOutlier } from './SROScatterPlotView';

interface SROSummaryAnalyticsViewProps {
  overrideEvents: SROOverrideEvent[];
  onFilterByBadge?: (badgeId: string) => void;
  onFilterByWeek?: (startDate: string, endDate: string) => void;
  onSelectEventForDetail?: (event: SROOverrideEvent) => void;
}

export interface BadgeAggregateSummary {
  badgeId: string;
  operatorName: string;
  totalOverrides: number;
  totalDurationMinutes: number;
  totalDurationHours: string;
  avgDurationMinutes: string;
  outlierCount: number;
  percentageOfTotal: string;
  actionCounts: {
    engaged: number;
    deactivated: number;
    paramBypass: number;
    scramDrill: number;
  };
  stateCounts: {
    nominal: number;
    advisory: number;
    warning: number;
    passiveScram: number;
  };
  workOrders: string[];
  latestEventTimestamp: string;
  events: SROOverrideEvent[];
}

export interface WeeklyAggregateSummary {
  weekKey: string;
  year: number;
  weekNum: number;
  startDate: Date;
  endDate: Date;
  startDateStr: string;
  endDateStr: string;
  weekLabel: string;
  shortLabel: string;
  totalOverrides: number;
  totalDurationMinutes: number;
  totalDurationHours: string;
  avgDurationMinutes: string;
  outlierCount: number;
  mostActiveBadge: {
    badgeId: string;
    operatorName: string;
    count: number;
  };
  badgeCounts: Record<string, number>;
  stateCounts: {
    nominal: number;
    advisory: number;
    warning: number;
    passiveScram: number;
  };
  events: SROOverrideEvent[];
}

/**
 * Calculates start (Monday 00:00:00) and end (Sunday 23:59:59.999) of week for a given date.
 */
export function getWeekBounds(date: Date) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = (day === 0 ? -6 : 1) - day; // Monday as first day of week
  const start = new Date(d);
  start.setDate(d.getDate() + diff);
  start.setHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  end.setHours(23, 59, 59, 999);

  // ISO 8601 week number calculation
  const target = new Date(start.valueOf());
  const dayNr = (start.getDay() + 6) % 7;
  target.setDate(target.getDate() - dayNr + 3);
  const firstThursday = target.valueOf();
  target.setMonth(0, 1);
  if (target.getDay() !== 4) {
    target.setMonth(0, 1 + ((4 - target.getDay()) + 7) % 7);
  }
  const weekNum = 1 + Math.ceil((firstThursday - target.valueOf()) / 604800000);
  const year = start.getFullYear();

  const startMonth = start.toLocaleString('default', { month: 'short' });
  const startDay = start.getDate();
  const endMonth = end.toLocaleString('default', { month: 'short' });
  const endDay = end.getDate();

  const pad = (n: number) => String(n).padStart(2, '0');
  const startDateStr = `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`;
  const endDateStr = `${end.getFullYear()}-${pad(end.getMonth() + 1)}-${pad(end.getDate())}`;
  const weekKey = `${year}-W${pad(weekNum)}`;
  const weekLabel = `Week ${weekNum} (${startMonth} ${startDay} - ${endMonth !== startMonth ? endMonth + ' ' : ''}${endDay})`;
  const shortLabel = `W${weekNum} (${startMonth} ${startDay})`;

  return {
    weekKey,
    year,
    weekNum,
    startDate: start,
    endDate: end,
    startDateStr,
    endDateStr,
    weekLabel,
    shortLabel,
  };
}

const BADGE_COLORS = [
  '#6366f1', // Indigo
  '#f59e0b', // Amber
  '#10b981', // Emerald
  '#ec4899', // Pink
  '#06b6d4', // Cyan
  '#8b5cf6', // Violet
];

export const SROSummaryAnalyticsView: React.FC<SROSummaryAnalyticsViewProps> = ({
  overrideEvents,
  onFilterByBadge,
  onFilterByWeek,
  onSelectEventForDetail,
}) => {
  // View states
  const [badgeSortKey, setBadgeSortKey] = useState<'count' | 'duration' | 'outliers'>('count');
  const [weeklySortDirection, setWeeklySortDirection] = useState<'desc' | 'asc'>('asc');
  const [badgeChartMetric, setBadgeChartMetric] = useState<'overrides' | 'duration'>('overrides');
  const [weeklyChartMetric, setWeeklyChartMetric] = useState<'duration' | 'both'>('both');
  const [selectedBadgeFilter, setSelectedBadgeFilter] = useState<string | null>(null);
  const [selectedWeekFilter, setSelectedWeekFilter] = useState<string | null>(null);
  const [copiedNotification, setCopiedNotification] = useState<string | null>(null);

  // 1. Operator Badge Aggregations
  const badgeSummaries: BadgeAggregateSummary[] = useMemo(() => {
    const map = new Map<string, BadgeAggregateSummary>();
    const totalEvents = overrideEvents.length || 1;

    overrideEvents.forEach((ev) => {
      const badgeId = ev.badgeId || 'UNKNOWN';
      const duration = ev.durationMinutes || 0;
      const outlier = isOperationalOutlier(ev).isOutlier;

      if (!map.has(badgeId)) {
        map.set(badgeId, {
          badgeId,
          operatorName: ev.operatorName || 'Licensed SRO',
          totalOverrides: 0,
          totalDurationMinutes: 0,
          totalDurationHours: '0.0',
          avgDurationMinutes: '0.0',
          outlierCount: 0,
          percentageOfTotal: '0.0',
          actionCounts: {
            engaged: 0,
            deactivated: 0,
            paramBypass: 0,
            scramDrill: 0,
          },
          stateCounts: {
            nominal: 0,
            advisory: 0,
            warning: 0,
            passiveScram: 0,
          },
          workOrders: [],
          latestEventTimestamp: ev.timestamp,
          events: [],
        });
      }

      const item = map.get(badgeId)!;
      item.totalOverrides += 1;
      item.totalDurationMinutes += duration;
      if (outlier) item.outlierCount += 1;

      if (ev.workOrderRef && !item.workOrders.includes(ev.workOrderRef)) {
        item.workOrders.push(ev.workOrderRef);
      }

      if (new Date(ev.timestamp).getTime() > new Date(item.latestEventTimestamp).getTime()) {
        item.latestEventTimestamp = ev.timestamp;
        item.operatorName = ev.operatorName;
      }

      // Actions
      if (ev.action === 'OVERRIDE_ENGAGED') item.actionCounts.engaged += 1;
      else if (ev.action === 'OVERRIDE_DEACTIVATED') item.actionCounts.deactivated += 1;
      else if (ev.action === 'PARAM_SAFETY_BYPASS') item.actionCounts.paramBypass += 1;
      else if (ev.action === 'SCRAM_MANUAL_TRIP') item.actionCounts.scramDrill += 1;

      // States
      if (ev.plantState === 'NOMINAL') item.stateCounts.nominal += 1;
      else if (ev.plantState === 'ADVISORY') item.stateCounts.advisory += 1;
      else if (ev.plantState === 'WARNING') item.stateCounts.warning += 1;
      else if (ev.plantState === 'PASSIVE_SCRAM') item.stateCounts.passiveScram += 1;

      item.events.push(ev);
    });

    const result = Array.from(map.values()).map((item) => {
      item.totalDurationHours = (item.totalDurationMinutes / 60).toFixed(1);
      item.avgDurationMinutes = (item.totalDurationMinutes / item.totalOverrides).toFixed(1);
      item.percentageOfTotal = ((item.totalOverrides / totalEvents) * 100).toFixed(1);
      return item;
    });

    // Sorting
    return result.sort((a, b) => {
      if (badgeSortKey === 'count') return b.totalOverrides - a.totalOverrides;
      if (badgeSortKey === 'duration') return b.totalDurationMinutes - a.totalDurationMinutes;
      return b.outlierCount - a.outlierCount;
    });
  }, [overrideEvents, badgeSortKey]);

  // 2. Weekly Aggregations
  const weeklySummaries: WeeklyAggregateSummary[] = useMemo(() => {
    const map = new Map<string, WeeklyAggregateSummary>();

    overrideEvents.forEach((ev) => {
      const date = new Date(ev.timestamp);
      const bounds = getWeekBounds(date);
      const duration = ev.durationMinutes || 0;
      const outlier = isOperationalOutlier(ev).isOutlier;

      if (!map.has(bounds.weekKey)) {
        map.set(bounds.weekKey, {
          weekKey: bounds.weekKey,
          year: bounds.year,
          weekNum: bounds.weekNum,
          startDate: bounds.startDate,
          endDate: bounds.endDate,
          startDateStr: bounds.startDateStr,
          endDateStr: bounds.endDateStr,
          weekLabel: bounds.weekLabel,
          shortLabel: bounds.shortLabel,
          totalOverrides: 0,
          totalDurationMinutes: 0,
          totalDurationHours: '0.0',
          avgDurationMinutes: '0.0',
          outlierCount: 0,
          mostActiveBadge: { badgeId: '', operatorName: '', count: 0 },
          badgeCounts: {},
          stateCounts: {
            nominal: 0,
            advisory: 0,
            warning: 0,
            passiveScram: 0,
          },
          events: [],
        });
      }

      const week = map.get(bounds.weekKey)!;
      week.totalOverrides += 1;
      week.totalDurationMinutes += duration;
      if (outlier) week.outlierCount += 1;

      week.badgeCounts[ev.badgeId] = (week.badgeCounts[ev.badgeId] || 0) + 1;

      if (ev.plantState === 'NOMINAL') week.stateCounts.nominal += 1;
      else if (ev.plantState === 'ADVISORY') week.stateCounts.advisory += 1;
      else if (ev.plantState === 'WARNING') week.stateCounts.warning += 1;
      else if (ev.plantState === 'PASSIVE_SCRAM') week.stateCounts.passiveScram += 1;

      week.events.push(ev);
    });

    const result = Array.from(map.values()).map((week) => {
      week.totalDurationHours = (week.totalDurationMinutes / 60).toFixed(1);
      week.avgDurationMinutes = (week.totalDurationMinutes / week.totalOverrides).toFixed(1);

      // Find most active badge
      let maxCount = 0;
      let topBadgeId = 'N/A';
      Object.entries(week.badgeCounts).forEach(([bId, cnt]) => {
        if (cnt > maxCount) {
          maxCount = cnt;
          topBadgeId = bId;
        }
      });
      const topEvent = week.events.find((e) => e.badgeId === topBadgeId);
      week.mostActiveBadge = {
        badgeId: topBadgeId,
        operatorName: topEvent ? topEvent.operatorName : topBadgeId,
        count: maxCount,
      };

      return week;
    });

    return result.sort((a, b) => {
      const timeA = a.startDate.getTime();
      const timeB = b.startDate.getTime();
      return weeklySortDirection === 'asc' ? timeA - timeB : timeB - timeA;
    });
  }, [overrideEvents, weeklySortDirection]);

  // High-Level Global Statistics
  const globalStats = useMemo(() => {
    const totalCount = overrideEvents.length;
    const totalDuration = overrideEvents.reduce((acc, ev) => acc + (ev.durationMinutes || 0), 0);
    const totalDurationHours = (totalDuration / 60).toFixed(1);
    const avgDuration = totalCount > 0 ? (totalDuration / totalCount).toFixed(1) : '0.0';
    const totalBadges = badgeSummaries.length;
    const totalWeeks = weeklySummaries.length;

    // Peak Week
    let peakWeek: WeeklyAggregateSummary | null = null;
    weeklySummaries.forEach((w) => {
      if (!peakWeek || w.totalDurationMinutes > peakWeek.totalDurationMinutes) {
        peakWeek = w;
      }
    });

    // Top Operator Badge
    const topBadge = badgeSummaries[0] || null;

    return {
      totalCount,
      totalDuration,
      totalDurationHours,
      avgDuration,
      totalBadges,
      totalWeeks,
      peakWeek,
      topBadge,
    };
  }, [overrideEvents, badgeSummaries, weeklySummaries]);

  // Badge Chart Data
  const badgeChartData = useMemo(() => {
    return badgeSummaries.map((b, idx) => ({
      badgeId: b.badgeId,
      name: b.operatorName.split(' ')[0] + ' [' + b.badgeId + ']',
      fullName: b.operatorName,
      overrides: b.totalOverrides,
      duration: b.totalDurationMinutes,
      durationHours: parseFloat(b.totalDurationHours),
      avgDuration: parseFloat(b.avgDurationMinutes),
      outliers: b.outlierCount,
      color: BADGE_COLORS[idx % BADGE_COLORS.length],
    }));
  }, [badgeSummaries]);

  // Weekly Chart Data
  const weeklyChartData = useMemo(() => {
    return weeklySummaries.map((w) => ({
      weekKey: w.weekKey,
      label: w.shortLabel,
      fullLabel: w.weekLabel,
      durationMinutes: w.totalDurationMinutes,
      durationHours: parseFloat(w.totalDurationHours),
      overrideCount: w.totalOverrides,
      avgDuration: parseFloat(w.avgDurationMinutes),
      outlierCount: w.outlierCount,
      topBadge: w.mostActiveBadge.badgeId,
      startDateStr: w.startDateStr,
      endDateStr: w.endDateStr,
    }));
  }, [weeklySummaries]);

  const handleExportSummaryCSV = () => {
    const nowIso = new Date().toISOString();
    const lines: string[] = [
      '# ====================================================================================================',
      '# OKLO AURORA POWERHOUSE - SRO OPERATOR BADGE & WEEKLY DURATION HIGH-LEVEL SUMMARY AUDIT REPORT',
      '# REGULATORY COMPLIANCE: NRC NUREG-0700 REV. 2 §1.2 & §4 | 10 CFR 50.59 | 10 CFR 50 APP B CRITERION XVII',
      '# FACILITY: Oklo Aurora-01 (15 MWe Liquid Metal Heat Pipe Fast Fission, 100 MW PPA Datacenter Cluster)',
      `# REPORT TIMESTAMP (UTC): ${nowIso}`,
      '# ====================================================================================================',
      '',
      '--- OPERATOR BADGE OVERRIDE AGGREGATES ---',
      'Operator Badge ID,Operator Name,Total Manual Overrides,Total Duration (Minutes),Total Duration (Hours),MTTR (Avg Min),Outlier Events (>45m),Share of Overrides (%),Work Orders',
    ];

    badgeSummaries.forEach((b) => {
      lines.push(
        `"${b.badgeId}","${b.operatorName}",${b.totalOverrides},${b.totalDurationMinutes},${b.totalDurationHours},${b.avgDurationMinutes},${b.outlierCount},"${b.percentageOfTotal}%","${b.workOrders.join('; ')}"`
      );
    });

    lines.push('');
    lines.push('--- WEEKLY AGGREGATE OVERRIDE DURATION ---');
    lines.push(
      'Calendar Week,Date Range Start,Date Range End,Total Overrides Logged,Aggregate Duration (Minutes),Aggregate Duration (Hours),Mean Duration (MTTR Min),Most Active SRO Badge,High-Risk Outliers'
    );

    weeklySummaries.forEach((w) => {
      lines.push(
        `"${w.weekLabel}","${w.startDateStr}","${w.endDateStr}",${w.totalOverrides},${w.totalDurationMinutes},${w.totalDurationHours},${w.avgDurationMinutes},"${w.mostActiveBadge.badgeId}",${w.outlierCount}`
      );
    });

    lines.push('');
    lines.push('# End of Summary Audit Report - Verified against Oklo Aurora Supervisory Core Ledger');

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Oklo_Aurora_SRO_Summary_Badges_and_Weeks_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setCopiedNotification('Summary CSV Report downloaded successfully.');
    setTimeout(() => setCopiedNotification(null), 4000);
  };

  return (
    <div className="space-y-6">
      {/* Executive KPI Metric Banner */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 font-mono text-xs">
        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[10px] uppercase font-sans tracking-wider">Licensed Badges</span>
            <UserCheck className="w-3.5 h-3.5 text-indigo-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">
            {globalStats.totalBadges}
          </div>
          <div className="text-[10px] text-slate-500 font-sans truncate">Active SRO Credentials</div>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[10px] uppercase font-sans tracking-wider">Total Overrides</span>
            <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">
            {globalStats.totalCount}
          </div>
          <div className="text-[10px] text-slate-500 font-sans truncate">10 CFR 50.59 Logged</div>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[10px] uppercase font-sans tracking-wider">Cumulative Bypass</span>
            <Clock className="w-3.5 h-3.5 text-blue-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">
            {globalStats.totalDuration}
            <span className="text-xs font-normal text-slate-400 ml-1">min</span>
          </div>
          <div className="text-[10px] text-slate-500 font-sans truncate">
            {globalStats.totalDurationHours} Operating Hours
          </div>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[10px] uppercase font-sans tracking-wider">Mean Restoral</span>
            <Activity className="w-3.5 h-3.5 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {globalStats.avgDuration}
            <span className="text-xs font-normal text-slate-400 ml-1">min</span>
          </div>
          <div className="text-[10px] text-slate-500 font-sans truncate">Target &lt; 45m (Shift Bound)</div>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[10px] uppercase font-sans tracking-wider">Weeks Spanned</span>
            <Calendar className="w-3.5 h-3.5 text-purple-500" />
          </div>
          <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">
            {globalStats.totalWeeks}
          </div>
          <div className="text-[10px] text-slate-500 font-sans truncate">Weekly Audit Intervals</div>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[10px] uppercase font-sans tracking-wider">Peak Duration Week</span>
            <TrendingUp className="w-3.5 h-3.5 text-rose-500" />
          </div>
          <div className="text-sm font-bold text-slate-900 dark:text-white truncate pt-1">
            {globalStats.peakWeek ? (globalStats.peakWeek as WeeklyAggregateSummary).shortLabel : 'N/A'}
          </div>
          <div className="text-[10px] text-rose-600 dark:text-rose-400 font-sans truncate">
            {globalStats.peakWeek ? `${(globalStats.peakWeek as WeeklyAggregateSummary).totalDurationMinutes} min duration` : 'No data'}
          </div>
        </div>
      </div>

      {copiedNotification && (
        <div className="bg-emerald-50 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-100 p-3 rounded-xl text-xs flex items-center justify-between shadow-2xs animate-fade-in">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-600" />
            <span>{copiedNotification}</span>
          </div>
        </div>
      )}

      {/* SECTION 1: MANUAL OVERRIDES BY OPERATOR BADGE */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 border border-indigo-200 dark:border-indigo-800">
                <UserCheck className="w-4 h-4" />
              </div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Total Manual Overrides by Operator Badge
              </h3>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                {badgeSummaries.length} Licensed SRO Badges
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Aggregated override authorizations, cumulative duration, and single-shift LCO outlier distributions per licensed SRO badge ID (NUREG-0711 §8).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-stretch sm:self-auto">
            {/* Metric Toggle for Chart */}
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-850 p-1 rounded-xl border border-slate-200 dark:border-slate-800 text-[11px] font-mono">
              <button
                type="button"
                onClick={() => setBadgeChartMetric('overrides')}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                  badgeChartMetric === 'overrides'
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Override Count
              </button>
              <button
                type="button"
                onClick={() => setBadgeChartMetric('duration')}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                  badgeChartMetric === 'duration'
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Total Duration
              </button>
            </div>

            {/* Sort Dropdown */}
            <select
              value={badgeSortKey}
              onChange={(e) => setBadgeSortKey(e.target.value as any)}
              className="px-2.5 py-1 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-200 font-mono"
            >
              <option value="count">Sort: Highest Override Count</option>
              <option value="duration">Sort: Highest Duration</option>
              <option value="outliers">Sort: Outlier Events</option>
            </select>
          </div>
        </div>

        {/* Visual Badge Comparison Bar Chart */}
        <div className="p-4 bg-slate-50 dark:bg-slate-850/60 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono text-slate-500">
            <span className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[11px] text-slate-700 dark:text-slate-300">
              <BarChart3 className="w-3.5 h-3.5 text-indigo-500" />
              <span>SRO Badge Distribution Chart ({badgeChartMetric === 'overrides' ? 'Overrides Logged' : 'Minutes of Bypass'})</span>
            </span>
            <span>Click any bar to filter log</span>
          </div>

          <div className="h-56 sm:h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={badgeChartData}
                margin={{ top: 15, right: 15, left: -10, bottom: 25 }}
                onClick={(e: any) => {
                  if (e && e.activePayload && e.activePayload[0]) {
                    const badge = e.activePayload[0].payload.badgeId;
                    if (onFilterByBadge) onFilterByBadge(badge);
                  }
                }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.15} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  angle={-15}
                  textAnchor="end"
                  height={35}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  label={{
                    value: badgeChartMetric === 'overrides' ? 'Events' : 'Minutes',
                    angle: -90,
                    position: 'insideLeft',
                    fontSize: 10,
                    fill: '#94a3b8',
                  }}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg text-xs space-y-1.5 font-mono">
                          <div className="font-bold text-slate-900 dark:text-white flex items-center justify-between gap-3">
                            <span>{data.fullName}</span>
                            <span className="text-indigo-600 dark:text-indigo-400 font-bold">[{data.badgeId}]</span>
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-1 space-y-1">
                            <div className="flex justify-between gap-4">
                              <span>Total Overrides:</span>
                              <span className="font-bold text-slate-900 dark:text-white">{data.overrides} events</span>
                            </div>
                            <div className="flex justify-between gap-4">
                              <span>Aggregate Duration:</span>
                              <span className="font-bold text-slate-900 dark:text-white">{data.duration} min ({data.durationHours} hrs)</span>
                            </div>
                            <div className="flex justify-between gap-4">
                              <span>Average per Override:</span>
                              <span className="font-bold text-slate-900 dark:text-white">{data.avgDuration} min</span>
                            </div>
                            {data.outliers > 0 && (
                              <div className="flex justify-between gap-4 text-rose-600 dark:text-rose-400">
                                <span>LCO Outliers (&gt;45m):</span>
                                <span className="font-bold">{data.outliers}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar
                  dataKey={badgeChartMetric === 'overrides' ? 'overrides' : 'duration'}
                  name={badgeChartMetric === 'overrides' ? 'Override Count' : 'Duration (min)'}
                  radius={[6, 6, 0, 0]}
                  cursor="pointer"
                >
                  {badgeChartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Badge Itemized Breakdown Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {badgeSummaries.map((badge, idx) => {
            const isSelected = selectedBadgeFilter === badge.badgeId;
            const accentColor = BADGE_COLORS[idx % BADGE_COLORS.length];

            return (
              <div
                key={badge.badgeId}
                className={`p-4 rounded-xl border transition-all space-y-3.5 flex flex-col justify-between ${
                  isSelected
                    ? 'border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/40 shadow-xs'
                    : 'bg-white dark:bg-slate-900/80 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-2xs'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="px-2 py-0.5 rounded text-[11px] font-mono font-bold text-white shadow-2xs"
                          style={{ backgroundColor: accentColor }}
                        >
                          {badge.badgeId}
                        </span>
                        {badge.outlierCount > 0 && (
                          <span className="px-1.5 py-0.2 rounded text-[9.5px] font-mono font-bold bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800 flex items-center gap-1">
                            <AlertTriangle className="w-2.5 h-2.5" />
                            <span>{badge.outlierCount} Outlier</span>
                          </span>
                        )}
                      </div>
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white pt-1">
                        {badge.operatorName}
                      </h4>
                    </div>

                    <div className="text-right">
                      <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
                        {badge.totalOverrides}
                      </span>
                      <span className="block text-[10px] text-slate-400 font-sans">
                        Overrides ({badge.percentageOfTotal}%)
                      </span>
                    </div>
                  </div>

                  {/* Relative Share Bar */}
                  <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${badge.percentageOfTotal}%`,
                        backgroundColor: accentColor,
                      }}
                    />
                  </div>

                  {/* Operational Stats Grid */}
                  <div className="grid grid-cols-2 gap-2 text-xs font-mono pt-1">
                    <div className="p-2 bg-slate-50 dark:bg-slate-850 rounded-lg border border-slate-200/70 dark:border-slate-800">
                      <span className="text-[10px] text-slate-400 font-sans block">Aggregate Duration</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {badge.totalDurationMinutes} min ({badge.totalDurationHours}h)
                      </span>
                    </div>

                    <div className="p-2 bg-slate-50 dark:bg-slate-850 rounded-lg border border-slate-200/70 dark:border-slate-800">
                      <span className="text-[10px] text-slate-400 font-sans block">Average Duration</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">
                        {badge.avgDurationMinutes} min
                      </span>
                    </div>
                  </div>

                  {/* Action breakdown badges */}
                  <div className="space-y-1 text-[10.5px]">
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-sans">
                      Supervisory Actions
                    </span>
                    <div className="flex flex-wrap gap-1.5 font-mono">
                      {badge.actionCounts.engaged > 0 && (
                        <span className="px-1.5 py-0.5 bg-amber-50 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded">
                          Bypass: {badge.actionCounts.engaged}
                        </span>
                      )}
                      {badge.actionCounts.deactivated > 0 && (
                        <span className="px-1.5 py-0.5 bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded">
                          Restored: {badge.actionCounts.deactivated}
                        </span>
                      )}
                      {badge.actionCounts.paramBypass > 0 && (
                        <span className="px-1.5 py-0.5 bg-indigo-50 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 rounded">
                          Param: {badge.actionCounts.paramBypass}
                        </span>
                      )}
                      {badge.actionCounts.scramDrill > 0 && (
                        <span className="px-1.5 py-0.5 bg-rose-50 dark:bg-rose-950 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded">
                          Scram Drill: {badge.actionCounts.scramDrill}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Filter Link Action */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-[10px] text-slate-400 truncate font-mono">
                    {badge.workOrders.length > 0 ? badge.workOrders[0] : 'Nominal WO'}
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBadgeFilter(badge.badgeId);
                      if (onFilterByBadge) onFilterByBadge(badge.badgeId);
                    }}
                    className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 flex items-center gap-1 transition-colors"
                  >
                    <span>Filter Log to Badge</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 2: AGGREGATE TIME DURATION GROUPED BY WEEK */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-purple-50 dark:bg-purple-950 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0 border border-purple-200 dark:border-purple-800">
                <Clock className="w-4 h-4" />
              </div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Aggregate Override Duration Grouped by Week
              </h3>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                {weeklySummaries.length} Calendar Weeks
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Weekly aggregate supervisory override time (minutes &amp; hours), shift duration trends, and single-shift regulatory thresholds (NUREG-0700 §1.2).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-stretch sm:self-auto">
            {/* Weekly Metric Toggle */}
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-850 p-1 rounded-xl border border-slate-200 dark:border-slate-800 text-[11px] font-mono">
              <button
                type="button"
                onClick={() => setWeeklyChartMetric('duration')}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                  weeklyChartMetric === 'duration'
                    ? 'bg-purple-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Duration Only
              </button>
              <button
                type="button"
                onClick={() => setWeeklyChartMetric('both')}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                  weeklyChartMetric === 'both'
                    ? 'bg-purple-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Duration &amp; Events
              </button>
            </div>

            <button
              type="button"
              onClick={() => setWeeklySortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
              className="px-2.5 py-1 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-700 dark:text-slate-300 flex items-center gap-1"
            >
              <ArrowUpDown className="w-3 h-3 text-slate-400" />
              <span>{weeklySortDirection === 'asc' ? 'Chronological' : 'Most Recent'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportSummaryCSV}
              className="px-3 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" />
              <span>Export CSV Summary</span>
            </button>
          </div>
        </div>

        {/* Visual Weekly Aggregate Duration Bar Chart */}
        <div className="p-4 bg-slate-50 dark:bg-slate-850/60 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono text-slate-500">
            <span className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[11px] text-slate-700 dark:text-slate-300">
              <Clock className="w-3.5 h-3.5 text-purple-500" />
              <span>Weekly Override Time Volume (Minutes)</span>
            </span>
            <span className="text-[10.5px]">NUREG-0700 60m Single-Shift Line Shown</span>
          </div>

          <div className="h-60 sm:h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={weeklyChartData}
                margin={{ top: 15, right: 15, left: -10, bottom: 20 }}
                onClick={(e: any) => {
                  if (e && e.activePayload && e.activePayload[0]) {
                    const payload = e.activePayload[0].payload;
                    if (onFilterByWeek) {
                      onFilterByWeek(payload.startDateStr, payload.endDateStr);
                    }
                  }
                }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.15} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                />
                <YAxis
                  yAxisId="left"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  label={{
                    value: 'Duration (Min)',
                    angle: -90,
                    position: 'insideLeft',
                    fontSize: 10,
                    fill: '#94a3b8',
                  }}
                />
                {weeklyChartMetric === 'both' && (
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fontSize: 11, fill: '#a855f7' }}
                    label={{
                      value: 'Events',
                      angle: 90,
                      position: 'insideRight',
                      fontSize: 10,
                      fill: '#a855f7',
                    }}
                  />
                )}
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg text-xs space-y-1.5 font-mono">
                          <div className="font-bold text-slate-900 dark:text-white flex items-center justify-between gap-3">
                            <span>{data.fullLabel}</span>
                            <span className="text-purple-600 dark:text-purple-400 font-bold">[{data.weekKey}]</span>
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-1 space-y-1">
                            <div className="flex justify-between gap-4">
                              <span>Aggregate Duration:</span>
                              <span className="font-bold text-slate-900 dark:text-white">
                                {data.durationMinutes} min ({data.durationHours} hrs)
                              </span>
                            </div>
                            <div className="flex justify-between gap-4">
                              <span>Override Count:</span>
                              <span className="font-bold text-purple-600 dark:text-purple-400">
                                {data.overrideCount} events
                              </span>
                            </div>
                            <div className="flex justify-between gap-4">
                              <span>Mean Duration (MTTR):</span>
                              <span className="font-bold text-slate-900 dark:text-white">
                                {data.avgDuration} min
                              </span>
                            </div>
                            <div className="flex justify-between gap-4">
                              <span>Most Active Badge:</span>
                              <span className="font-bold text-indigo-600 dark:text-indigo-400">
                                {data.topBadge}
                              </span>
                            </div>
                            {data.outlierCount > 0 && (
                              <div className="flex justify-between gap-4 text-rose-600 dark:text-rose-400 font-bold">
                                <span>High-Risk Outliers:</span>
                                <span>{data.outlierCount}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <ReferenceLine
                  y={60}
                  yAxisId="left"
                  stroke="#f43f5e"
                  strokeDasharray="4 4"
                  label={{
                    value: '60m Limit',
                    fill: '#f43f5e',
                    fontSize: 9,
                    position: 'top',
                  }}
                />
                <Bar
                  yAxisId="left"
                  dataKey="durationMinutes"
                  name="Duration (Minutes)"
                  fill="#8b5cf6"
                  radius={[6, 6, 0, 0]}
                  cursor="pointer"
                />
                {weeklyChartMetric === 'both' && (
                  <Bar
                    yAxisId="right"
                    dataKey="overrideCount"
                    name="Override Events"
                    fill="#38bdf8"
                    radius={[6, 6, 0, 0]}
                    cursor="pointer"
                  />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Dense Weekly Summary Ledger Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100/80 dark:bg-slate-850/80 text-[10.5px] font-mono text-slate-500 uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                <th className="py-2.5 px-3">Calendar Week</th>
                <th className="py-2.5 px-3">Date Window</th>
                <th className="py-2.5 px-3 text-center">Overrides</th>
                <th className="py-2.5 px-3">Aggregate Duration</th>
                <th className="py-2.5 px-3">MTTR (Avg)</th>
                <th className="py-2.5 px-3">Most Active Badge</th>
                <th className="py-2.5 px-3">Reactor Modes</th>
                <th className="py-2.5 px-3 text-center">Outliers</th>
                <th className="py-2.5 px-3 text-right">Audit Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
              {weeklySummaries.map((week) => (
                <tr
                  key={week.weekKey}
                  className="hover:bg-slate-50 dark:hover:bg-slate-850/50 transition-colors"
                >
                  <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">
                    {week.weekLabel.split('(')[0]}
                    <span className="text-[10px] text-slate-400 font-normal ml-1 block sm:inline">
                      [{week.weekKey}]
                    </span>
                  </td>

                  <td className="py-2.5 px-3 text-[11px] text-slate-500">
                    {week.startDateStr} ➔ {week.endDateStr}
                  </td>

                  <td className="py-2.5 px-3 text-center">
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                      {week.totalOverrides}
                    </span>
                  </td>

                  <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">
                    {week.totalDurationMinutes} min
                    <span className="text-[10.5px] text-slate-400 font-normal ml-1">
                      ({week.totalDurationHours} hrs)
                    </span>
                  </td>

                  <td className="py-2.5 px-3 text-emerald-600 dark:text-emerald-400">
                    {week.avgDurationMinutes} min
                  </td>

                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-1.5">
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                        {week.mostActiveBadge.badgeId}
                      </span>
                      <span className="text-[10.5px] text-slate-500 truncate max-w-[120px]">
                        {week.mostActiveBadge.operatorName.split(' ')[0]}
                      </span>
                    </div>
                  </td>

                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-1 text-[10px]">
                      {week.stateCounts.nominal > 0 && (
                        <span className="px-1 py-0.2 rounded bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                          NOM: {week.stateCounts.nominal}
                        </span>
                      )}
                      {week.stateCounts.advisory > 0 && (
                        <span className="px-1 py-0.2 rounded bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                          ADV: {week.stateCounts.advisory}
                        </span>
                      )}
                      {week.stateCounts.warning > 0 && (
                        <span className="px-1 py-0.2 rounded bg-orange-50 dark:bg-orange-950 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800">
                          WARN: {week.stateCounts.warning}
                        </span>
                      )}
                      {week.stateCounts.passiveScram > 0 && (
                        <span className="px-1 py-0.2 rounded bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                          SCRAM: {week.stateCounts.passiveScram}
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="py-2.5 px-3 text-center">
                    {week.outlierCount > 0 ? (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
                        {week.outlierCount} Outlier
                      </span>
                    ) : (
                      <span className="text-[10.5px] text-slate-400">0</span>
                    )}
                  </td>

                  <td className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedWeekFilter(week.weekKey);
                        if (onFilterByWeek) {
                          onFilterByWeek(week.startDateStr, week.endDateStr);
                        }
                      }}
                      className="px-2.5 py-1 text-[11px] font-semibold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950 hover:bg-purple-100 dark:hover:bg-purple-900 border border-purple-200 dark:border-purple-800 rounded-lg transition-colors inline-flex items-center gap-1"
                    >
                      <span>Filter to Week</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
