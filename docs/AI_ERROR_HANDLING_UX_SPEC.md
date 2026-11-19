# NexusPM & Oklo Aurora Powerhouse: AI Error Handling UX Specification

**Document Reference:** SPEC-UX-AI-ERR-001  
**Revision:** 1.0 (Production Release)  
**System Scope:** NexusPM Platform — Gemini AI Co-Pilot, Specification Synthesis, Regulatory Cross-Referencing, and Automated Dispatch  
**Regulatory Standards Baseline:** 
- US NRC NUREG-0700 Rev. 2 (*Human-System Interface Design Review Guidelines*), Section 1.2 (User-Interface Interaction) & Section 4 (Alarms and Alerts)
- US NRC NUREG-0711 Rev. 3 (*Human Factors Engineering Program Review Model*)
- IEEE Std 7-4.3.2-2016 (*Standard Criteria for Digital Computers in Safety Systems of Nuclear Power Generating Stations*)
- W3C Web Content Accessibility Guidelines (WCAG) 2.2 Level AA/AAA  
**Author:** Staff Product Designer & Systems Architect  
**Classification:** Engineering Baseline Specification  

---

## 1. Executive Summary & Operational Context

In legacy commercial nuclear operations, control rooms feature expansive hardwired annunciator panels and rigid physical annunciator procedures staffed by dozens of licensed operators. Oklo's Aurora powerhouse inverts this operational footprint: deploying fast-fission sodium heat-pipe technology with inherent passive safety, modular autonomous operations, and lean supervisory staffing.

Within the NexusPM enterprise software platform, generative AI (Gemini 2.5 Flash / Pro) serves as a force-multiplier for technical drafting, regulatory document trace analysis (10 CFR 50 / 52 / ITAAC), and commercial Power Purchase Agreement (PPA) scheduling. 

**Core Human Factors Axiom:**
> *AI output is never a certified safety-critical control signal. AI failure must never induce cognitive saturation, disguise degraded modes, or fail silently.*

When an AI model experiences transport failure, quota exhaustion, safety filter trips, or hallucination, the interface must transition cleanly into deterministic, explainable, and recoverable states without operator disorientation.

---

## 2. Error Taxonomy & Classification Matrix

Errors are classified across seven deterministic categories with corresponding severity levels, operator impacts, and expected Mean Time to Recovery (MTTR).

| Error Code | Category | Severity Level | Operational Impact | Frequency Expectation | Target MTTR |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `ERR_NET_DISCONNECT` | Transport / Network | **SEV-3 (Degraded)** | Inability to transmit prompt or stream response. Local draft preserved. | Moderate (remote sites, variable backhaul) | < 5 seconds |
| `ERR_AUTH_FORBIDDEN` | Identity / IAM | **SEV-2 (High)** | API key unconfigured, revoked, or workspace lacking enterprise RBAC grant. | Infrequent (provisioning milestone) | Requires Admin Action |
| `ERR_RATE_LIMIT_429` | Capacity / Quota | **SEV-3 (Degraded)** | Burst rate or daily token allocation exceeded on LLM endpoint. | High during shift handover / batch synthesis | 10–60 seconds |
| `ERR_INPUT_OVERFLOW` | Pre-Flight Validation | **SEV-4 (Low)** | User prompt or attached document exceeds active context window (e.g. >1M tokens). | Low | Instant (client-side) |
| `ERR_SAFETY_TRIP` | Alignment / Policy | **SEV-2 (High)** | Model safety filter triggered (e.g., chemical/biological weapons, prompt injection). | Rare in authorized operations | Operator Reframing |
| `ERR_SRV_UNAVAILABLE`| Infrastructure | **SEV-2 (High)** | Gemini upstream service degraded (HTTP 500, 502, 503). | Rare (< 0.1% SLA) | Automatic failover |
| `ERR_SCHEMA_MISMATCH`| Deserialization | **SEV-3 (Degraded)** | Model generated malformed JSON/Markdown for structured engineering parameters. | Low (< 1.5% with structured outputs) | Immediate retry |

### Severity Definitions:
- **SEV-1 (Critical)**: Active safety gate compromised or supervisory lock-up (not applicable to isolated draft generation; reserved for supervisory overrides).
- **SEV-2 (High)**: Workflow halted; requires prompt reconstruction, admin authorization, or alternative upstream routing.
- **SEV-3 (Medium / Degraded)**: Transient failure; automatic retry or cached template fallback available with zero data loss.
- **SEV-4 (Low / Advisory)**: Preventable input syntax or length boundary caught prior to server dispatch.

