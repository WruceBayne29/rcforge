# Decisions log

Calls made autonomously while building, newest last.

1. **Separate repo and site** (`rcforge`), not a module inside FrameForge — cleaner as a portfolio
   piece, and the two tools share no code beyond tooling.
2. **Toolchain copied from FrameForge** (TypeScript pinned to 6.0 for typescript-eslint, ESLint +
   Prettier, Vitest, relative Vite base, same CI and Pages workflows).
3. **Every design function returns worked steps** (expression, substitution, result, clause), not
   just numbers. Showing the working is the point of a student tool, and it makes the PDF sheet free.
4. **Code tables are implemented from their underlying formulas where the code gives one**
   (τc from the SP 16 expression, Annex D slab coefficients from their generating equations), so
   there are fewer hand-typed tables to get wrong. Where a table has no formula (τc,max, τbd) the
   few values are typed in and listed in VALIDATION.md.
5. **Visual identity: an engineer's calculation sheet, not a dashboard** (owner's request: its own
   flavour, white / neutral / autumn colours, less "AI-generated" looking). Reference | Calculations |
   Output columns, framed drawings with a title block, warm paper white, ink text, rust / ochre /
   olive accents, serif headings, monospace figures, square corners, underlined tabs. Light theme is
   the default regardless of system setting.
6. **Singly reinforced design uses the code's own formula (Annex G-1.1 b, the "4.6" formula)**, as
   every textbook does, while capacities are computed from the 0.36 / 0.42 stress block. The code
   rounds these independently, so they differ by about 0.2 %. The flexure check therefore passes on
   "steel provided ≥ steel required", not on comparing the two moments.
7. **Continuous beams are designed at the first interior support** with the Table 12 / 13
   coefficients (moment wl²/10 dead + wl²/9 imposed, shear 0.6 wl), as a rectangular section because
   the flange is in tension there.
8. **Table 26 (two-way slab coefficients) is typed in as a table**, because IS 456 does not follow
   the BS 8110 yield-line equations exactly (cases with both long edges discontinuous run up to
   12 % lower). Three tests guard it: agreement with those equations within that margin, smooth
   variation with aspect ratio, and negative ≈ 4/3 × positive. On 25 December 2026
   every value was compared with a scan of IS 456:2000 and matched; a fourth test pins them.
9. **Minimum eccentricity in columns is applied about one axis at a time** (cl. 25.4), taking the
   more severe of the two cases, rather than about both axes together.
10. **Footings use the mean effective depth of the two bar layers** (D − cover − φ) for both
    directions, and assume 10 % of the column load for self-weight and backfill.
11. **One light theme, no dark mode.** The sheet is meant to look like paper; a print stylesheet
    (the sheet alone, black on white) replaces the dark theme FrameForge has.
12. **PDF text is written out in plain characters** ("tau_v <= tau_c", "3-20 dia") because the
    PDF's built-in fonts have no Greek. The on-screen sheet and the browser's Print keep the symbols.
13. **Drawings set their colours as SVG attributes**, not CSS classes, so the same drawing can be
    rasterised into the PDF.
14. **Bar schedules are indicative**: span plus one development length per anchored end, 10 dia hooks,
    standard bend deductions. Stated on the sheet.

## Redesign: a refined calculation sheet (December 2026)

Made on branch `design/calc-sheet` while the owner was away, following REDESIGN_BRIEF.md, the
unslop skill (Damir Sokolovsky, CC BY 4.0) and Emil Kowalski's design-engineering skills.

15. **Direction.** Product: designs one RC beam, column, slab or footing to IS 456 and writes out
    the working as a hand calculation. Character: careful, warm, typeset. World: a design office's
    calculation pad: cream paper, drafting title block, rubber stamp, ink section drawings. Moments:
    the to-scale drawing and the stamped verdict. Signature: the rubber stamp, used once per sheet
    (plus a small copy in the phone bottom sheet, where the sheet itself is hidden).
16. **Audit result: light slop, so polish mode.** The identity was already right. What read as
    generated: monospace everywhere (title block, working, figures, labels), uppercase tracked
    labels on every legend, caption and table head, native controls of mixed styles, thin black
    boxes round every cell, a navy and amber favicon from another product, trailing periods on
    toasts. Kept: palette, layout, three columns, stamp, drawings.
17. **No monospace.** Source Serif 4 (variable, with optical sizes) for the sheet, Source Sans 3 for
    the controls; the two families were designed as partners. IBM Plex Sans and Mono were removed,
    which also sets RCForge apart from FrameForge's CAD look. Figures use `lining-nums
    tabular-nums`. Drawing lettering is the sans; in the PDF raster it falls back to a system sans.
18. **Sentence case everywhere** except the stamp, where capitals are what a stamp is.
19. **Title block drawn as a grid with 1 px gaps over an ink background**, so the rules stay right
    in all three layouts (desktop, tablet, phone) without per-cell border overrides. Heavy frame
    with a hairline frame outside it.
20. **Rust double margin rule** between Reference and Calculations, as on a printed calc pad.
    Vertical rules elsewhere are dropped; rows are separated by 8 % ink hairlines.
21. **Contrast.** Text colours were darkened where needed: muted ink #6f6557 (4.9:1 on the panel),
    ochre #85590a (5.2:1), olive #4c5b23, rust #a13f19. All text passes AA on every surface.
22. **Libraries.** The pick-ui-library skill names Base UI for unstyled primitives and Base UI
    Drawer for bottom sheets, so Base UI (`@base-ui/react`) replaced the brief's default of Radix
    and Vaul: one package covers tabs, menu, select, tooltip, dialog, popover and drawer. Sonner
    for toasts. No component kit, no effects library.
23. **Worked examples are a menu, not a select**: choosing one is an action, not a value. Grouped
    by element, each item shows its one-line note.
24. **Phone: the form is a bottom sheet** (Base UI Drawer) opened from a bar fixed to the bottom
    that names the element and its description. The sheet comes first on a phone. The drawer header
    carries a small live stamp so the verdict is visible while editing. Below 1180 px the five file
    actions move into a "More" menu.
25. **Phone working is two columns of meaning in one**: the clause sits above its calculation and
    the output follows on an arrow line, with the rust margin rule kept on the left.
26. **Tour** is a modal Base UI Popover anchored to the part of the page it explains, and only to
    the part that is on screen (the sheet is taller than the window). Arrow keys still step it.
27. **Motion** (Emil's rules): one ease-out curve, 125–200 ms for popups and tooltips with scale
    0.97 from the trigger, 200 ms dialogs centred, 450 ms drawer on the iOS-like curve, buttons
    press to 0.97, hover gated to fine pointers. The stamp presses in (260 ms) only when the verdict
    changes. Element tabs have no transition because the 1–4 keys switch them. Reduced motion
    removes all movement and keeps fades.
28. **Fonts are preloaded** (a small Vite plugin adds `<link rel="preload">` for the two Latin
    files). Cumulative layout shift on a cold Slow-4G load went from 0.0148 (phone) / 0.0007
    (desktop) to 0 at both widths. The PDF button keeps its width while it says "Preparing…".
29. **PDF follows the screen**: drafting title block with the office mark, a turned double-ring
    stamp, Times for the working with bold step titles drawn in place, Helvetica for labels, the
    rust margin rule and section numbers. Paper stays white, as in the print stylesheet. The sheet
    count in the title block is the real page count. The PDF fonts still lack Greek (decision 12).
30. **Paper grain** is an SVG noise at 5 % alpha, below what reads as texture; none in print.

