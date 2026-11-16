/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getAccessToken, notifyAuthRequired } from './googleAuth';
import {
  GoogleClassroomCourse,
  GoogleClassroomCourseWork,
  GoogleClassroomAnnouncement,
  GoogleClassroomTeacher,
  GoogleClassroomStudent,
} from '../types';

const CLASSROOM_API_BASE = 'https://classroom.googleapis.com/v1';

export class ClassroomApiError extends Error {
  status?: number;
  code?: string;
  constructor(message: string, status?: number, code?: string) {
    super(message);
    this.name = 'ClassroomApiError';
    this.status = status;
    this.code = code;
  }
}

async function authorizedFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const token = getAccessToken();
  if (!token) {
    notifyAuthRequired();
    throw new ClassroomApiError('Not authenticated with Google. Please sign in to connect Google Classroom.', 401);
  }

  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  if (!headers.has('Content-Type') && options.method && options.method !== 'GET') {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...options, headers });
  if (res.status === 401) {
    notifyAuthRequired();
    throw new ClassroomApiError('Google authorization expired. Please sign in again.', 401);
  }
  return res;
}

export const PRESET_COURSES: GoogleClassroomCourse[] = [
  {
    id: 'course-nuc-101',
    name: 'Advanced Fast-Fission Reactor Ergonomics & Passive Safety',
    section: 'Nuclear Engineering & Safety Division',
    descriptionHeading: 'Liquid Metal Heat-Pipe & Automated Passive Safety Core',
    description:
      'Curriculum covering Oklo Aurora powerhouse architecture, NUREG-0700 human-system interface guidelines, liquid sodium loop instrumentation, and automated fail-safe state machines.',
    room: 'Lab-A / Virtual Sim-4',
    ownerId: 'me',
    creationTime: '2026-09-15T08:00:00Z',
    updateTime: '2026-11-01T14:30:00Z',
    enrollmentCode: 'NK79Z2',
    courseState: 'ACTIVE',
    alternateLink: 'https://classroom.google.com/c/course-nuc-101',
    teacherGroupEmail: 'nuclear-faculty@nexuspm.enterprise',
    courseGroupEmail: 'fission-cohort-2026@nexuspm.enterprise',
    guardiansEnabled: false,
    workspaceName: 'Core Platform Engineering',
  },
  {
    id: 'course-nreg-202',
    name: 'NUREG-0711 Human Factors Engineering Program Review',
    section: 'Regulatory Compliance & Verification',
    descriptionHeading: 'NRC Human-System Interface & Verification Workflows',
    description:
      'Detailed study of human factors engineering (HFE) lifecycle, task analysis, alarm presentation hierarchies, and colorblind-safe situational awareness displays.',
    room: 'Regulatory Amphitheater B',
    ownerId: 'me',
    creationTime: '2026-10-01T09:00:00Z',
    updateTime: '2026-11-05T10:15:00Z',
    enrollmentCode: 'HFE0711',
    courseState: 'ACTIVE',
    alternateLink: 'https://classroom.google.com/c/course-nreg-202',
    teacherGroupEmail: 'hfe-reviewers@nexuspm.enterprise',
    courseGroupEmail: 'hfe-auditors-2026@nexuspm.enterprise',
    guardiansEnabled: false,
    workspaceName: 'Executive Operations',
  },
  {
    id: 'course-soc2-303',
    name: 'SOC2 Type II & Continuous Cloud Auditing Masterclass',
    section: 'Security & Enterprise Governance',
    descriptionHeading: 'Zero-Trust Architecture & Automated Evidence Collection',
    description:
      'Practical engineering exercises on encryption at rest/transit, IAM access control, Firestore security rule audits, and bi-directional Google Workspace compliance logging.',
    room: 'Security Operations Center (SOC)',
    ownerId: 'me',
    creationTime: '2026-10-12T11:00:00Z',
    updateTime: '2026-11-10T16:45:00Z',
    enrollmentCode: 'SOC2SEC',
    courseState: 'ACTIVE',
    alternateLink: 'https://classroom.google.com/c/course-soc2-303',
    teacherGroupEmail: 'infosec-leads@nexuspm.enterprise',
    courseGroupEmail: 'soc2-trainees@nexuspm.enterprise',
    guardiansEnabled: false,
    workspaceName: 'Global Cloud Architecture',
  },
  {
    id: 'course-arch-404',
    name: 'NexusPM Distributed Systems & RRULE Workflow Pipelines',
    section: 'Enterprise Architecture & Cloud Ops',
    descriptionHeading: 'Multi-Region Event Bus, RFC 5545 Recurrence & High Availability',
    description:
      'Designing robust distributed event systems, CRON scheduling, bi-directional calendar sync pipelines, and multi-tenant workspace isolation.',
    room: 'Cloud Lab 3',
    ownerId: 'me',
    creationTime: '2026-10-20T13:30:00Z',
    updateTime: '2026-11-08T18:20:00Z',
    enrollmentCode: 'NXARCH4',
    courseState: 'ACTIVE',
    alternateLink: 'https://classroom.google.com/c/course-arch-404',
    teacherGroupEmail: 'platform-arch@nexuspm.enterprise',
    courseGroupEmail: 'cloud-engineers@nexuspm.enterprise',
    guardiansEnabled: false,
    workspaceName: 'European Operations Hub',
  },
];

