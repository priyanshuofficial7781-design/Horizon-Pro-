# HORIZON 3.0 — Spatial Learning Ecosystem Redesign Plan

This plan upgrades HORIZON 3.0 into a futuristic Spatial Learning Ecosystem blending suspended glass layers, controlled 3D spatial depth, and subtle claymorphic tactile controls while preserving 100% of existing features, Firestore persistence, authentication, and workspace workflows.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> All four visual and structural preferences from discovery are locked into this plan and will override any conflicting defaults during implementation.

- **Confirmed Decision 1 (Spatial & Claymorphism Balance)**: Balanced spatial depth (~50% Spatial UI, ~30% Glassmorphism, ~20% subtle tactile Claymorphism) — smooth hover lift, gentle perspective layering, and soft raised clay icon wells/buttons without disorienting extreme tilts.
- **Confirmed Decision 2 (Floating Navigation Dock)**: Detached floating translucent glass dock on desktop with subtle outer elevation, specular hairline rim, active navigation glow indicator, collapse toggle, and embedded Daily Focus Goal card.
- **Confirmed Decision 3 (Home Dashboard AI Mentor)**: Interactive 3D holographic orb card featuring online/offline indicator, scrollable mini message history, clickable quick question prompts, live inline question input, glowing thinking/speaking states, and one-tap handoff to the full AI Core drawer or HORIZON AI hub.
- **Confirmed Decision 4 (Theme Polarity & Cosmic Artwork)**: Cosmic dark-first aesthetic (`#07091B` midnight navy, `#160D35` cosmic purple, `#111735` dark indigo) paired with a crisp high-contrast Light Mode counterpart and freshly generated cosmic hero planetary artwork with subtle spatial parallax.
- **Preservation Guarantee**: Zero changes to database schemas, security rules, authentication logic, Smart Practice 60-question generator, Coding Space client I/O runner, YouTube Cinema split-sync layout, or the 6 free chatbots.

---

## 1. Overview & Core Concept

- **What It Does**: Elevates every screen of HORIZON 3.0 into a cohesive holographic learning operating system where panels feel suspended in cosmic space, primary controls carry subtle clay-tactile depth, and the 3D AI Mentor responds inside an interactive spatial surface.
- **Target Audience / Persona**: Students and self-directed technical learners managing daily focus, DSA/Cybersecurity/Data Analytics tracks, coding practice, study notes, and career readiness across desktop, tablet, and mobile devices.
- **Key Value**: Transforms routine study management into a focused, atmospheric spatial environment with unmistakable visual hierarchy, real-time 3D feedback, and smooth performance regardless of device GPU capability.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Spatial Launch & Navigation**: Users enter the cosmic workspace framed by a detached floating glass navigation dock on the left and a translucent top utility bar (Global Search `⌘K`, Cloud Sync status, 3D Radial Menu, AI Core shortcut, Theme toggle, Notifications badge, and User Profile avatar).
2. **Home Command Overview**:
   - **Hero & Telemetry Row**: Displays the Personal Universe badge, dynamic greeting, personalized welcome copy, and Continue Learning launcher beside freshly rendered cosmic planetary depth layers and right-hand widgets (live date/12-hour clock, learning streak with animated ring).
   - **Spatial KPI Strip**: Four suspended cards (Study Hours, Tasks, Track Progress, Projects) with 3D-styled claymorphic icon badges, tabular numeric counters, and real-data sparklines.
   - **Interactive Lower Workspace**: Combines Today's Study Plan (quick task creation and instant completion toggles), Your Learning Path (multi-track ring and direct practice launcher), the interactive 3D AI Mentor card (live orb + message history + quick prompts + inline ask), Your Analytics (interactive 7-day / 14-day hover curve), Upcoming Deadlines, Daily Focus Goal, and Career launcher.
3. **Full-Ecosystem Continuity**: Switching to Study Planner, Course, AI & Practice, Workspace, Career Center, Notifications, or Settings preserves every interactive capability inside matching spatial surfaces, sub-navigation bars, and responsive grids.

### Visual Identity & Theme

