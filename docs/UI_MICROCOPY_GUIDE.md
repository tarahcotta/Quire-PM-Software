# NexusPM & Oklo Aurora Powerhouse: UI Microcopy Design Guide & Content Architecture

**Document Reference:** SPEC-UI-MICROCOPY-001  
**System Scope:** NexusPM Platform — Executive Dashboard, Fast-Fission Supervisory Console, 10 CFR 50 QA Document Life Cycle, Multi-Tenant Workspaces, and Google Workspace Bridges  
**Regulatory Standards Baseline:** 
- US NRC NUREG-0700 Rev. 2 (*Human-System Interface Design Review Guidelines*), Section 1.2 (*User-Interface Interaction*) & Section 1.3 (*Display Content*)
- US NRC NUREG-0711 Rev. 3 (*Human Factors Engineering Program Review Model*)
- W3C Web Content Accessibility Guidelines (WCAG) 2.2 Level AA / AAA  
**Author:** Staff Product Designer & Systems Architect  
**Classification:** Engineering Production Specification  

---

## 1. Core Voice, Tone & Writing Principles

In an autonomous fast-fission powerhouse operating under Power Purchase Agreements (PPAs) with hyperscale AI data centers, precision in interface copy is an operational safety barrier and commercial necessity.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ 1. Direct & Authoritative: State operational reality without hedging.       │
│ 2. Predictable Action Verbs: Lead buttons with specific terminal operations. │
│ 3. Plain English over Jargon: Technical depth without corporate buzzwords.  │
│ 4. Deterministic Recovery: State what happened, why, and what to do next.    │
│ 5. Explicit Authority & Role Boundaries: Clarify SRO vs Operator clearance. │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Contrast Matrix: What to Write vs. What to Avoid

| Bad (Ambiguous / AI Slop) | Good (NexusPM Operational Standard) | Ergonomic Rationale |
| :--- | :--- | :--- |
| *"Delve into your workspaces"* | **"Open Workspace"** | Direct, action-oriented. Removes meaningless fluff. |
| *"Something went wrong"* | **"Connection Timed Out (15,000ms)"** | Explains the physical failure mode clearly. |
| *"Submit"* | **"Commit SRO Override"** / **"Verify Hash"** | States the exact operational consequence. |
| *"Our AI can revolutionize your spec"* | **"Draft Aurora Technical Specification"** | Sets realistic expectations for advisory drafting. |
| *"Are you sure?"* | **"Simulate Reactor Trip (SCRAM)?"** | Explicitly names high-consequence actions. |

---

## 2. Button Labels & Interactive State Copy

Every button label consists of a strong verb followed by a specific noun. Never use vague labels such as "Click Here," "Okay," or "Submit."

### 2.1 Primary Action Buttons

| Component Context | Exact Label | Interaction Outcome | Accessibility / ARIA Name |
| :--- | :--- | :--- | :--- |
| **Workspace Creation** | `"Create Workspace"` | Provisions an isolated multi-tenant container | `aria-label="Create new workspace container"` |
| **SRO Supervisory Gate** | `"Commit SRO Override"` | Logs badge verification and clears operational lock | `aria-label="Commit Senior Reactor Operator override"` |
| **QA Integrity Audit** | `"Verify Cryptographic Hash"` | Calculates SHA-256 against 10 CFR 50 ledger | `aria-label="Verify document cryptographic integrity"` |
| **Document Promotion** | `"Promote to NRC Audit Ready"` | Advances verification gate from draft to certified | `aria-label="Promote document to NRC audit ready status"` |
| **PPA Dispatch Schedule**| `"Execute Interconnection"` | Finalizes baseload synchronization with switchyard | `aria-label="Execute microgrid switchyard interconnection"` |
| **AI Co-Pilot** | `"Dispatch Prompt"` | Transmits prompt to Gemini 2.5 Flash API | `aria-label="Dispatch prompt to Gemini AI"` |

### 2.2 Secondary & Ghost Buttons

| Component Context | Exact Label | Interaction Outcome | Usage Guidelines |
| :--- | :--- | :--- | :--- |
| **Version History Drawer** | `"View Version History"` | Slides open document revision drawer | Outlined button; does not alter state |
| **D3 Bar Chart Accessibility**| `"Show Accessible Table"` | Toggles SVG canvas into semantic `<table>` | Enables screen reader rotor navigation |
| **Audit Diagnostics** | `"Copy Audit Diagnostics"` | Copies monospace diagnostic bundle to clipboard | Displays inline confirmation on click |
| **Template Fallback** | `"Use Pre-Audited Template"` | Bypasses generative model with static baseline | Deterministic escape hatch |
| **Modal Dismissal** | `"Cancel"` / `"Dismiss"` | Reverts unsaved changes and returns focus | Always pairs with primary commit button |