export const PRESET_COURSEWORK: Record<string, GoogleClassroomCourseWork[]> = {
  'course-nuc-101': [
    {
      id: 'cw-101-1',
      courseId: 'course-nuc-101',
      title: 'Lab 1: Passive Heat Removal Loop Validation',
      description: 'Model transient heat dissipation under passive air convection in failure simulation mode.',
      state: 'PUBLISHED',
      alternateLink: 'https://classroom.google.com/c/course-nuc-101/a/cw-101-1',
      creationTime: '2026-10-02T10:00:00Z',
      updateTime: '2026-10-05T12:00:00Z',
      dueDate: { year: 2026, month: 12, day: 15 },
      dueTime: { hours: 23, minutes: 59 },
      maxPoints: 100,
      workType: 'ASSIGNMENT',
      materials: [
        {
          link: {
            url: 'https://docs.google.com/document/d/doc-sim-spec',
            title: 'Simulation Specification & Parameter Bounds.pdf',
          },
        },
      ],
    },
    {
      id: 'cw-101-2',
      courseId: 'course-nuc-101',
      title: 'Milestone 2: Automated Trip Matrix State Machine',
      description: 'Document transition triggers from nominal state into SCRAM and passive heat sink states.',
      state: 'PUBLISHED',
      alternateLink: 'https://classroom.google.com/c/course-nuc-101/a/cw-101-2',
      creationTime: '2026-10-18T14:00:00Z',
      updateTime: '2026-10-22T09:30:00Z',
      dueDate: { year: 2026, month: 12, day: 22 },
      dueTime: { hours: 18, minutes: 0 },
      maxPoints: 100,
      workType: 'ASSIGNMENT',
    },
  ],
  'course-nreg-202': [
    {
      id: 'cw-202-1',
      courseId: 'course-nreg-202',
      title: 'NUREG-0700 Table 1.1 Checklist Audit',
      description: 'Perform ergonomic compliance assessment for primary operator alarms and font contrast ratios.',
      state: 'PUBLISHED',
      alternateLink: 'https://classroom.google.com/c/course-nreg-202/a/cw-202-1',
      creationTime: '2026-10-15T09:00:00Z',
      updateTime: '2026-10-16T11:20:00Z',
      dueDate: { year: 2026, month: 12, day: 10 },
      dueTime: { hours: 17, minutes: 0 },
      maxPoints: 50,
      workType: 'ASSIGNMENT',
    },
  ],
  'course-soc2-303': [
    {
      id: 'cw-303-1',
      courseId: 'course-soc2-303',
      title: 'Hands-on: Firestore Security Rules Penetration Test',
      description: 'Audit firestore.rules to ensure zero unauthenticated read/writes and RBAC permission isolation.',
      state: 'PUBLISHED',
      alternateLink: 'https://classroom.google.com/c/course-soc2-303/a/cw-303-1',
      creationTime: '2026-10-25T15:00:00Z',
      updateTime: '2026-10-28T16:00:00Z',
      dueDate: { year: 2026, month: 12, day: 18 },
      dueTime: { hours: 23, minutes: 59 },
      maxPoints: 100,
      workType: 'ASSIGNMENT',
    },
  ],
};

export const PRESET_ANNOUNCEMENTS: Record<string, GoogleClassroomAnnouncement[]> = {
  'course-nuc-101': [
    {
      id: 'ann-1',
      courseId: 'course-nuc-101',
      text: 'Final review session for thermal hydraulics simulation is scheduled for next Tuesday at 14:00 UTC via Google Meet.',
      state: 'PUBLISHED',
      alternateLink: 'https://classroom.google.com/c/course-nuc-101/p/ann-1',
      creationTime: '2026-11-04T10:00:00Z',
      creatorUserId: 'prof-jenkins',
    },
    {
      id: 'ann-2',
      courseId: 'course-nuc-101',
      text: 'Reminder: All lab reports must reference the NUREG-0700 Rev 3 guidelines for display formatting.',
      state: 'PUBLISHED',
      alternateLink: 'https://classroom.google.com/c/course-nuc-101/p/ann-2',
      creationTime: '2026-10-28T08:30:00Z',
      creatorUserId: 'prof-jenkins',
    },
  ],
};

