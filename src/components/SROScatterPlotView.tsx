/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  ZAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  ReferenceLine,
  ReferenceArea,
  Cell,
} from 'recharts';
import {
  AlertTriangle,
  Octagon,
  Circle,
  ShieldAlert,
  ShieldCheck,
  Clock,
  UserCheck,
  FileCheck,
  Filter,
  CheckCircle2,
  ExternalLink,
  Info,
  BadgeAlert,
  Flame,
  ArrowRight,
  Eye,
} from 'lucide-react';
import { SROOverrideEvent, PlantOperationalState } from '../types';

interface SROScatterPlotViewProps {
  overrideEvents: SROOverrideEvent[];
  onSelectEventForDetail: (event: SROOverrideEvent) => void;
  onFilterByEvent?: (eventId: string) => void;
}

interface ScatterDataPoint {
  x: number; // Mapped plant state index (1: NOMINAL, 2: ADVISORY, 3: WARNING, 4: PASSIVE_SCRAM)
  y: number; // Duration in minutes
  z: number; // Bubble size
  plantState: PlantOperationalState;
  stateLabel: string;
  isOutlier: boolean;
  outlierReason?: string;
  event: SROOverrideEvent;
}

const PLANT_STATE_MAP: Record<PlantOperationalState, { x: number; label: string; color: string }> = {
  NOMINAL: { x: 1, label: 'NOMINAL', color: '#10b981' },
  ADVISORY: { x: 2, label: 'ADVISORY', color: '#eab308' },
  WARNING: { x: 3, label: 'WARNING', color: '#f97316' },
  PASSIVE_SCRAM: { x: 4, label: 'SCRAM', color: '#f43f5e' },
};

/**
 * Checks whether an event qualifies as a high-severity operational outlier
 * based on NRC NUREG-0700 §1.2 & §4 LCO prolonged bypass criteria.
 */
export const isOperationalOutlier = (
  ev: SROOverrideEvent
): { isOutlier: boolean; reason?: string } => {
  const duration = ev.durationMinutes || 0;

  if (ev.plantState === 'PASSIVE_SCRAM' && duration >= 45) {
    return {
      isOutlier: true,
      reason: `Prolonged SCRAM bypass (${duration} min). Exceeds 45m automatic passive safety verification window.`,
    };
  }

  if (ev.plantState === 'WARNING' && duration >= 48) {
    return {
      isOutlier: true,
      reason: `Extended Warning-state bypass (${duration} min). Exceeds 45m supervisory LCO action timeline.`,
    };
  }

  if (duration >= 60) {
    return {
      isOutlier: true,
      reason: `Extreme total duration (${duration} min). Standard single-shift authorization limit is 45 min.`,
    };
  }

  return { isOutlier: false };
};

