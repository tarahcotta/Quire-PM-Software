# NexusPM & Oklo Aurora Powerhouse: Comprehensive Accessibility & Human-System Interface (HSI) Audit Checklist

**Standard Baseline:** W3C WCAG 2.2 (Levels A, AA, AAA Considerations)  
**Regulatory Harmonization:** US NRC NUREG-0700 Rev. 2 (*Human-System Interface Design Review Guidelines*) & NUREG-0711 Rev. 3 (*Human Factors Engineering Program Review Model*)  
**Scope:** Core Web Application, Fast-Fission Supervisory Telemetry, Document Verification Life Cycle, and Google Workspace Integration Subsystems  
**Target Audience:** Staff Product Designers, Systems Architects, Front-End Engineers, and Regulatory Compliance Auditors

---

## 1. WCAG 2.2 Compliance Matrix

### 1.1 Level A Requirements (Mandatory Baseline)
- [ ] **1.1.1 Non-Text Content:** All icon-only buttons (`Trash2`, `Edit3`, `Star`, `RefreshCw`, `Lock`, `ShieldCheck`) provide descriptive `aria-label` or visually hidden text fallback. SVG graphic icons include `aria-hidden="true"`.
- [ ] **1.2.1–1.2.3 Audio/Video Fallbacks:** Any embedded telemetry training or simulated transient media includes synchronized captions and alternative text descriptions.
- [ ] **1.3.1 Info and Relationships:**
  - [ ] Landmark roles (`<header>`, `<nav>`, `<main id="main-content">`, `<aside>`) unambiguously delineate page topology.
  - [ ] Tables and tablists implement formal ARIA attributes: `role="tablist"`, `role="tab"`, `aria-selected`, and `aria-controls`.
  - [ ] Form input labels programmatically bind to inputs via matching `htmlFor` and `id`.
- [ ] **1.3.2 Meaningful Sequence:** The DOM node reading order corresponds directly to logical operational flow (e.g., Header $\rightarrow$ Global Transient Alert $\rightarrow$ View Controls $\rightarrow$ Document Content $\rightarrow$ Action Bar).
- [ ] **1.3.3 Sensory Characteristics:** Instructions and operational advisories do not rely solely on shape, size, or auditory cues without text corroboration (e.g., "Click the circle below" is prohibited; use "Click the 'Reset to Nominal' button").
- [ ] **1.4.1 Use of Color:** Color is never the sole communicator of plant state, verification gate, or validation failure. Every state pairs a semantic color with a NUREG-0700 §4 redundant geometric glyph (e.g., Emerald Circle ●, Amber Triangle ▼, Orange Diamond ◆, Red Octagon 🛑).
- [ ] **1.4.2 Audio Control:** Audio alarm indicators (>3 seconds) feature an immediate silence/mute control operable via a single keystroke.
- [ ] **2.1.1 Keyboard Navigation:** 100% of functional capabilities (document editing, parameter tuning, modal confirmation, diff inspection, tab navigation) can be operated using only the keyboard.
- [ ] **2.1.2 No Keyboard Trap:** Modals, code blocks, diff views, and slide-over drawers permit clean entry and exit via `Tab`, `Shift+Tab`, or `Escape`. Focus is never trapped indefinitely in a third-party iframe or chart element.
- [ ] **2.2.1 Timing Adjustable:** Transient alerts, auto-save notifications, and session timers either do not expire or provide an option to extend/disable expiration (critical in safety procedures).
- [ ] **2.4.1 Bypass Blocks:** A persistent skip link (`Skip to main content`) is the first focusable element in the DOM and anchors directly to `<main id="main-content">`.
- [ ] **2.4.2 Page Titled:** The application maintains dynamic, descriptive document titles that sync with current view and workspace (e.g., `Executive Dashboard · NexusPM`).
- [ ] **2.4.4 Link Purpose (In Context):** All hyperlinks explicitly define their destination (e.g., "View NRC Human Factors Guidelines" rather than "Click Here" or "Read More").
- [ ] **3.2.1 On Focus:** Focusing any input, button, or tab does not unexpectedly trigger form submission, modal launch, or view rerouting.
- [ ] **3.2.2 On Input:** Changing an input value (e.g., typing a parameter limit) does not shift focus automatically to another field.
- [ ] **3.3.1 Error Identification:** Input validation failures (e.g., $T_{\text{out}} > 650^\circ\text{C}$) describe the error clearly in plain text.
- [ ] **3.3.2 Labels or Instructions:** Required data formats (e.g., numbers, ISO timestamps, units) are declared in label or helper text.
- [ ] **4.1.1 Parsing:** HTML markup is syntactically valid; start/end tags match, elements nest correctly, and `id` attributes are unique across the active DOM.
- [ ] **4.1.2 Name, Role, Value:** Every custom component (e.g., Executive Tab Switcher, Verification Modal, SRO Override Dialog) exposes standard accessibility roles and state flags.

