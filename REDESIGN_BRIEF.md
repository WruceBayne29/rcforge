# Redesign brief: RCForge as a refined calculation sheet

Refine RCForge (live at https://wrucebayne29.github.io/rcforge/) so it looks designed rather than AI-generated, and keep it clearly different from the owner's other two apps. Keep every feature working. The owner is away: make decisions yourself and log them in DECISIONS.md. Don't ask questions.

Start from `main` on a new branch `design/calc-sheet`. Commit and push small steps often.

## Direction: keep and sharpen the hand calculation sheet

RCForge already has the most distinctive identity of the three: an engineer's calculation sheet. It has:
- warm cream paper, dark ink and serif headings;
- rust, ochre and olive used sparingly;
- the title block and the stamped SAFE / CHECK / REVISE verdict;
- Reference | Calculations | Output columns;
- to-scale section drawings.

Keep that and push it further. It should feel like a real, carefully typeset calc sheet from a good design office:
- paper-grain restraint and proper sheet margins;
- a drafting-style title block;
- considered type sizes and rhythm;
- handsome tables and drawings.

**Must look different from the other two apps:**
- FrameForge (https://wrucebayne29.github.io/frameforge/) is becoming dark graphite CAD software with a safety-orange accent.
- SlopeForge (https://wrucebayne29.github.io/slopeforge/) currently also looks like black ink on white paper, and is moving to a cool, colourful topographic survey-map look.
- RCForge is the warm, paper, serif one. Lean into warmth and typography, not into monospace-everywhere or thin black boxes.

## Design skills to follow

If the `unslop` and `emil` plugins aren't loaded in this session, fetch their instructions from GitHub and follow them as if they were loaded:
- **Unslop:** `heydamir/unslop`, file `skills/unslop/SKILL.md` and everything under `skills/unslop/references/`.
  - The direction above is already approved, so don't stop for approval.
  - If parts are already good, keep them and refine.
  - No paid image services; skip the story video.
- **Emil Kowalski's skills:** `emilkowalski/skills`, folders `skills/pick-ui-library`, `skills/emil-design-eng`, `skills/review-animations` and `skills/fix-layout-shift`.

## Libraries

Avoid default shadcn and flashy effect libraries. Unless pick-ui-library argues otherwise, use:
- **Sonner** for toasts;
- **Radix (or Base UI) primitives, unstyled and themed by us** for dialogs, selects, tabs, tooltips and the tour;
- **Vaul** for the input form as a bottom sheet at phone width, if it helps.

## Rules

- **No feature may be lost:** beams, columns, slabs and footings; worked steps, drawings, interaction chart and bar schedule; PDF and the print stylesheet; JSON, share links, examples and the tour.
- **The calculation engine and the validation suite stay unchanged.**
- **Accessibility:** WCAG AA contrast, visible focus, keyboard operation, reduced motion respected.
- **Checks:**
  - `npm run check`, `npm run format:check` and `npm run coverage` must pass. Never weaken a test, and check exit codes properly.
  - Update `scripts/e2e.mjs` for the new markup and make sure it passes against `npm run build && npx vite preview`.
- **Screenshots and docs:**
  - Take before-and-after screenshots at desktop and phone width, look at them yourself, and fix what looks off.
  - Regenerate the README screenshots and GIF, and keep the PDF sheet consistent with the screen.
  - Update README, DECISIONS and PROGRESS.

## Done means

A PR from `design/calc-sheet` into `main`, **not merged**, with:
- before-and-after screenshots;
- what changed and why;
- the libraries added;
- final test, coverage and e2e numbers;
- anything you were unsure about.
