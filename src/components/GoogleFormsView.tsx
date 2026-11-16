/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  FileText,
  Plus,
  RefreshCw,
  ExternalLink,
  Search,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  X,
  Users,
  BarChart3,
  ListChecks,
  HelpCircle,
  Copy,
  Sparkles,
  Layers,
  Calendar,
  CheckSquare,
  CircleDot,
  AlignLeft,
  Sliders
} from 'lucide-react';
import {
  GoogleFormSummary,
  GoogleFormDetail,
  GoogleFormSubmission,
  Workspace
} from '../types';
import {
  listGoogleForms,
  getGoogleForm,
  getGoogleFormResponses,
  createGoogleForm,
  addQuestionToGoogleForm,
  FormsApiError
} from '../services/formsService';
import { signInWithGoogle, getAccessToken, onTokenExpiry } from '../services/googleAuth';

interface GoogleFormsViewProps {
  workspaces?: Workspace[];
}

// Built-in Enterprise Form Templates for preview & fallback
const FALLBACK_ENTERPRISE_FORMS: GoogleFormDetail[] = [
  {
    formId: 'preview-soc2-audit',
    info: {
      title: 'Enterprise SOC2 & Data Residency Compliance Audit',
      description: 'Annual enterprise audit collecting evidence, infrastructure access controls, and regional residency validations.',
      documentTitle: 'SOC2 & Data Residency Compliance Audit',
    },
    responderUri: 'https://docs.google.com/forms/d/e/sample-soc2/viewform',
    items: [
      {
        itemId: 'q1',
        title: 'Primary Cloud Data Residency Region',
        questionItem: {
          question: {
            questionId: 'residency_region',
            required: true,
            choiceQuestion: {
              type: 'RADIO',
              options: [
                { value: 'us-west1 (Oregon / Silicon Valley)' },
                { value: 'us-east1 (N. Virginia)' },
                { value: 'europe-west1 (Belgium / Frankfurt)' },
                { value: 'asia-northeast1 (Tokyo)' },
              ],
            },
          },
        },
      },
      {
        itemId: 'q2',
        title: 'Multi-Factor Authentication & RBAC Policy Status',
        questionItem: {
          question: {
            questionId: 'mfa_status',
            required: true,
            choiceQuestion: {
              type: 'CHECKBOX',
              options: [
                { value: 'Hardware Security Key (FIDO2) Enforced' },
                { value: 'Biometric Authenticator Allowed' },
                { value: 'Session Revocation within 15 mins' },
                { value: 'Least-Privilege Role Review every 30 days' },
              ],
            },
          },
        },
      },
      {
        itemId: 'q3',
        title: 'Architecture & Infrastructure Security Confidence Rating',
        questionItem: {
          question: {
            questionId: 'security_confidence',
            required: true,
            scaleQuestion: {
              low: 1,
              high: 5,
              lowLabel: 'High Risk / Unreviewed',
              highLabel: 'Fully Hardened & Audited',
            },
          },
        },
      },
      {
        itemId: 'q4',
        title: 'Audit Notes & Identified Gaps',
        questionItem: {
          question: {
            questionId: 'audit_notes',
            required: false,
            textQuestion: { paragraph: true },
          },
        },
      },
    ],
  },
  {
    formId: 'preview-q3-retro',
    info: {
      title: 'Q3 Enterprise Product Engineering Retrospective',
      description: 'Engineering velocity, developer toolchain happiness, and cross-functional team feedback.',
      documentTitle: 'Q3 Product Engineering Retrospective',
    },
    responderUri: 'https://docs.google.com/forms/d/e/sample-q3-retro/viewform',
    items: [
      {
        itemId: 'r1',
        title: 'Overall Sprint Velocity and Milestone Satisfaction',
        questionItem: {
          question: {
            questionId: 'velocity_rating',
            required: true,
            scaleQuestion: {
              low: 1,
              high: 5,
              lowLabel: 'Stalled / Blocked',
              highLabel: 'Exceptional Velocity',
            },
          },
        },
      },
      {
        itemId: 'r2',
        title: 'Which toolchains had the greatest productivity impact?',
        questionItem: {
          question: {
            questionId: 'toolchains_used',
            required: true,
            choiceQuestion: {
              type: 'CHECKBOX',
              options: [
                { value: 'NexusPM Automated Workflows' },
                { value: 'Cloud SQL PostgreSQL Instance' },
                { value: 'Google Workspace Live Sync' },
                { value: 'RBAC Access Controls' },
              ],
            },
          },
        },
      },
      {
        itemId: 'r3',
        title: 'Top recommendation for next sprint improvements',
        questionItem: {
          question: {
            questionId: 'improvements',
            required: false,
            textQuestion: { paragraph: true },
          },
        },
      },
    ],
  },
  {
    formId: 'preview-project-intake',
    info: {
      title: 'Global Enterprise Project Intake & Architecture Request',
      description: 'Formal request form to propose new microservices, database clusters, or Workspace bridges.',
      documentTitle: 'Project Intake & Architecture Request',
    },
    responderUri: 'https://docs.google.com/forms/d/e/sample-project-intake/viewform',
    items: [
      {
        itemId: 'p1',
        title: 'Target Workspace or Department',
        questionItem: {
          question: {
            questionId: 'department',
            required: true,
            choiceQuestion: {
              type: 'RADIO',
              options: [
                { value: 'Core Platform Engineering' },
                { value: 'Global Infrastructure & Cloud' },
                { value: 'Security & Compliance' },
                { value: 'Customer Operations & Solutions' },
              ],
            },
          },
        },
      },
      {
        itemId: 'p2',
        title: 'Executive Summary of Proposal',
        questionItem: {
          question: {
            questionId: 'summary',
            required: true,
            textQuestion: { paragraph: true },
          },
        },
      },
    ],
  },
];