---

### 1.2 Level AA Requirements (Production Standard)
- [ ] **1.4.3 Contrast (Minimum):**
  - [ ] Standard text (< 18pt or < 14pt bold): Contrast ratio $\ge 4.5:1$ against adjacent backgrounds in both Light Mode and Dark Mode.
  - [ ] Large text ($\ge 18\text{pt}$ or $\ge 14\text{pt}$ bold): Contrast ratio $\ge 3:1$.
  - [ ] High-consequence telemetry badges (`NRC Ready`, `ITAAC Closed`, `Transient Warning`) meet or exceed $4.5:1$ in both theme states.
- [ ] **1.4.4 Resize Text:** The application viewport supports zoom up to 200% without loss of content, clipped buttons, or overlapping supervisory data blocks.
- [ ] **1.4.5 Images of Text:** Text is rendered using real web fonts (Inter, JetBrains Mono) rather than raster images, ensuring scalability and screen reader readability.
- [ ] **1.4.10 Reflow (WCAG 2.1):** Layout supports viewports down to 320px CSS width without horizontal scrolling for primary supervisory workflows.
- [ ] **1.4.11 Non-Text Contrast (WCAG 2.1):** UI boundaries, active tab borders, slider tracks, and status dots possess at least $3:1$ contrast against their immediate background.
- [ ] **1.4.12 Text Spacing (WCAG 2.1):** No content is truncated or broken when line height is expanded to 1.5x, paragraph spacing to 2x, letter spacing to 0.12x, or word spacing to 0.16x.
- [ ] **1.4.13 Content on Hover or Focus (WCAG 2.1):** Tooltips and slide-out popovers are dismissible without moving mouse pointer (via `Escape`), remain visible while hovered, and do not obscure underlying safety metrics.
- [ ] **2.4.3 Focus Order:** Focus transitions logically through DOM nodes matching visual layout.
- [ ] **2.4.5 Multiple Ways:** Content and views are discoverable through multiple avenues: Main Navigation Sidebar, Quick Command Palette (`Cmd+K`), Search Filter, and Direct Hyperlinks.
- [ ] **2.4.6 Headings and Labels:** Headings and labels accurately describe the topic or purpose (e.g., "Aurora Design Basis Parameter Envelope & Physics Margins" vs. "Settings").
- [ ] **2.4.7 Focus Visible:** Interactive controls render an unambiguous, high-contrast focus ring (e.g., `focus-visible:ring-2 focus-visible:ring-indigo-500` with minimum 2px offset).
- [ ] **3.1.2 Language of Parts:** Text in foreign languages or mathematical notations uses explicit `lang` or `xml:lang` attributes where applicable.
- [ ] **3.2.3 Consistent Navigation:** Global navigation links (Sidebar, Navbar, Quick Actions) appear in identical sequence across every view.
- [ ] **3.2.4 Consistent Identification:** Components with identical functions across views (e.g., "Save Changes", "Export Audit PDF", "Verify Integrity") maintain identical labels and glyphs.
- [ ] **3.3.3 Error Suggestion:** Validation messages provide concrete corrective guidance (e.g., "Enter a value between 550.0°C and 650.0°C").
- [ ] **3.3.4 Error Prevention (Legal, Financial, Data):** Safety gate promotions (`NRC_AUDIT_READY`, `ITAAC_CLOSED`) and SRO supervisory overrides require deliberate modal confirmation and technical justification before commit.
- [ ] **4.1.3 Status Messages (WCAG 2.1):** Asynchronous notifications ("Auto-saving...", "Changes Saved", "Checksum Verified", "Transient Alert") use `aria-live="polite"` or `aria-live="assertive"` without forcing focus shifts.

