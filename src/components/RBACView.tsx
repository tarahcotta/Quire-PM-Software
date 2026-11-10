/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { ShieldCheck, Check, X, Plus, Users, Lock, Key } from 'lucide-react';
import { RoleDefinition } from '../types';

interface RBACViewProps {
  roles: RoleDefinition[];
  onUpdateRoles: (roles: RoleDefinition[]) => void;
}

export const RBACView: React.FC<RBACViewProps> = ({ roles, onUpdateRoles }) => {
  const [selectedRoleId, setSelectedRoleId] = useState(roles[0]?.id || 'role_admin');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');

  // ESC key listener for modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showCreateModal) {
        setShowCreateModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showCreateModal]);

  const activeRole = roles.find((r) => r.id === selectedRoleId) || roles[0];

  const togglePermission = (resourceKey: string, actionKey: 'create' | 'read' | 'update' | 'delete' | 'manage') => {
    onUpdateRoles(
      roles.map((role) => {
        if (role.id !== activeRole.id) return role;
        const currentPerms = role.permissions[resourceKey];
        return {
          ...role,
          permissions: {
            ...role.permissions,
            [resourceKey]: {
              ...currentPerms,
              [actionKey]: !currentPerms[actionKey],
            },
          },
        };
      })
    );
  };

  const handleCreateRole = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoleName.trim()) return;

    const newRole: RoleDefinition = {
      id: `role_${Date.now()}`,
      name: newRoleName,
      description: newRoleDesc || 'Custom workspace role with specific resource access policies.',
      badgeColor: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300',
      permissions: {
        folders: { resource: 'folders', create: true, read: true, update: false, delete: false, manage: false },
        documents: { resource: 'documents', create: true, read: true, update: true, delete: false, manage: false },
        calendar: { resource: 'calendar', create: false, read: true, update: false, delete: false, manage: false },
        workflows: { resource: 'workflows', create: false, read: true, update: false, delete: false, manage: false },
        settings: { resource: 'settings', create: false, read: false, update: false, delete: false, manage: false },
      },
    };

    onUpdateRoles([...roles, newRole]);
    setSelectedRoleId(newRole.id);
    setShowCreateModal(false);
    setNewRoleName('');
    setNewRoleDesc('');
  };

  return (
    <div className="flex-1 flex flex-col bg-slate-50 dark:bg-slate-950 overflow-hidden">
      {/* Top Header */}
      <div className="px-4 sm:px-6 py-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h1 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
            Granular Access Control (RBAC & ABAC)
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Define custom roles, attribute-based permission inheritance, and resource matrix enforcement.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors shadow-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <Plus className="w-4 h-4" />
          <span>Create Custom Role</span>
        </button>
      </div>

      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Roles List - Responsive on Mobile & Desktop */}
        <div className="w-full lg:w-80 shrink-0 bg-white dark:bg-slate-900 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 p-4 space-y-2 overflow-y-auto max-h-56 lg:max-h-none">
          <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Workspace Roles ({roles.length})</div>
          <div className="space-y-2" role="tablist" aria-label="Workspace roles list">
            {roles.map((role) => {
              const isSelected = role.id === selectedRoleId;
              return (
                <button
                  type="button"
                  key={role.id}
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls="role-permission-matrix"
                  onClick={() => setSelectedRoleId(role.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-all space-y-1.5 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    isSelected
                      ? 'border-indigo-600 dark:border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 shadow-xs ring-1 ring-indigo-500/30'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-md ${role.badgeColor}`}>
                      {role.name}
                    </span>
                    <Lock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{role.description}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Permission Matrix */}
        <div id="role-permission-matrix" role="tabpanel" className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto bg-slate-50 dark:bg-slate-950 space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 shadow-xs space-y-6">
            <div className="flex flex-wrap items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4 gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Key className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />
                  Permission Matrix for: <span className="text-indigo-600 dark:text-indigo-400">{activeRole.name}</span>
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{activeRole.description}</p>
              </div>
              <span className={`px-3 py-1 text-xs font-semibold rounded-lg ${activeRole.badgeColor}`}>
                Active Role
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[500px]">
                <caption className="sr-only">Granular permission matrix for role {activeRole.name}</caption>
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
                    <th scope="col" className="pb-3">Resource / Module</th>
                    <th scope="col" className="pb-3 text-center">Create</th>
                    <th scope="col" className="pb-3 text-center">Read</th>
                    <th scope="col" className="pb-3 text-center">Update</th>
                    <th scope="col" className="pb-3 text-center">Delete</th>
                    <th scope="col" className="pb-3 text-center">Manage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {Object.entries(activeRole.permissions).map(([resourceKey, perm]) => (
                    <tr key={resourceKey} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                      <th scope="row" className="py-3 font-semibold text-slate-900 dark:text-white capitalize">{resourceKey}</th>
                      {(['create', 'read', 'update', 'delete', 'manage'] as const).map((actionKey) => {
                        const isAllowed = perm[actionKey];
                        return (
                          <td key={actionKey} className="py-3 text-center">
                            <button
                              type="button"
                              onClick={() => togglePermission(resourceKey, actionKey)}
                              className={`p-2 rounded-lg transition-colors inline-flex items-center justify-center min-w-9 min-h-9 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                                isAllowed
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 hover:bg-emerald-200 dark:hover:bg-emerald-900'
                                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                              }`}
                              aria-label={`Toggle ${actionKey} permission for ${resourceKey} on role ${activeRole.name}. Currently ${isAllowed ? 'allowed' : 'denied'}.`}
                            >
                              {isAllowed ? <Check className="w-4 h-4 mx-auto" /> : <X className="w-4 h-4 mx-auto" />}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="p-4 bg-indigo-50 dark:bg-indigo-950/40 rounded-xl border border-indigo-100 dark:border-indigo-900/50 text-xs text-indigo-900 dark:text-indigo-200 flex flex-wrap items-center justify-between gap-2">
              <span>Attribute-Based Access Control (ABAC) rules are applied dynamically based on department and classification tags.</span>
              <span className="font-semibold underline cursor-pointer text-indigo-700 dark:text-indigo-300">View ABAC Policy JSON</span>
            </div>
          </div>
        </div>
      </div>

      {/* Create Custom Role Modal */}
      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-role-dialog-title"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h2 id="create-role-dialog-title" className="text-base font-bold text-slate-900 dark:text-white">Create Custom Workspace Role</h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close dialog"
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateRole} className="space-y-4">
              <div>
                <label htmlFor="custom-role-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Role Name</label>
                <input
                  id="custom-role-name"
                  type="text"
                  required
                  value={newRoleName}
                  onChange={(e) => setNewRoleName(e.target.value)}
                  placeholder="e.g. Compliance Auditor"
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label htmlFor="custom-role-desc" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Description</label>
                <textarea
                  id="custom-role-desc"
                  rows={3}
                  value={newRoleDesc}
                  onChange={(e) => setNewRoleDesc(e.target.value)}
                  placeholder="Specify responsibilities and operational boundaries..."
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors shadow-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  Create Role
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