// Fallback preview submissions for the templates
const FALLBACK_SUBMISSIONS: Record<string, GoogleFormSubmission[]> = {
  'preview-soc2-audit': [
    {
      responseId: 'resp-101',
      createTime: '2026-11-10T14:22:00Z',
      respondentEmail: 'sec-lead@nexuspm.corp',
      answers: {
        residency_region: {
          questionId: 'residency_region',
          textAnswers: { answers: [{ value: 'us-west1 (Oregon / Silicon Valley)' }] },
        },
        mfa_status: {
          questionId: 'mfa_status',
          textAnswers: {
            answers: [
              { value: 'Hardware Security Key (FIDO2) Enforced' },
              { value: 'Session Revocation within 15 mins' },
            ],
          },
        },
        security_confidence: {
          questionId: 'security_confidence',
          textAnswers: { answers: [{ value: '5' }] },
        },
        audit_notes: {
          questionId: 'audit_notes',
          textAnswers: { answers: [{ value: 'All Firestore and Cloud SQL instances validated in us-west1.' }] },
        },
      },
    },
    {
      responseId: 'resp-102',
      createTime: '2026-11-09T09:15:00Z',
      respondentEmail: 'compliance@nexuspm.corp',
      answers: {
        residency_region: {
          questionId: 'residency_region',
          textAnswers: { answers: [{ value: 'europe-west1 (Belgium / Frankfurt)' }] },
        },
        mfa_status: {
          questionId: 'mfa_status',
          textAnswers: {
            answers: [
              { value: 'Hardware Security Key (FIDO2) Enforced' },
              { value: 'Least-Privilege Role Review every 30 days' },
            ],
          },
        },
        security_confidence: {
          questionId: 'security_confidence',
          textAnswers: { answers: [{ value: '4' }] },
        },
        audit_notes: {
          questionId: 'audit_notes',
          textAnswers: { answers: [{ value: 'Audit logs synced with Cloud Logging. Pending EMEA review.' }] },
        },
      },
    },
    {
      responseId: 'resp-103',
      createTime: '2026-11-08T18:40:00Z',
      respondentEmail: 'devops@nexuspm.corp',
      answers: {
        residency_region: {
          questionId: 'residency_region',
          textAnswers: { answers: [{ value: 'us-west1 (Oregon / Silicon Valley)' }] },
        },
        mfa_status: {
          questionId: 'mfa_status',
          textAnswers: {
            answers: [
              { value: 'Hardware Security Key (FIDO2) Enforced' },
              { value: 'Biometric Authenticator Allowed' },
              { value: 'Session Revocation within 15 mins' },
            ],
          },
        },
        security_confidence: {
          questionId: 'security_confidence',
          textAnswers: { answers: [{ value: '5' }] },
        },
      },
    },
  ],
  'preview-q3-retro': [
    {
      responseId: 'resp-201',
      createTime: '2026-11-10T11:00:00Z',
      respondentEmail: 'engineer.lead@nexuspm.corp',
      answers: {
        velocity_rating: {
          questionId: 'velocity_rating',
          textAnswers: { answers: [{ value: '5' }] },
        },
        toolchains_used: {
          questionId: 'toolchains_used',
          textAnswers: {
            answers: [
              { value: 'NexusPM Automated Workflows' },
              { value: 'Google Workspace Live Sync' },
            ],
          },
        },
        improvements: {
          questionId: 'improvements',
          textAnswers: { answers: [{ value: 'Automate form generation directly from sprint task epics.' }] },
        },
      },
    },
    {
      responseId: 'resp-202',
      createTime: '2026-11-07T16:30:00Z',
      respondentEmail: 'qa.architect@nexuspm.corp',
      answers: {
        velocity_rating: {
          questionId: 'velocity_rating',
          textAnswers: { answers: [{ value: '4' }] },
        },
        toolchains_used: {
          questionId: 'toolchains_used',
          textAnswers: {
            answers: [{ value: 'Cloud SQL PostgreSQL Instance' }],
          },
        },
        improvements: {
          questionId: 'improvements',
          textAnswers: { answers: [{ value: 'Expand bi-directional sync to Forms response Webhooks.' }] },
        },
      },
    },
  ],
};