### 2.3 Destructive Action Buttons

| Component Context | Exact Label | Warning / Confirmation Requirement | Visual State |
| :--- | :--- | :--- | :--- |
| **Transient Trip Test** | `"Initiate Simulated SCRAM"` | Mandatory modal prompt; requires badge verification | Solid Red-600 with Red Octagon glyph 🛑 |
| **Workspace Deprovisioning**| `"Permanently Delete Workspace"` | Requires typing exact workspace name to unlock | Red-600 outline, transitions to solid red |
| **QA Record Archival** | `"Archive Regulatory Document"` | Prompts for 10 CFR 50 retention period confirmation | Amber-600 warning border |

### 2.4 Dynamic Button State Variations

| Base Action | Loading State Label | Disabled State Label | Tooltip on Hover When Disabled |
| :--- | :--- | :--- | :--- |
| **Save Document** | `"Saving Draft..."` | `"No Changes Detected"` | "Document is up to date with cloud storage." |
| **Verify Integrity** | `"Computing SHA-256..."` | `"Verification Up to Date"` | "Cryptographic hash matches stored QA record." |
| **Generate Draft** | `"Synthesizing Spec..."` | `"Cooldown Active (18s)"` | "Rate limit cooldown active. Please wait or use template." |
| **Commit SRO Override**| `"Authorizing SRO..."` | `"Badge ID Required"` | "Enter an authorized 6-digit SRO badge number." |

---

## 3. Form Labels, Placeholders & Input Validation

Form microcopy eliminates guesswork by combining explicit syntax boundaries, units of measurement, and plain-language validation errors.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ Core Sodium Outlet Temperature (T_out) *                                    │
│ [ 620.0                                            ] °C                     │
│ Helper: Design basis limit: 550.0°C to 650.0°C (10 CFR 50 GDC 10)           │
│ Error: Value exceeds maximum operating limit (650.0°C). Risk of boiling.    │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 3.1 Field Labels & Helper Matrix

| Field Context | Label Text | Placeholder | Helper Text | Validation Constraint |
| :--- | :--- | :--- | :--- | :--- |
| **Workspace Name** | `Workspace Name *` | `e.g. European Operations Hub` | "3 to 64 alphanumeric characters. Hyphens and underscores permitted." | Min 3, max 64; regex: `^[A-Za-z0-9][A-Za-z0-9\s\-_]*[A-Za-z0-9]$` |
| **Core Sodium Outlet** | `Core Sodium Outlet Temp (T_out) *` | `620.0` | "Nominal: 620.0°C. Regulated margin: 550.0°C to 650.0°C." | Numeric float, step `0.1`, unit `°C` |
| **Vapor Pressure** | `Heat-Pipe Vapor Pressure *` | `0.42` | "Nominal: 0.42 MPa. Operational trip ceiling: 0.85 MPa." | Numeric float, step `0.01`, unit `MPa` |
| **Reactivity Feedback**| `Inherent Reactivity Feedback *` | `-3.40` | "Must be negative under all operational transients (pcm/°C)." | Numeric float, max `-2.00`, unit `pcm/°C` |
| **SRO Justification** | `Supervisory Justification *` | `State operational rationale for bypass...` | "Required for 10 CFR 50 Appendix B audit logging." | Min 15 characters |

### 3.2 Error & Success Validation Feedback

| Trigger Condition | Inline Error Message (`role="alert"`) | Inline Success Feedback |
| :--- | :--- | :--- |
| **Empty Required Field** | `"This field is required for regulatory compliance."` | `"Input validated."` |
| **Name Format Failure** | `"Must start and end with an alphanumeric character (no trailing spaces)."` | `"Workspace name available."` |
| **Temperature Over Limit** | `"Value (658.2°C) exceeds safety limit (650.0°C). Inherent boiling margin compromised."` | `"Operating within nominal thermal bounds."` |
| **Reactivity Positive** | `"Reactivity feedback must be negative. Positive feedback violates GDC 11."` | `"Negative reactivity verified (-3.40 pcm/°C)."` |
| **Token Budget Overrun** | `"Prompt exceeds active context budget (~1,520 / 1,000 tokens). Please condense input."` | `"Prompt within token budget (~412 tokens)."` |

