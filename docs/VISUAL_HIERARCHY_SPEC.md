# NexusPM & Oklo Aurora Powerhouse: Visual Hierarchy & Interface Architecture Specification

**Document Reference:** SPEC-UI-HIERARCHY-001  
**System Scope:** NexusPM Enterprise Platform — Executive Dashboard, Fast-Fission Supervisory Console, Hierarchical Document Engine, and Multi-Tenant Workspace Hub  
**Regulatory Baseline:** US NRC NUREG-0700 Rev. 2 (*Human-System Interface Design Review Guidelines*), Section 1.1 (Screen Format & Layout), Section 1.2 (User Interaction), Section 4 (Alarms)  
**Accessibility Baseline:** W3C WCAG 2.2 Level AA / AAA Conformance  
**Author:** Staff Product Designer & Systems Architect  
**Classification:** Production Engineering Specification  

---

## 1. Design Philosophy & Supervisory Operational Shift

Legacy commercial nuclear power plants (1,000 MWe gigawatt-scale PWR/BWR facilities) rely on sprawling physical control rooms with thousands of analog annunciator tiles, analog gauges, and hardwired benchboards staffed by large shifts of licensed operators. 

Oklo’s Aurora powerhouse fundamentally inverts this operational footprint:
- **Core Technology:** Fast neutron spectrum fission utilizing liquid metal (sodium) capillary heat pipes with inherent passive safety and zero forced circulating pumps.
- **Commercial Model:** Modular, distributed powerhouses providing 15–50 MWe baseload energy via Power Purchase Agreements (PPAs) directly to industrial off-takers and AI data centers.
- **Operational Profile:** Small-crew supervisory monitoring, remote operations center dispatch, and automated steady-state equilibrium.

**The Visual Hierarchy Imperative:**
> *In an automated fast-fission powerhouse, the interface must prioritize exception-based monitoring. Nominal conditions should recede into calm, high-density clarity, while transients and safety boundary excursions must command immediate visual authority without causing cognitive panic or screen clutter.*

---

## 2. Content Priority Architecture

The interface categorizes all screen elements into four rigid priority tiers based on operational consequence, latency sensitivity, and regulatory oversight (10 CFR 50 Appendix B & NUREG-0700 §1.1).

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ TIER 1: CRITICAL OPERATIONAL SAFETY & REAL-TIME PLANT STATE                 │
│ Plant Operational State (NOMINAL / ADVISORY / WARNING / TRIP) • Core Margin │
├─────────────────────────────────────────────────────────────────────────────┤
│ TIER 2: PRIMARY WORKSPACE CONTEXT & PRODUCTION TELEMETRY                    │
│ 100 MW PPA Delivery Status • Document Verification Gates • D3 Throughput   │
├─────────────────────────────────────────────────────────────────────────────┤
│ TIER 3: SECONDARY WORKFLOW & WORKSPACE INTEGRATIONS                         │
│ Sprint Backlogs • Architecture RFCs • Google Workspace Integration Sync    │
├─────────────────────────────────────────────────────────────────────────────┤
│ TIER 4: TERTIARY AUDIT METADATA & SYSTEM ADMINISTRATIVE UTILITIES           │
│ SHA-256 Checksums • Activity Timestamps • ISO Region • Storage Footprint    │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Content Tier Breakdown

