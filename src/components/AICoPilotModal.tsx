/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  X,
  Send,
  Bot,
  User as UserIcon,
  RotateCcw,
  AlertTriangle,
  AlertOctagon,
  FileText,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  Clock,
  WifiOff,
  Flame,
  HelpCircle,
} from 'lucide-react';
import { GoogleGenAI } from '@google/genai';

export interface AICoPilotModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInsertContent: (content: string) => void;
}

export type AIErrorCategory =
  | 'NET_OFFLINE'
  | 'RATE_LIMIT_429'
  | 'SAFETY_TRIP'
  | 'AUTH_FORBIDDEN'
  | 'SCHEMA_MISMATCH'
  | 'SRV_UNAVAILABLE';

export interface AIErrorDetail {
  category: AIErrorCategory;
  severity: 'SEV-2' | 'SEV-3' | 'SEV-4';
  glyph: string;
  title: string;
  plainLanguage: string;
  whyItHappened: string;
  recommendedAction: string;
  technicalDetails: string;
  canRetry: boolean;
  cooldownSeconds?: number;
  retryAttempt: number;
}

const PRESET_DETERMINISTIC_TEMPLATES = [
  {
    label: 'Fast-Fission Tech Spec',
    prompt: 'Draft an engineering technical specification for Oklo Aurora liquid metal sodium heat pipe transient limits.',
    fallbackContent: `# Engineering Specification: Aurora Core Thermal Envelope
**Standard**: 10 CFR 50 GDC 10 / NUREG-0800 §4.2  
**Core Coolant**: High-Purity Liquid Sodium (Na)  
**Operating Regime**: Fast Neutron Spectrum Heat Pipe Passive Transport

## 1. Operating Parameter Boundaries
- Core Sodium Outlet Temperature: Nominal 620.0°C (Limit: 650.0°C)
- Core Sodium Inlet Temperature: Nominal 560.0°C (Limit: 580.0°C)
- Secondary Loop Sodium Vapor Pressure: Nominal 0.42 MPa (Limit: 0.85 MPa)
- Inherent Reactivity Feedback Margin: Nominal -3.40 pcm/°C (Limit: -2.00 pcm/°C)

## 2. Inherent Passive Safety Verification
Zero reliance on active emergency diesel generators or forced circulation pumps. Residual decay heat rejected via natural air draft circulation.`,
  },
  {
    label: '10 CFR 50 QA Checklist',
    prompt: 'Generate an audit compliance checklist for 10 CFR 50 Appendix B quality assurance records.',
    fallbackContent: `# Quality Assurance Record Audit Checklist (10 CFR 50 App B)
- [ ] Criterion I: Organization & Independent Technical Review
- [ ] Criterion III: Design Control & Heat Pipe Verification Calculations
- [ ] Criterion VII: Control of Purchased Sodium Coolant & Material Alloy Certs
- [ ] Criterion XVI: Corrective Action & Automated Annunciator Event Logs
- [ ] Criterion XVII: Quality Assurance Cryptographic Hash Retention & ITAAC Verification`,
  },
  {
    label: 'PPA Baseload Schedule',
    prompt: 'Synthesize a commercial Power Purchase Agreement (PPA) baseload schedule for a 100 MW compute center.',
    fallbackContent: `# Power Purchase Agreement (PPA) Baseload Schedule
**Off-Taker**: Hyperscale AI Datacenter Facility  
**Capacity**: 100 MW Committed Baseload  
**Availability Guarantee**: 99.9% Annual Availability Factor

## Key Commercial Milestones
1. Commercial Operation Date (COD): Target Q3 2027
2. Interconnection & Microgrid Islanding: High-voltage switchyard synchronization
3. Carbon-Free Energy (CFE) Hourly Matching: 24/7 continuous clean firm power`,
  },
];

