/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PlantStateHistoryRecord, SROOverrideEvent, PlantOperationalState } from '../types';

export const INITIAL_PLANT_STATE_HISTORY: PlantStateHistoryRecord[] = [
  {
    id: 'psh-101',
    timestamp: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
    endTimestamp: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000 + 40 * 60 * 1000).toISOString(),
    fromState: 'PASSIVE_SCRAM',
    toState: 'NOMINAL',
    triggerReason: 'Post-maintenance core restart following scheduled inspection scram. Neutron flux symmetric across all sodium heat pipes.',
    durationMinutes: 40,
    associatedOverrideId: 'sro-ovr-106',
    coreThermalGradientC: 4.2,
    neutronFluxPercent: 98.4,
    primaryCoolantTempC: 650,
    passiveSafetyTriggered: false,
  },
  {
    id: 'psh-102',
    timestamp: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    endTimestamp: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000 + 50 * 60 * 1000).toISOString(),
    fromState: 'ADVISORY',
    toState: 'WARNING',
    triggerReason: 'Secondary sodium loop flow transient during off-peak 100 MW PPA ramp down to Helios AI data center.',
    durationMinutes: 50,
    associatedOverrideId: 'sro-ovr-105',
    coreThermalGradientC: 14.5,
    neutronFluxPercent: 96.1,
    primaryCoolantTempC: 665,
    passiveSafetyTriggered: false,
  },
  {
    id: 'psh-103',
    timestamp: new Date(Date.now() - 74 * 60 * 60 * 1000).toISOString(),
    endTimestamp: new Date(Date.now() - 74 * 60 * 60 * 1000 + 62 * 60 * 1000).toISOString(),
    fromState: 'WARNING',
    toState: 'PASSIVE_SCRAM',
    triggerReason: 'Quarterly NUREG-0700 passive decay heat removal verification drill. Natural convection dampers automatically vented.',
    durationMinutes: 62,
    associatedOverrideId: 'sro-ovr-104',
    coreThermalGradientC: 18.2,
    neutronFluxPercent: 0.1,
    primaryCoolantTempC: 580,
    passiveSafetyTriggered: true,
  },
  {
    id: 'psh-104',
    timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    endTimestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000 + 30 * 60 * 1000).toISOString(),
    fromState: 'NOMINAL',
    toState: 'ADVISORY',
    triggerReason: 'Balance-of-Plant turbine generator frequency calibration with regional transmission operator (RTO) grid code standard.',
    durationMinutes: 30,
    associatedOverrideId: 'sro-ovr-107',
    coreThermalGradientC: 4.8,
    neutronFluxPercent: 99.2,
    primaryCoolantTempC: 651,
    passiveSafetyTriggered: false,
  },
  {
    id: 'psh-105',
    timestamp: new Date(Date.now() - 26 * 60 * 60 * 1000).toISOString(),
    endTimestamp: new Date(Date.now() - 26 * 60 * 60 * 1000 + 35 * 60 * 1000).toISOString(),
    fromState: 'NOMINAL',
    toState: 'ADVISORY',
    triggerReason: 'Routine Balance-of-Plant turbine synchronization check for 100 MW PPA interconnection telemetry with Helios AI Compute switchyard.',
    durationMinutes: 35,
    associatedOverrideId: 'sro-ovr-103',
    coreThermalGradientC: 5.1,
    neutronFluxPercent: 99.8,
    primaryCoolantTempC: 652,
    passiveSafetyTriggered: false,
  },
  {
    id: 'psh-106',
    timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // 120 min ago
    endTimestamp: new Date(Date.now() - 72 * 60 * 1000).toISOString(), // ended 72 min ago (48m duration)
    fromState: 'NOMINAL',
    toState: 'WARNING',
    triggerReason: 'Radial heat-pipe temperature variance exceeded 12°C in Sector B. SRO authorized auxiliary cooling trim louvers.',
    durationMinutes: 48,
    associatedOverrideId: 'sro-ovr-101',
    coreThermalGradientC: 12.8,
    neutronFluxPercent: 100.2,
    primaryCoolantTempC: 664,
    passiveSafetyTriggered: false,
  },
  {
    id: 'psh-107',
    timestamp: new Date(Date.now() - 72 * 60 * 1000).toISOString(), // 72 min ago
    endTimestamp: new Date().toISOString(),
    fromState: 'WARNING',
    toState: 'NOMINAL',
    triggerReason: 'Heat-pipe Sector B thermal equilibrium restored to nominal 652°C. Safety focus lock restored by Lead SRO.',
    durationMinutes: 72,
    associatedOverrideId: 'sro-ovr-102',
    coreThermalGradientC: 3.1,
    neutronFluxPercent: 100.0,
    primaryCoolantTempC: 652,
    passiveSafetyTriggered: false,
  },
];

