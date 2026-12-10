/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Dialog } from './ui/Dialog';
import {
  GraduationCap,
  Plus,
  RefreshCw,
  ExternalLink,
  Search,
  CheckCircle2,
  AlertCircle,
  X,
  BookOpen,
  Users,
  Calendar,
  Clock,
  Trash2,
  MessageSquare,
  FileText,
  Award,
  Sparkles,
  Link as LinkIcon,
  Copy,
  Check,
  Building,
  ShieldAlert,
} from 'lucide-react';
import {
  GoogleClassroomCourse,
  GoogleClassroomCourseWork,
  GoogleClassroomAnnouncement,
  GoogleClassroomTeacher,
  GoogleClassroomStudent,
  Workspace,
} from '../types';
import {
  listGoogleClassroomCourses,
  createGoogleClassroomCourse,
  deleteGoogleClassroomCourse,
  listGoogleClassroomCourseWork,
  createGoogleClassroomCourseWork,
  deleteGoogleClassroomCourseWork,
  listGoogleClassroomAnnouncements,
  createGoogleClassroomAnnouncement,
  listGoogleClassroomTeachers,
  listGoogleClassroomStudents,
  PRESET_COURSES,
  ClassroomApiError,
} from '../services/classroomService';
import { signInWithGoogle, getAccessToken, subscribeToAuthState, isGoogleAuthenticated, onTokenExpiry } from '../services/googleAuth';
import { logWorkspaceActivity } from '../services/firebase';

interface GoogleClassroomViewProps {
  workspaces?: Workspace[];
}