---

### 1.3 Level AAA Considerations (High-Consequence Safety Ergonomics)
- [ ] **1.4.6 Contrast (Enhanced):** Critical reactor telemetry readouts (Core Sodium Outlet Temp, Vapor Pressure, Reactivity Margin) achieve $\ge 7:1$ contrast against background containers.
- [ ] **2.2.3 No Timing:** Safety procedures, technical specifications, and regulatory audit review workflows do not timeout automatically.
- [ ] **2.2.4 Interruptions:** Non-urgent background notifications (e.g., general workspace tips, marketing hints) can be suppressed by operators during critical monitoring tasks.
- [ ] **2.3.3 Animation from Interactions:** All animations and transitions respect `prefers-reduced-motion` media queries; pulsating alert animations flatten to static high-visibility indicators when reduced motion is preferred.
- [ ] **2.4.9 Link Purpose (Link Only):** Link text by itself, without context, conveys exact purpose (e.g., "Download NUREG-0711 ITAAC Compliance Report").
- [ ] **2.5.5 Target Size (Enhanced):** Touch/click targets across primary controls measure at least $44 \times 44\text{px}$ (NexusPM enforces $\ge 40\text{px}$ minimum and $44\text{px}$ for touch interfaces).
- [ ] **3.3.6 Error Prevention (All):** Submissions can be reviewed, corrected, and confirmed prior to final irreversible commitment.

---

## 2. Keyboard Navigation Audit Runbook

| Item # | Verification Check | Expected Behavior | NexusPM Implementation Location | Verified? |
| :---: | :--- | :--- | :--- | :---: |
| **K-01** | **Skip to Content Link** | First `Tab` press on page load reveals "Skip to main content". Pressing `Enter` focuses `<main id="main-content">`. | `src/App.tsx` (top anchor `#main-content`) | [ ] |
| **K-02** | **Logical Tab Sequence** | Tab order traverses Top Banner $\rightarrow$ Navbar $\rightarrow$ Sidebar Menu $\rightarrow$ Main View Header $\rightarrow$ Main Content Controls $\rightarrow$ Footer. | Global Layout | [ ] |
| **K-03** | **Global Command Palette** | Pressing `Cmd+K` (macOS) or `Ctrl+K` (Windows/Linux) opens the Command Palette from any view. `Escape` dismisses it. | `src/components/CommandPalette.tsx` | [ ] |
| **K-04** | **Command Palette Arrows** | Arrow keys (`Up`, `Down`) cycle through search results without scrolling the underlying body container. `Enter` activates the item. | `src/components/CommandPalette.tsx` | [ ] |
| **K-05** | **Modal Focus Trapping** | When a modal dialog opens (`VerificationModal`, `SROOverrideModal`, `AddParamModal`), keyboard focus moves inside the dialog and cycles exclusively within modal elements until closed. | `WorkspaceView.tsx`, `App.tsx` | [ ] |
| **K-06** | **Modal Escape Handling** | Pressing `Escape` closes any open modal, dialog, or dropdown, returning focus back to the initiating trigger button. | `src/App.tsx`, `CentralGoogleAuth.tsx` | [ ] |
| **K-07** | **Tablist Navigation** | Arrow keys (`Left`, `Right`) cycle between Executive Dashboard tabs (`Platform Overview` $\leftrightarrow$ `Fast-Fission & Delivery Assurance`). | `src/components/DashboardView.tsx` | [ ] |
| **K-08** | **Document Tree Navigation** | In Workspace Tree, folders toggle on `Enter` or `Space`. Subdocuments select without requiring mouse pointer clicks. | `src/components/WorkspaceView.tsx` | [ ] |
| **K-09** | **Inline Parameter Editing** | Clicking or focusing an inline engineering parameter enables typing numeric values; pressing `Enter` commits; `Escape` cancels. | `src/components/WorkspaceView.tsx` | [ ] |
| **K-10** | **Focus Visual Prominence** | Every interactive element displays a 2px distinct focus ring with a minimum $3:1$ contrast against adjacent background colors. | Global CSS (`focus-visible:ring-2`) | [ ] |

