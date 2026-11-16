/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Users, UserPlus, ChevronRight, ChevronDown, Mail, Briefcase, Award, Trash2, Plus, Search, Shield, FolderGit2, BatteryCharging, X, Flame, Download } from 'lucide-react';
import { TeamMember } from '../types';
import { RadarChart } from './RadarChart';
import { logWorkspaceActivity } from '../services/firebase';

interface TeamHierarchyViewProps {
  teamMembers: TeamMember[];
  onUpdateTeam: (members: TeamMember[]) => void;
}

export const TeamHierarchyView: React.FC<TeamHierarchyViewProps> = ({
  teamMembers,
  onUpdateTeam,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedManagerId, setSelectedManagerId] = useState<string | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>('tm_1');
  const [memberToDelete, setMemberToDelete] = useState<TeamMember | null>(null);

  // Form state for new member
  const [newName, setNewName] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newDepartment, setNewDepartment] = useState('Executive Engineering');
  const [newEmail, setNewEmail] = useState('');
  const [newSkills, setNewSkills] = useState('React, TypeScript');
  const [newRole, setNewRole] = useState('Workspace Editor');
  const [newAllocated, setNewAllocated] = useState('32');

  const selectedMember = teamMembers.find((m) => m.id === selectedMemberId) || null;

  // Global ESC key listener for modals
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (memberToDelete) {
          setMemberToDelete(null);
        } else if (showAddModal) {
          setShowAddModal(false);
        } else if (selectedMemberId) {
          setSelectedMemberId(null);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [memberToDelete, showAddModal, selectedMemberId]);

  const toggleExpand = (memberId: string) => {
    onUpdateTeam(
      teamMembers.map((m) => (m.id === memberId ? { ...m, expanded: !m.expanded } : m))
    );
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    const alloc = parseInt(newAllocated, 10) || 32;

    const newMember: TeamMember = {
      id: `tm_${Date.now()}`,
      name: newName,
      title: newTitle || 'Team Member',
      department: newDepartment,
      email: newEmail || `${newName.toLowerCase().replace(/\s+/g, '.')}@nexuspm.enterprise`,
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
      managerId: selectedManagerId,
      expanded: true,
      status: 'active',
      skills: newSkills.split(',').map((s) => s.trim()),
      assignedRole: newRole,
      activeProjects: ['Core Platform Specification'],
      maxCapacityHours: 40,
      allocatedHours: alloc,
    };

    onUpdateTeam([...teamMembers, newMember]);
    logWorkspaceActivity({
      type: 'member_join',
      title: `${newMember.name} joined the organization`,
      description: `Assigned role "${newMember.assignedRole}" in ${newMember.department}`,
      workspaceName: newMember.department,
      actorName: newMember.name,
      severity: 'success',
    }).catch(() => {});

    setShowAddModal(false);
    setNewName('');
    setNewTitle('');
    setNewEmail('');
    setSelectedMemberId(newMember.id);
  };

  const confirmDeleteMember = () => {
    if (!memberToDelete) return;
    const memberId = memberToDelete.id;
    onUpdateTeam(
      teamMembers
        .filter((m) => m.id !== memberId)
        .map((m) => (m.managerId === memberId ? { ...m, managerId: null } : m))
    );
    if (selectedMemberId === memberId) {
      setSelectedMemberId(teamMembers[0]?.id || null);
    }
    setMemberToDelete(null);
  };

  const handleExportCSV = () => {
    const headers = ['ID', 'Name', 'Title', 'Department', 'Email', 'Status', 'AssignedRole', 'AllocatedHours', 'MaxCapacityHours'];
    const rows = teamMembers.map((m) => [
      m.id,
      `"${m.name}"`,
      `"${m.title}"`,
      `"${m.department}"`,
      m.email,
      m.status,
      `"${m.assignedRole || 'Workspace Editor'}"`,
      m.allocatedHours || 32,
      m.maxCapacityHours || 40,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', 'nexuspm_team_hierarchy.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getWorkloadStatus = (allocated = 32, max = 40) => {
    const ratio = allocated / max;
    if (ratio > 0.9) {
      return {
        label: 'Overloaded',
        color: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800',
        barColor: 'bg-red-500',
        borderGlow: 'border-l-4 border-l-red-500',
      };
    }
    if (ratio >= 0.75) {
      return {
        label: 'High Load',
        color: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
        barColor: 'bg-amber-500',
        borderGlow: 'border-l-4 border-l-amber-500',
      };
    }
    return {
      label: 'Optimal',
      color: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
      barColor: 'bg-emerald-500',
      borderGlow: 'border-l-4 border-l-emerald-500',
    };
  };

  const renderMemberTree = (managerId: string | null) => {
    const reports = teamMembers.filter((m) => m.managerId === managerId);
    if (reports.length === 0) return null;

    return reports.map((member) => {
      const subReports = teamMembers.filter((m) => m.managerId === member.id);
      const isSelected = selectedMemberId === member.id;
      const isMatch =
        member.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        member.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        member.department.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (member.assignedRole && member.assignedRole.toLowerCase().includes(searchQuery.toLowerCase()));

      const maxCap = member.maxCapacityHours || 40;
      const allocated = member.allocatedHours || 32;
      const workload = getWorkloadStatus(allocated, maxCap);
      const remaining = Math.max(0, maxCap - allocated);

      return (
        <div key={member.id} className="space-y-2">
          <div
            className={`p-4 sm:p-5 rounded-2xl border transition-all duration-200 flex flex-col md:flex-row md:items-center justify-between gap-4 ${workload.borderGlow} ${
              isSelected
                ? 'bg-gradient-to-r from-indigo-50/80 via-white to-indigo-50/30 dark:from-indigo-950/50 dark:via-slate-900 dark:to-indigo-950/20 border-indigo-500 shadow-md ring-1 ring-indigo-500/20'
                : isMatch
                ? 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-800/80 hover:shadow-xs'
                : 'bg-slate-50 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 opacity-40'
            }`}
          >
            <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
              {subReports.length > 0 ? (
                <button
                  type="button"
                  aria-label={member.expanded ? `Collapse ${member.name}'s ${subReports.length} direct reports` : `Expand ${member.name}'s ${subReports.length} direct reports`}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleExpand(member.id);
                  }}
                  className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-500 dark:text-slate-400 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500 shrink-0 transition-colors"
                >
                  {member.expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </button>
              ) : (
                <span className="w-7 sm:w-8 shrink-0" aria-hidden="true" />
              )}

              <button
                type="button"
                aria-pressed={isSelected}
                aria-label={`View details for ${member.name}, ${member.title}, ${member.department}. Status: ${member.status}, Workload: ${workload.label} (${Math.round((allocated / maxCap) * 100)}%)`}
                onClick={() => setSelectedMemberId(member.id)}
                className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1 text-left rounded-xl p-1 -m-1 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500 group"
              >
                <div className="relative shrink-0">
                  <img
                    src={member.avatar}
                    alt=""
                    aria-hidden="true"
                    className="w-12 h-12 rounded-full object-cover ring-2 ring-slate-200 dark:ring-slate-700 group-hover:ring-indigo-500/50 transition-all shadow-xs"
                  />
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-slate-900 ${workload.barColor}`}
                    title={`Workload status: ${workload.label}`}
                  />
                </div>

                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate tracking-tight group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                      {member.name}
                    </h3>
                    <span className={`px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded-md border ${
                      member.status === 'active'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60'
                        : 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/60'
                    }`}>
                      {member.status}
                    </span>
                    <span className={`px-2 py-0.5 text-[10px] font-bold rounded-md border ${workload.color}`}>
                      {workload.label} ({Math.round((allocated / maxCap) * 100)}%)
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-indigo-700 dark:text-indigo-400">{member.title}</span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="truncate text-slate-600 dark:text-slate-400">{member.department}</span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/60 dark:border-slate-700/60">
                      {member.assignedRole || 'Workspace Editor'}
                    </span>
                  </div>
                </div>
              </button>
            </div>

            <div className="flex items-center justify-between md:justify-end gap-3 sm:gap-4 shrink-0 pl-11 md:pl-0 pt-3 md:pt-0 border-t md:border-t-0 border-slate-100 dark:border-slate-800">
              {/* Capacity meter */}
              <div className="flex flex-col items-start md:items-end text-left md:text-right space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-semibold text-slate-800 dark:text-slate-200">
                    {allocated}h <span className="text-slate-400 font-normal">/ {maxCap}h</span>
                  </span>
                  <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-medium">
                    ({remaining}h free)
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-valuenow={allocated}
                  aria-valuemin={0}
                  aria-valuemax={maxCap}
                  aria-label={`${member.name} workload: ${allocated} of ${maxCap} hours`}
                  className="w-28 sm:w-32 bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden border border-slate-200/60 dark:border-slate-700/60"
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${workload.barColor}`}
                    style={{ width: `${Math.min(100, (allocated / maxCap) * 100)}%` }}
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedManagerId(member.id);
                    setShowAddModal(true);
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-600 rounded-lg hover:bg-indigo-50/60 dark:hover:bg-indigo-950/50 transition-colors shadow-2xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
                  aria-label={`Add direct report under ${member.name}`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Add Report</span>
                </button>

                {member.managerId !== null && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMemberToDelete(member);
                    }}
                    className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors border border-transparent hover:border-red-200 dark:hover:border-red-800/50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-red-500"
                    aria-label={`Remove ${member.name} from organization`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {member.expanded && subReports.length > 0 && (
            <div className="pl-4 sm:pl-8 border-l-2 border-indigo-200 dark:border-indigo-900/40 space-y-2 mt-2">
              {renderMemberTree(member.id)}
            </div>
          )}
        </div>
      );
    });
  };

  const selectedMaxCap = selectedMember?.maxCapacityHours || 40;
  const selectedAllocated = selectedMember?.allocatedHours || 30;
  const selectedRemaining = Math.max(0, selectedMaxCap - selectedAllocated);
  const selectedWorkload = getWorkloadStatus(selectedAllocated, selectedMaxCap);

  const filteredCount = teamMembers.filter(
    (m) =>
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.department.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (m.assignedRole && m.assignedRole.toLowerCase().includes(searchQuery.toLowerCase()))
  ).length;

  return (
    <div className="flex-1 flex overflow-hidden bg-slate-50 dark:bg-slate-950 relative">
      {/* Main Hierarchy Tree Pane */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Top Header */}
        <div className="px-4 sm:px-6 py-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5">
            <h1 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              Team Hierarchy & Capacity Heatmap
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Color-coded heatmap highlights relative workload status across organizational reporting nodes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
              <Search className="w-3.5 h-3.5 shrink-0" />
              <input
                id="team-search"
                type="text"
                placeholder="Search by name or role..."
                aria-label="Search personnel by name, role, or department"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-transparent text-xs text-slate-900 dark:text-white placeholder-slate-500 dark:placeholder-slate-400 focus:outline-hidden w-36 sm:w-48"
              />
            </div>

            <button
              type="button"
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
              aria-label="Export organizational chart as CSV file"
            >
              <Download className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span className="hidden sm:inline">Export CSV</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedManagerId(null);
                setShowAddModal(true);
              }}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors shadow-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <Plus className="w-4 h-4" />
              <span>Add Executive Root</span>
            </button>
          </div>
        </div>

        {/* Heatmap Legend Bar */}
        <div className="bg-slate-100 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-amber-500" />
            <span className="font-semibold text-slate-700 dark:text-slate-300">Capacity Heatmap Legend:</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-emerald-500 inline-block" /> Optimal (&lt;75%)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-amber-500 inline-block" /> High Load (75-90%)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-red-500 inline-block" /> Overloaded (&gt;90%)
            </span>
          </div>
        </div>

        {/* Tree List */}
        <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-4 max-w-4xl mx-auto w-full">
          {filteredCount > 0 ? (
            renderMemberTree(null)
          ) : (
            <div className="py-16 text-center space-y-3">
              <Users className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto" />
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">No personnel match "{searchQuery}"</h3>
              <p className="text-xs text-slate-500">Try searching by a different name, department, or assigned role.</p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                Clear Search Filter
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Personnel Details Modal (Converted from side panel) */}
      {selectedMember && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-fade-in"
          onClick={() => setSelectedMemberId(null)}
          role="presentation"
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="member-modal-title"
            aria-label={`Personnel details for ${selectedMember.name}`}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden animate-scale-in"
          >
            {/* Modal Header */}
            <div className="p-4 sm:p-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-950/70 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 border border-indigo-200/50 dark:border-indigo-800/50" aria-hidden="true">
                  <Shield className="w-4 h-4" />
                </div>
                <div>
                  <h2 id="member-modal-title" className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    Team Member Profile
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Personnel specification & capacity analytics
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMemberId(null)}
                aria-label="Close modal"
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body: Selected Element (div:nth-of-type(2)) */}
            <div className="p-4 sm:p-6 space-y-6 overflow-y-auto flex-1 scrollbar-thin">
              {/* Profile Header */}
              <div className="flex items-center gap-4">
                <div className="relative shrink-0">
                  <img
                    src={selectedMember.avatar}
                    alt={selectedMember.name}
                    className="w-16 h-16 rounded-full object-cover ring-4 ring-indigo-500/20 shadow-md"
                  />
                  <span
                    className={`absolute bottom-0 right-0 w-4 h-4 rounded-full border-2 border-white dark:border-slate-900 ${selectedWorkload.barColor}`}
                    title={`Workload status: ${selectedWorkload.label}`}
                  />
                </div>
                <div className="space-y-1 min-w-0 flex-1">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">{selectedMember.name}</h3>
                  <div className="text-xs font-semibold text-indigo-700 dark:text-indigo-400 truncate">{selectedMember.title}</div>
                  <div className="text-xs text-slate-600 dark:text-slate-400 truncate">{selectedMember.department}</div>
                </div>
              </div>

              <div className="space-y-1 text-xs text-slate-700 dark:text-slate-300 font-mono bg-slate-50 dark:bg-slate-950 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                <div className="truncate">Email: {selectedMember.email}</div>
                <div>Status: <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{selectedMember.status}</span></div>
              </div>

              {/* Assigned Role */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Assigned RBAC Role</span>
                </div>
                <div className="p-3 bg-indigo-50 dark:bg-indigo-950/60 rounded-xl border border-indigo-200 dark:border-indigo-900/50 flex items-center justify-between">
                  <span className="text-xs font-semibold text-indigo-900 dark:text-indigo-200">
                    {selectedMember.assignedRole || 'Workspace Editor'}
                  </span>
                  <span className="text-[10px] bg-indigo-200/60 dark:bg-indigo-900 text-indigo-800 dark:text-indigo-300 px-2 py-0.5 rounded font-medium">
                    Active
                  </span>
                </div>
              </div>

              {/* Remaining Capacity with Heatmap status */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <BatteryCharging className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Workload Capacity</span>
                  </span>
                  <span className={`px-2 py-0.5 text-[10px] font-bold rounded-md ${selectedWorkload.color}`}>
                    {selectedWorkload.label}
                  </span>
                </div>
                <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-400">Allocated / Max Capacity</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {selectedAllocated}h / {selectedMaxCap}h per week
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-valuenow={selectedAllocated}
                    aria-valuemin={0}
                    aria-valuemax={selectedMaxCap}
                    aria-label={`Weekly capacity for ${selectedMember.name}: ${selectedAllocated} of ${selectedMaxCap} hours`}
                    className="w-full bg-slate-200 dark:bg-slate-800 h-2 rounded-full overflow-hidden"
                  >
                    <div
                      className={`h-full rounded-full ${selectedWorkload.barColor}`}
                      style={{ width: `${(selectedAllocated / selectedMaxCap) * 100}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400">
                    <span>Remaining Capacity:</span>
                    <span className="font-mono font-bold text-indigo-700 dark:text-indigo-400">
                      {selectedRemaining} hours available
                    </span>
                  </div>
                </div>
              </div>

              {/* Active Projects */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <FolderGit2 className="w-3.5 h-3.5 text-blue-500" />
                  <span>Active Projects & Specifications</span>
                </div>
                <div className="space-y-1.5">
                  {selectedMember.activeProjects && selectedMember.activeProjects.length > 0 ? (
                    selectedMember.activeProjects.map((proj) => (
                      <div
                        key={proj}
                        className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 flex items-center justify-between"
                      >
                        <span className="truncate mr-2">{proj}</span>
                        <span className="text-[10px] text-indigo-700 dark:text-indigo-400 font-mono shrink-0">In Progress</span>
                      </div>
                    ))
                  ) : (
                    <div className="text-xs text-slate-400 p-3 bg-slate-50 dark:bg-slate-950 rounded-xl">No active projects assigned.</div>
                  )}
                </div>
              </div>

              {/* Skills */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Expertise & Skills</div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedMember.skills.map((skill) => (
                    <span
                      key={skill}
                      className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-medium"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              {/* Skill Proficiency Radar Chart */}
              <div className="pt-2">
                <RadarChart skills={selectedMember.skills} />
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-3.5 sm:p-4 bg-slate-50/80 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">ID: {selectedMember.id}</span>
              <button
                type="button"
                onClick={() => setSelectedMemberId(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                Close Details
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {memberToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-sm p-6 space-y-4 text-center">
            <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-950 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto" aria-hidden="true">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 id="delete-dialog-title" className="text-base font-bold text-slate-900 dark:text-white">Remove Team Member?</h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Are you sure you want to remove <strong>{memberToDelete.name}</strong> from the organization tree? Direct reports will be reallocated.
              </p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setMemberToDelete(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteMember}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors shadow-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-red-500"
              >
                Confirm Removal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Team Member Modal */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-member-dialog-title"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h2 id="add-member-dialog-title" className="text-base font-bold text-slate-900 dark:text-white">
                {selectedManagerId ? 'Add Direct Report' : 'Add Executive Root'}
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Close dialog"
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddMember} className="space-y-4">
              <div>
                <label htmlFor="member-fullname" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Full Name</label>
                <input
                  id="member-fullname"
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Jordan Lee"
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label htmlFor="member-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Job Title</label>
                <input
                  id="member-title"
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Senior Backend Engineer"
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label htmlFor="member-department" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Department</label>
                <select
                  id="member-department"
                  value={newDepartment}
                  onChange={(e) => setNewDepartment(e.target.value)}
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="Executive Leadership">Executive Leadership</option>
                  <option value="Executive Engineering">Executive Engineering</option>
                  <option value="Core Infrastructure">Core Infrastructure</option>
                  <option value="Cloud Infrastructure">Cloud Infrastructure</option>
                  <option value="Security & Compliance">Security & Compliance</option>
                </select>
              </div>

              <div>
                <label htmlFor="member-rbac-role" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Assigned RBAC Role</label>
                <select
                  id="member-rbac-role"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="Platform Administrator">Platform Administrator</option>
                  <option value="Engineering Manager">Engineering Manager</option>
                  <option value="Workspace Editor">Workspace Editor</option>
                  <option value="Read-Only Viewer">Read-Only Viewer</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="member-allocated" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Allocated Hours (Weekly)</label>
                  <input
                    id="member-allocated"
                    type="number"
                    min="0"
                    max="60"
                    value={newAllocated}
                    onChange={(e) => setNewAllocated(e.target.value)}
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="member-max-capacity" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Max Capacity</label>
                  <input
                    id="member-max-capacity"
                    type="text"
                    disabled
                    value="40 hours"
                    className="w-full text-xs bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-500 dark:text-slate-400 font-mono"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="member-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Corporate Email</label>
                <input
                  id="member-email"
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="jordan.lee@nexuspm.enterprise"
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label htmlFor="member-skills" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Skills (comma separated)</label>
                <input
                  id="member-skills"
                  type="text"
                  value={newSkills}
                  onChange={(e) => setNewSkills(e.target.value)}
                  placeholder="Go, Kubernetes, Distributed Systems"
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
                  Save Team Member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