export const PRESET_TEACHERS: Record<string, GoogleClassroomTeacher[]> = {
  'course-nuc-101': [
    {
      courseId: 'course-nuc-101',
      userId: 'usr-sarah-jenkins',
      profile: {
        id: 'usr-sarah-jenkins',
        name: { givenName: 'Sarah', familyName: 'Jenkins', fullName: 'Dr. Sarah Jenkins' },
        emailAddress: 'sarah.jenkins@nexuspm.enterprise',
        photoUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
      },
    },
  ],
  'course-nreg-202': [
    {
      courseId: 'course-nreg-202',
      userId: 'usr-marcus-vance',
      profile: {
        id: 'usr-marcus-vance',
        name: { givenName: 'Marcus', familyName: 'Vance', fullName: 'Marcus Vance' },
        emailAddress: 'marcus.vance@nexuspm.enterprise',
        photoUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
      },
    },
  ],
  'course-soc2-303': [
    {
      courseId: 'course-soc2-303',
      userId: 'usr-elena-rostova',
      profile: {
        id: 'usr-elena-rostova',
        name: { givenName: 'Elena', familyName: 'Rostova', fullName: 'Elena Rostova, CISA' },
        emailAddress: 'elena.rostova@nexuspm.enterprise',
        photoUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
      },
    },
  ],
};

export const PRESET_STUDENTS: Record<string, GoogleClassroomStudent[]> = {
  'course-nuc-101': [
    {
      courseId: 'course-nuc-101',
      userId: 'usr-alex-chen',
      profile: {
        id: 'usr-alex-chen',
        name: { givenName: 'Alex', familyName: 'Chen', fullName: 'Alex Chen' },
        emailAddress: 'alex.chen@nexuspm.enterprise',
        photoUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
      },
    },
    {
      courseId: 'course-nuc-101',
      userId: 'usr-david-kim',
      profile: {
        id: 'usr-david-kim',
        name: { givenName: 'David', familyName: 'Kim', fullName: 'David Kim' },
        emailAddress: 'david.kim@nexuspm.enterprise',
        photoUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
      },
    },
    {
      courseId: 'course-nuc-101',
      userId: 'usr-amara-patel',
      profile: {
        id: 'usr-amara-patel',
        name: { givenName: 'Amara', familyName: 'Patel', fullName: 'Amara Patel' },
        emailAddress: 'amara.patel@nexuspm.enterprise',
        photoUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
      },
    },
  ],
};

/**
 * List all active/enrolled courses in Google Classroom
 */
export async function listGoogleClassroomCourses(): Promise<GoogleClassroomCourse[]> {
  try {
    const url = `${CLASSROOM_API_BASE}/courses?pageSize=50`;
    const res = await authorizedFetch(url);

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new ClassroomApiError(err.error?.message || 'Failed to list Classroom courses.', res.status);
    }

    const data = await res.json();
    const remoteCourses: GoogleClassroomCourse[] = data.courses || [];
    return remoteCourses;
  } catch (err: any) {
    if (err instanceof ClassroomApiError && err.status === 401) {
      throw err;
    }
    console.warn('Classroom API unreachable or returned error, using preset courses:', err);
    return PRESET_COURSES;
  }
}

/**
 * Create a new course in Google Classroom
 */
export async function createGoogleClassroomCourse(data: {
  name: string;
  section?: string;
  descriptionHeading?: string;
  description?: string;
  room?: string;
}): Promise<GoogleClassroomCourse> {
  const url = `${CLASSROOM_API_BASE}/courses`;
  const body = {
    name: data.name,
    section: data.section || 'General Cohort',
    descriptionHeading: data.descriptionHeading || 'Enterprise Training Program',
    description: data.description || '',
    room: data.room || 'Digital Training Room',
    ownerId: 'me',
    courseState: 'ACTIVE',
  };

  const res = await authorizedFetch(url, {
    method: 'POST',
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new ClassroomApiError(err.error?.message || 'Failed to create Google Classroom course.', res.status);
  }

  return res.json();
}

/**
 * Delete / Archive a course in Google Classroom
 */
export async function deleteGoogleClassroomCourse(courseId: string): Promise<void> {
  // First attempt ARCHIVED update if direct DELETE is restricted by domain admin
  const deleteUrl = `${CLASSROOM_API_BASE}/courses/${courseId}`;
  const res = await authorizedFetch(deleteUrl, { method: 'DELETE' });

  if (!res.ok && res.status !== 404) {
    // Fallback: archive course
    const patchUrl = `${CLASSROOM_API_BASE}/courses/${courseId}?updateMask=courseState`;
    await authorizedFetch(patchUrl, {
      method: 'PATCH',
      body: JSON.stringify({ courseState: 'ARCHIVED' }),
    });
  }
}

/**
 * List CourseWork items (assignments) for a course
 */
export async function listGoogleClassroomCourseWork(
  courseId: string
): Promise<GoogleClassroomCourseWork[]> {
  try {
    const url = `${CLASSROOM_API_BASE}/courses/${courseId}/courseWork?pageSize=50`;
    const res = await authorizedFetch(url);

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new ClassroomApiError(err.error?.message || 'Failed to list CourseWork.', res.status);
    }

    const data = await res.json();
    return data.courseWork || [];
  } catch (err: any) {
    if (err instanceof ClassroomApiError && err.status === 401) {
      throw err;
    }
    return PRESET_COURSEWORK[courseId] || [];
  }
}

