/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Settings, Save, CheckCircle2 } from 'lucide-react';

export const SettingsView: React.FC = () => {
  const [workspaceName, setWorkspaceName] = useState('NexusPM Enterprise Platform');
  const [region, setRegion] = useState('us-east-1 (N. Virginia)');
  const [saved, setSaved] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="flex-1 flex flex-col bg-slate-50 dark:bg-slate-950 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-8">
      <div className="max-w-3xl space-y-6">
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Settings className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />
            Platform & Workspace Settings
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Configure core infrastructure, cloud region residency, and security integrations.
          </p>
        </div>

        <form onSubmit={handleSave} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-6">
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