---

## 3. Screen Reader Compatibility & Assistive Tech Checklist

### 3.1 ARIA Semantics & Roles
- [ ] **A-01 Dialog Semantics:** All modal dialogs implement `role="dialog"`, `aria-modal="true"`, and are labeled via `aria-labelledby="modal-title-id"`.
- [ ] **A-02 Alert Banners:** The top NUREG-0700 Transient Alert Banner uses `role="alert"` and `aria-live="assertive"` so screen readers immediately announce active reactor trips or warnings.
- [ ] **A-03 Asynchronous Save Status:** Auto-save indicators (`Auto-saving...`, `Saved`, `Offline`) use `role="status"` and `aria-live="polite"` so screen readers announce sync completion during pauses in speech.
- [ ] **A-04 Tab Controls:** Executive view switchers declare `role="tablist"`, with individual views declared as `role="tab"`, `aria-selected={true|false}`, and `aria-controls="tabpanel-id"`.
- [ ] **A-05 Toggle Buttons:** Expandable accordions (e.g., Parameter Envelope toggle, Version History toggle) declare `aria-expanded={true|false}` and `aria-pressed={true|false}`.
- [ ] **A-06 Navigation Landmarks:** `<nav aria-label="Main Navigation">`, `<aside aria-label="Version history panel">`, and `<aside aria-label="Desktop Sidebar">` distinguish duplicate landmarks.

### 3.2 Form Labels & Inputs
- [ ] **A-07 Programmatic Association:** Every text input, textarea, and select dropdown possesses an explicitly bound `<label htmlFor="id">` or `aria-label`.
- [ ] **A-08 Input Constraints:** Numeric parameter inputs provide clear range hints (e.g., `aria-valuemin="550"` `aria-valuemax="650"` `aria-valuenow="621.4"`).
- [ ] **A-09 Form Validation States:** Invalid input fields announce `aria-invalid="true"` alongside `aria-describedby="error-message-id"`.

### 3.3 Non-Text Content & Glyphs
- [ ] **A-10 Decorative Icons:** Decorative Lucide icons are suppressed from assistive tree announcements via `aria-hidden="true"`.
- [ ] **A-11 Informative Status Glyphs:** Status indicators provide screen-reader-visible text equivalents (e.g., `<span className="sr-only">Warning Mode Active:</span>`).
- [ ] **A-12 Avatar Alt Text:** User profile avatars display the user's full name in the `alt` attribute (e.g., `alt="Alex Vance"`).

---

## 4. Visual Accessibility & Technical Ergonomics

```
[Normal Text Contrast]       [Large Text Contrast]       [Safety Component Boundary]
   ≥ 4.5:1 (WCAG AA)            ≥ 3.0:1 (WCAG AA)            ≥ 3.0:1 (WCAG 2.1)
   ≥ 7.0:1 (WCAG AAA)           ≥ 4.5:1 (WCAG AAA)
```