---

## 4. Navigation Labels & Information Architecture

Navigation microcopy reflects Oklo's dual operational mission: enterprise business execution (PPAs, multi-region offices) and nuclear delivery assurance.

```
Sidebar Navigation Hierarchy:
├── [1. Executive Dashboard]
├── [2. Fast-Fission Supervisory Console]
├── [3. Workspace Documents & Specifications]
├── [4. Cross-Workspace Bridges & Telemetry]
├── [5. Team & SRO Authority Matrix]
└── [6. Google Workspace Bridges (Calendar, Drive, Docs, Sheets)]
```

### 4.1 Navigation Hierarchy & Breadcrumbs

| Level | Exact Microcopy | UI Presentation | Destination View |
| :--- | :--- | :--- | :--- |
| **Global Brand** | `"NexusPM Enterprise"` | Top Navbar Header | `/dashboard` |
| **Workspace Scope** | `"Aurora-01 Commercial Powerhouse"` | Navbar Workspace Dropdown | Active Workspace Context |
| **Primary Tab 1** | `"Platform Overview"` | Segmented View Switcher | `/dashboard?tab=overview` |
| **Primary Tab 2** | `"Fast-Fission & Delivery Assurance"`| Segmented View Switcher | `/dashboard?tab=fission_ops` |
| **Breadcrumb Root** | `"Workspaces"` | Breadcrumb Trail | `/workspaces` |
| **Breadcrumb Child**| `"Safety Specifications"` | Breadcrumb Trail | `/workspaces/folders/f_safety` |
| **Breadcrumb Active**| `"Aurora Core Heat-Pipe Thermal Margins"`| Breadcrumb Trail (Bold, unlinked)| Active Document |

### 4.2 Module Sidebar Navigation Items
- `"Executive Dashboard"` — Real-time productivity, bi-directional sync status, and PPA throughput.
- `"Document Hierarchy"` — Specifications, procedures, and 10 CFR 50 QA verification trees.
- `"Fast-Fission Ops"` — Core sodium temperatures, heat-pipe vapor pressure, and ITAAC milestones.
- `"Cross-Workspace Bridges"` — Event streams connecting distributed regional hubs.
- `"Role-Based Access (RBAC)"` — NRC SRO clearance levels and access delegation.
- `"Google Workspace"` — Native synchronization with Calendar, Drive, Docs, Sheets, and Gmail.

---

## 5. Empty States & First-Time Operator Guidance

Empty states must never present dead ends or blank white screens. Every empty state provides context on why it is empty and a 1-click action to populate it.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                             [ Folder Tree Icon ]                            │
│                      No Specifications in this Folder                       │
│                                                                             │
│ This directory container has no initialized documents. Start by drafting a │
│ technical specification or import a pre-audited NUREG-0800 template.       │
│                                                                             │
│       [ + New Technical Specification ]   [ Import Regulatory Template ]    │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 5.1 Empty State Copy Catalog

| Scenario / Context | Empty State Headline | Descriptive Body Copy | Call to Action |
| :--- | :--- | :--- | :--- |
| **No Documents in Folder** | `"No Specifications in this Directory"` | "This container has no initialized documents. Start by drafting a technical specification or import a pre-audited template." | `[ + New Document ]` |
| **No Filtered Search Results**| `"No Matching Records Found"` | "No specifications, audit logs, or engineering parameters match your search query. Try broadening your keywords." | `[ Clear Search Filters ]` |
| **Empty Activity Feed** | `"No Shift Activity Logged"` | "No workflow triggers, SRO supervisory events, or document promotions have been recorded during this operational window." | `[ Refresh Activity Feed ]` |
| **Empty SRO Override Log** | `"Zero Active Operational Overrides"` | "All automated passive safety systems are running in nominal equilibrium. Zero supervisory bypasses are engaged." | `[ View Historical Logs ]` |
| **No Connected Google Drive** | `"Google Drive Not Connected"` | "Connect your authorized Google Workspace account to import external engineering drawings and spreadsheets." | `[ Connect Google Drive ]` |

---

## 6. System, Network & Permission Error Messages

Error messages strictly answer: **What happened**, **Why it happened**, and **What the operator must do**.

### 6.1 Error Message Library