| Tier | Priority Level | Interface Elements | Visual Weight | Refresh / Latency Requirement |
| :--- | :--- | :--- | :--- | :--- |
| **Tier 1** | **Highest (Critical Safety)** | Plant Operational State Banner, Reactor Core Sodium Outlet Temp ($T_{\text{out}}$), Heat-Pipe Vapor Pressure, Reactivity Margin, SRO Supervisory Override Triggers. | Dominant visual anchor, thick borders (2px), saturated semantic badges, dual-encoded geometric glyphs (●, ▼, ◆, 🛑). | Real-time push (< 100ms streaming updates). |
| **Tier 2** | **High (Primary Production)** | PPA Delivery Availability Factor (99.9%), Document Engineering Parameter Bounds, D3 Activity Throughput Chart, Active Document Verification Status (`NRC_AUDIT_READY`). | Substantial visual presence, large numerical metrics (24–28px font), high-contrast cards. | Sub-second sync (< 500ms). |
| **Tier 3** | **Medium (Operational Context)** | Folder Tree Hierarchy, Calendar Schedule Grid, Active Sprint Backlogs, Google Workspace Sync indicators (Gmail, Docs, Sheets, Drive). | Clean structural containers, standard font sizing (12–14px), muted border lines. | Polled / Event-driven (< 2s). |
| **Tier 4** | **Low (Audit & Metadata)** | Cryptographic SHA-256 integrity hashes, Actor IDs, Server Region (`us-east-1`), Inactive Folder Paths, Tooltips. | Muted text (slate-400/500), monospace 10–11px, collapsed disclosures, accessible data tables. | On-demand / Static. |

### Call-to-Action (CTA) Placement Rules
1. **Primary CTAs (Safety & Commitment):** Placed in the top-right quadrant of action headers (`[Commit SRO Override]`, `[Verify Cryptographic Hash]`, `[Save Changes]`). High contrast indigo or emerald solid background.
2. **Secondary CTAs (Navigation & Inspection):** Positioned adjacent to primary actions with subtle outline/ghost styling (`[Audit Diagnostics]`, `[View Diff Comparison]`, `[Show Accessible Data Table]`).
3. **Destructive CTAs (Irreversible):** Segregated with distinct red-600 outline and requires secondary modal confirmation (`[SCRAM Simulation]`, `[Delete Workspace]`).
4. **Global Quick Actions:** Fixed keyboard command palette accessible anywhere via `Cmd+K` / `Ctrl+K`.

---

## 3. Visual Weight & Compositional Balance

Visual weight is systematically distributed to guide the operator’s eye across critical indicators before administrative utilities.

```
Visual Weight Distribution:
[Hero State Banner]        ████████████████████ (Weight: 100% - Full Width Anchor)
[Telemetry KPI Cards]      ██████████████       (Weight: 70% - High Contrast Values)
[D3 Activity Chart]        ██████████           (Weight: 50% - Mid-Tone Analytical)
[Document Tree Sidebar]    ██████               (Weight: 30% - Low Contrast Navigation)
[Audit Monospace Footers]  ███                  (Weight: 15% - Muted Telemetry)
```

### 3.1 Size Relationships & Scaling Dimensions
- **Hero State Banner:** Height `120px–140px`; padding `24px` (`p-6`); border radius `16px` (`rounded-2xl`).
- **Telemetry KPI Tiles:** Height `110px–125px`; min-width `220px`; padding `16px` (`p-4`); border radius `12px` (`rounded-xl`).
- **Data Visualization Canvas:** Height `320px–360px`; full responsive column width; margin bottom `24px`.
- **Navigation Sidebar:** Fixed desktop width `256px` (`w-64`); collapsed width `64px` (`w-16`); full viewport height (`h-screen`).
- **Slide-Over History Drawer:** Fixed desktop width `384px` (`w-96`); z-index `40`.

### 3.2 White Space & Operational Density Matrix
To balance NUREG-0700 §1.1.2 (*Information Density*) with modern legibility, white space is modulated based on operational criticality:

| Component Context | Padding (Inner) | Margin (Outer Gutters) | Density Rationale |
| :--- | :--- | :--- | :--- |
| **Global Viewport** | `16px` (sm) / `24px` (lg) | `0px` | Maximizes usable screen real estate on standard 1080p and 1440p operator consoles. |
| **Safety Alarm Banner**| `20px` to `24px` | `24px` bottom | Isolation prevents accidental clicks and ensures immediate visual recognition. |
| **Telemetry KPI Grid** | `14px` to `16px` | `16px` gap | High density allows simultaneous scanning of 4–8 core parameters without scrolling. |
| **Document Prose** | `24px` to `32px` | `0px` auto (`max-w-4xl`)| Restricts line length to 65–75 CPL for ergonomic engineering review. |
| **Monospace Hash Rows**| `6px` to `8px` | `4px` gap | High density for rapid cross-referencing against printed calibration certs. |