export const GoogleFormsView: React.FC<GoogleFormsViewProps> = ({ workspaces = [] }) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [formsList, setFormsList] = useState<GoogleFormSummary[]>([]);
  const [selectedFormId, setSelectedFormId] = useState<string>('preview-soc2-audit');
  const [selectedFormDetail, setSelectedFormDetail] = useState<GoogleFormDetail | null>(FALLBACK_ENTERPRISE_FORMS[0]);
  const [formSubmissions, setFormSubmissions] = useState<GoogleFormSubmission[]>(FALLBACK_SUBMISSIONS['preview-soc2-audit'] || []);
  const [loading, setLoading] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [activeSubTab, setActiveSubTab] = useState<'structure' | 'responses'>('structure');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);

  // Create Form Modal & Confirmation
  const [createModalOpen, setCreateModalOpen] = useState<boolean>(false);
  const [newFormTitle, setNewFormTitle] = useState<string>('');
  const [newFormDocTitle, setNewFormDocTitle] = useState<string>('');
  const [selectedTemplateKey, setSelectedTemplateKey] = useState<string>('custom');
  const [confirmCreateOpen, setConfirmCreateOpen] = useState<boolean>(false);
  const [isCreating, setIsCreating] = useState<boolean>(false);

  // Add Question Modal & Confirmation
  const [addQuestionModalOpen, setAddQuestionModalOpen] = useState<boolean>(false);
  const [questionTitle, setQuestionTitle] = useState<string>('');
  const [questionType, setQuestionType] = useState<'TEXT' | 'PARAGRAPH' | 'RADIO' | 'CHECKBOX' | 'SCALE'>('RADIO');
  const [questionOptionsText, setQuestionOptionsText] = useState<string>('Option 1\nOption 2\nOption 3');
  const [questionRequired, setQuestionRequired] = useState<boolean>(true);
  const [scaleLow, setScaleLow] = useState<number>(1);
  const [scaleHigh, setScaleHigh] = useState<number>(5);
  const [scaleLowLabel, setScaleLowLabel] = useState<string>('Poor');
  const [scaleHighLabel, setScaleHighLabel] = useState<string>('Excellent');
  const [confirmAddQuestionOpen, setConfirmAddQuestionOpen] = useState<boolean>(false);
  const [isAddingQuestion, setIsAddingQuestion] = useState<boolean>(false);

  // Check auth state on mount
  useEffect(() => {
    const token = getAccessToken();
    setIsAuthenticated(!!token);

    const unsubscribe = onTokenExpiry(() => {
      setIsAuthenticated(false);
      setStatusMessage({
        text: 'Google session expired. Please sign in again to interact with Google Forms.',
        type: 'info',
      });
    });

    if (token) {
      loadForms(token);
    }

    return () => {
      unsubscribe();
    };
  }, []);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setStatusMessage(null);
    try {
      const user = await signInWithGoogle();
      if (user) {
        setIsAuthenticated(true);
        setStatusMessage({ text: 'Signed in with Google successfully.', type: 'success' });
        loadForms(getAccessToken() || undefined);
      }
    } catch (err: any) {
      setStatusMessage({
        text: err.message || 'Failed to sign in with Google.',
        type: 'error',
      });
    } finally {
      setIsSigningIn(false);
    }
  };

  const loadForms = async (token?: string) => {
    setLoading(true);
    try {
      const forms = await listGoogleForms(20);
      setFormsList(forms);
      if (forms.length > 0) {
        setSelectedFormId(forms[0].id);
        await loadFormDetail(forms[0].id);
      }
    } catch (err: any) {
      console.warn('Could not load Google Forms from Drive:', err);
      // Fallback remains active seamlessly
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    setStatusMessage(null);
    try {
      if (isAuthenticated) {
        await loadForms();
        if (selectedFormId && !selectedFormId.startsWith('preview-')) {
          await loadFormDetail(selectedFormId);
        }
      }
      setStatusMessage({ text: 'Google Forms data refreshed.', type: 'success' });
    } catch (err: any) {
      setStatusMessage({ text: err.message || 'Refresh failed.', type: 'error' });
    } finally {
      setRefreshing(false);
    }
  };

  const loadFormDetail = async (formId: string) => {
    if (formId.startsWith('preview-')) {
      const fallback = FALLBACK_ENTERPRISE_FORMS.find((f) => f.formId === formId) || FALLBACK_ENTERPRISE_FORMS[0];
      setSelectedFormDetail(fallback);
      setFormSubmissions(FALLBACK_SUBMISSIONS[formId] || []);
      return;
    }

    setLoading(true);
    try {
      const [detail, responses] = await Promise.all([
        getGoogleForm(formId),
        getGoogleFormResponses(formId).catch(() => []),
      ]);
      setSelectedFormDetail(detail);
      setFormSubmissions(responses);
    } catch (err: any) {
      setStatusMessage({
        text: `Unable to fetch live form details: ${err.message}. Showing cached structure.`,
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSelectForm = (formId: string) => {
    setSelectedFormId(formId);
    loadFormDetail(formId);
  };

  // Open confirmation for form creation
  const handleInitiateCreateForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFormTitle.trim()) {
      setStatusMessage({ text: 'Form title is required.', type: 'error' });
      return;
    }
    setConfirmCreateOpen(true);
  };

  // Execute confirmed form creation
  const handleExecuteCreateForm = async () => {
    setConfirmCreateOpen(false);
    setIsCreating(true);
    setStatusMessage(null);

    try {
      const created = await createGoogleForm(newFormTitle, newFormDocTitle || newFormTitle);
      setStatusMessage({
        text: `Created form "${created.info.title}" successfully in Google Drive.`,
        type: 'success',
      });
      setCreateModalOpen(false);
      setNewFormTitle('');
      setNewFormDocTitle('');

      // Add to list and select
      const newSummary: GoogleFormSummary = {
        id: created.formId,
        title: created.info.title,
        modifiedTime: new Date().toISOString(),
        webViewLink: `https://docs.google.com/forms/d/${created.formId}/edit`,
      };
      setFormsList([newSummary, ...formsList]);
      setSelectedFormId(created.formId);
      setSelectedFormDetail(created);
      setFormSubmissions([]);
    } catch (err: any) {
      setStatusMessage({
        text: err.message || 'Failed to create form in Google Drive.',
        type: 'error',
      });
    } finally {
      setIsCreating(false);
    }
  };

  // Open confirmation for question addition
  const handleInitiateAddQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionTitle.trim()) {
      setStatusMessage({ text: 'Question title is required.', type: 'error' });
      return;
    }
    setConfirmAddQuestionOpen(true);
  };

  // Execute confirmed question addition
  const handleExecuteAddQuestion = async () => {
    setConfirmAddQuestionOpen(false);
    setIsAddingQuestion(true);
    setStatusMessage(null);

    const optionsList = questionOptionsText
      .split('\n')
      .map((o) => o.trim())
      .filter(Boolean);

    try {
      if (selectedFormId.startsWith('preview-')) {
        // Mock add to local state
        const newItem = {
          itemId: `q_${Date.now()}`,
          title: questionTitle.trim(),
          questionItem: {
            question: {
              questionId: `qid_${Date.now()}`,
              required: questionRequired,
              choiceQuestion:
                questionType === 'RADIO' || questionType === 'CHECKBOX'
                  ? {
                      type: questionType,
                      options: optionsList.map((val) => ({ value: val })),
                    }
                  : undefined,
              textQuestion:
                questionType === 'TEXT' || questionType === 'PARAGRAPH'
                  ? { paragraph: questionType === 'PARAGRAPH' }
                  : undefined,
              scaleQuestion:
                questionType === 'SCALE'
                  ? {
                      low: scaleLow,
                      high: scaleHigh,
                      lowLabel: scaleLowLabel,
                      highLabel: scaleHighLabel,
                    }
                  : undefined,
            },
          },
        };

        if (selectedFormDetail) {
          setSelectedFormDetail({
            ...selectedFormDetail,
            items: [newItem, ...selectedFormDetail.items],
          });
        }
        setStatusMessage({ text: `Question "${questionTitle}" added to preview form.`, type: 'success' });
      } else {
        await addQuestionToGoogleForm(
          selectedFormId,
          questionTitle,
          questionType,
          optionsList,
          {
            low: scaleLow,
            high: scaleHigh,
            lowLabel: scaleLowLabel,
            highLabel: scaleHighLabel,
          },
          questionRequired
        );
        setStatusMessage({ text: `Question "${questionTitle}" added to Google Form.`, type: 'success' });
        await loadFormDetail(selectedFormId);
      }

      setAddQuestionModalOpen(false);
      setQuestionTitle('');
      setQuestionOptionsText('Option 1\nOption 2\nOption 3');
    } catch (err: any) {
      setStatusMessage({
        text: err.message || 'Failed to add question to form.',
        type: 'error',
      });
    } finally {
      setIsAddingQuestion(false);
    }
  };

  // Filtered forms list
  const combinedForms: GoogleFormSummary[] = [
    ...formsList,
    ...FALLBACK_ENTERPRISE_FORMS.map((f) => ({
      id: f.formId,
      title: f.info.title,
      modifiedTime: '2026-11-10T12:00:00Z',
      webViewLink: f.responderUri,
    })),
  ];

  const uniqueForms = combinedForms.filter(
    (form, index, self) => index === self.findIndex((t) => t.id === form.id)
  );

  const filteredForms = uniqueForms.filter((f) =>
    f.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Helper for computing response metrics
  const totalSubmissions = formSubmissions.length;
  const questionsCount = selectedFormDetail?.items?.length || 0;

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-50 dark:bg-slate-950 overflow-hidden">
      {/* Top Header */}
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-600/10 dark:bg-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold">
            <ListChecks className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                Google Forms Management
              </h1>
              <span className="px-2 py-0.5 text-[10px] font-semibold bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300 rounded-full">
                Forms API v1
              </span>
              <span className="px-2 py-0.5 text-[10px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 rounded-full flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" /> OAuth Protected
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Create enterprise surveys, inspect structural schemas, and analyze live user responses with explicit user consent.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-2xs"
            title="Refresh Forms & Responses"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-purple-600 hover:bg-purple-700 rounded-lg shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
          >
            <Plus className="w-3.5 h-3.5" />
            New Form
          </button>

          {!isAuthenticated && (
            <button
              type="button"
              onClick={handleSignIn}
              disabled={isSigningIn}
              className="flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg shadow-2xs transition-all"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              {isSigningIn ? 'Connecting...' : 'Sign in with Google'}
            </button>
          )}
        </div>
      </header>

      {/* Status banner */}
      {statusMessage && (
        <div
          className={`mx-6 mt-4 p-3 rounded-xl border flex items-center justify-between text-xs animate-fade-in ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
              : statusMessage.type === 'error'
              ? 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
              : 'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : statusMessage.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
            ) : (
              <ShieldCheck className="w-4 h-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
            )}
            <span>{statusMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="p-1 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Workspace Body */}
      <div className="flex-1 flex overflow-hidden p-6 gap-6">
        {/* Left Sidebar: Form Directory */}
        <aside className="w-80 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xs overflow-hidden shrink-0">
          <div className="p-3.5 border-b border-slate-200 dark:border-slate-800">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search forms by title..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
          </div>

          <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            <span>Available Forms ({filteredForms.length})</span>
            {isAuthenticated ? (
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">Drive Synced</span>
            ) : (
              <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">Preview Mode</span>
            )}
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60 p-1.5 space-y-1">
            {filteredForms.map((form) => {
              const isSelected = selectedFormId === form.id;
              const isPreview = form.id.startsWith('preview-');
              return (
                <button
                  key={form.id}
                  type="button"
                  onClick={() => handleSelectForm(form.id)}
                  className={`w-full text-left p-3 rounded-xl transition-all ${
                    isSelected
                      ? 'bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 shadow-2xs'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-transparent'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-xs font-bold ${
                        isSelected
                          ? 'bg-purple-600 text-white'
                          : 'bg-purple-100 text-purple-700 dark:bg-purple-900/50 dark:text-purple-300'
                      }`}
                    >
                      <ListChecks className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {form.title}
                        </span>
                        {isPreview && (
                          <span className="text-[9px] font-mono px-1.5 py-0.5 bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 rounded shrink-0">
                            Preset
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400">
                        <span>Form ID: {form.id.slice(0, 14)}...</span>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}

            {filteredForms.length === 0 && (
              <div className="p-6 text-center text-xs text-slate-400">
                No forms match your search query.
              </div>
            )}
          </div>

          <div className="p-3 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Security: Read & Write</span>
            <span className="text-purple-600 dark:text-purple-400 font-semibold">User Consented</span>
          </div>
        </aside>

        {/* Right Main Content: Form Structure & Response Analytics */}
        <section className="flex-1 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xs overflow-hidden">
          {selectedFormDetail ? (
            <>
              {/* Form Header */}
              <div className="p-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1 max-w-2xl">
                    <div className="flex items-center gap-2">
                      <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                        {selectedFormDetail.info.title}
                      </h2>
                      {selectedFormId.startsWith('preview-') ? (
                        <span className="px-2 py-0.5 text-[10px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 rounded-md">
                          Enterprise Preset
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 rounded-md">
                          Live Drive File
                        </span>
                      )}
                    </div>
                    {selectedFormDetail.info.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {selectedFormDetail.info.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {selectedFormDetail.responderUri && (
                      <a
                        href={selectedFormDetail.responderUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/50 border border-purple-200 dark:border-purple-800 rounded-lg hover:bg-purple-100 dark:hover:bg-purple-900/50 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Live Responder URL
                      </a>
                    )}
                    <a
                      href={`https://docs.google.com/forms/d/${selectedFormDetail.formId}/edit`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open Form Editor
                    </a>
                    <button
                      type="button"
                      onClick={() => setAddQuestionModalOpen(true)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors shadow-xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Question
                    </button>
                  </div>
                </div>

                {/* KPI Metrics Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                        Total Questions
                      </span>
                      <span className="text-lg font-bold text-slate-900 dark:text-white">
                        {questionsCount}
                      </span>
                    </div>
                    <ListChecks className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                  </div>

                  <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                        Submissions Collected
                      </span>
                      <span className="text-lg font-bold text-slate-900 dark:text-white">
                        {totalSubmissions}
                      </span>
                    </div>
                    <BarChart3 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  </div>

                  <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                        Auditing Status
                      </span>
                      <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1 mt-1">
                        <ShieldCheck className="w-3.5 h-3.5" /> Enforced RBAC
                      </span>
                    </div>
                    <CheckCircle2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  </div>
                </div>

                {/* Tabs switcher */}
                <div className="flex border-b border-slate-200 dark:border-slate-800 gap-6">
                  <button
                    type="button"
                    onClick={() => setActiveSubTab('structure')}
                    className={`pb-2.5 text-xs font-semibold flex items-center gap-2 border-b-2 transition-all ${
                      activeSubTab === 'structure'
                        ? 'border-purple-600 text-purple-600 dark:text-purple-400'
                        : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    <ListChecks className="w-4 h-4" />
                    Form Structure & Questions ({questionsCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSubTab('responses')}
                    className={`pb-2.5 text-xs font-semibold flex items-center gap-2 border-b-2 transition-all ${
                      activeSubTab === 'responses'
                        ? 'border-purple-600 text-purple-600 dark:text-purple-400'
                        : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    <BarChart3 className="w-4 h-4" />
                    Live Submissions & Analytics ({totalSubmissions})
                  </button>
                </div>
              </div>

              {/* Subtab Content Area */}
              <div className="flex-1 overflow-y-auto p-6">
                {activeSubTab === 'structure' && (
                  <div className="space-y-4 max-w-3xl">
                    {selectedFormDetail.items.map((item, idx) => {
                      const q = item.questionItem?.question;
                      return (
                        <div
                          key={item.itemId || idx}
                          className="p-5 bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <span className="w-6 h-6 rounded-md bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300 text-xs font-bold flex items-center justify-center">
                                {idx + 1}
                              </span>
                              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                                {item.title || 'Untitled Question'}
                              </h3>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {q?.required && (
                                <span className="px-2 py-0.5 text-[10px] font-semibold bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400 rounded">
                                  Required
                                </span>
                              )}
                              <span className="px-2 py-0.5 text-[10px] font-mono bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 rounded">
                                {q?.choiceQuestion?.type ||
                                  (q?.scaleQuestion ? 'SCALE (1-5)' : q?.textQuestion?.paragraph ? 'PARAGRAPH' : 'TEXT')}
                              </span>
                            </div>
                          </div>

                          {/* Choices preview */}
                          {q?.choiceQuestion && (
                            <div className="pl-8 space-y-2 pt-1">
                              {q.choiceQuestion.options.map((opt, optIdx) => (
                                <div key={optIdx} className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                                  {q.choiceQuestion?.type === 'RADIO' ? (
                                    <CircleDot className="w-4 h-4 text-slate-400" />
                                  ) : (
                                    <CheckSquare className="w-4 h-4 text-slate-400" />
                                  )}
                                  <span>{opt.value}</span>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Scale preview */}
                          {q?.scaleQuestion && (
                            <div className="pl-8 pt-2">
                              <div className="flex items-center justify-between text-xs text-slate-500 mb-2 max-w-md">
                                <span>{q.scaleQuestion.lowLabel || '1'}</span>
                                <span>{q.scaleQuestion.highLabel || '5'}</span>
                              </div>
                              <div className="flex items-center gap-3">
                                {Array.from(
                                  { length: q.scaleQuestion.high - q.scaleQuestion.low + 1 },
                                  (_, i) => q.scaleQuestion!.low + i
                                ).map((val) => (
                                  <div
                                    key={val}
                                    className="w-9 h-9 rounded-lg border border-slate-300 dark:border-slate-700 flex items-center justify-center font-bold text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800"
                                  >
                                    {val}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Text input preview */}
                          {q?.textQuestion && (
                            <div className="pl-8 pt-1">
                              <div className="p-2.5 text-xs text-slate-400 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 max-w-md">
                                {q.textQuestion.paragraph ? 'Long-form paragraph response area...' : 'Short text response...'}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {selectedFormDetail.items.length === 0 && (
                      <div className="p-8 text-center bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
                        <HelpCircle className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                        <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                          This form has no questions yet
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
                          Click "Add Question" above to append items to this Google Form schema.
                        </p>
                        <button
                          type="button"
                          onClick={() => setAddQuestionModalOpen(true)}
                          className="px-4 py-2 text-xs font-semibold text-white bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors"
                        >
                          Add First Question
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {activeSubTab === 'responses' && (
                  <div className="space-y-6 max-w-4xl">
                    {/* Responses overview card */}
                    <div className="p-5 bg-purple-50/50 dark:bg-purple-950/20 rounded-2xl border border-purple-100 dark:border-purple-900/40 flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                          Audited Responses Feed
                        </h4>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          Submissions pulled in real-time from the Google Forms responses endpoint.
                        </p>
                      </div>
                      <span className="px-3 py-1 text-xs font-bold bg-purple-600 text-white rounded-full">
                        {formSubmissions.length} Submissions
                      </span>
                    </div>

                    {formSubmissions.length > 0 ? (
                      <div className="space-y-4">
                        {formSubmissions.map((sub, idx) => (
                          <div
                            key={sub.responseId || idx}
                            className="p-5 bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-3"
                          >
                            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                              <div className="flex items-center gap-2">
                                <Users className="w-4 h-4 text-slate-400" />
                                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                                  {sub.respondentEmail || `Anonymous Respondent #${idx + 1}`}
                                </span>
                              </div>
                              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                                {new Date(sub.createTime).toLocaleString()}
                              </span>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                              {Object.entries(sub.answers || {}).map(([qKey, ans]) => {
                                const matchedItem = selectedFormDetail.items.find(
                                  (it) => it.questionItem?.question.questionId === qKey
                                );
                                const questionTitle = matchedItem?.title || qKey;
                                const values = ans.textAnswers?.answers?.map((a) => a.value).join(', ') || '—';

                                return (
                                  <div
                                    key={qKey}
                                    className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-100 dark:border-slate-800 text-xs"
                                  >
                                    <span className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                                      {questionTitle}
                                    </span>
                                    <span className="text-purple-700 dark:text-purple-300 font-medium">
                                      {values}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-8 text-center bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
                        <BarChart3 className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                        <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                          No Responses Submitted Yet
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
                          Share the responder link to collect answers from team members or stakeholders.
                        </p>
                        {selectedFormDetail.responderUri && (
                          <a
                            href={selectedFormDetail.responderUri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Open Responder Form
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400">
              <FileText className="w-12 h-12 text-slate-300 mb-3" />
              <p className="text-sm font-medium">Select a form from the directory to inspect its structure.</p>
            </div>
          )}
        </section>
      </div>

      {/* CREATE FORM MODAL */}
      {createModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg p-6 space-y-4 animate-scale-in">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-purple-600 flex items-center justify-center text-white shrink-0">
                  <ListChecks className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Create New Google Form
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleInitiateCreateForm} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Form Title <span className="text-purple-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newFormTitle}
                  onChange={(e) => setNewFormTitle(e.target.value)}
                  placeholder="e.g. Q4 Data Security Compliance Audit"
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Drive Document File Name (Optional)
                </label>
                <input
                  type="text"
                  value={newFormDocTitle}
                  onChange={(e) => setNewFormDocTitle(e.target.value)}
                  placeholder="Defaults to Form Title if left empty"
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Enterprise Template Presets
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setNewFormTitle('Enterprise SOC2 Compliance Audit');
                      setNewFormDocTitle('Enterprise SOC2 Compliance Audit');
                    }}
                    className="p-2.5 text-left text-xs bg-slate-50 dark:bg-slate-800 hover:bg-purple-50 dark:hover:bg-purple-950/40 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors"
                  >
                    <span className="font-semibold block text-slate-900 dark:text-white">SOC2 Compliance</span>
                    <span className="text-[10px] text-slate-500">Security & residency check</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setNewFormTitle('Quarterly Engineering Sprint Retrospective');
                      setNewFormDocTitle('Q3 Sprint Retrospective');
                    }}
                    className="p-2.5 text-left text-xs bg-slate-50 dark:bg-slate-800 hover:bg-purple-50 dark:hover:bg-purple-950/40 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors"
                  >
                    <span className="font-semibold block text-slate-900 dark:text-white">Sprint Retro</span>
                    <span className="text-[10px] text-slate-500">Velocity & satisfaction</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors shadow-sm"
                >
                  Proceed to Review
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM CREATE FORM MODAL (MANDATORY USER CONFIRMATION) */}
      {confirmCreateOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 space-y-4 animate-scale-in">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-600 dark:bg-purple-950/60 dark:text-purple-400 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Confirm Google Form Creation
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Explicit approval required for Google Workspace creation.
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-2">
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-semibold">
                  Target Form Title:
                </span>
                <span className="font-bold text-slate-900 dark:text-white">{newFormTitle}</span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-semibold">
                  Google Drive Target Location:
                </span>
                <span className="text-slate-700 dark:text-slate-300">
                  Root Drive Directory (Associated with account: {ptarahformPlaceholder})
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmCreateOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isCreating}
                onClick={handleExecuteCreateForm}
                className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors shadow-sm"
              >
                {isCreating ? 'Creating in Google Drive...' : 'Confirm & Create Form'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD QUESTION MODAL */}
      {addQuestionModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg p-6 space-y-4 animate-scale-in max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-purple-600 flex items-center justify-center text-white shrink-0">
                  <Plus className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Add Question to Form
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAddQuestionModalOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleInitiateAddQuestion} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Question Title / Prompt <span className="text-purple-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={questionTitle}
                  onChange={(e) => setQuestionTitle(e.target.value)}
                  placeholder="e.g. Rate our infrastructure resiliency..."
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Question Type
                </label>
                <select
                  value={questionType}
                  onChange={(e: any) => setQuestionType(e.target.value)}
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                >
                  <option value="RADIO">Multiple Choice (Radio Buttons)</option>
                  <option value="CHECKBOX">Checkboxes (Multiple Answers)</option>
                  <option value="SCALE">Linear Rating Scale (1 to 5)</option>
                  <option value="TEXT">Short Text Answer</option>
                  <option value="PARAGRAPH">Long Paragraph Answer</option>
                </select>
              </div>

              {(questionType === 'RADIO' || questionType === 'CHECKBOX') && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Choice Options (one per line)
                  </label>
                  <textarea
                    rows={4}
                    value={questionOptionsText}
                    onChange={(e) => setQuestionOptionsText(e.target.value)}
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500 font-mono"
                  />
                </div>
              )}

              {questionType === 'SCALE' && (
                <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Low Value Label (1)
                    </label>
                    <input
                      type="text"
                      value={scaleLowLabel}
                      onChange={(e) => setScaleLowLabel(e.target.value)}
                      className="w-full text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      High Value Label (5)
                    </label>
                    <input
                      type="text"
                      value={scaleHighLabel}
                      onChange={(e) => setScaleHighLabel(e.target.value)}
                      className="w-full text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1.5"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="req-checkbox"
                  checked={questionRequired}
                  onChange={(e) => setQuestionRequired(e.target.checked)}
                  className="rounded border-slate-300 text-purple-600 focus:ring-purple-500"
                />
                <label htmlFor="req-checkbox" className="text-xs text-slate-700 dark:text-slate-300 font-medium">
                  Mark as Required field
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setAddQuestionModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors shadow-sm"
                >
                  Proceed to Review
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM ADD QUESTION MODAL (MANDATORY USER CONFIRMATION) */}
      {confirmAddQuestionOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 space-y-4 animate-scale-in">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-600 dark:bg-purple-950/60 dark:text-purple-400 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Confirm Question Addition
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Explicit approval required for modifying form schema.
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-2">
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-semibold">
                  Target Form:
                </span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {selectedFormDetail?.info.title}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-semibold">
                  New Question Title:
                </span>
                <span className="font-medium text-slate-800 dark:text-slate-200">{questionTitle}</span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-semibold">
                  Type & Rules:
                </span>
                <span className="text-slate-600 dark:text-slate-300">
                  {questionType} {questionRequired ? '• Required' : '• Optional'}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmAddQuestionOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isAddingQuestion}
                onClick={handleExecuteAddQuestion}
                className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors shadow-sm"
              >
                {isAddingQuestion ? 'Adding Question...' : 'Confirm & Add Question'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const ptarahformPlaceholder = 'ptarahform@gmail.com';