export const GoogleClassroomView: React.FC<GoogleClassroomViewProps> = ({
  workspaces = [],
}) => {
  const [courses, setCourses] = useState<GoogleClassroomCourse[]>(PRESET_COURSES);
  const [selectedCourse, setSelectedCourse] = useState<GoogleClassroomCourse>(PRESET_COURSES[0]);
  const [activeTab, setActiveTab] = useState<'coursework' | 'announcements' | 'roster' | 'details'>('coursework');
  
  const [courseWork, setCourseWork] = useState<GoogleClassroomCourseWork[]>([]);
  const [announcements, setAnnouncements] = useState<GoogleClassroomAnnouncement[]>([]);
  const [teachers, setTeachers] = useState<GoogleClassroomTeacher[]>([]);
  const [students, setStudents] = useState<GoogleClassroomStudent[]>([]);

  const [loading, setLoading] = useState(false);
  const [subLoading, setSubLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Authentication State
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(isGoogleAuthenticated());
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Modals
  const [showCreateCourseModal, setShowCreateCourseModal] = useState(false);
  const [showCreateWorkModal, setShowCreateWorkModal] = useState(false);
  const [showAnnouncementModal, setShowAnnouncementModal] = useState(false);

  // Destructive Action Confirmation Dialog States (MANDATORY per Workspace guidelines)
  const [courseToDelete, setCourseToDelete] = useState<GoogleClassroomCourse | null>(null);
  const [courseWorkToDelete, setCourseWorkToDelete] = useState<GoogleClassroomCourseWork | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Form states
  const [newCourseName, setNewCourseName] = useState('');
  const [newCourseSection, setNewCourseSection] = useState('Core Engineering Cohort');
  const [newCourseDesc, setNewCourseDesc] = useState('');
  const [newCourseRoom, setNewCourseRoom] = useState('Virtual Room Alpha');

  const [newWorkTitle, setNewWorkTitle] = useState('');
  const [newWorkDesc, setNewWorkDesc] = useState('');
  const [newWorkPoints, setNewWorkPoints] = useState('100');
  const [newWorkDueDays, setNewWorkDueDays] = useState('7');

  const [newAnnouncementText, setNewAnnouncementText] = useState('');

  // Handle Central Auth State
  useEffect(() => {
    const unsub = subscribeToAuthState((user, hasToken) => {
      const authed = hasToken || Boolean(user);
      setIsAuthenticated(authed);
      if (!authed) {
        setAuthError(null);
      }
    });
    return () => unsub();
  }, []);

  // Fetch Courses
  const fetchCourses = async () => {
    setLoading(true);
    setAuthError(null);
    try {
      const data = await listGoogleClassroomCourses();
      setCourses(data);
      if (data.length > 0 && !data.some((c) => c.id === selectedCourse?.id)) {
        setSelectedCourse(data[0]);
      }
    } catch (err: any) {
      if (err instanceof ClassroomApiError && err.status === 401) {
        setIsAuthenticated(false);
        setAuthError('Google session expired. Please sign in to reconnect Google Classroom.');
      } else {
        setAuthError(err.message || 'Unable to sync Classroom courses.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCourses();
  }, [isAuthenticated]);

  // Fetch course details when selectedCourse changes
  useEffect(() => {
    if (!selectedCourse) return;

    const fetchSubData = async () => {
      setSubLoading(true);
      try {
        const [cwData, annData, tData, sData] = await Promise.all([
          listGoogleClassroomCourseWork(selectedCourse.id),
          listGoogleClassroomAnnouncements(selectedCourse.id),
          listGoogleClassroomTeachers(selectedCourse.id),
          listGoogleClassroomStudents(selectedCourse.id),
        ]);
        setCourseWork(cwData);
        setAnnouncements(annData);
        setTeachers(tData);
        setStudents(sData);
      } catch (err) {
        console.warn('Error loading course details:', err);
      } finally {
        setSubLoading(false);
      }
    };

    fetchSubData();
  }, [selectedCourse]);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
      setIsAuthenticated(true);
      await fetchCourses();
    } catch (err: any) {
      setAuthError(err.message || 'Authentication with Google failed.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleCopyCode = (code?: string) => {
    if (!code) return;
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  // Create Course Handler
  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCourseName.trim()) return;

    setLoading(true);
    try {
      const created = await createGoogleClassroomCourse({
        name: newCourseName.trim(),
        section: newCourseSection.trim(),
        description: newCourseDesc.trim(),
        room: newCourseRoom.trim(),
      });

      setCourses([created, ...courses]);
      setSelectedCourse(created);
      setShowCreateCourseModal(false);
      setNewCourseName('');
      setNewCourseDesc('');

      logWorkspaceActivity({
        type: 'workflow_trigger',
        title: `Classroom Course Created: ${created.name}`,
        description: `New course published with code ${created.enrollmentCode || 'PENDING'}`,
        workspaceName: selectedCourse?.workspaceName || 'Platform Engineering',
        actorName: 'Course Administrator',
        severity: 'success',
      }).catch(() => {});
    } catch (err: any) {
      alert(`Could not create course: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Confirm and Execute Course Deletion / Archival (Destructive action confirmation requirement)
  const confirmDeleteCourse = async () => {
    if (!courseToDelete) return;
    setIsDeleting(true);
    try {
      await deleteGoogleClassroomCourse(courseToDelete.id);
      const remaining = courses.filter((c) => c.id !== courseToDelete.id);
      setCourses(remaining);
      if (selectedCourse?.id === courseToDelete.id) {
        setSelectedCourse(remaining[0] || null);
      }

      logWorkspaceActivity({
        type: 'workflow_trigger',
        title: `Course Archived: ${courseToDelete.name}`,
        description: 'Course removed from active curriculum',
        actorName: 'Course Administrator',
        severity: 'warning',
      }).catch(() => {});

      setCourseToDelete(null);
    } catch (err: any) {
      alert(`Failed to delete course: ${err.message}`);
    } finally {
      setIsDeleting(false);
    }
  };

  // Create CourseWork (Assignment) Handler
  const handleCreateCourseWork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse || !newWorkTitle.trim()) return;

    setSubLoading(true);
    try {
      const days = parseInt(newWorkDueDays, 10) || 7;
      const targetDate = new Date();
      targetDate.setDate(targetDate.getDate() + days);

      const created = await createGoogleClassroomCourseWork(selectedCourse.id, {
        title: newWorkTitle.trim(),
        description: newWorkDesc.trim(),
        maxPoints: parseInt(newWorkPoints, 10) || 100,
        dueDate: {
          year: targetDate.getFullYear(),
          month: targetDate.getMonth() + 1,
          day: targetDate.getDate(),
        },
        dueTime: { hours: 23, minutes: 59 },
      });

      setCourseWork([created, ...courseWork]);
      setShowCreateWorkModal(false);
      setNewWorkTitle('');
      setNewWorkDesc('');

      logWorkspaceActivity({
        type: 'document_change',
        title: `Assignment Published: ${created.title}`,
        description: `Due in ${days} days for course "${selectedCourse.name}"`,
        workspaceName: selectedCourse.workspaceName || 'Training',
        actorName: 'Course Instructor',
        severity: 'info',
      }).catch(() => {});
    } catch (err: any) {
      alert(`Could not create assignment: ${err.message}`);
    } finally {
      setSubLoading(false);
    }
  };

  // Confirm and Execute Assignment Deletion (Destructive action confirmation requirement)
  const confirmDeleteCourseWork = async () => {
    if (!courseWorkToDelete || !selectedCourse) return;
    setIsDeleting(true);
    try {
      await deleteGoogleClassroomCourseWork(selectedCourse.id, courseWorkToDelete.id);
      setCourseWork(courseWork.filter((cw) => cw.id !== courseWorkToDelete.id));

      logWorkspaceActivity({
        type: 'document_change',
        title: `Assignment Deleted: ${courseWorkToDelete.title}`,
        description: `Removed from "${selectedCourse.name}"`,
        actorName: 'Course Instructor',
        severity: 'warning',
      }).catch(() => {});

      setCourseWorkToDelete(null);
    } catch (err: any) {
      alert(`Failed to delete assignment: ${err.message}`);
    } finally {
      setIsDeleting(false);
    }
  };

  // Post Announcement Handler
  const handlePostAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse || !newAnnouncementText.trim()) return;

    setSubLoading(true);
    try {
      const created = await createGoogleClassroomAnnouncement(
        selectedCourse.id,
        newAnnouncementText.trim()
      );
      setAnnouncements([created, ...announcements]);
      setShowAnnouncementModal(false);
      setNewAnnouncementText('');

      logWorkspaceActivity({
        type: 'document_change',
        title: `Class Announcement Posted`,
        description: `Update broadcasted to students in "${selectedCourse.name}"`,
        actorName: 'Course Instructor',
        severity: 'info',
      }).catch(() => {});
    } catch (err: any) {
      alert(`Could not post announcement: ${err.message}`);
    } finally {
      setSubLoading(false);
    }
  };

  const filteredCourses = courses.filter((c) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      (c.section && c.section.toLowerCase().includes(q)) ||
      (c.room && c.room.toLowerCase().includes(q)) ||
      (c.enrollmentCode && c.enrollmentCode.toLowerCase().includes(q))
    );
  });

  return (
    <div className="flex-1 flex flex-col bg-slate-50 dark:bg-slate-950 overflow-hidden font-sans">
      {/* Top Header */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-500 shadow-xs">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span>Google Classroom Hub</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                Official Workspace API
              </span>
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Manage courses, coursework assignments, student rosters, and training curriculum across workspaces.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {isAuthenticated ? (
            <div className="flex items-center gap-2 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 px-3 py-1.5 rounded-lg text-xs text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              <span className="font-medium">Google Connected</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              disabled={isSigningIn}
              className="gsi-material-button inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 shadow-xs transition-all disabled:opacity-50"
            >
              <svg className="w-4 h-4" viewBox="0 0 48 48">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
              </svg>
              <span>{isSigningIn ? 'Connecting...' : 'Sign in with Google'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={fetchCourses}
            disabled={loading}
            className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
            title="Refresh Courses"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-indigo-500' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => setShowCreateCourseModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Create Course</span>
          </button>
        </div>
      </div>

      {authError && (
        <div className="bg-amber-500/10 border-b border-amber-500/20 px-6 py-2.5 text-xs text-amber-700 dark:text-amber-400 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{authError}</span>
          </div>
          <button
            type="button"
            onClick={() => setAuthError(null)}
            className="text-amber-700 dark:text-amber-400 hover:text-amber-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Two-Pane Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Pane: Course List */}
        <div className="w-80 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/50 flex flex-col">
          {/* Search Bar */}
          <div className="p-3 border-b border-slate-200 dark:border-slate-800">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search courses, cohorts..."
                className="w-full pl-8 pr-3 py-1.5 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Courses List */}
          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {filteredCourses.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                No courses match your query.
              </div>
            ) : (
              filteredCourses.map((c) => {
                const isSelected = selectedCourse?.id === c.id;
                return (
                  <div
                    key={c.id}
                    onClick={() => setSelectedCourse(c)}
                    className={`p-3 rounded-lg cursor-pointer transition-all border ${
                      isSelected
                        ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800 shadow-xs'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3
                        className={`text-xs font-semibold line-clamp-1 ${
                          isSelected
                            ? 'text-indigo-900 dark:text-indigo-200'
                            : 'text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {c.name}
                      </h3>
                      <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 shrink-0">
                        {c.courseState || 'ACTIVE'}
                      </span>
                    </div>

                    {c.section && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                        {c.section}
                      </p>
                    )}

                    <div className="flex items-center justify-between text-[10px] text-slate-400 mt-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                      <span className="flex items-center gap-1">
                        <Building className="w-3 h-3" />
                        <span>{c.room || 'Digital Classroom'}</span>
                      </span>
                      {c.enrollmentCode && (
                        <span className="font-mono bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded text-slate-600 dark:text-slate-300">
                          {c.enrollmentCode}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Bottom Stats */}
          <div className="p-3 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60">
            <span>{courses.length} active courses</span>
            <span className="font-mono">Google Classroom v1</span>
          </div>
        </div>

        {/* Right Pane: Selected Course Details */}
        {selectedCourse ? (
          <div className="flex-1 flex flex-col overflow-hidden bg-slate-50 dark:bg-slate-950">
            {/* Course Header Banner */}
            <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 p-6 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-medium border border-indigo-200 dark:border-indigo-800">
                      {selectedCourse.section || 'General Curriculum'}
                    </span>
                    {selectedCourse.room && (
                      <span className="text-xs text-slate-400">· Room: {selectedCourse.room}</span>
                    )}
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                    {selectedCourse.name}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-2xl">
                    {selectedCourse.description || selectedCourse.descriptionHeading || 'Enterprise training course.'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {selectedCourse.enrollmentCode && (
                    <button
                      type="button"
                      onClick={() => handleCopyCode(selectedCourse.enrollmentCode)}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 transition-colors"
                      title="Copy student enrollment code"
                    >
                      {copiedCode === selectedCourse.enrollmentCode ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                          <span className="text-emerald-500 font-medium">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-slate-400" />
                          <span>Code: {selectedCourse.enrollmentCode}</span>
                        </>
                      )}
                    </button>
                  )}

                  {selectedCourse.alternateLink && (
                    <a
                      href={selectedCourse.alternateLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200 hover:text-indigo-600 transition-colors"
                    >
                      <span>Open in Classroom</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}

                  {/* Destructive Action Trigger with Warning Confirmation */}
                  <button
                    type="button"
                    onClick={() => setCourseToDelete(selectedCourse)}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-transparent hover:border-rose-200 transition-colors"
                    title="Archive or Delete Course"
                    aria-label="Archive course"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Navigation Tabs */}
              <div className="flex items-center gap-6 mt-6 border-b border-slate-200 dark:border-slate-800">
                {[
                  { id: 'coursework', label: 'Coursework & Assignments', count: courseWork.length, icon: BookOpen },
                  { id: 'announcements', label: 'Announcements', count: announcements.length, icon: MessageSquare },
                  { id: 'roster', label: 'Class Roster', count: teachers.length + students.length, icon: Users },
                  { id: 'details', label: 'Course Info & Links', icon: FileText },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id as any)}
                      className={`flex items-center gap-2 pb-2.5 text-xs font-semibold border-b-2 transition-all ${
                        isActive
                          ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                          : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{tab.label}</span>
                      {tab.count !== undefined && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-mono">
                          {tab.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tab Contents */}
            <div className="flex-1 overflow-y-auto p-6">
              {subLoading && (
                <div className="py-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin text-indigo-500" />
                  <span>Loading course data...</span>
                </div>
              )}

              {/* TAB 1: CourseWork / Assignments */}
              {!subLoading && activeTab === 'coursework' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        Assignments & Coursework
                      </h3>
                      <p className="text-xs text-slate-500">
                        Practical problem sets, grading parameters, and curriculum milestones.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowCreateWorkModal(true)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>New Assignment</span>
                    </button>
                  </div>

                  {courseWork.length === 0 ? (
                    <div className="p-12 text-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900">
                      <BookOpen className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                      <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                        No coursework published yet
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        Create an assignment to distribute problem sets and guidelines.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3">
                      {courseWork.map((cw) => (
                        <div
                          key={cw.id}
                          className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs hover:border-slate-300 dark:hover:border-slate-700 transition-all flex items-start justify-between gap-4"
                        >
                          <div className="space-y-1.5 flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-slate-900 dark:text-white">
                                {cw.title}
                              </span>
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-medium border border-indigo-200 dark:border-indigo-800">
                                {cw.workType || 'ASSIGNMENT'}
                              </span>
                              {cw.maxPoints && (
                                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800 flex items-center gap-1">
                                  <Award className="w-3 h-3" />
                                  {cw.maxPoints} pts
                                </span>
                              )}
                            </div>

                            {cw.description && (
                              <p className="text-xs text-slate-600 dark:text-slate-300">
                                {cw.description}
                              </p>
                            )}

                            {cw.materials && cw.materials.length > 0 && (
                              <div className="flex flex-wrap gap-2 pt-1">
                                {cw.materials.map((mat, i) => (
                                  <a
                                    key={i}
                                    href={mat.link?.url || '#'}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline bg-slate-50 dark:bg-slate-800 px-2 py-1 rounded border border-slate-200 dark:border-slate-700"
                                  >
                                    <LinkIcon className="w-3 h-3" />
                                    <span>{mat.link?.title || 'Course Material'}</span>
                                  </a>
                                ))}
                              </div>
                            )}

                            <div className="flex items-center gap-4 text-[11px] text-slate-400 pt-1">
                              {cw.dueDate && (
                                <span className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                                  <Clock className="w-3.5 h-3.5 text-amber-500" />
                                  <span>
                                    Due: {cw.dueDate.year}-{String(cw.dueDate.month).padStart(2, '0')}-{String(cw.dueDate.day).padStart(2, '0')}
                                    {cw.dueTime ? ` at ${String(cw.dueTime.hours).padStart(2, '0')}:${String(cw.dueTime.minutes).padStart(2, '0')}` : ''}
                                  </span>
                                </span>
                              )}
                              <span>State: {cw.state || 'PUBLISHED'}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {cw.alternateLink && (
                              <a
                                href={cw.alternateLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                                title="Open coursework in Google Classroom"
                              >
                                <ExternalLink className="w-4 h-4" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => setCourseWorkToDelete(cw)}
                              className="p-1.5 rounded-lg text-rose-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                              title="Delete Assignment"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: Announcements */}
              {!subLoading && activeTab === 'announcements' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        Class Stream & Announcements
                      </h3>
                      <p className="text-xs text-slate-500">
                        Broadcast critical operational memos, schedule updates, and syllabus revisions.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAnnouncementModal(true)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Post Announcement</span>
                    </button>
                  </div>

                  {announcements.length === 0 ? (
                    <div className="p-12 text-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900">
                      <MessageSquare className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                      <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                        No announcements posted
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        Post an announcement to notify enrolled cohort members.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {announcements.map((ann) => (
                        <div
                          key={ann.id}
                          className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                              Instructor Announcement
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">
                              {ann.creationTime ? new Date(ann.creationTime).toLocaleDateString() : 'Recent'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                            {ann.text}
                          </p>
                          {ann.alternateLink && (
                            <a
                              href={ann.alternateLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-indigo-600"
                            >
                              <span>View in Google Classroom</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: Roster */}
              {!subLoading && activeTab === 'roster' && (
                <div className="space-y-6">
                  {/* Teachers */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
                      <span>Faculty & Instructors</span>
                      <span className="text-[10px] bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded font-mono">
                        {teachers.length}
                      </span>
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {teachers.map((t) => (
                        <div
                          key={t.userId}
                          className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-3"
                        >
                          <img
                            src={
                              t.profile?.photoUrl ||
                              'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80'
                            }
                            alt={t.profile?.name?.fullName || 'Teacher'}
                            className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-slate-800 dark:text-white truncate">
                              {t.profile?.name?.fullName || 'Instructor'}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate">
                              {t.profile?.emailAddress || 'instructor@quire.enterprise'}
                            </p>
                          </div>
                          <span className="text-[10px] bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 px-2 py-0.5 rounded-full font-medium">
                            Instructor
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Students */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
                      <span>Enrolled Cohort Engineers</span>
                      <span className="text-[10px] bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded font-mono">
                        {students.length}
                      </span>
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {students.map((s) => (
                        <div
                          key={s.userId}
                          className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-3"
                        >
                          <img
                            src={
                              s.profile?.photoUrl ||
                              'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80'
                            }
                            alt={s.profile?.name?.fullName || 'Student'}
                            className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-slate-800 dark:text-white truncate">
                              {s.profile?.name?.fullName || 'Student Engineer'}
                            </p>
                            <p className="text-[10px] text-slate-400 truncate">
                              {s.profile?.emailAddress || 'engineer@quire.enterprise'}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: Course Info & Links */}
              {!subLoading && activeTab === 'details' && (
                <div className="max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Course Metadata & Classroom Bindings
                  </h3>
                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <div>
                      <span className="text-slate-400 block mb-1">Course ID</span>
                      <span className="font-mono text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">
                        {selectedCourse.id}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block mb-1">Enrollment Code</span>
                      <span className="font-mono text-indigo-600 dark:text-indigo-400 font-bold bg-indigo-50 dark:bg-indigo-950/40 px-2 py-1 rounded">
                        {selectedCourse.enrollmentCode || 'None'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block mb-1">Section / Division</span>
                      <span className="text-slate-700 dark:text-slate-300">
                        {selectedCourse.section || 'N/A'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block mb-1">Room / Facility</span>
                      <span className="text-slate-700 dark:text-slate-300">
                        {selectedCourse.room || 'Digital Classroom'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block mb-1">Teacher Group Email</span>
                      <span className="font-mono text-slate-500">
                        {selectedCourse.teacherGroupEmail || 'Not provisioned'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block mb-1">Course Group Email</span>
                      <span className="font-mono text-slate-500">
                        {selectedCourse.courseGroupEmail || 'Not provisioned'}
                      </span>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-xs text-slate-400">
                      Created: {selectedCourse.creationTime ? new Date(selectedCourse.creationTime).toLocaleDateString() : 'N/A'}
                    </span>
                    {selectedCourse.alternateLink && (
                      <a
                        href={selectedCourse.alternateLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
                      >
                        <span>Open Classroom Portal</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center p-8 text-center text-slate-400">
            <div>
              <GraduationCap className="w-10 h-10 mx-auto text-slate-500 mb-2" />
              <p className="text-sm font-semibold">Select a course to inspect curriculum</p>
              <p className="text-xs text-slate-500 mt-1">Or create a new Google Classroom training course.</p>
            </div>
          </div>
        )}
      </div>

      {/* MODAL: Create Course */}
      {showCreateCourseModal && (
        <Dialog
          isOpen
          onClose={() => setShowCreateCourseModal(false)}
          labelledBy="classroom-create-course-title"
          closeOnBackdropClick={false}
          overlayClassName="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs"
          className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <h3 id="classroom-create-course-title" className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <span>Create Google Classroom Course</span>
            </h3>
            <button
              type="button"
              onClick={() => setShowCreateCourseModal(false)}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleCreateCourse} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Course Name *
              </label>
              <input
                type="text"
                required
                value={newCourseName}
                onChange={(e) => setNewCourseName(e.target.value)}
                placeholder="e.g. Fast-Fission Passive Safety Engineering"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Section / Division
                </label>
                <input
                  type="text"
                  value={newCourseSection}
                  onChange={(e) => setNewCourseSection(e.target.value)}
                  placeholder="e.g. Nuclear Engineering"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Room / Facility
                </label>
                <input
                  type="text"
                  value={newCourseRoom}
                  onChange={(e) => setNewCourseRoom(e.target.value)}
                  placeholder="e.g. Lab-4 / Sim"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Curriculum Description
              </label>
              <textarea
                rows={3}
                value={newCourseDesc}
                onChange={(e) => setNewCourseDesc(e.target.value)}
                placeholder="Course objectives, safety standards, and prerequisites..."
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowCreateCourseModal(false)}
                className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-xs font-semibold text-white shadow-xs transition-colors"
              >
                {loading ? 'Creating...' : 'Publish Course'}
              </button>
            </div>
          </form>
        </Dialog>
      )}

      {/* MODAL: Create CourseWork / Assignment */}
      {showCreateWorkModal && (
        <Dialog
          isOpen
          onClose={() => setShowCreateWorkModal(false)}
          labelledBy="classroom-create-work-title"
          closeOnBackdropClick={false}
          overlayClassName="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs"
          className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <h3 id="classroom-create-work-title" className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <span>Publish Coursework Assignment</span>
            </h3>
            <button
              type="button"
              onClick={() => setShowCreateWorkModal(false)}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleCreateCourseWork} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Assignment Title *
              </label>
              <input
                type="text"
                required
                value={newWorkTitle}
                onChange={(e) => setNewWorkTitle(e.target.value)}
                placeholder="e.g. Lab 3: Heat Pipe Evaporator Modeling"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Max Points
                </label>
                <input
                  type="number"
                  value={newWorkPoints}
                  onChange={(e) => setNewWorkPoints(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Due In (Days)
                </label>
                <input
                  type="number"
                  value={newWorkDueDays}
                  onChange={(e) => setNewWorkDueDays(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Instructions & Guidelines
              </label>
              <textarea
                rows={3}
                value={newWorkDesc}
                onChange={(e) => setNewWorkDesc(e.target.value)}
                placeholder="Specify submission criteria, file formats, and rubric..."
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowCreateWorkModal(false)}
                className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={subLoading}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-xs font-semibold text-white shadow-xs transition-colors"
              >
                {subLoading ? 'Publishing...' : 'Publish Assignment'}
              </button>
            </div>
          </form>
        </Dialog>
      )}

      {/* MODAL: Post Announcement */}
      {showAnnouncementModal && (
        <Dialog
          isOpen
          onClose={() => setShowAnnouncementModal(false)}
          labelledBy="classroom-announcement-title"
          closeOnBackdropClick={false}
          overlayClassName="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs"
          className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <h3 id="classroom-announcement-title" className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <span>Broadcast Announcement</span>
            </h3>
            <button
              type="button"
              onClick={() => setShowAnnouncementModal(false)}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handlePostAnnouncement} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Announcement Text *
              </label>
              <textarea
                rows={4}
                required
                value={newAnnouncementText}
                onChange={(e) => setNewAnnouncementText(e.target.value)}
                placeholder="Share a message with students in this course..."
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowAnnouncementModal(false)}
                className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={subLoading}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-xs font-semibold text-white shadow-xs transition-colors"
              >
                {subLoading ? 'Posting...' : 'Broadcast'}
              </button>
            </div>
          </form>
        </Dialog>
      )}

      {/* MANDATORY USER CONFIRMATION DIALOG: Delete Course */}
      {courseToDelete && (
        <Dialog
          isOpen
          onClose={() => setCourseToDelete(null)}
          labelledBy="classroom-course-to-delete-title"
          closeOnBackdropClick={false}
          overlayClassName="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs"
          className="w-full max-w-md bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 rounded-xl shadow-2xl p-6 space-y-4"
        >
          <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
            <div className="p-2.5 rounded-full bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h3 id="classroom-course-to-delete-title" className="text-base font-bold text-slate-900 dark:text-white">
                Confirm Course Removal
              </h3>
              <p className="text-xs text-slate-500">Destructive Workspace Action</p>
            </div>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Are you sure you want to archive / delete{' '}
            <strong className="text-slate-900 dark:text-white">"{courseToDelete.name}"</strong>?
            Enrolled students will no longer see active coursework and announcements.
          </p>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setCourseToDelete(null)}
              disabled={isDeleting}
              className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDeleteCourse}
              disabled={isDeleting}
              className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-xs font-semibold text-white shadow-xs transition-colors disabled:opacity-50"
            >
              {isDeleting ? 'Archiving...' : 'Yes, Archive Course'}
            </button>
          </div>
        </Dialog>
      )}

      {/* MANDATORY USER CONFIRMATION DIALOG: Delete CourseWork */}
      {courseWorkToDelete && (
        <Dialog
          isOpen
          onClose={() => setCourseWorkToDelete(null)}
          labelledBy="classroom-course-work-to-delete-title"
          closeOnBackdropClick={false}
          overlayClassName="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs"
          className="w-full max-w-md bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 rounded-xl shadow-2xl p-6 space-y-4"
        >
          <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
            <div className="p-2.5 rounded-full bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h3 id="classroom-course-work-to-delete-title" className="text-base font-bold text-slate-900 dark:text-white">
                Delete Coursework Assignment
              </h3>
              <p className="text-xs text-slate-500">Destructive Workspace Action</p>
            </div>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Are you sure you want to permanently delete the assignment{' '}
            <strong className="text-slate-900 dark:text-white">"{courseWorkToDelete.title}"</strong>?
            Student grades and submissions attached to this coursework will be removed.
          </p>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setCourseWorkToDelete(null)}
              disabled={isDeleting}
              className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDeleteCourseWork}
              disabled={isDeleting}
              className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-xs font-semibold text-white shadow-xs transition-colors disabled:opacity-50"
            >
              {isDeleting ? 'Deleting...' : 'Delete Assignment'}
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
};