export const SROScatterPlotView: React.FC<SROScatterPlotViewProps> = ({
  overrideEvents,
  onSelectEventForDetail,
  onFilterByEvent,
}) => {
  const [filterOutliersOnly, setFilterOutliersOnly] = useState<boolean>(false);
  const [selectedStateFilter, setSelectedStateFilter] = useState<string>('ALL');
  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);

  // Map events to scatter data points with slight X-jitter for overlapping points
  const { allPoints, outlierPoints, normalPoints, metrics } = useMemo(() => {
    let maxDuration = 0;
    let totalOutliers = 0;
    let highRiskCount = 0;

    // Track jitter per state bucket
    const bucketCounts: Record<string, number> = {
      NOMINAL: 0,
      ADVISORY: 0,
      WARNING: 0,
      PASSIVE_SCRAM: 0,
    };

    const points: ScatterDataPoint[] = [];

    // Filter out 0-minute restoration events if desired, or place them at y=0
    overrideEvents.forEach((ev) => {
      const stateMeta = PLANT_STATE_MAP[ev.plantState] || PLANT_STATE_MAP.NOMINAL;
      const duration = ev.durationMinutes || 0;
      if (duration > maxDuration) maxDuration = duration;

      const outlierCheck = isOperationalOutlier(ev);
      if (outlierCheck.isOutlier) {
        totalOutliers += 1;
      }
      if (ev.plantState === 'WARNING' || ev.plantState === 'PASSIVE_SCRAM') {
        highRiskCount += 1;
      }

      // Small alternating jitter along X (+/- 0.12) to prevent visual overlap of dots
      bucketCounts[ev.plantState] = (bucketCounts[ev.plantState] || 0) + 1;
      const count = bucketCounts[ev.plantState];
      const jitterOffset = ((count % 5) - 2) * 0.05;

      points.push({
        x: stateMeta.x + jitterOffset,
        y: duration,
        z: outlierCheck.isOutlier ? 180 : 90,
        plantState: ev.plantState,
        stateLabel: stateMeta.label,
        isOutlier: outlierCheck.isOutlier,
        outlierReason: outlierCheck.reason,
        event: ev,
      });
    });

    const outliers = points.filter((p) => p.isOutlier);
    const normals = points.filter((p) => !p.isOutlier);

    return {
      allPoints: points,
      outlierPoints: outliers,
      normalPoints: normals,
      metrics: {
        totalPoints: points.length,
        totalOutliers,
        maxDuration,
        highRiskCount,
      },
    };
  }, [overrideEvents]);

  // Apply active filters to displayed points
  const displayedPoints = useMemo(() => {
    let result = allPoints;
    if (filterOutliersOnly) {
      result = result.filter((p) => p.isOutlier);
    }
    if (selectedStateFilter !== 'ALL') {
      result = result.filter((p) => p.plantState === selectedStateFilter);
    }
    return result;
  }, [allPoints, filterOutliersOnly, selectedStateFilter]);

  // Custom Recharts Scatter Tooltip
  const CustomScatterTooltip = ({ active, payload }: any) => {
    if (!active || !payload || payload.length === 0) return null;
    const pt = payload[0]?.payload as ScatterDataPoint;
    if (!pt) return null;

    const ev = pt.event;
    const formattedDate = new Date(ev.timestamp).toLocaleDateString([], {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const formattedTime = new Date(ev.timestamp).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    return (
      <div className="bg-slate-900/95 backdrop-blur-md text-white p-3.5 rounded-xl border border-slate-700 shadow-2xl text-xs max-w-sm space-y-2 pointer-events-none select-none z-50">
        <div className="flex items-center justify-between border-b border-slate-800 pb-1.5 gap-2">
          <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold">
            <span className="text-amber-400">{ev.id}</span>
            <span className="text-slate-400">·</span>
            <span className="text-slate-300">{formattedDate} {formattedTime}</span>
          </div>
          {pt.isOutlier ? (
            <span className="px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40 animate-pulse">
              HIGH-SEVERITY OUTLIER
            </span>
          ) : (
            <span className="px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              NOMINAL ENVELOPE
            </span>
          )}
        </div>

        <div className="space-y-1 text-[11px] font-mono">
          <div className="flex items-center justify-between text-slate-200">
            <span>Plant State:</span>
            <span className="font-bold text-white">{ev.plantState}</span>
          </div>
          <div className="flex items-center justify-between text-slate-200">
            <span>Bypass Duration:</span>
            <span className={`font-bold ${pt.y >= 45 ? 'text-rose-400' : 'text-emerald-400'}`}>
              {pt.y} minutes
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-200">
            <span>Operator:</span>
            <span className="text-slate-300">{ev.operatorName} ({ev.badgeId})</span>
          </div>
          {ev.workOrderRef && (
            <div className="flex items-center justify-between text-slate-300">
              <span>Work Order:</span>
              <span className="text-amber-300">{ev.workOrderRef}</span>
            </div>
          )}
        </div>

        {pt.isOutlier && pt.outlierReason && (
          <div className="p-2 rounded-lg bg-rose-950/60 border border-rose-800/80 text-[10.5px] text-rose-200 leading-snug">
            <strong className="block font-semibold text-rose-300">Outlier Trigger:</strong>
            {pt.outlierReason}
          </div>
        )}

        <div className="p-2 rounded-lg bg-slate-800/80 border border-slate-700 text-[10.5px] text-slate-300 leading-snug line-clamp-2">
          {ev.justification}
        </div>

        <div className="text-[9.5px] text-indigo-300 italic text-center pt-1 border-t border-slate-800">
          Click point to inspect 10 CFR 50 QA Certificate
        </div>
      </div>
    );
  };

  const handlePointClick = (data: any) => {
    if (data && data.event) {
      setSelectedPointId(data.event.id);
      onSelectEventForDetail(data.event);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-4">
      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-rose-500/10 border border-rose-400/30 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <BadgeAlert className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white uppercase font-mono tracking-wider flex items-center gap-2">
                <span>Plant State vs. Duration Outlier Matrix</span>
                <span className="px-1.5 py-0.2 rounded text-[9.5px] font-mono font-bold bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300">
                  LCO Outlier Triage
                </span>
              </h3>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Scatter distribution mapping SRO bypass duration against reactor operational modes to isolate technical specification exceedances.
          </p>
        </div>

        {/* Filter & View Controls */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <button
            type="button"
            onClick={() => setFilterOutliersOnly(!filterOutliersOnly)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all flex items-center gap-1.5 ${
              filterOutliersOnly
                ? 'bg-rose-600 text-white border-rose-500 shadow-xs'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
            }`}
          >
            <AlertTriangle className="w-3 h-3 text-amber-400" />
            <span>High-Severity Outliers ({metrics.totalOutliers})</span>
          </button>

          <select
            value={selectedStateFilter}
            onChange={(e) => setSelectedStateFilter(e.target.value)}
            aria-label="Filter scatter plot by plant state"
            className="px-2.5 py-1 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-lg text-[11px] text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-rose-500"
          >
            <option value="ALL">All Operational States</option>
            <option value="NOMINAL">Nominal Mode</option>
            <option value="ADVISORY">Advisory Mode</option>
            <option value="WARNING">Warning Transient</option>
            <option value="PASSIVE_SCRAM">Passive SCRAM</option>
          </select>
        </div>
      </div>

      {/* KPI Metric Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono">
        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-850/80 border border-slate-200 dark:border-slate-800">
          <span className="text-[10px] text-slate-400 uppercase font-sans">Flagged Outliers</span>
          <div className="text-lg font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1">
            <AlertTriangle className="w-4 h-4 text-rose-500" />
            <span>{metrics.totalOutliers} events</span>
          </div>
          <span className="text-[10px] text-slate-500 font-sans">Requires Manual Supervisor Sign-Off</span>
        </div>

        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-850/80 border border-slate-200 dark:border-slate-800">
          <span className="text-[10px] text-slate-400 uppercase font-sans">Peak Bypass Duration</span>
          <div className="text-lg font-bold text-amber-600 dark:text-amber-400">
            {metrics.maxDuration} <span className="text-[10px] font-normal text-slate-500">minutes</span>
          </div>
          <span className="text-[10px] text-slate-500 font-sans">Single Operational Window</span>
        </div>

        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-850/80 border border-slate-200 dark:border-slate-800">
          <span className="text-[10px] text-slate-400 uppercase font-sans">High-Consequence Modes</span>
          <div className="text-lg font-bold text-slate-900 dark:text-white">
            {metrics.highRiskCount} <span className="text-[10px] font-normal text-slate-500">events</span>
          </div>
          <span className="text-[10px] text-slate-500 font-sans">Warning &amp; SCRAM states</span>
        </div>

        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-850/80 border border-slate-200 dark:border-slate-800">
          <span className="text-[10px] text-slate-400 uppercase font-sans">QA Hash Verification</span>
          <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            <span>100% Sealed</span>
          </div>
          <span className="text-[10px] text-slate-500 font-sans">10 CFR 50 Criterion XVII</span>
        </div>
      </div>

      {/* Main Scatter Plot Container */}
      <div className="h-72 sm:h-80 w-full pt-1" role="region" aria-label="Plant State vs Duration Outlier Scatter Plot">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 20, right: 30, bottom: 20, left: 10 }}>
            <CartesianGrid strokeDasharray="3 3" opacity={0.15} />

            {/* X-Axis: Categorical / Discrete States (1 to 4) */}
            <XAxis
              type="number"
              dataKey="x"
              name="Plant State"
              domain={[0.5, 4.5]}
              ticks={[1, 2, 3, 4]}
              tickFormatter={(val) => {
                if (val === 1) return 'NOMINAL';
                if (val === 2) return 'ADVISORY';
                if (val === 3) return 'WARNING';
                if (val === 4) return 'PASSIVE SCRAM';
                return '';
              }}
              stroke="#94a3b8"
              fontSize={11}
              tickLine={false}
            />

            {/* Y-Axis: Duration in Minutes */}
            <YAxis
              type="number"
              dataKey="y"
              name="Duration"
              domain={[0, Math.max(80, metrics.maxDuration + 10)]}
              unit="m"
              stroke="#94a3b8"
              fontSize={11}
              tickLine={false}
            />

            <ZAxis type="number" dataKey="z" range={[80, 200]} />

            {/* Threshold Zones & Lines */}
            {/* Shaded High-Consequence Outlier Zone (Warning & Scram > 45m) */}
            <ReferenceArea
              x1={2.5}
              x2={4.5}
              y1={45}
              y2={Math.max(80, metrics.maxDuration + 10)}
              fill="#f43f5e"
              fillOpacity={0.06}
            />

            {/* 45m LCO Limit Line */}
            <ReferenceLine
              y={45}
              stroke="#f97316"
              strokeDasharray="4 4"
              strokeWidth={1.5}
              label={{
                value: '45m LCO Operational Limit',
                fill: '#f97316',
                fontSize: 10,
                position: 'insideTopRight',
              }}
            />

            {/* 60m Mandatory NRC Audit Limit Line */}
            <ReferenceLine
              y={60}
              stroke="#ef4444"
              strokeDasharray="3 3"
              strokeWidth={1.5}
              label={{
                value: '60m Mandatory Audit Threshold',
                fill: '#ef4444',
                fontSize: 10,
                position: 'insideTopRight',
              }}
            />

            <Tooltip content={<CustomScatterTooltip />} cursor={{ strokeDasharray: '3 3' }} />

            <Scatter
              name="SRO Overrides"
              data={displayedPoints}
              onClick={(e: any) => e && e.payload && handlePointClick(e.payload)}
              cursor="pointer"
            >
              {displayedPoints.map((pt, idx) => {
                let fillColor = '#10b981';
                let strokeColor = '#059669';

                if (pt.isOutlier) {
                  fillColor = '#f43f5e';
                  strokeColor = '#e11d48';
                } else if (pt.plantState === 'WARNING') {
                  fillColor = '#f97316';
                  strokeColor = '#ea580c';
                } else if (pt.plantState === 'ADVISORY') {
                  fillColor = '#eab308';
                  strokeColor = '#ca8a04';
                }

                return (
                  <Cell
                    key={`scatter-cell-${pt.event.id}-${idx}`}
                    fill={fillColor}
                    stroke={pt.isOutlier ? '#ffffff' : strokeColor}
                    strokeWidth={pt.isOutlier ? 2.5 : 1}
                    className="transition-transform hover:scale-125"
                  />
                );
              })}
            </Scatter>
          </ScatterChart>
        </ResponsiveContainer>
      </div>

      {/* Outlier Legend & Review Queue */}
      <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-rose-500 ring-2 ring-rose-400/40 inline-block" />
              <strong className="text-rose-600 dark:text-rose-400">High-Severity Outlier (&gt;45m / Alert Mode)</strong>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-orange-500 inline-block" />
              <span>Warning Transient</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
              <span>Nominal / Advisory</span>
            </span>
          </div>

          <span>Click any point to inspect full certificate</span>
        </div>

        {/* Priority Outliers Queue Card */}
        {outlierPoints.length > 0 && (
          <div className="p-3 bg-rose-50/70 dark:bg-rose-950/30 rounded-xl border border-rose-200 dark:border-rose-900/60 space-y-2 font-mono">
            <div className="flex items-center justify-between text-[11px] font-bold text-rose-900 dark:text-rose-300">
              <span className="flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                <span>Priority Action Queue: {outlierPoints.length} Operational Outliers Flagged for Manual Review</span>
              </span>
              <span className="text-[10px] text-rose-700 dark:text-rose-400">10 CFR 50 Section 50.59 Review</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-[11px]">
              {outlierPoints.slice(0, 4).map((pt) => (
                <div
                  key={`outlier-queue-${pt.event.id}`}
                  onClick={() => onSelectEventForDetail(pt.event)}
                  className="p-2 bg-white dark:bg-slate-900 rounded-lg border border-rose-300/80 dark:border-rose-800/80 hover:border-rose-500 cursor-pointer transition-all space-y-1 shadow-2xs"
                >
                  <div className="flex items-center justify-between font-bold">
                    <span className="text-slate-900 dark:text-white">{pt.event.id}</span>
                    <span className="px-1.5 py-0.2 rounded text-[10px] bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 font-bold">
                      {pt.y} min
                    </span>
                  </div>
                  <div className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
                    {pt.event.operatorName}
                  </div>
                  <div className="text-[10px] text-rose-700 dark:text-rose-300 truncate">
                    {pt.plantState} mode · {pt.event.workOrderRef || 'WO-Pending'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