### 4.1 Contrast & Theme Verification
- [ ] **V-01 Light Theme Contrast:**
  - [ ] Body text (`#0f172a` Slate 900 on `#f8fafc` Slate 50): Ratio $\approx 15.8:1$ (Passes AAA).
  - [ ] Secondary text (`#475569` Slate 600 on `#ffffff` White): Ratio $\approx 6.2:1$ (Passes AA).
  - [ ] Indigo primary buttons (`#4f46e5` on White text): Ratio $\approx 5.6:1$ (Passes AA).
  - [ ] Emerald badge text (`#065f46` on `#ecfdf5` background): Ratio $\approx 7.4:1$ (Passes AAA).
- [ ] **V-02 Dark Theme Contrast:**
  - [ ] Body text (`#f8fafc` Slate 50 on `#020617` Slate 950): Ratio $\approx 18.2:1$ (Passes AAA).
  - [ ] Secondary text (`#94a3b8` Slate 400 on `#0f172a` Slate 900): Ratio $\approx 5.1:1$ (Passes AA).
  - [ ] Warning banner text (`#fef3c7` on `#451a03` Amber 950): Ratio $\approx 9.8:1$ (Passes AAA).
  - [ ] Emergency SCRAM banner (`#ffe4e6` on `#4c0519` Rose 950): Ratio $\approx 11.2:1$ (Passes AAA).
- [ ] **V-03 Dark Mode Switch:** Toggling between dark and light modes preserves relative contrast ratios and maintains colorblind safety without color inversion artifacts.

### 4.2 Non-Color Redundancy (NUREG-0700 §4)
- [ ] **V-04 Redundant Geometric Glyphs:**
  - **Nominal State:** Solid Circle glyph (`●`) paired with Emerald color.
  - **Advisory State:** Inverted Triangle glyph (`▼`) paired with Amber color.
  - **Warning State:** Rotated Diamond glyph (`◆`) paired with Orange color.
  - **Passive SCRAM Hold:** Octagon glyph (`🛑`) paired with Crimson Red color.
- [ ] **V-05 Diff Visualization Redundancy:**
  - Added text uses `<mark>` element, green underline, and prefix badge `+`.
  - Removed text uses `<del>` element, strike-through text decoration, and prefix badge `-`.
  - Color is never the sole indicator of code or specification delta.

### 4.3 Motion & Scalability
- [ ] **V-06 Reduced Motion Media Query:** When `prefers-reduced-motion: reduce` is detected in browser settings:
  - All pulsating animations (`animate-pulse`) convert to solid high-contrast borders.
  - Transition durations (`transition-all`) reduce to $0\text{ms}$.
  - Spinners (`animate-spin`) convert to static progress text.
- [ ] **V-07 Fluid Scaling:** At 200% browser zoom, text wraps cleanly, multi-column grids collapse to single columns, and action buttons remain fully on-screen without overlap.

---

## 5. Content Accessibility & Semantic Architecture

- [ ] **C-01 Heading Structure:** The document tree follows strict hierarchical levels without skipping:
  - `<h1>`: Unique primary page title (e.g., `NexusPM Executive Dashboard` or document title).
  - `<h2>`: Subsystem console headers (e.g., `Fast-Fission & Delivery Assurance Console`, `Aurora Design Basis Parameter Envelope`).
  - `<h3>`: Card and subsystem blocks (e.g., `Liquid Metal Sodium Heat-Pipe Array`, `Version History`).
  - `<h4>`: Discrete parameter or data item labels.
- [ ] **C-02 Language Attributes:** Root HTML tag declares `<html lang="en">` with meta charset UTF-8.
- [ ] **C-03 Error Message Clarity:** Validation messages avoid obscure engineering jargon when communicating operational failure. Messages clearly state:
  1. What condition triggered the trip.
  2. What the maximum allowable safe envelope is.
  3. What action the operator must take to resolve or justify it.