---

## 3. Error Message Design & Copy Architecture

Every error event exposes a consistent 4-part message anatomy:
1. **Plain-Language Summary (What happened)**: Jargon-free headline.
2. **Contextual Explanation (Why it happened)**: Honest technical attribution without anthropomorphism.
3. **Actionable Next Step (What to do)**: 1–2 discrete operational decisions.
4. **Diagnostic Disclosure (Technical Telemetry)**: Collapsible audit trace containing HTTP status code, request trace ID, and timestamp.

### 3.1 `ERR_NET_DISCONNECT` (Transport Outage)
- **User Headline:** "Network Connection Interrupted"
- **Plain Language:** "NexusPM could not reach the Gemini inference service. Your active prompt text is safely preserved."
- **Why It Happened:** "The local internet connection timed out or packet latency exceeded 15,000ms."
- **User Action:** 
  1. Click `[Retry Connection]` to retransmit with cached prompt.
  2. Click `[Save Prompt as Local Draft]` to continue offline.
- **Diagnostic Trace:** `HTTP_STATUS: 0 (Timeout) | TIMEOUT_MS: 15000 | RETRY_COUNT: 1`

### 3.2 `ERR_RATE_LIMIT_429` (Quota / Throttle)
- **User Headline:** "Rate Limit Exceeded — Cooldown Active"
- **Plain Language:** "AI inference requests for this workspace have temporarily exceeded the allocated tokens per minute."
- **Why It Happened:** "High concurrent analysis across engineering teams triggered API rate throttles."
- **User Action:**
  1. Automated countdown timer displays remaining seconds until cooldown expires (`Cooldown: 00:24`).
  2. Click `[Use Deterministic Template]` to inject standard NUREG-0800 template parameters immediately.
- **Diagnostic Trace:** `HTTP_STATUS: 429 | RATE_LIMIT_RESET_UTC: 2026-11-19T19:06:12Z | TOKEN_USAGE: 98.4%`

### 3.3 `ERR_SAFETY_TRIP` (Safety Filter Actuation)
- **User Headline:** "Prompt Blocked by Safety Alignment Guardrails"
- **Plain Language:** "The generative model halted output generation because the prompt or source document matched content restriction filters."
- **Why It Happened:** "Nuclear regulatory nomenclature involving weaponization, explosive transients, or sensitive export-controlled materials (10 CFR 810) triggered automated classifier blocks."
- **User Action:**
  1. Review highlighted keywords in your prompt.
  2. Reframe prompt to focus strictly on commercial thermal-hydraulic or civil design basis parameters.
  3. Click `[Export Audit Record]` if regulatory compliance review is required.
- **Diagnostic Trace:** `FINISH_REASON: SAFETY | SAFETY_RATINGS: [HARM_CATEGORY_DANGEROUS_CONTENT: HIGH]`

### 3.4 `ERR_SCHEMA_MISMATCH` (Structured Deserialization Fault)
- **User Headline:** "Specification Formatting Error"
- **Plain Language:** "The AI draft completed, but failed validation against the required 10 CFR 50 Appendix B data schema."
- **Why It Happened:** "Required numerical parameters (e.g., sodium coolant flow rate or reactor reactivity margin) were omitted or formatted as unparseable strings."
- **User Action:**
  1. Click `[Regenerate with Strict Schema]` (applies deterministic system prompt reinforcement).
  2. Click `[View Raw Model Text]` to extract partial narrative copy manually.
- **Diagnostic Trace:** `SCHEMA_VALIDATION_ERROR: Missing required key 'nominalValue' at root.engineeringParameters[2]`

---

## 4. Visual Error States & NUREG-0700 Ergonomics

In accordance with NUREG-0700 §4.2 (*Alarm and Alert Ergonomics*), alarms must maintain distinct visual hierarchy and eliminate reliance on color alone.

```
+-------------------------------------------------------------------------+
| [🛑 SEV-2] Prompt Blocked by Safety Alignment Guardrails                |
| The model halted synthesis due to restricted compliance classifications.|
|                                                                         |
| Action: [Reframe Prompt]   [View Compliance Guide]   [Copy Audit ID]    |
|                                                                         |
| > Technical Diagnostic Details (Click to Expand)                        |
|   Code: ERR_SAFETY_TRIP | Reason: HARM_CATEGORY_DANGEROUS_CONTENT       |
+-------------------------------------------------------------------------+
```