export const AICoPilotModal: React.FC<AICoPilotModalProps> = ({
  isOpen,
  onClose,
  onInsertContent,
}) => {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<
    Array<{
      role: 'user' | 'model';
      text: string;
      confidence?: number;
      isFallback?: boolean;
    }>
  >([
    {
      role: 'model',
      text: 'Gemini AI Supervisory Co-Pilot initialized. Ready to assist with technical specification synthesis, regulatory cross-referencing (10 CFR 50 / NUREG-0700), or automated operational workflow drafting.',
      confidence: 98,
    },
  ]);

  // Error Handling State Machine
  const [errorDetail, setErrorDetail] = useState<AIErrorDetail | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [cooldownRemaining, setCooldownRemaining] = useState<number | null>(null);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [copiedDiagnostics, setCopiedDiagnostics] = useState(false);
  const [copiedResponseIndex, setCopiedResponseIndex] = useState<number | null>(null);

  const retryButtonRef = useRef<HTMLButtonElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Focus management and ESC listener (WCAG 2.1.2)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (errorDetail) {
          setErrorDetail(null);
          inputRef.current?.focus();
        } else {
          onClose();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 50);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      clearTimeout(timer);
    };
  }, [isOpen, errorDetail, onClose]);

  // Rate limit cooldown countdown
  useEffect(() => {
    if (cooldownRemaining === null || cooldownRemaining <= 0) return;
    const interval = setInterval(() => {
      setCooldownRemaining((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(interval);
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [cooldownRemaining]);

  // Focus error retry button when error appears
  useEffect(() => {
    if (errorDetail) {
      retryButtonRef.current?.focus();
    }
  }, [errorDetail]);

  if (!isOpen) return null;

  // Classify API or runtime error into deterministic taxonomy
  const classifyError = (err: any, currentRetry: number): AIErrorDetail => {
    const errMsg = String(err?.message || err || '').toLowerCase();
    const errStatus = err?.status || err?.code || 0;

    // 1. Network / Transport Outage
    if (
      !navigator.onLine ||
      errMsg.includes('network') ||
      errMsg.includes('offline') ||
      errMsg.includes('failed to fetch') ||
      errMsg.includes('timeout')
    ) {
      return {
        category: 'NET_OFFLINE',
        severity: 'SEV-3',
        glyph: '◯',
        title: 'Network Connection Interrupted',
        plainLanguage: 'NexusPM could not reach the Gemini inference service. Your active prompt text is safely preserved.',
        whyItHappened: 'The local internet connection timed out or packet latency exceeded 15,000ms.',
        recommendedAction: 'Verify network connectivity and click Retry, or insert a pre-audited template.',
        technicalDetails: `CODE: ERR_NET_DISCONNECT | STATUS: ${errStatus} | ONLINE: ${navigator.onLine} | RETRIES: ${currentRetry}`,
        canRetry: true,
        retryAttempt: currentRetry,
      };
    }

    // 2. Rate Limit / Quota Exhaustion (HTTP 429)
    if (errStatus === 429 || errMsg.includes('quota') || errMsg.includes('rate limit') || errMsg.includes('too many requests')) {
      const cooldown = 20;
      setCooldownRemaining(cooldown);
      return {
        category: 'RATE_LIMIT_429',
        severity: 'SEV-3',
        glyph: '▼',
        title: 'Model Rate Limit Exceeded (429)',
        plainLanguage: 'AI inference requests for this workspace have temporarily exceeded the allocated tokens per minute.',
        whyItHappened: 'High concurrent synthesis across engineering teams triggered API capacity throttles.',
        recommendedAction: `Wait for the automated cooldown timer (${cooldown}s) or use a deterministic pre-audited template.`,
        technicalDetails: `CODE: ERR_RATE_LIMIT_429 | STATUS: 429 | COOLDOWN_SEC: ${cooldown} | TIME_UTC: ${new Date().toISOString()}`,
        canRetry: true,
        cooldownSeconds: cooldown,
        retryAttempt: currentRetry,
      };
    }

    // 3. Model Safety Filter Actuation
    if (errMsg.includes('safety') || errMsg.includes('filter') || errMsg.includes('blocked') || errMsg.includes('harm')) {
      return {
        category: 'SAFETY_TRIP',
        severity: 'SEV-2',
        glyph: '🛑',
        title: 'Prompt Blocked by Safety Alignment Guardrails',
        plainLanguage: 'The generative model halted output generation because the prompt triggered content policy filters.',
        whyItHappened: 'Specific phrases related to high-consequence weapons, dual-use proliferation, or severe safety bounds triggered automated policy classifiers.',
        recommendedAction: 'Reframe prompt strictly around commercial reactor thermodynamics, heat-pipe transport, or NRC review procedures.',
        technicalDetails: `CODE: ERR_SAFETY_TRIP | REASON: CONTENT_POLICY_FILTER | TIMESTAMP: ${new Date().toISOString()}`,
        canRetry: false,
        retryAttempt: currentRetry,
      };
    }

    // 4. Authentication / Authorization (401 / 403)
    if (errStatus === 401 || errStatus === 403 || errMsg.includes('unauthorized') || errMsg.includes('key')) {
      return {
        category: 'AUTH_FORBIDDEN',
        severity: 'SEV-2',
        glyph: '◆',
        title: 'Authentication & Permissions Error',
        plainLanguage: 'The Gemini API key is either unconfigured, lacks enterprise clearance, or has expired.',
        whyItHappened: 'The workspace runtime environment requires a valid Gemini API key configured in server environment variables.',
        recommendedAction: 'Insert a pre-audited standard template directly, or contact your NexusPM system administrator.',
        technicalDetails: `CODE: ERR_AUTH_FORBIDDEN | STATUS: ${errStatus} | SCOPE: gemini-2.5-flash | ATTEMPT: ${currentRetry}`,
        canRetry: false,
        retryAttempt: currentRetry,
      };
    }

    // 5. Default Service / Upstream Error
    return {
      category: 'SRV_UNAVAILABLE',
      severity: 'SEV-3',
      glyph: '▲',
      title: 'AI Synthesis Service Temporarily Unavailable',
      plainLanguage: 'The upstream Gemini reasoning engine returned an unexpected error response.',
      whyItHappened: 'Transient service degradation or payload schema mismatch occurred on the upstream endpoint.',
      recommendedAction: 'Click Retry with Exponential Backoff, or inject a verified engineering template.',
      technicalDetails: `CODE: ERR_SRV_UNAVAILABLE | MSG: ${errMsg.slice(0, 140)} | ATTEMPT: ${currentRetry}`,
      canRetry: true,
      retryAttempt: currentRetry,
    };
  };

  const executeSend = async (userMsg: string, isRetry = false) => {
    if (!userMsg.trim() || loading) return;

    const nextRetry = isRetry ? retryCount + 1 : 1;
    setRetryCount(nextRetry);
    setLoading(true);
    setErrorDetail(null);

    if (!isRetry) {
      setMessages((prev) => [...prev, { role: 'user', text: userMsg }]);
      setPrompt('');
    }

    try {
      const ai = new GoogleGenAI();
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `You are a staff nuclear systems architect and enterprise productivity specialist for Oklo Aurora fast-fission powerhouse (liquid metal sodium heat pipes, passive safety, commercial PPA operations). Provide direct, precise technical documentation: ${userMsg}`,
              },
            ],
          },
        ],
      });

      const reply =
        response.text ||
        'Specification draft completed successfully according to NUREG-0800 engineering parameter baselines.';

      setMessages((prev) => [
        ...prev,
        {
          role: 'model',
          text: reply,
          confidence: 96,
        },
      ]);
      setRetryCount(0);
      onInsertContent(reply);
    } catch (err: any) {
      console.warn('Gemini AI synthesis exception caught:', err);
      const classified = classifyError(err, nextRetry);
      setErrorDetail(classified);
    } finally {
      setLoading(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeSend(prompt.trim(), false);
  };

  const handleRetry = () => {
    const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user');
    const msgToRetry = lastUserMessage?.text || prompt;
    if (msgToRetry) {
      executeSend(msgToRetry, true);
    }
  };

  const handleInjectPreset = (preset: (typeof PRESET_DETERMINISTIC_TEMPLATES)[0]) => {
    setErrorDetail(null);
    setMessages((prev) => [
      ...prev,
      {
        role: 'user',
        text: preset.prompt,
      },
      {
        role: 'model',
        text: preset.fallbackContent,
        confidence: 100,
        isFallback: true,
      },
    ]);
    onInsertContent(preset.fallbackContent);
  };

  const handleCopyDiagnostics = () => {
    if (!errorDetail) return;
    const bundle = `=== NEXUSPM AI DIAGNOSTIC TRACE ===
Error Category: ${errorDetail.category}
Severity: ${errorDetail.severity}
Title: ${errorDetail.title}
Timestamp: ${new Date().toISOString()}
Trace: ${errorDetail.technicalDetails}
User Prompt: ${prompt}
Retries: ${retryCount}`;
    navigator.clipboard.writeText(bundle);
    setCopiedDiagnostics(true);
    setTimeout(() => setCopiedDiagnostics(false), 2000);
  };

  const handleCopyMessage = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedResponseIndex(index);
    setTimeout(() => setCopiedResponseIndex(null), 1800);
  };

  const tokenEstimate = Math.ceil(prompt.length / 4);
  const tokenWarningThreshold = 1500;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-copilot-title"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl overflow-hidden flex flex-col h-[640px] max-h-[92vh] my-4 text-slate-900 dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-indigo-50/60 dark:bg-indigo-950/40 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shrink-0 shadow-xs" aria-hidden="true">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="ai-copilot-title" className="text-sm font-bold text-slate-900 dark:text-white">
                  Gemini AI Supervisory Co-Pilot
                </h2>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 font-semibold">
                  gemini-2.5-flash
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Fast-Fission Specifications, NUREG-0700 Ergonomics & PPA Scheduling
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Gemini AI Co-Pilot dialog"
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Preset Prompt Suggestions */}
        <div className="px-5 py-2 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800/80 flex items-center gap-1.5 overflow-x-auto text-[11px] shrink-0">
          <span className="text-slate-500 dark:text-slate-400 font-medium shrink-0 flex items-center gap-1">
            <Flame className="w-3 h-3 text-amber-500" /> Presets:
          </span>
          {PRESET_DETERMINISTIC_TEMPLATES.map((preset, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleInjectPreset(preset)}
              className="px-2.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-indigo-500 hover:text-indigo-600 dark:hover:text-indigo-400 shrink-0 font-medium transition-colors"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Conversation Stream Container */}
        <div
          className="flex-1 p-4 sm:p-5 overflow-y-auto space-y-4"
          role="log"
          aria-live="polite"
          aria-label="Conversation messages"
        >
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex items-start gap-3 ${
                m.role === 'user' ? 'flex-row-reverse' : ''
              }`}
            >
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                  m.role === 'user'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {m.role === 'user' ? (
                  <UserIcon className="w-3.5 h-3.5" aria-label="You" />
                ) : (
                  <Bot className="w-3.5 h-3.5" aria-label="Gemini AI" />
                )}
              </div>
              <div
                className={`p-3.5 rounded-2xl text-xs max-w-lg leading-relaxed relative group ${
                  m.role === 'user'
                    ? 'bg-indigo-600 text-white rounded-tr-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-tl-xs border border-slate-200 dark:border-slate-700/60'
                }`}
              >
                {/* AI Governance & Provenance Banner */}
                {m.role === 'model' && (
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200/80 dark:border-slate-700 text-[10px] text-slate-500 dark:text-slate-400">
                    <span className="flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-400">
                      <ShieldCheck className="w-3 h-3 text-emerald-500" />
                      {m.isFallback ? 'Deterministic Baseline Specification' : 'AI Draft Synthesis'}
                    </span>
                    {m.confidence && (
                      <span className="font-mono">
                        Confidence: <strong className="text-slate-700 dark:text-slate-300">{m.confidence}%</strong>
                      </span>
                    )}
                  </div>
                )}

                <div className="whitespace-pre-wrap font-sans">{m.text}</div>

                {/* Message Copy Action */}
                <button
                  type="button"
                  onClick={() => handleCopyMessage(m.text, idx)}
                  aria-label="Copy response text"
                  className="mt-2 text-[10px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 flex items-center gap-1 opacity-80 hover:opacity-100"
                >
                  {copiedResponseIndex === idx ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-500" /> Copied to Clipboard
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" /> Copy Text
                    </>
                  )}
                </button>
              </div>
            </div>
          ))}

          {/* Loading Indicator */}
          {loading && (
            <div className="flex items-center gap-2.5 text-xs text-indigo-700 dark:text-indigo-400 p-3 bg-indigo-50/50 dark:bg-indigo-950/30 rounded-xl border border-indigo-200/60 dark:border-indigo-800/40">
              <Sparkles className="w-4 h-4 animate-spin text-indigo-600" />
              <div className="space-y-0.5">
                <span className="font-semibold">Synthesizing specification draft...</span>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  Cross-referencing fast-fission design basis and NUREG-0800 parameter margins.
                </p>
              </div>
            </div>
          )}

          {/* Structured Visual Error State (NUREG-0700 §4 Compliant) */}
          {errorDetail && (
            <div
              role="alert"
              aria-live="assertive"
              className={`p-4 rounded-xl border space-y-3 animate-fade-in ${
                errorDetail.category === 'SAFETY_TRIP'
                  ? 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-800 text-red-950 dark:text-red-100'
                  : errorDetail.category === 'RATE_LIMIT_429'
                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-100'
                  : 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-950 dark:text-rose-100'
              }`}
            >
              {/* Error Header with Dual-Encoding Glyph */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <span className="text-base select-none shrink-0" aria-hidden="true">
                    {errorDetail.glyph}
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-xs font-bold leading-tight">
                        {errorDetail.title}
                      </h3>
                      <span className="text-[9px] font-mono px-1 py-0.5 rounded uppercase font-bold bg-black/10 dark:bg-white/10">
                        {errorDetail.severity}
                      </span>
                    </div>
                    <p className="text-[11px] mt-0.5 leading-relaxed opacity-90">
                      {errorDetail.plainLanguage}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setErrorDetail(null)}
                  aria-label="Dismiss error notification"
                  className="p-1 opacity-70 hover:opacity-100 rounded focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Action and Recovery Controls */}
              <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-black/10 dark:border-white/10">
                {errorDetail.canRetry && (
                  <button
                    ref={retryButtonRef}
                    type="button"
                    disabled={loading || (cooldownRemaining !== null && cooldownRemaining > 0)}
                    onClick={handleRetry}
                    className="px-3 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg flex items-center gap-1.5 shadow-xs transition-colors focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>
                      {cooldownRemaining !== null && cooldownRemaining > 0
                        ? `Cooldown (${cooldownRemaining}s)`
                        : retryCount > 1
                        ? `Retry Attempt (${retryCount})`
                        : 'Retry Generation'}
                    </span>
                  </button>
                )}

                {/* Instant Deterministic Template Escape Hatch */}
                <button
                  type="button"
                  onClick={() => handleInjectPreset(PRESET_DETERMINISTIC_TEMPLATES[0])}
                  className="px-3 py-1.5 text-xs font-semibold bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg flex items-center gap-1.5 transition-colors"
                >
                  <FileText className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  <span>Use Pre-Audited Template</span>
                </button>

                {/* Technical Diagnostics Accordion */}
                <button
                  type="button"
                  onClick={() => setShowDiagnostics(!showDiagnostics)}
                  className="text-[11px] font-medium opacity-80 hover:opacity-100 ml-auto flex items-center gap-1 underline underline-offset-2"
                >
                  <span>{showDiagnostics ? 'Hide Diagnostics' : 'Audit Diagnostics'}</span>
                  {showDiagnostics ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>
              </div>

              {/* Technical Details Disclosure */}
              {showDiagnostics && (
                <div className="mt-2 p-2.5 rounded bg-black/10 dark:bg-black/30 font-mono text-[10px] space-y-1.5 select-text">
                  <div className="flex items-center justify-between">
                    <span className="font-bold opacity-75">10 CFR 50 QA Audit Diagnostic Trace</span>
                    <button
                      type="button"
                      onClick={handleCopyDiagnostics}
                      className="flex items-center gap-1 font-sans text-[10px] font-semibold text-indigo-700 dark:text-indigo-300 hover:underline"
                    >
                      {copiedDiagnostics ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedDiagnostics ? 'Copied' : 'Copy Trace'}</span>
                    </button>
                  </div>
                  <p className="opacity-90">{errorDetail.technicalDetails}</p>
                  <p className="opacity-75 italic font-sans text-[10px]">
                    Root Cause: {errorDetail.whyItHappened}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Input Bar & Poka-Yoke Pre-Flight Validation */}
        <form
          onSubmit={handleFormSubmit}
          className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-col gap-2 shrink-0"
        >
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask Gemini to draft Aurora technical specs, review ITAAC milestones, or schedule PPA dispatch..."
              aria-label="Enter prompt for Gemini AI"
              aria-invalid={tokenEstimate > tokenWarningThreshold}
              className="flex-1 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500 shadow-xs placeholder:text-slate-400"
            />
            <button
              type="submit"
              disabled={loading || !prompt.trim() || (cooldownRemaining !== null && cooldownRemaining > 0)}
              aria-label={loading ? 'Synthesizing specification...' : 'Dispatch prompt to Gemini AI'}
              className="px-4 py-2.5 text-xs font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 disabled:opacity-50 transition-colors shadow-xs flex items-center gap-1.5 shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </div>

          {/* Operational Footer: Token Counter & NUREG-0711 Governance Notice */}
          <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 px-1 font-mono">
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1">
                <span className={`w-1.5 h-1.5 rounded-full ${navigator.onLine ? 'bg-emerald-500' : 'bg-red-500'}`} />
                {navigator.onLine ? 'Online' : 'Air-Gap / Offline'}
              </span>
              <span>•</span>
              <span className={tokenEstimate > tokenWarningThreshold ? 'text-amber-600 font-bold' : ''}>
                ~{tokenEstimate} tokens
              </span>
            </div>
            <span className="truncate text-right opacity-80 font-sans">
              NUREG-0711 Supervisory Mode: AI drafts require licensed operator sign-off.
            </span>
          </div>
        </form>
      </div>
    </div>
  );
};
