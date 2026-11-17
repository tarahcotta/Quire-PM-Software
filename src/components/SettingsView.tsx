import React, { useState, useEffect } from 'react';
import { Settings, Save, CheckCircle2, Sliders, Sparkles, Layers, ShieldCheck, ChevronRight, Check } from 'lucide-react';
import { ViewMode, Workspace } from '../types';
import { ALL_FEATURES, PRESET_PROFILES } from './WorkspaceFeaturesModal';

interface SettingsViewProps {
  workspaces?: Workspace[];
  activeWorkspace?: Workspace;
  onUpdateWorkspaceFeatures?: (workspaceId: string, features: ViewMode[]) => void;
  onOpenCustomizeFeatures?: () => void;
  onSelectWorkspace?: (ws: Workspace) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  workspaces = [],
  activeWorkspace,
  onUpdateWorkspaceFeatures,
  onOpenCustomizeFeatures,
  onSelectWorkspace,
}) => {
  const [workspaceName, setWorkspaceName] = useState(
    activeWorkspace ? activeWorkspace.name : 'NexusPM Enterprise Platform'
  );
  const [region, setRegion] = useState(
    activeWorkspace ? activeWorkspace.region : 'us-east-1 (N. Virginia)'
  );
  const [saved, setSaved] = useState(false);
  const [selectedWsId, setSelectedWsId] = useState<string>(activeWorkspace?.id || 'ws_1');

  useEffect(() => {
    if (activeWorkspace) {
      setWorkspaceName(activeWorkspace.name);
      setRegion(activeWorkspace.region);
      setSelectedWsId(activeWorkspace.id);
    }
  }, [activeWorkspace]);

  const currentWs = workspaces.find((w) => w.id === selectedWsId) || activeWorkspace || {
    id: 'ws_1',
    name: 'Primary Workspace',
    description: '',
    region: 'us-east-1 (N. Virginia)',
    createdAt: '',
    enabledFeatures: ALL_FEATURES.map((f) => f.id),
  };

  const enabledList = currentWs.enabledFeatures || ALL_FEATURES.map((f) => f.id);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const handleApplyPreset = (presetFeatures: ViewMode[]) => {
    if (!onUpdateWorkspaceFeatures) return;
    const withEssentials = Array.from(
      new Set([...presetFeatures, 'dashboard' as ViewMode, 'settings' as ViewMode])
    );
    onUpdateWorkspaceFeatures(currentWs.id, withEssentials);
  };

  return (
    <div className="flex-1 flex flex-col bg-slate-50 dark:bg-slate-950 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-8">
      <div className="max-w-4xl space-y-8">
        {/* Title Header */}
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 dark:bg-indigo-500 flex items-center justify-center text-white shadow-xs shrink-0" aria-hidden="true">
              <Settings className="w-4 h-4" />
            </div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
              Platform & Workspace Settings
            </h1>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Configure infrastructure parameters, multi-region residency, and customize active navigation modules per workspace container.
          </p>
        </div>

        {/* Section 1: Workspace Feature Customization & Module Management */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Workspace Features & Module Profiles
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tailor visible features and navigation menus per workspace. Each workspace retains its own custom view set.
              </p>
            </div>

            {onOpenCustomizeFeatures && (
              <button
                type="button"
                onClick={onOpenCustomizeFeatures}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-500 rounded-xl shadow-xs transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Open Feature Customizer</span>
              </button>
            )}
          </div>

          {/* Workspace Tab Switcher in Settings */}
          {workspaces.length > 1 && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Select Workspace to Configure
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {workspaces.map((ws) => {
                  const isTarget = ws.id === currentWs.id;
                  const count = ws.enabledFeatures?.length ?? 21;
                  return (
                    <button
                      key={ws.id}
                      type="button"
                      onClick={() => {
                        setSelectedWsId(ws.id);
                        if (onSelectWorkspace) onSelectWorkspace(ws);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
                        isTarget
                          ? 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border-indigo-300 dark:border-indigo-700 shadow-2xs'
                          : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750'
                      }`}
                    >
                      <span>{ws.name}</span>
                      <span className="ml-1.5 font-mono text-[10px] opacity-75">
                        ({count} active)
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Current Workspace Profile Summary */}
          <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200/80 dark:border-slate-700/80 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  {currentWs.name}
                </span>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {currentWs.region}
                </span>
              </div>
              <div className="text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                {enabledList.length} / {ALL_FEATURES.length} Modules Active
              </div>
            </div>

            {/* Quick Profile Presets */}
            <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>Quick Apply Preset Profiles:</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {PRESET_PROFILES.map((preset) => {
                  const isMatching =
                    preset.features.length === enabledList.length &&
                    preset.features.every((f) => enabledList.includes(f));

                  return (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => handleApplyPreset(preset.features)}
                      className={`p-2.5 rounded-lg border text-left transition-all text-xs flex flex-col justify-between ${
                        isMatching
                          ? 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-300 dark:border-indigo-700 shadow-2xs'
                          : 'bg-white dark:bg-slate-800/90 border-slate-200 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {preset.name}
                        </span>
                        {isMatching && (
                          <Check className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                        {preset.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Modules Visual Matrix */}
            <div className="pt-3 border-t border-slate-200/60 dark:border-slate-700/60 space-y-2">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider block">
                Active Modules in this Workspace:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {ALL_FEATURES.map((feat) => {
                  const isEnabled = enabledList.includes(feat.id);
                  const Icon = feat.icon;
                  return (
                    <div
                      key={feat.id}
                      className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                        isEnabled
                          ? 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700 shadow-2xs font-semibold'
                          : 'bg-slate-50 dark:bg-slate-900/60 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                      }`}
                      title={feat.description}
                    >
                      <Icon className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                      <span>{feat.name}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: General Workspace Configuration */}
        <form onSubmit={handleSave} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-6">
          <div className="space-y-1 pb-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Cloud Residency & Workspace Container Identity
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Update workspace naming metadata and geographic compliance region.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="settings-workspace-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Workspace Name
              </label>
              <input
                id="settings-workspace-name"
                type="text"
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label htmlFor="settings-cloud-region" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Cloud Region Residency
              </label>
              <select
                id="settings-cloud-region"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              >
                <option value="us-east-1 (N. Virginia)">us-east-1 (N. Virginia)</option>
                <option value="eu-west-1 (Ireland)">eu-west-1 (Ireland)</option>
                <option value="ap-northeast-1 (Tokyo)">ap-northeast-1 (Tokyo)</option>
                <option value="sa-east-1 (São Paulo)">sa-east-1 (São Paulo)</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
            <div aria-live="polite">
              {saved && (
                <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  Configuration saved successfully!
                </span>
              )}
            </div>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors shadow-sm ml-auto focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <Save className="w-4 h-4" />
              <span>Save Configuration</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