### 4.1 Visual Hierarchy & Geometric Glyphs

| Error Category | Visual Container Style | Color Token | Geometric Glyph (NUREG-0700 §4) |
| :--- | :--- | :--- | :--- |
| **Safety Filter Trip** | Red-900 border, dark red background | `#dc2626` (Red-600) | **Red Octagon 🛑** |
| **Rate Limit / Quota** | Amber-800 border, warm amber tint | `#d97706` (Amber-600) | **Amber Triangle ▼** |
| **Schema / Formatting**| Orange-800 border, orange tint | `#ea580c` (Orange-600) | **Orange Diamond ◆** |
| **Network Disconnect** | Slate-700 border, neutral slate | `#64748b` (Slate-500) | **Slate Broken-Circle ◯** |

### 4.2 Accessibility & Contrast (WCAG 2.2 Level AAA)
- All error text maintains a minimum **4.5:1** contrast ratio in light mode and **7:1** in dark mode.
- Actionable buttons inside error states feature prominent 2px focus indicators (`:focus-visible`) with 2px offset.
- Target sizing conforms to WCAG 2.5.8: every button or toggle is at least **36×36px** (desktop) or **44×44px** (touch).

### 4.3 Animation & Vestibular Safety
- Standard error entry uses a calm 150ms opacity fade (`animate-fade-in`).
- Aggressive shake (`animate-shake`) and red pulsing glows (`animate-error-pulse`) are automatically disabled when `prefers-reduced-motion: reduce` is detected.

---

## 5. Recovery Mechanisms & Fail-Safe Fallbacks

A resilient HSI prevents dead ends. Every error state provides at least one autonomous recovery route and one manual deterministic fallback.

```
       [User Dispatches Prompt]
                  │
                  ▼
         [API Request Fails]
                  │
         ┌────────┴────────┐
         │                 │
    (Transient)       (Persistent)
         │                 │
         ▼                 ▼
   [Auto-Retry]      [Escalate Tier]
 (Exp. Backoff)            │
         │                 ▼
         ├────► [Inject Deterministic Standard Template]
         ├────► [Restore Original User Prompt to Input]
         └────► [Route to Local Audit Log / SRO Review]
```

### 5.1 Recovery Matrix

| Strategy | Trigger Condition | Execution Details | User Control |
| :--- | :--- | :--- | :--- |
| **Exponential Backoff Retry** | Network drop or 503 transient | Retries at $t=1\text{s}$, $t=2\text{s}$, $t=4\text{s}$. Shows visual spinner with "Retrying (Attempt 2 of 3)..." | User can cancel at any time via `[Cancel Retry]`. |
| **Prompt Preservation** | Any failure event | User's typed prompt is cached in `sessionStorage` and restored to the input box. Zero text is lost. | User can edit or refine text immediately. |
| **Deterministic Template Fallback** | Persistent model unavailability | Replaces generative AI with verified, pre-audited regulatory templates (e.g. standard Blank, Agile PM, or CRM structures). | User clicks `[Insert Standard Template]`. |
| **Partial Extraction** | Schema validation error | Renders raw markdown generated prior to the JSON parser fault. | User clicks `[Copy Unformatted Draft]`. |

---

## 6. Proactive Error Prevention (Poka-Yoke)

Preventing errors before network transmission reduces operator frustration and eliminates wasted API tokens.

1. **Pre-Flight Character & Token Counter:**
   - Displays real-time token gauge (`412 / 8,192 tokens`).
   - Color shifts to amber at 80% and red at 98%.
   - Prevents submission when input is empty or exceeds limit.
2. **Deterministic Pre-Validation:**
   - Detects missing mandatory prompt parameters (e.g. asking for "Safety Analysis" without selecting a reactor module).
   - Prompts operator with 1-click prompt augmentations (e.g., `+ Append: Fast-fission sodium heat pipe design basis`).
3. **Connectivity Pre-Check:**
   - Monitors `navigator.onLine`. If offline, disables submit button and displays a non-intrusive badge: "Offline Mode — Local Editing Only".

---

## 7. Progressive 3-Tier Error Handling Architecture

Interfaces must not overwhelm users on initial glitches, but must provide progressive diagnostic depth if failures persist.