- **Aesthetic Direction**: Spatial VisionOS-inspired learning cockpit combining layered frosted glass (`backdrop-filter`), calibrated depth elevation (`perspective` and `preserve-3d`), and subtle claymorphic pill/icon tactile highlights.
- **Color Palette & Mood**:
  - *Cosmic Dark Foundation*: Deep Midnight Navy `#07091B`, Cosmic Purple `#160D35`, Dark Indigo `#111735`, elevated translucent navy glass panels, Soft White text `#F5F5FF`.
  - *Light Mode Counterpart*: Crisp atmospheric slate-indigo frost (`#F3F5FF` / `#E9EEFF` canvas, translucent white frosted glass, deep slate `#0F172A` typography for WCAG 4.5:1 contrast).
  - *Accents (Applied Restraint)*: Electric Purple `#873CFF`, Neon Violet `#B66BFF`, Electric Blue `#258BFF`, Cyan `#28E5FF`, and Success Green `#00E6A0` reserved for active states, primary actions, progress indicators, and semantic feedback.
- **Typography & Hierarchy**:
  - *Display & Headings*: `Outfit` with tight tracking and balanced wrapping.
  - *UI & Dense Readability*: `Plus Jakarta Sans` at 12px–16px with clean hierarchy and `·` typographic metadata separators instead of cluttered pill badges.
  - *Telemetry & Counters*: `JetBrains Mono` with `tabular-nums` on clocks, timers, study minutes, scores, and sparkline tooltips.
- **Component Styling & Layout**:
  - *Spatial Panels*: Multi-layer glass surfaces with specular top-edge highlights, soft ambient shadows, and controlled hover elevation (`translate3d` + gentle micro-tilt when 3D Depth is enabled).
  - *Claymorphic Accents*: Subtle inner highlight + bottom depth shadow on primary cosmic buttons, active dock pills, and 3D icon wells to provide tactile physicality.
  - *Hero Artwork*: Custom cosmic planetary horizon artwork rendered behind a balanced gradient scrim so typography stays crisp in both dark and light sessions.

### Interactive Feedback, Motion & Accessibility

- **GPU-Accelerated Transitions**: View transitions, hover depth lifts, and ring progress animations use `transform`, `opacity`, and `stroke-dashoffset` only.
- **Spatial Depth & Reduced Motion Controls**: The global **3D Depth** toggle and **Reduced Motion** preference (plus OS `prefers-reduced-motion`) dynamically disable perspective tilt, parallax, and continuous orb drift while retaining clean glass hierarchy.
- **Responsive Scaling**:
  - *Desktop*: Full detached floating sidebar dock, multi-column asymmetric grids, active 3D perspective stage, and mouse-linked hero depth parallax.
  - *Tablet*: Adaptive 2-column spatial grids, toned-down tilt depth, compact top controls.
  - *Mobile*: Fixed bottom navigation bar + slide-over module drawer, single-column stacked cards, touch-friendly 44px+ targets, and disabled hover 3D transforms for smooth 60fps scrolling.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 (CSS Spatial Depth + Targeted WebGL vs. Full-Scene 3D Canvas)**:
  - *Chosen Approach*: Use GPU-accelerated CSS `perspective`, `preserve-3d`, layered shadows, and subtle pointer parallax for all cards/navigation, keeping Three.js WebGL focused on the AI Mentor orb and 3D visualization modals.
  - *Why*: Preserves razor-sharp selectable DOM typography, prevents excessive GPU/battery drain, and keeps tablet/mobile rendering smooth and accessible.
  - *Alternatives Considered*: Rendering the entire dashboard inside a WebGL canvas, which hurts text legibility, accessibility, and form usability.
- **Decision 2 (Detached Floating Dock Navigation)**:
  - *Chosen Approach*: Detach the desktop sidebar into a rounded floating glass dock with a glowing active pill and collapsible icon mode.
  - *Why*: Reinforces spatial depth over standard edge-pinned admin layouts while preserving all 8 primary destinations and the embedded Daily Focus Goal widget.
  - *Alternatives Considered*: Static edge-to-edge sidebar or hover-only rail, which felt either too conventional or hid navigation labels unnecessarily.
- **Decision 3 (Inline AI Mentor Spatial Card with Local History & Quick Prompts)**:
  - *Chosen Approach*: Expand the Home AI card into a compact interactive spatial mentor featuring the live 3D orb, status dot, clickable prompt chips, recent exchange history, and fallback support, while linking seamlessly to the full AI Core drawer and HORIZON AI workspace.
  - *Why*: Makes intelligence feel ambient and immediately actionable on first landing without cluttering the dashboard.
  - *Alternatives Considered*: A simple button launcher that hides AI interactivity behind a modal.

---

## 4. Technical Architecture & Screen Mapping

### Spatial Layout & Component Hierarchy