- [ ] **C-04 Cryptographic Fingerprint Readability:** 64-character SHA-256 digests are truncated for human scanning (`0x7f2a...c89b`) with a dedicated "Copy Full Hash" button, full hash tooltip, and screen-reader announced checksum status.

---

## 6. Interactive Elements & Component Checklist

### 6.1 Buttons & Controls
- [ ] **I-01 Explicit Button Types:** Every HTML `<button>` declares `type="button"`, `type="submit"`, or `type="reset"` to prevent accidental parent form submission.
- [ ] **I-02 Target Size:** All buttons, toggle pills, and icon triggers maintain a minimum interactive hit target of $40 \times 40\text{px}$ (conforming to WCAG 2.2 Success Criterion 2.5.8 Target Size Minimum).
- [ ] **I-03 Disabled State Styling:** Disabled buttons reflect `aria-disabled="true"` with explanatory tooltips indicating why the action is restricted (e.g., "Editing locked during passive SCRAM transient").

### 6.2 Modals & Dialogs
- [ ] **I-04 Initial Focus Placement:** When a modal opens, focus is placed on the first meaningful interactive field (e.g., first input or primary close button).
- [ ] **I-05 Focus Restoration:** When a modal closes, focus returns precisely to the element that triggered it (e.g., Verification Gate button or SRO Override button).
- [ ] **I-06 Backdrop Click & Scroll Lock:** Clicking the modal backdrop closes non-critical drawers; body scrolling is locked while modals are active to prevent disorienting background scroll jumps.

### 6.3 Data Visualizations & Charts
- [ ] **I-07 D3 Activity Chart Accessibility:**
  - Bar chart container includes `role="img"` and `aria-label="Workspace activity chart over the past 7 days"`.
  - Individual SVG bars provide `<title>` tooltips readable by mouse and assistive software.
  - A text/tabular equivalent of the data is accessible via keyboard and screen reader.

---

## 7. Verification Test Script & Quality Assurance Matrix

| Test Suite | Target Tool / Environment | Success Criteria | Frequency |
| :--- | :--- | :--- | :--- |
| **T-1: Screen Reader Audit (macOS)** | Safari + VoiceOver (`Cmd+F5`) | Rotor navigation lists landmarks, headings, and form controls cleanly; live regions announce SCRAM trip and auto-save without focus disruption. | Every Milestone / Release |
| **T-2: Screen Reader Audit (Windows)** | Edge / Chrome + NVDA (`NVDA+Down`) | All custom controls (`tab`, `dialog`, `status`) announce correct role and state; SHA-256 integrity verification results are announced audibly. | Every Milestone / Release |
| **T-3: Keyboard-Only Walkthrough** | Chromium (Zero mouse touch) | Complete a full workflow using only `Tab`, `Shift+Tab`, `Space`, `Enter`, `Escape`, and `Cmd+K`: create doc, adjust parameter, simulate transient, verify hash, and sign verification gate. | Continuous Integration |
| **T-4: Automated Contrast & Tree Linting** | Axe-Core / Lighthouse / WAVE | 100/100 Accessibility score in Google Lighthouse; zero violations flagged in Axe DevTools. | Automated PR Gate |
| **T-5: Colorblind Simulation** | Chrome DevTools Vision Deficiency (Protanopia, Deuteranopia, Tritanopia, Achromatopsia) | All 4 plant states (Nominal, Advisory, Warning, SCRAM) and diff views are 100% distinguishable using geometric glyphs and typography alone. | UX Review Gate |
| **T-6: 200% Zoom & Reflow** | Browser Zoom at 200% (1280px $\rightarrow$ 640px equivalent) | No horizontal scrolling for core supervisory cards; text wraps smoothly; all modal action buttons remain accessible within viewport. | UX Review Gate |