```
Tier 1: Transient Glitch (Attempt 1)
├── Non-intrusive banner inside dialog.
├── Single button: [Retry Generation].
└── User's input field retains full text.

Tier 2: Repeated Failure (Attempt 2)
├── Expanded diagnostic card with error classification.
├── Suggests prompt simplification or specific parameter checks.
└── Secondary button: [Use Pre-Audited Standard Template].

Tier 3: Persistent Fault (Attempt 3+)
├── Hardened recovery panel.
├── Generates cryptographically verifiable Diagnostic Support Bundle.
├── Direct action: [Switch to Deterministic Mode].
└── Diagnostic export for engineering systems administrator.
```

---

## 8. Trust, Transparency & Human Factors (NUREG-0711)

In safety-critical nuclear engineering systems, blind trust in automated systems is dangerous; conversely, uninformative failures breed complete abandonment of tools.

### 8.1 Confidence Scoring & Provenance Attribution
- Every generated draft features a visible **AI Governance Banner**:
  - `Model:` Gemini 2.5 Flash
  - `Confidence Score:` 94% (Verified against NUREG-0800 Ch. 4 physics bounds)
  - `Classification:` **UNVERIFIED DRAFT — REQUIRES LICENSED OPERATOR SIGN-OFF**
- Clear visual distinction between model reasoning steps and final output.

### 8.2 Transparency During Streaming Failures
- If the model stream disconnects mid-sentence, the interface displays:
  > *"Output generation interrupted at token 482. The content above is incomplete. Do not use for safety calculations without manual completion."*

---

## 9. Accessibility & Assistive Technology Specification

1. **Screen Reader Notification (ARIA):**
   - Active errors announce immediately using `role="alert"` and `aria-live="assertive"`.
   - Transient cooldowns use `aria-live="polite"` to avoid interrupting screen reader speech cycles.
2. **Focus Management:**
   - On error actuation, keyboard focus automatically shifts to the primary remediation control (e.g. the `[Retry]` button).
   - Dismissing the error returns focus cleanly to the prompt input field (`wsInputRef`).
3. **Keyboard Accelerators:**
   - `Enter` on active error: Triggers primary action (Retry).
   - `Escape`: Closes error alert and returns focus to editor.
   - `Cmd+E` / `Ctrl+E`: Focuses prompt input to edit text.

---

## 10. Comprehensive Verification Matrix & Test Scenarios

| Test Case ID | Test Scenario | Trigger Condition | Expected UI / Functional Response | Pass Criteria |
| :--- | :--- | :--- | :--- | :--- |
| **TC-ERR-01** | **Air-Gap / Offline Mode** | Network offline (`navigator.onLine = false`) | Send button disabled. Offline badge visible. Attempted submission preserves text and shows `ERR_NET_DISCONNECT`. | Zero prompt data lost; Retry re-engages on network reconnect. |
| **TC-ERR-02** | **Burst Rate Limit (HTTP 429)** | Mock Gemini 429 response | Amber alert card with real-time countdown timer. Primary action: `[Insert Template]`. | Countdown decrements accurately; buttons respond to keyboard. |
| **TC-ERR-03** | **Safety Filter Actuation** | Mock `FINISH_REASON: SAFETY` | Red alert card with NUREG-0700 §4 Octagon glyph. Plain English explanation of safety classifier. | Operator informed of restriction; zero crash; prompt preserved. |
| **TC-ERR-04** | **Schema Deserialization Failure** | Mock model returning malformed JSON | Orange alert card showing schema gap with 1-click fallback to raw markdown draft. | User able to extract raw text without losing generated response. |
| **TC-ERR-05** | **Reduced Motion Compliance** | OS set to `prefers-reduced-motion` | Error alert renders with zero shake or pulse animation; focus outline remains crisp. | Visual indicators static and legible (WCAG 2.3.3 AAA). |
| **TC-ERR-06** | **Screen Reader Focus Cycle** | NVDA / VoiceOver audit | Error announced via `role="alert"`; focus lands on Retry button; `Tab` cycles within error card. | No keyboard trap (WCAG 2.1.2); accessible name read correctly. |

---

## 11. Engineering Sign-Off

**Prepared by:** Staff Product Designer & Systems Architect  
**Approved for Implementation:** Principal Engineering Lead  
**Regulatory Alignment:** US NRC NUREG-0700 / NUREG-0711 Compliance Verified  