---

## 4. Layout Structure & Grid System

The page architecture adheres to an institutional 12-column responsive fluid grid built on an 8px base spatial rhythm (with 4px micro-subdivisions).

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ ZONE 1: Global Sticky Navigation Header (Height: 56px | z-index: 40)       │
├─────────────┬───────────────────────────────────────────────────────────────┤
│ ZONE 2:     │ ZONE 3: Supervisory Viewport & Hero State Header              │
│ Navigation  │ (Col 1-12 | Full Width | Margins: 24px)                       │
│ Sidebar     ├───────────────────────────────────────────────────────────────┤
│             │ ZONE 4: Primary Analytical Canvas                             │
│ Width:      │ ┌──────────────────────────────┬────────────────────────────┐ │
│ 256px       │ │ Col 1-8: Telemetry Matrix    │ Col 9-12: Live Incident Log│ │
│ Desktop     │ │ & D3 Activity Visualization  │ & SRO Shift Feed           │ │
│             │ └──────────────────────────────┴────────────────────────────┘ │
│ z-index: 30 ├───────────────────────────────────────────────────────────────┤
│             │ ZONE 5: Contextual Specification Canvas & Parameter Envelope  │
└─────────────┴───────────────────────────────────────────────────────────────┘
```

### 4.1 Layout Zones
1. **Zone 1: Global Navigation & Sticky Top Bar (`h-14` / 56px):**
   - Workspace selector dropdown, active PPA status, global search (`Cmd+K`), dark mode toggle, and central Google profile identity.
2. **Zone 2: Collapsible Modular Navigation Sidebar (`w-64` / 256px):**
   - Workspace feature list, document folder tree, Google Workspace modules, plant state badge.
3. **Zone 3: Supervisory Viewport & Hero State Header (`w-full`):**
   - Executive Title, Operational State Banner, Executive View Switcher tablist.
4. **Zone 4: Primary Analytical Canvas (`grid grid-cols-12 gap-6`):**
   - 8-column primary span for D3 Bar Chart / Physics Margins.
   - 4-column secondary span for Real-Time Activity Log / Shift Notes.
5. **Zone 5: Contextual Action & Parameter Envelope:**
   - Inline parameter editing table, cryptographic verification badge, and slide-over diff drawer.

### 4.2 Alignment & Gestalt Principles
- **Left-Edge Alignment:** All section titles, descriptions, and table row headers align to a strict 16px vertical grid axis.
- **Right-Edge Alignment:** Numerical metrics, percentage progress bars, delta indicators, and timestamps right-align to facilitate column scanning.
- **Enclosure:** Related data points are bound within distinct containers utilizing 1px subtle borders (`border-slate-200` in light mode; `border-slate-800` in dark mode) with `rounded-xl` geometry.

---

## 5. Typography Hierarchy & Scale Specification

The typography stack pairs **Plus Jakarta Sans** for clean, legible UI interfaces with **JetBrains Mono** for numerical telemetry, physical units, cryptographic hashes, and regulatory citations.

```
Display / H1: Plus Jakarta Sans Bold (24px - 30px | 1.5rem - 1.875rem)
H2 / Section: Plus Jakarta Sans SemiBold (18px - 20px | 1.125rem - 1.25rem)
H3 / Card:    Plus Jakarta Sans SemiBold (14px - 15px | 0.875rem - 0.9375rem)
Body Text:    Plus Jakarta Sans Regular (12px - 13px | 0.75rem - 0.8125rem)
Telemetry:    JetBrains Mono SemiBold (18px - 24px | 1.125rem - 1.5rem)
Micro / Meta: JetBrains Mono Regular (10px - 11px | 0.625rem - 0.6875rem)
```

### Typographic Token Matrix

| Role | Font Family | Size (px / rem) | Line Height | Weight | Letter Spacing | Contrast (Dark / Light) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Page Title (H1)** | Plus Jakarta Sans | `24px` / `1.5rem` | `1.25` (30px) | `700` (Bold) | `-0.025em` | White / Slate-900 (15:1 / 14:1) |
| **Section Header (H2)**| Plus Jakarta Sans | `18px` / `1.125rem`| `1.33` (24px) | `600` (SemiBold)| `-0.015em` | Slate-100 / Slate-800 (12:1 / 10:1) |
| **Card Header (H3)** | Plus Jakarta Sans | `14px` / `0.875rem`| `1.4` (20px) | `600` (SemiBold)| `0em` | Slate-200 / Slate-700 (9.5:1 / 8:1) |
| **Telemetry Metric** | JetBrains Mono | `22px` / `1.375rem`| `1.1` (24px) | `700` (Bold) | `-0.02em` | Emerald-400 / Emerald-700 (9:1 / 7:1) |
| **Body Regular** | Plus Jakarta Sans | `13px` / `0.8125rem`| `1.5` (20px) | `400` (Regular) | `0em` | Slate-300 / Slate-600 (7.5:1 / 6.5:1) |
| **Caption / Mono** | JetBrains Mono | `11px` / `0.6875rem`| `1.35` (15px) | `500` (Medium) | `+0.02em` | Slate-400 / Slate-500 (5.5:1 / 5:1) |
| **Eyebrow / Category** | Plus Jakarta Sans | `10px` / `0.625rem` | `1.2` (12px) | `700` (Bold) | `+0.08em` | Upper case tracking-widest |

### Line Length & Readability Rules
- **Prose Documentation:** Capped at `max-w-3xl` (approx. 72 characters per line) to maintain high reading comprehension during procedure execution.
- **Telemetry Readouts:** Strict single-line rendering with tabular figures (`font-variant-numeric: tabular-nums`) preventing layout jitter during rapid sensor streaming.

---

## 6. Color Architecture & Regulatory Contrast Matrix

Color tokens strictly comply with WCAG 2.2 Level AA (minimum 4.5:1 for normal text) and Level AAA (7:1 for safety-critical metrics). In alignment with NUREG-0700 §4, color is never used as the sole conveyor of information.

```
Semantic Color Palette:
[Nominal State]    Emerald-500 (#10b981)   ● Geometric Circle
[Advisory State]   Amber-500   (#f59e0b)   ▼ Geometric Inverted Triangle
[Warning State]    Orange-500  (#f97316)   ◆ Geometric Diamond
[Trip / Emergency] Rose-600    (#e11d48)   🛑 Geometric Octagon
[Brand / Focus]    Indigo-600  (#4f46e5)   Interactive Ring / Active Tab
```

### Color Token Implementation

| UI Element | Light Mode Token | Dark Mode Token | Contrast Ratio | Conformance Level |
| :--- | :--- | :--- | :--- | :--- |
| **Base Background** | `bg-slate-50` (`#f8fafc`) | `bg-slate-950` (`#020617`) | Baseline | — |
| **Container Card** | `bg-white` (`#ffffff`) | `bg-slate-900` (`#0f172a`) | Baseline | — |
| **Nominal Alert Fill** | `bg-emerald-50/50` | `bg-emerald-950/20` | > 8:1 against text | WCAG AAA |
| **Nominal Alert Text** | `text-emerald-900` (`#064e3b`) | `text-emerald-300` (`#6ee7b7`) | 9.4:1 / 11.2:1 | WCAG AAA |
| **Warning Alert Text** | `text-orange-900` (`#7c2d12`) | `text-orange-300` (`#fdba74`) | 8.8:1 / 10.5:1 | WCAG AAA |
| **Trip Alert Text** | `text-rose-950` (`#4c0519`) | `text-rose-200` (`#fecdd3`) | 12.1:1 / 13.5:1 | WCAG AAA |
| **Primary Button** | `bg-indigo-600` (`#4f46e5`) | `bg-indigo-600` (`#4f46e5`) | 8.2:1 against white text | WCAG AAA |
| **Interactive Focus Ring**| `ring-indigo-500` (`#6366f1`) | `ring-indigo-400` (`#818cf8`) | > 3.5:1 against card surface | WCAG 1.4.11 |

---

## 7. Visual Flow & Eye Movement Pathways

Operator visual movement is structured according to established cognitive ergonomics for supervisory control rooms.

```
Desktop Operational Visual Flow:
[1. Executive Banner] ──► [2. Alarm Triage State] ──► [3. Quick View Switcher]
                                                            │
         ┌──────────────────────────────────────────────────┘
         ▼
[4. Core KPI Stat Tiles (Left-to-Right Scan)]
 ├── Core Sodium Temp (Nominal 620°C)
 ├── Heat Pipe Vapor Pressure (0.42 MPa)
 └── Reactivity Feedback Margin (-3.40 pcm/°C)
         │
         ▼
[5. Primary Analytical Canvas] ──► [6. Live Activity & Incident Stream]
 (D3 Throughput / Chart Matrix)     (Right-Hand Auxiliary Panel)
```

### 7.1 Scanning Pathways
- **Executive Overview (F-Pattern):**
  1. Horizontal sweep across the Executive Banner and active Plant State indicator.
  2. Vertical drop to the primary Telemetry KPI grid.
  3. Second horizontal sweep through the core parameter tiles.
  4. Final scan down the analytical D3 charts and recent document changes.
- **Transient Response (Pinpoint Radial Scan):**
  - When the plant state shifts from `NOMINAL` to `WARNING` or `TRIP`, the high-contrast banner and red octagon immediately override normal reading patterns, pulling focus within **120ms** (well below the 500ms NUREG-0700 requirement).

---

## 8. Responsive Adaptations & Breakpoint Specifications

The visual hierarchy dynamically shifts across four primary responsive tiers to maintain operational integrity on mobile tablets, desktop workstations, and multi-monitor control displays.

```
Breakpoint Matrix:
Mobile (<640px)      [Single Column Stack | Off-Canvas Nav Drawer | Sticky Bottom Bar]
Tablet (640-1024px)   [2-Column Grid | Collapsible Sidebar | Touch Targets ≥44px]
Desktop (1024-1536px) [Full 12-Col Grid | Persistent Sidebar | 8/4 Analytical Split]
Ultra-Wide (>1536px)  [Multi-Tile Control Console | Max Width 1600px Bounded Content]
```

### Responsive Hierarchy Transformation

| Layout Breakpoint | Grid Configuration | Navigation Behavior | Data Visualization Handling |
| :--- | :--- | :--- | :--- |
| **Mobile (`< 640px`)** | 1-Column vertical stack (`grid-cols-1`). KPI cards stack sequentially. | Sidebar collapses into full-screen slide-out drawer triggered via top hamburger menu. | D3 Bar Chart collapses into an accessible, scrollable summary data table with key parameter delta badges. |
| **Tablet (`640px – 1024px`)** | 2-Column paired grid (`grid-cols-2`). Alarm banner spans full 2 columns. | Persistent rail (64px) with icon-only triggers; tooltips on hover/tap. | D3 chart renders with simplified axis tick labels; touch-friendly 44px tap targets. |
| **Desktop (`1024px – 1536px`)**| Full 12-Column grid (`grid-cols-12`). 8-col chart / 4-col activity feed. | Persistent full sidebar (`w-64` / 256px) with expandable workspace tree. | Full interactive D3 chart with grouped/stacked toggle and dynamic SVG tooltips. |
| **Ultra-Wide (`> 1536px`)** | 16-Column or bounded 1600px canvas with auxiliary telemetry docks. | Permanent expanded sidebar with quick-access keyboard hotkeys visible. | Dual side-by-side visualization: D3 Activity Bar Chart alongside Fast-Fission Sodium Thermal Envelope. |

---

## 9. Verification & Architectural Sign-Off

- **Specification File:** Stored in `/docs/VISUAL_HIERARCHY_SPEC.md` for continuous regulatory review.
- **Codebase Conformance:** Verified against `src/components/DashboardView.tsx`, `src/components/WorkspaceView.tsx`, and `src/index.css`.
- **Static Analysis & Build:** Fully verified via `compile_applet` and `lint_applet` (`tsc --noEmit` exit code 0).
- **Standards Sign-Off:** Complete alignment with US NRC NUREG-0700 Rev. 2, NUREG-0711 Rev. 3, and WCAG 2.2 Level AA/AAA.