export interface CorrelatedTimelineEvent {
  id: string;
  timestamp: string;
  timeMs: number;
  category: 'PLANT_STATE_CHANGE' | 'SRO_OVERRIDE';
  state: PlantOperationalState;
  previousState?: PlantOperationalState;
  title: string;
  description: string;
  operatorOrSystem: string;
  durationMinutes: number;
  badgeId?: string;
  workOrderRef?: string;
  sha256Hash?: string;
  correlationTag: 'STATE_PROMPTED_OVERRIDE' | 'OVERRIDE_RESTORED_EQUILIBRIUM' | 'DRILL_OR_TEST' | 'BASELINE_NORMAL' | 'AUTONOMOUS_TRANSITION';
  linkedEventId?: string;
  severity: 'nominal' | 'advisory' | 'warning' | 'scram';
  quickNotesCount?: number;
  coreTelemetry?: {
    gradientC?: number;
    neutronFluxPercent?: number;
    primaryTempC?: number;
  };
}

/**
 * Builds an interleaved Sequence of Events (SOE) correlating
 * plant operational state transitions with SRO override authorizations.
 */
export const buildCorrelatedTimeline = (
  overrides: SROOverrideEvent[],
  stateHistory: PlantStateHistoryRecord[]
): CorrelatedTimelineEvent[] => {
  const events: CorrelatedTimelineEvent[] = [];

  // Map state history transitions
  stateHistory.forEach((sh) => {
    let severity: 'nominal' | 'advisory' | 'warning' | 'scram' = 'nominal';
    if (sh.toState === 'WARNING') severity = 'warning';
    else if (sh.toState === 'PASSIVE_SCRAM') severity = 'scram';
    else if (sh.toState === 'ADVISORY') severity = 'advisory';

    let correlationTag: CorrelatedTimelineEvent['correlationTag'] = 'AUTONOMOUS_TRANSITION';
    if (sh.associatedOverrideId) {
      correlationTag = sh.toState === 'NOMINAL' ? 'OVERRIDE_RESTORED_EQUILIBRIUM' : 'STATE_PROMPTED_OVERRIDE';
    }
    if (sh.triggerReason.toLowerCase().includes('drill') || sh.triggerReason.toLowerCase().includes('test')) {
      correlationTag = 'DRILL_OR_TEST';
    }

    events.push({
      id: `soe-state-${sh.id}`,
      timestamp: sh.timestamp,
      timeMs: new Date(sh.timestamp).getTime(),
      category: 'PLANT_STATE_CHANGE',
      state: sh.toState,
      previousState: sh.fromState,
      title: `Plant State Shift: ${sh.fromState} ➔ ${sh.toState}`,
      description: sh.triggerReason,
      operatorOrSystem: sh.passiveSafetyTriggered ? 'Autonomous Fast-Fission Passive Safety' : 'Reactor Protection System (RPS)',
      durationMinutes: sh.durationMinutes,
      linkedEventId: sh.associatedOverrideId,
      correlationTag,
      severity,
      coreTelemetry: {
        gradientC: sh.coreThermalGradientC,
        neutronFluxPercent: sh.neutronFluxPercent,
        primaryTempC: sh.primaryCoolantTempC,
      },
    });
  });

  // Map SRO overrides
  overrides.forEach((ov) => {
    let severity: 'nominal' | 'advisory' | 'warning' | 'scram' = 'nominal';
    if (ov.plantState === 'WARNING') severity = 'warning';
    else if (ov.plantState === 'PASSIVE_SCRAM') severity = 'scram';
    else if (ov.plantState === 'ADVISORY') severity = 'advisory';

    let correlationTag: CorrelatedTimelineEvent['correlationTag'] = 'STATE_PROMPTED_OVERRIDE';
    if (ov.action === 'OVERRIDE_DEACTIVATED') {
      correlationTag = 'OVERRIDE_RESTORED_EQUILIBRIUM';
    } else if (ov.justification.toLowerCase().includes('drill') || (ov.workOrderRef && ov.workOrderRef.includes('DRILL'))) {
      correlationTag = 'DRILL_OR_TEST';
    }

    events.push({
      id: `soe-override-${ov.id}`,
      timestamp: ov.timestamp,
      timeMs: new Date(ov.timestamp).getTime(),
      category: 'SRO_OVERRIDE',
      state: ov.plantState,
      previousState: ov.previousPlantState,
      title: `SRO Override: ${ov.action.replace(/_/g, ' ')} (${ov.durationMinutes || 0}m)`,
      description: ov.justification,
      operatorOrSystem: `${ov.operatorName} (${ov.badgeId})`,
      durationMinutes: ov.durationMinutes || 0,
      badgeId: ov.badgeId,
      workOrderRef: ov.workOrderRef,
      sha256Hash: ov.sha256Hash,
      linkedEventId: ov.id,
      correlationTag,
      severity,
      quickNotesCount: (ov.quickNotes || []).length,
    });
  });

  // Sort chronologically (newest first for SOE table, or oldest first for timeline ribbons)
  return events.sort((a, b) => b.timeMs - a.timeMs);
};