```text
┌───────────────────────────────────────────────────────────────────────────┐
│ Cosmic Ambient Canvas (Nebula Blurs + Starfield + Theme Polarity Tokens) │
├─────────────────┬─────────────────────────────────────────────────────────┤
│ Detached        │ Top Glass Bar:                                          │
│ Floating Dock   │ [Search ⌘K]  [Sync] [3D Menu] [AI Core] [Theme] [🔔][👤]│
│                 ├─────────────────────────────────────────────────────────┤
│ • Home          │ Active Screen Viewport (Depth Stage + Page Transitions) │
│ • Study Planner │                                                         │
│ • Course        │  ┌───────────────────────────────────────────────────┐  │
│ • AI & Practice │  │ Home Dashboard                                    │  │
│ • Workspace     │  │ • Cosmic Hero + Planetary Parallax + Right Widgets│  │
│ • Career Center │  │ • 4 Clay-Icon Spatial KPIs                        │  │
│ • Notifications │  │ • Today's Plan | Learning Path | 3D AI Mentor     │  │
│ • Settings      │  │ • Analytics | Deadlines | Career Spotlight        │  │
│                 │  ├───────────────────────────────────────────────────┤  │
│ [Daily Focus]   │  │ Sub-Workspaces (Preserving 100% Existing Flows)   │  │
│ [Focus Timer]   │  │ • Study Planner (Daily/Weekly/Monthly/Goals/Log)  │  │
│                 │  │ • Course (DSA | Coding Space | Cyber | Analytics) │  │
│ (Mobile: Bottom │  │ • AI & Practice (60Q Practice | 6 Bots | Auto)    │  │
│  Bar + Drawer)  │  │ • Workspace (Universe | YT Sync | Projects | Notes│  │
│                 │  │ • Career Center | Notifications | Settings        │  │
└─────────────────┴──┴───────────────────────────────────────────────────┴──┘
```

### Data Model & State Preservation

- **Unified Context Store**: All existing Firestore-backed collections (study tasks, sessions, goals, DSA problems, cybersecurity & data analytics progress, projects, notes/flashcards, career milestones, job applications, mock interviews, notifications, AI memories, and automations) remain untouched and bind directly into the redesigned components.
- **Spatial & Accessibility Preferences**: Existing `theme`, `holographicDepth`, `reducedMotion`, and `performanceMode` fields continue syncing through user preferences, controlling `.dark`, `.spatial-depth-off`, `.reduced-motion-active`, and WebGL fallback behavior in real time.

### Screen-by-Screen Spatial Upgrade & Interactive Mapping

```text
[Home Dashboard] ──► Quick Task Form, Task Completion Toggle, 7d/14d Hover Chart,
                     AI Mentor Quick Chips + Inline Ask + Message History + Orb Click
[Study Planner]  ──► Daily/Weekly/Monthly Grids, Live Pomodoro/Stopwatch Timer,
                     Task CRUD, Goal Progress Bars, AI Study Plan Generator
[Course Hub]     ──► Spatial Segmented Switcher -> DSA Tracker, Coding Space
                     (Client JS/Python/SQL/HTML/C++ Runner), Cyber & Analytics Labs
[AI & Practice]  ──► Smart Practice (1–60 Qs + QOTD + Mistakes), HORIZON AI
                     (6 Free Chatbots + 15 Agents), Automation Studio
[Workspace Hub]  ──► Personal Universe, Split-Sync YouTube Cinema (Left Queue /
                     Right Player + Notes), Project Studio, 3D Flip Flashcards, Analytics
[Career Center]  ──► Readiness Metrics, Roadmap Checklist, Resume Builder,
                     Mock Interviews, Application Pipeline
[Notifications]  ──► Browser Alert Permission, Auto-Due Task/Revision Feed,
                     Custom Reminder Creator & Read/Delete Actions
[Settings]       ──► Profile & Study Goals, Theme Polarity, Sync Status,
                     3D Depth & Performance Controls, AI Data Opt-In & Exports
```

### Key Sequences & Performance Guardrails

- **Live AI Mentor Interaction**: Inline quick prompts and custom input query the backend AI route with automatic fallback to the free chatbot engine when offline or quota-limited, appending exchanges cleanly to the card's message history and syncing orb animation state (`idle` / `thinking` / `speaking`).
- **Software WebGL & Reduced Motion Safety**: If hardware WebGL is unavailable or `reducedMotion` is enabled, the 3D orb smoothly degrades to a styled CSS spatial sphere with specular highlights and preserves full interactivity.