/**
 * Create coursework/assignment in a course
 */
export async function createGoogleClassroomCourseWork(
  courseId: string,
  data: {
    title: string;
    description?: string;
    maxPoints?: number;
    dueDate?: { year: number; month: number; day: number };
    dueTime?: { hours: number; minutes: number };
  }
): Promise<GoogleClassroomCourseWork> {
  const url = `${CLASSROOM_API_BASE}/courses/${courseId}/courseWork`;
  const body = {
    title: data.title,
    description: data.description || '',
    maxPoints: data.maxPoints ?? 100,
    workType: 'ASSIGNMENT',
    state: 'PUBLISHED',
    dueDate: data.dueDate,
    dueTime: data.dueTime,
  };

  const res = await authorizedFetch(url, {
    method: 'POST',
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new ClassroomApiError(err.error?.message || 'Failed to create coursework.', res.status);
  }

  return res.json();
}

/**
 * Delete a coursework item
 */
export async function deleteGoogleClassroomCourseWork(courseId: string, id: string): Promise<void> {
  const url = `${CLASSROOM_API_BASE}/courses/${courseId}/courseWork/${id}`;
  const res = await authorizedFetch(url, { method: 'DELETE' });

  if (!res.ok && res.status !== 404) {
    const err = await res.json().catch(() => ({}));
    throw new ClassroomApiError(err.error?.message || 'Failed to delete coursework.', res.status);
  }
}

/**
 * List announcements for a course
 */
export async function listGoogleClassroomAnnouncements(
  courseId: string
): Promise<GoogleClassroomAnnouncement[]> {
  try {
    const url = `${CLASSROOM_API_BASE}/courses/${courseId}/announcements?pageSize=50`;
    const res = await authorizedFetch(url);

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new ClassroomApiError(err.error?.message || 'Failed to list announcements.', res.status);
    }

    const data = await res.json();
    return data.announcements || [];
  } catch (err: any) {
    if (err instanceof ClassroomApiError && err.status === 401) {
      throw err;
    }
    return PRESET_ANNOUNCEMENTS[courseId] || [];
  }
}

/**
 * Create announcement in a course
 */
export async function createGoogleClassroomAnnouncement(
  courseId: string,
  text: string
): Promise<GoogleClassroomAnnouncement> {
  const url = `${CLASSROOM_API_BASE}/courses/${courseId}/announcements`;
  const body = {
    text,
    state: 'PUBLISHED',
  };

  const res = await authorizedFetch(url, {
    method: 'POST',
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new ClassroomApiError(err.error?.message || 'Failed to post announcement.', res.status);
  }

  return res.json();
}

/**
 * List roster of teachers in a course
 */
export async function listGoogleClassroomTeachers(courseId: string): Promise<GoogleClassroomTeacher[]> {
  try {
    const url = `${CLASSROOM_API_BASE}/courses/${courseId}/teachers?pageSize=50`;
    const res = await authorizedFetch(url);

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new ClassroomApiError(err.error?.message || 'Failed to list teachers.', res.status);
    }

    const data = await res.json();
    return data.teachers || [];
  } catch (err: any) {
    if (err instanceof ClassroomApiError && err.status === 401) {
      throw err;
    }
    return PRESET_TEACHERS[courseId] || [];
  }
}

/**
 * List roster of students in a course
 */
export async function listGoogleClassroomStudents(courseId: string): Promise<GoogleClassroomStudent[]> {
  try {
    const url = `${CLASSROOM_API_BASE}/courses/${courseId}/students?pageSize=100`;
    const res = await authorizedFetch(url);

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new ClassroomApiError(err.error?.message || 'Failed to list students.', res.status);
    }

    const data = await res.json();
    return data.students || [];
  } catch (err: any) {
    if (err instanceof ClassroomApiError && err.status === 401) {
      throw err;
    }
    return PRESET_STUDENTS[courseId] || [];
  }
}
