/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  LayoutDashboard,
  FileText,
  Calendar,
  Workflow,
  ShieldCheck,
  TrendingUp,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Activity,
  Edit3,
  Zap,
  LayoutList,
  LayoutGrid,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import { DocumentItem, CalendarEvent, WorkflowRule } from '../types';
import { WorkspaceActivityBarChart } from './WorkspaceActivityBarChart';

interface DashboardViewProps {
  documents: DocumentItem[];
  events: CalendarEvent[];
  workflows: WorkflowRule[];
  onSelectView: (view: any) => void;
  onSelectDocument?: (id: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  documents,
  events,
  workflows,
  onSelectView,
  onSelectDocument,
}) => {
  const [cardLayoutMode, setCardLayoutMode] = useState<'stack' | 'scroll'>('stack');
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const updateScrollState = () => {
    if (scrollContainerRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollContainerRef.current;
      setCanScrollLeft(scrollLeft > 6);
      setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 6);
    }
  };

  useEffect(() => {
    updateScrollState();
    const handleResize = () => updateScrollState();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [cardLayoutMode, documents.length]);

  const handleScrollLeft = () => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollBy({ left: -320, behavior: 'smooth' });
    }
  };

  const handleScrollRight = () => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollBy({ left: 320, behavior: 'smooth' });
    }
  };
  const activeWorkflowsCount = workflows.filter((w) => w.active).length;
  const totalRuns = workflows.reduce((acc, w) => acc + w.runCount, 0);

  // Generate recent activity feed items from documents and events
  const activityFeed = [
    {
      id: 'act_1',
      type: 'doc_edit',
      title: 'Updated specification "Executive Roadmap 2026"',
      author: 'Alex Vance',
      time: '12 mins ago',
      icon: Edit3,
      color: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300',
    },
    {
      id: 'act_2',
      type: 'workflow',
      title: 'Automation rule triggered: Auto-Assign High Priority',
      author: 'System Worker',
      time: '45 mins ago',
      icon: Zap,
      color: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
    },
    {
      id: 'act_3',
      type: 'calendar',
      title: 'Synced Google Calendar event "Executive Architecture Review"',
      author: 'Sarah Chen',
      time: '2 hours ago',
      icon: Calendar,
      color: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
    },
    {
      id: 'act_4',
      type: 'doc_create',
      title: 'Created new document "API Gateway & Event Bus Spec"',
      author: 'Sarah Chen',
      time: 'Yesterday',
      icon: FileText,
      color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
    },
  ];

  // Helper for tag color schemes with WCAG AAA / AA contrast ratios
  const getTagBadgeStyle = (tag: string) => {
    const t = tag.toLowerCase();
    if (t.includes('prod') || t.includes('complete') || t.includes('approved')) {
      return 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
    }
    if (t.includes('arch') || t.includes('spec') || t.includes('core')) {
      return 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800';
    }
    if (t.includes('sec') || t.includes('rbac') || t.includes('audit')) {
      return 'bg-purple-50 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800';
    }
    if (t.includes('draft') || t.includes('review') || t.includes('wip')) {
      return 'bg-amber-50 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800';
    }
    return 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';
  };

  const handleCardClick = (docId: string) => {
    if (onSelectDocument) {
      onSelectDocument(docId);
    } else {
      onSelectView('workspace');
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-slate-50 dark:bg-slate-950 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-6 sm:space-y-8">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-indigo-900 via-slate-900 to-indigo-950 rounded-2xl p-6 sm:p-8 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2">
          <span className="inline-block px-3 py-1 bg-indigo-500/30 border border-indigo-400/30 text-indigo-200 rounded-full text-xs font-semibold uppercase tracking-wider">
            Enterprise Workspace
          </span>
          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight">NexusPM Executive Dashboard</h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
            Monitor real-time workspace productivity, bi-directional calendar sync status, automation pipeline throughput, and role-based security policies.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onSelectView('workspace')}
            className="px-4 py-2.5 text-xs font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 transition-colors shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white min-h-[40px]"
          >
            Open Workspace
          </button>
          <button
            type="button"
            onClick={() => onSelectView('maps')}
            className="px-4 py-2.5 text-xs font-semibold text-slate-100 bg-white/10 border border-white/20 rounded-xl hover:bg-white/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white min-h-[40px]"
          >
            Global Office Map
          </button>
          <button
            type="button"
            onClick={() => onSelectView('calendar')}
            className="px-4 py-2.5 text-xs font-semibold text-slate-100 bg-white/10 border border-white/20 rounded-xl hover:bg-white/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white min-h-[40px]"
          >
            View Calendar Sync
          </button>
        </div>
      </div>

      {/* KPI Cards (Accessible Buttons) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <button
          type="button"
          onClick={() => onSelectView('workspace')}
          aria-label={`Workspace Documents: ${documents.length}. Click to view workspace.`}
          className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs hover:border-indigo-500 transition-all space-y-3 group text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Workspace Documents</span>
            <FileText className="w-5 h-5 text-indigo-600 dark:text-indigo-400 group-hover:scale-110 transition-transform shrink-0" aria-hidden="true" />
          </div>
          <div className="text-3xl font-bold text-slate-900 dark:text-white font-mono">{documents.length}</div>
          <div className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400 font-medium">
            <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
            <span>+12% vs last week</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectView('calendar')}
          aria-label={`Calendar Sync Events: ${events.length}. Click to view calendar.`}
          className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs hover:border-blue-500 transition-all space-y-3 group text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Calendar Sync Events</span>
            <Calendar className="w-5 h-5 text-blue-600 dark:text-blue-400 group-hover:scale-110 transition-transform shrink-0" aria-hidden="true" />
          </div>
          <div className="text-3xl font-bold text-slate-900 dark:text-white font-mono">{events.length}</div>
          <div className="flex items-center gap-1.5 text-xs text-blue-700 dark:text-blue-400 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Google & Outlook Synced</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectView('workflows')}
          aria-label={`Automation Throughput: ${totalRuns} runs. Click to view workflows.`}
          className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs hover:border-amber-500 transition-all space-y-3 group text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Automation Throughput</span>
            <Workflow className="w-5 h-5 text-amber-600 dark:text-amber-400 group-hover:scale-110 transition-transform shrink-0" aria-hidden="true" />
          </div>
          <div className="text-3xl font-bold text-slate-900 dark:text-white font-mono">{totalRuns}</div>
          <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
            <span>{activeWorkflowsCount} active rules running</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectView('rbac')}
          aria-label="Security & RBAC: 4 Roles configured. Click to view permission matrix."
          className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs hover:border-purple-500 transition-all space-y-3 group text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Security & RBAC</span>
            <ShieldCheck className="w-5 h-5 text-purple-600 dark:text-purple-400 group-hover:scale-110 transition-transform shrink-0" aria-hidden="true" />
          </div>
          <div className="text-3xl font-bold text-slate-900 dark:text-white font-mono">4 Roles</div>
          <div className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>SOC2 Type II Compliant</span>
          </div>
        </button>
      </div>

      {/* 7-Day Workspace Activity Levels D3 Bar Chart Section */}
      <WorkspaceActivityBarChart
        documents={documents}
        events={events}
        onSelectView={onSelectView}
      />

      {/* Recent Documents & Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8 min-w-0">
        {/* Specification Cards Container - Responsive Design Techniques */}
        <div className="@container lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 @[580px]:p-6 shadow-xs space-y-5 transition-all duration-300 min-w-0">
          {/* Section Header: Responsive Controls & Fluid Layout */}
          <div className="flex flex-col @[540px]:flex-row @[540px]:items-center justify-between gap-3.5 pb-4 border-b border-slate-100 dark:border-slate-800/80 min-w-0">
            <div className="space-y-1 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/80 px-2 py-0.5 rounded-sm border border-indigo-200/60 dark:border-indigo-800/60">
                  Workspace Repository
                </span>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {documents.length} specifications
                </span>
              </div>
              <h2 className="text-base sm:text-lg @[540px]:text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                Recent Workspace Specifications
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-xl">
                Collaborative architecture blueprints, engineering RFCs, and security specifications.
              </p>
            </div>

            {/* Responsive Layout Controls & Actions */}
            <div className="flex items-center gap-2 self-start @[540px]:self-center shrink-0">
              {/* Layout Switcher (Stack vs Carousel) */}
              <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200/80 dark:border-slate-700/80" role="group" aria-label="Card layout mode">
                <button
                  type="button"
                  onClick={() => setCardLayoutMode('stack')}
                  aria-pressed={cardLayoutMode === 'stack'}
                  aria-label="Vertical Stack Layout"
                  title="Vertical Stack Layout (Stacked rows)"
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-all ${
                    cardLayoutMode === 'stack'
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <LayoutList className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden @[640px]:inline">Stack</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCardLayoutMode('scroll')}
                  aria-pressed={cardLayoutMode === 'scroll'}
                  aria-label="Horizontal Scrolling Carousel"
                  title="Horizontal Scrolling Carousel with min-width constraints"
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-all ${
                    cardLayoutMode === 'scroll'
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden @[640px]:inline">Cards</span>
                </button>
              </div>

              {/* Scroll Controls (Visible in Scroll Mode) */}
              {cardLayoutMode === 'scroll' && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleScrollLeft}
                    disabled={!canScrollLeft}
                    aria-label="Scroll left"
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={handleScrollRight}
                    disabled={!canScrollRight}
                    aria-label="Scroll right"
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              {/* View All Specs Button */}
              <button
                type="button"
                onClick={() => onSelectView('workspace')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 @[540px]:px-3.5 @[540px]:py-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50/70 hover:bg-indigo-100/90 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 border border-indigo-200/70 dark:border-indigo-800/60 rounded-xl transition-all shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 whitespace-nowrap"
                aria-label="View all workspace documents"
              >
                <span>View All</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* MODE 1: Horizontal Scrolling Carousel with Min-Width Constraints */}
          {cardLayoutMode === 'scroll' ? (
            <div className="space-y-2">
              <div
                ref={scrollContainerRef}
                onScroll={updateScrollState}
                tabIndex={0}
                aria-label="Horizontally scrollable document cards container"
                className="overflow-x-auto flex gap-4 pb-3 pt-1 snap-x snap-mandatory scroll-smooth min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-xl"
              >
                {documents.map((doc, idx) => (
                  <div
                    key={doc.id}
                    onClick={() => handleCardClick(doc.id)}
                    className="group relative bg-slate-50/80 dark:bg-slate-950/40 hover:bg-white dark:hover:bg-slate-850/90 rounded-xl border border-slate-200/80 dark:border-slate-800 hover:border-indigo-400/80 dark:hover:border-indigo-500/70 p-4 sm:p-5 transition-all duration-200 shadow-2xs hover:shadow-md cursor-pointer flex flex-col justify-between gap-3.5 min-w-[280px] sm:min-w-[320px] max-w-[360px] flex-1 shrink-0 snap-start"
                  >
                    {/* Top Anchor & Status */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className="w-9 h-9 rounded-xl bg-indigo-100/80 dark:bg-indigo-950/90 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60 flex items-center justify-center shrink-0 group-hover:scale-105 group-hover:bg-indigo-600 group-hover:text-white transition-all shadow-2xs"
                          aria-hidden="true"
                        >
                          <FileText className="w-4 h-4" />
                        </div>
                        <div className="flex items-center gap-1.5">
                          {idx === 0 && (
                            <span className="text-[10px] font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-100/90 dark:bg-emerald-950/90 border border-emerald-300 dark:border-emerald-700 px-1.5 py-0.5 rounded uppercase tracking-wide">
                              Current
                            </span>
                          )}
                          {doc.isFavorite && (
                            <span className="text-[10px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-100/90 dark:bg-amber-950/90 border border-amber-300 dark:border-amber-700 px-1.5 py-0.5 rounded">
                              Favorite
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Title & Preview Content */}
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white tracking-tight line-clamp-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                          {doc.title}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1 leading-relaxed">
                          {doc.content.replace(/^#+ .*\n*/, '').slice(0, 95)}...
                        </p>
                      </div>
                    </div>

                    {/* Metadata & Actions */}
                    <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800/80 space-y-3">
                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <div className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                          <span className="w-4 h-4 rounded-full bg-indigo-200 dark:bg-indigo-900 text-indigo-800 dark:text-indigo-200 text-[9px] font-bold flex items-center justify-center">
                            {doc.author.charAt(0)}
                          </span>
                          <span className="truncate max-w-[100px]">{doc.author}</span>
                        </div>
                        <div className="flex items-center gap-1 text-[11px]">
                          <Clock className="w-3 h-3 text-slate-400" aria-hidden="true" />
                          <span>{new Date(doc.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1 truncate">
                          {doc.tags.slice(0, 2).map((tag) => (
                            <span
                              key={tag}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold tracking-wide border shadow-2xs whitespace-nowrap ${getTagBadgeStyle(tag)}`}
                            >
                              {tag}
                            </span>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCardClick(doc.id);
                          }}
                          aria-label={`Open specification ${doc.title}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300/80 dark:border-slate-700 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 dark:hover:bg-indigo-600 dark:hover:border-indigo-600 transition-all shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 whitespace-nowrap"
                        >
                          <span>Open</span>
                          <ArrowUpRight className="w-3 h-3 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Scroll status hint for touch viewports */}
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-1 px-1">
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" aria-hidden="true" />
                  <span>Min-width constrained ({documents.length} cards in swipeable row)</span>
                </span>
                <span className="font-mono text-xs">Swipe / Scroll horizontally →</span>
              </div>
            </div>
          ) : (
            /* MODE 2: Vertical Stack Layout (Adapts when viewport width is reduced) */
            <div className="space-y-3 min-w-0" role="feed" aria-label="Recent specifications vertical stack feed">
              {documents.slice(0, 4).map((doc, idx) => (
                <div
                  key={doc.id}
                  onClick={() => handleCardClick(doc.id)}
                  className="group relative bg-slate-50/70 dark:bg-slate-950/40 hover:bg-white dark:hover:bg-slate-850/80 rounded-xl border border-slate-200/80 dark:border-slate-800 hover:border-indigo-400/80 dark:hover:border-indigo-500/70 p-3.5 sm:p-4 @[580px]:p-5 transition-all duration-200 shadow-2xs hover:shadow-md cursor-pointer flex flex-col @[560px]:flex-row @[560px]:items-center justify-between gap-3 @[560px]:gap-4 min-w-0"
                >
                  {/* Left Zone: Primary Content (Title & Type Identity) */}
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    {/* Semantic Icon with Level Indicator */}
                    <div
                      className="w-9 h-9 @[560px]:w-10 @[560px]:h-10 rounded-xl bg-indigo-100/70 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60 flex items-center justify-center shrink-0 group-hover:scale-105 group-hover:bg-indigo-600 group-hover:text-white transition-all shadow-2xs mt-0.5"
                      aria-hidden="true"
                    >
                      <FileText className="w-4 h-4" />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      {/* Primary Title + Tags */}
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <h3 className="text-sm @[560px]:text-[15px] font-semibold text-slate-900 dark:text-white tracking-tight truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                          {doc.title}
                        </h3>
                        {idx === 0 && (
                          <span className="text-[10px] font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-100/90 dark:bg-emerald-950/90 border border-emerald-300 dark:border-emerald-700 px-1.5 py-0.5 rounded uppercase tracking-wide shrink-0">
                            Current
                          </span>
                        )}
                      </div>

                      {/* Secondary & Tertiary Content: Author, Timestamp, and Activity Context */}
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400 min-w-0">
                        {/* Author with Micro-Avatar */}
                        <div className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300 shrink-0">
                          <span className="w-4 h-4 rounded-full bg-indigo-200 dark:bg-indigo-900 text-indigo-800 dark:text-indigo-200 text-[9px] font-bold flex items-center justify-center">
                            {doc.author.charAt(0)}
                          </span>
                          <span className="truncate max-w-[120px]">{doc.author}</span>
                        </div>

                        <span className="text-slate-300 dark:text-slate-700 shrink-0" aria-hidden="true">•</span>

                        {/* Timestamp */}
                        <div className="flex items-center gap-1 shrink-0">
                          <Clock className="w-3 h-3 text-slate-400" aria-hidden="true" />
                          <span>Updated {new Date(doc.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
                        </div>

                        {doc.commentsCount > 0 && (
                          <>
                            <span className="text-slate-300 dark:text-slate-700 shrink-0" aria-hidden="true">•</span>
                            <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400 shrink-0">
                              {doc.commentsCount} {doc.commentsCount === 1 ? 'thread' : 'threads'}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right Zone: Categorical Tags & Primary CTA */}
                  <div className="flex flex-wrap @[560px]:flex-nowrap items-center justify-between @[560px]:justify-end gap-2.5 shrink-0 pt-2.5 @[560px]:pt-0 border-t @[560px]:border-t-0 border-slate-200/70 dark:border-slate-800/80 min-w-0">
                    {/* Semantic Tags */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {doc.tags.map((tag) => (
                        <span
                          key={tag}
                          className={`px-2 py-0.5 rounded text-[10px] @[560px]:text-[11px] font-semibold tracking-wide border shadow-2xs whitespace-nowrap ${getTagBadgeStyle(tag)}`}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>

                    {/* Explicit Call-To-Action Button */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCardClick(doc.id);
                      }}
                      aria-label={`Open specification ${doc.title}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300/80 dark:border-slate-700 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 dark:hover:bg-indigo-600 dark:hover:border-indigo-600 transition-all shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 whitespace-nowrap ml-auto @[560px]:ml-0"
                    >
                      <span>Open Spec</span>
                      <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Activity Feed Widget */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 sm:p-7 shadow-xs space-y-6 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800/80">
              <div className="space-y-0.5">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
                  Audit Stream
                </span>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Activity className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />
                  <span>Recent Activity</span>
                </h2>
              </div>
              <span className="text-[11px] font-mono font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-800 px-2 py-0.5 rounded-full">
                Live Feed
              </span>
            </div>

            <div className="space-y-3">
              {activityFeed.map((act) => {
                const Icon = act.icon;
                return (
                  <div key={act.id} className="flex items-start gap-3 p-3 bg-slate-50/80 dark:bg-slate-950/60 rounded-xl border border-slate-200/70 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${act.color}`} aria-hidden="true">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white leading-snug break-words">{act.title}</div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-medium text-slate-700 dark:text-slate-300">{act.author}</span>
                        <span className="font-mono text-slate-400 dark:text-slate-500">{act.time}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono text-[11px]">Real-time synchronization</span>
            <button
              type="button"
              onClick={() => onSelectView('workflows')}
              className="text-indigo-600 dark:text-indigo-400 hover:underline font-semibold"
            >
              View Logs
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

