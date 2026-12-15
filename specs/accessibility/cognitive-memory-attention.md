# Cognitive Accessibility — Memory, Attention & Executive Function

**Name:** Cognitive accessibility (memory / attention / executive function)
**Category:** Accessibility — design process
**Status:** Stable
**Applies to:** Every screen, flow and component change

**Source:** Microsoft Accessibility Considerations Toolkit —
[FPS 4.2.10 Memory, attention, and executive function](https://github.com/microsoft/Microsoft-Accessibility/blob/main/Accessibility-Considerations-Toolkit/considerations/4.2.10-memory-attention-and-executive-function.md)
(EN 301 549 clause 4.2.10, reviewed upstream 2026-10-12). That file adapts W3C
[Making Content Usable for People with Cognitive and Learning Disabilities](https://www.w3.org/TR/coga-usable/)
and the [COGA Research Modules](https://www.w3.org/TR/2026/DNOTE-coga-research-modules-20260205/)
(W3C Software and Document License). This page is a condensed adaptation for this design system;
read the source for the full rationale.

---

## Overview

Users must never need to **remember, transcribe, or re-find** something the interface already
knows. Design for people who are interrupted, tired, distracted, or returning after a break —
which, at some point, is everyone.

Treat "one to three things held in mind at once" as an illustration, not a capability limit.
Never simulate or diagnose a user; evaluate the demands the design places on them.

**Domain vocabulary is not a defect.** For a developer audience, terms such as
*deploy*, *branch*, *token*, *namespace* are correct and needed. The memory concern is whether
labels stay **stable, consistent and visible at the point of use** — not whether words are simple.
Flag: one concept with two names, labels that vanish on focus, coined jargon with no
on-demand explanation.

---

## Where it fits in the process

| Phase | What to do |
|---|---|
| **Brief / concept** | Write down the critical path and everything the user must *know* or *have* to finish it. Anything carried between steps is a design problem to remove. |
| **Flow design** | Run the 7-lens review (below) on the flow diagram before drawing screens. |
| **Screen design** | Use the component rules (below). Check each screen against ORIENT, HOLD, CONFIRM. |
| **Design review / critique** | Run the checklist on every screen and state. Record failures as review findings. |
| **Handoff** | Note timeouts, autosave, Back behaviour, `autocomplete` attributes and feedback states in the handoff spec. |
| **QA / usability test** | Run the interruption tests (below). |

---

## The 7-lens review

Ask for each screen or flow:

| Lens | Question | Fails when… |
|---|---|---|
| **ORIENT** | Can the user tell where they are, what this page is for, and what they were doing — after a distraction? | No descriptive heading, no active nav item / breadcrumb, no step indicator. |
| **HOLD** | Must the user remember anything across steps or screens? | A code, prior choice or instruction is not visible where it's needed. |
| **FOCUS** | Is anything pulling attention away? | Autoplay, moving or shifting content, notifications that can't be paused or dismissed, clutter. |
| **SEQUENCE** | Is a multi-step task split into minimal, ordered steps with visible progress? | Many steps on one screen; optional/promotional steps forced into the path; no upfront "what you'll need". |
| **CONFIRM** | Does every action give immediate, unambiguous, persistent feedback? | Silent success; a momentary flash is the only signal. |
| **RECOVER** | Can the user go back, undo, and fix without losing work? | Back clears data; no undo; a timeout drops the session; errors not at the field. |
| **LEARN** | Does it rely on familiar, consistent patterns? | New gestures/shortcuts required; controls move; terminology shifts between screens. |

---

## Component rules (this design system)

### Input / Form — [input.md](../components/input.md)
- `.form-label` is always visible; placeholder never replaces it (already a spec rule).
- Helper text (`.form-helper`) stays visible while typing — never only on focus or hover.
- Set correct HTML `autocomplete` values on routine fields (`email`, `name`, `current-password`, `one-time-code`, …).
- Never block paste. Do not split one-time codes into one field per character without full-code paste support.
- `.form-error` sits next to the field, says how to fix it, and the entered value is preserved.
- Long forms autosave or keep drafts; going Back never clears entered data.

### Alert / Toast — [alert.md](../components/alert.md)
- A toast is **not** the only confirmation for an important action. Pair it with a persistent state change (updated row, changed button, success alert).
- Toasts that contain an action (e.g. *Undo*) must not auto-dismiss before the user can reach it; pause on hover/focus.
- Use `.alert` (persistent) for outcomes the user must act on or verify later.

### Modal / Drawer — [modal.md](../components/modal.md)
- Keep multi-step workflows out of modals (already a spec rule) — they lose history and Back.
- Destructive confirmations state the consequence in plain words in the modal itself.
- Don't open modals the user didn't trigger (no interruptive promos mid-task).

### Navigation — [navigation.md](../components/navigation.md)
- Every page has an active nav item; nested pages show `.breadcrumb`.
- Nav order and placement stay identical across pages.
- Essential actions have a visible control; a keyboard shortcut is only an accelerator.

### Table — [table.md](../components/table.md)
- Keep filters, sort and pagination state when the user navigates away and comes Back.
- Bulk actions show how many rows are selected at the point of action.

### Motion — [motion.md](../foundations/motion.md)
- Nothing animates, autoplays or shifts layout without user initiation.
- `prefers-reduced-motion` is honoured globally in `base.css` — don't bypass it.

### Multi-step flows (any)
- Show completed / current / remaining steps.
- State steps, expected time and required materials before step 1.
- Each step displays the values it depends on from earlier steps (e.g. a summary panel).
- Avoid timeouts; if unavoidable, warn at the start, allow extending, and never lose data.

---

## Design review checklist

Copy into the design review or PR description:

```markdown
### Cognitive accessibility (specs/accessibility/cognitive-memory-attention.md)
- [ ] ORIENT — descriptive heading, active nav / breadcrumb, step indicator where relevant
- [ ] HOLD — nothing must be remembered across steps; codes/choices visible at point of use
- [ ] FOCUS — no uninitiated motion/autoplay; interruptions can be paused or dismissed
- [ ] SEQUENCE — minimal steps, visible progress, optional steps off the critical path
- [ ] CONFIRM — every action has clear, persistent success/failure feedback
- [ ] RECOVER — Back/undo work, errors at the field, no data loss, no punishing timeouts
- [ ] LEARN — conventional patterns, consistent labels and placement across screens
- [ ] Offloading — `autocomplete` set, paste allowed, autosave / add-to-calendar where useful
```

---

## Interruption tests (QA / usability)

1. **Walk-away test** — stop halfway through a flow, switch tabs for 10 minutes, return. Can you tell where you were and continue without re-entering data?
2. **Back test** — press browser Back at every step. Is entered data still there?
3. **Password-manager test** — sign in and fill forms using only a password manager and browser autofill.
4. **Toast-miss test** — perform each action while looking away. Is the outcome still evident afterwards?
5. **Error-recovery test** — submit with errors. Are messages at the fields and all valid input preserved?
6. **Consistency sweep** — list the name used for each core concept on every screen. Any concept with two names is a finding.

---

## Heuristic lens (Nielsen, adapted)

| Heuristic | Memory / attention emphasis |
|---|---|
| 1 Visibility of status | Persistent confirmation; done / current / remaining work visible. |
| 3 User control | Predictable Back and undo without losing work; no uninitiated context changes. |
| 4 Consistency | Same control, term, place, behaviour everywhere. |
| 5 Error prevention | Remove memory-driven failure modes: autofill, flexible formats, no carried codes, no punishing timeouts. |
| 6 Recognition over recall | Information needed to act is shown where it's needed; labels never vanish. |
| 7 Flexibility | Efficiency = fewer things to track (autosave, recents, autofill), not memorised shortcuts. |
| 8 Minimalist design | Fewer competing choices and animations, but keep headings and landmarks for orientation. |
| 9 Error recovery | Plain message at the field, how to fix it, data preserved. |
| 10 Help | Reachable from anywhere, step-by-step, with a path to a human. |

---

## Cross-References

- [Input](../components/input.md) · [Alert / Toast](../components/alert.md) · [Modal](../components/modal.md) · [Navigation](../components/navigation.md) · [Table](../components/table.md)
- [Motion](../foundations/motion.md)
- Related upstream lenses: 4.2.10 *Language and communication*, 4.2.10 *Numeracy* (same toolkit)