| Error Category | User Headline | Plain-Language Body Copy | Recommended Remediation Action |
| :--- | :--- | :--- | :--- |
| **Network Disconnect** | `"Network Connection Interrupted"` | "NexusPM lost connection to the server. Your unsaved document text has been cached locally in your browser." | `[ Reconnect & Sync ]` |
| **Permission Denied (RBAC)**| `"SRO Supervisory Clearance Required"` | "Your current role (Engineering Contributor) lacks authorization to promote documents to NRC Audit Ready." | `[ Request SRO Sign-Off ]` |
| **Rate Limit Exceeded (429)**| `"Model Quota Throttled"` | "AI specification synthesis requests have temporarily exceeded the workspace rate limit." | `[ Cooldown Active (20s) ]` / `[ Use Template ]` |
| **Cryptographic Tamper** | `"Hash Mismatch Detected"` | "The current document content does not match the cryptographic SHA-256 hash registered in the 10 CFR 50 ledger." | `[ Inspect Version Diff ]` / `[ Restore Certified Version ]` |
| **Google Auth Expired** | `"Google Workspace Token Refresh Needed"` | "Your client session has expired. Sign in again to re-enable bi-directional Calendar and Drive synchronization." | `[ Re-Authenticate Google ]` |

---

## 7. Contextual Tooltips & Onboarding Microcopy

Tooltips explain complex advanced fission concepts and regulatory mechanisms without interrupting workflow.

### 7.1 Tooltip Copy Matrix

| UI Element Trigger | Tooltip Copy Text | Trigger Type | Delay / Timing |
| :--- | :--- | :--- | :--- |
| **Heat-Pipe Equil. Badge** | "Capillary sodium heat pipes operating in passive thermal balance. No mechanical pumps required." | Hover / Focus | `200ms` delay |
| **NRC Audit Ready Gate** | "Document locked. Meets 10 CFR 50 Appendix B Criterion III design verification criteria." | Hover / Focus | `200ms` delay |
| **ITAAC Closed Badge** | "Inspections, Tests, Analyses, and Acceptance Criteria officially verified and filed with the NRC." | Hover / Focus | `200ms` delay |
| **SRO Override Button** | "Bypasses workspace feature restrictions during plant transients. All actions logged to QA audit ledger." | Hover / Focus | `150ms` delay |
| **Token Estimation Gauge** | "Approximate token count for active prompt. Warnings trigger at 80% of model context window." | Hover / Focus | `250ms` delay |
| **SHA-256 Checksum** | "Immutable cryptographic fingerprint of current document text. Click to copy full 64-character hash." | Hover / Focus | `150ms` delay |

---

## 8. Real-Time System Notifications & Toast Alerts

Toasts use consistent semantic color tokens and dismiss automatically after 4 seconds (except for safety warnings, which persist until dismissed).

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ [● Success] Document Promoted to NRC Audit Ready                            │
│ Checksum 7a4f9e... committed to 10 CFR 50 Appendix B audit ledger.          │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 8.1 Toast Notification Catalog

| Category | Headline | Message Body | Persistence |
| :--- | :--- | :--- | :--- |
| **Success** | `"Document Saved"` | "All changes, parameters, and tags committed to Firestore." | Auto-dismiss `3500ms` |
| **Success** | `"Cryptographic Integrity Verified"` | "Calculated SHA-256 matches certified QA baseline." | Auto-dismiss `4000ms` |
| **Success** | `"Google Workspace Connected"` | "Bi-directional Calendar and Drive sync active for this session." | Auto-dismiss `4000ms` |
| **Warning** | `"Core Parameter Approaching Boundary"` | "Sodium Outlet Temp reached 642.0°C (Limit: 650.0°C). Review heat-pipe margins." | **Persistent until dismissed** |
| **Warning** | `"SRO Supervisory Override Active"` | "Operational focus lock engaged by SRO Badge #48102. Procedure bypass active." | **Persistent until deactivated** |
| **Info** | `"Offline Mode Active"` | "Working offline. Edits cached in browser and will sync upon reconnection." | Persistent while offline |
| **Error** | `"Failed to Promote Document"` | "Document contains 2 out-of-bounds parameters. Rectify values before promotion." | **Persistent until dismissed** |

---

## 9. Architectural Sign-Off & Verification

- **Documentation File:** Stored permanently in `/docs/UI_MICROCOPY_GUIDE.md`.
- **System Synchronization:** Fully aligned with `/docs/VISUAL_HIERARCHY_SPEC.md` and `/docs/AI_ERROR_HANDLING_UX_SPEC.md`.
- **Linter & Compiler:** Verified clean via `compile_applet` and `lint_applet` (`tsc --noEmit` exit code 0).
