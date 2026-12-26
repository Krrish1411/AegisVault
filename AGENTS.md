# Automatic Self-Updating Memory System

> **Single Source of Truth:** `memory/STATE.md` and `memory/DO_NOT_BREAK.md` are authoritative for current architecture and active rules. `docs/archive/` is historical reference only.

- BEFORE ANY TASK: Always read `@AGENTS.md`, `@graphify-out/GRAPH_REPORT.md`, `@memory/PROJECT_MAP.md`, `@memory/DO_NOT_BREAK.md`, `@memory/STATE.md`, and `@memory/FAILED_ATTEMPTS.md` first (and `@memory/DECISIONS.md` if relevant). Follow the global master Gemini rules alongside this file on every task.
- BEFORE EDITING CODE: Briefly list (3-5 bullets) which files you will edit, what changes you will make, and confirm nothing in `memory/DO_NOT_BREAK.md` will break.
- AFTER EVERY CODE UPDATE (AUTOMATICALLY, WITHOUT BEING ASKED):
  1. Update `memory/STATE.md` (remove outdated items, update Done, Issues, and Next Steps).
  2. Add a 2-3 bullet entry at the top of `memory/CHANGELOG.md` (keep only the latest 10 entries).
  3. If a new working feature was completed, add it to `memory/DO_NOT_BREAK.md`.
  4. Update `memory/PROJECT_MAP.md` or `memory/DECISIONS.md` only if file connections, stack, or key decisions changed.
- End your reply with a 1-line confirmation: "Memory synced: [list updated memory files]."

## Token & Execution Discipline

- Work **one phase or one tightly scoped task at a time** — never refactor unrelated files.
- Prefer surgical diffs over full-file rewrites. Keep `memory/*.md` dense and compact (no prose logs).
- After edits, run `npm run typecheck && npm run lint && npm test` (and `npm run build` for bundle/routing changes).
- **8 GB RAM Linux PC rule**: NEVER run local Rust/Tauri builds (`cargo build`, `tauri build`) or Gradle/Android APK builds (`./gradlew`, `npx cap run android`). Native builds run ONLY via GitHub Actions.

## Debugging, Lean Code & Verification Rules

- **Check `memory/FAILED_ATTEMPTS.md` first:** Never retry an approach that already failed unless the root condition changed.
- **Root-Cause First (No Guessing):** Read the full error/stack trace and `git diff`. Before editing a buggy function, grep every caller across the repo so you fix the root cause once in shared code instead of patching one caller.
- **6-Rung Solution Ladder:** Stop at the first option that fully works: (1) Skip unrequested flexibility -> (2) Reuse existing codebase helper/component -> (3) Use stdlib/platform feature (house UI components still beat raw native widgets) -> (4) Use an already-installed dependency -> (5) Write a clear one-liner -> (6) Minimum readable code. Never add a new package for a few lines.
- **Single-Variable Fixes:** Test one hypothesis at a time with the smallest scoped diff. If a fix fails, revert it and log why in `memory/FAILED_ATTEMPTS.md` instead of stacking edits.
- **Verification Iron Law:** Never claim "fixed", "passing", or "done" without running the exact proving command (`tsc`, `vitest`, `vite build`, `cargo check`) fresh after the final edit and reading its full output. Linter passing != build or runtime passing.
- **Honest Test Reporting:** Name every failing or skipped test shown in the run, even unrelated ones. Never hide a red test that scrolled past.
- **Unverified-Risk Footer:** End every handoff with 1-2 lines stating what was NOT tested (e.g., physical Android IME, Wayland WebKitGTK) and any remaining risk.
- **OSS PR Hygiene:** Never leave personal `shortcut:` comments or unrelated refactors in external open-source PRs.

## Graph-First Code Navigation (Graphify — Low-Token Discipline)

- **Query the graph before grepping raw files:** Whenever locating symbols, tracing cross-platform flows (React UI ↔ `AppVaultService` ↔ Tauri Rust IPC ↔ Android Capacitor plugins ↔ Browser Extension), or checking blast radius before an edit, run Graphify CLI queries first (`graphify query "<topic>"`, `graphify explain "<symbol>"`, `graphify path "<from>" "<to>"`) instead of scanning multiple raw files.
- **Read only targeted line ranges:** Once `GRAPH_REPORT.md` or `graphify query` identifies the exact file and symbol, read only the relevant slice rather than entire 1,000-line screens.
- **Keep the graph synced after structural edits:** Whenever you add/delete/rename source files, Tauri Rust commands, Capacitor plugins, or major exports, refresh the local graph (AST-only, zero LLM cost) and include the updated `graphify-out/GRAPH_REPORT.md` and `graphify-out/graph.json` in your commit. Never commit `graphify-out/cache/` or `graphify-out/graph.html`.

## Core Security & UI Rules

- **Zero-knowledge & offline-first**: Never add telemetry, analytics, CDNs, Google Fonts links, or external network calls outside `networkGuard.ts` (only HIBP k-Anonymity prefix requests allowed).
- **Crypto discipline**: Use `libsodium-wrappers-sumo` (`XChaCha20-Poly1305`, `Argon2id`, `BLAKE2b`) and Web Crypto `crypto.getRandomValues` / `crypto.randomUUID`. Never use `Math.random()`, `localStorage` for secrets/keys, or silent AAD fallbacks on `v2+`.
- **UI & Accessibility**: Every interactive element needs accessible labels (`aria-label` on icon buttons), visible `:focus-visible` rings, semantic `<button>`/`<a href>`, `prefers-reduced-motion` support, `tabular-nums` for TOTP/counts/cards, and semantic theme tokens (`--accent-*`, never hardcoded `pine` green or CSS `zoom`).

---

# UI & Accessibility Guidelines

Concise rules for building accessible, fast, delightful UIs. Use MUST/SHOULD/NEVER to guide decisions.

## Interactions

### Keyboard

- MUST: Full keyboard support per [WAI-ARIA APG](https://www.w3.org/WAI/ARIA/apg/patterns/)
- MUST: Visible, unobscured focus rings (`:focus-visible`; group with `:focus-within`); sticky/fixed elements never cover focus
- MUST: Manage focus (trap, move, return) per APG patterns
- NEVER: `outline: none` without visible focus replacement

### Targets & Input

- MUST: Hit target ≥24px (mobile ≥44px); if visual <24px, expand hit area
- MUST: Mobile `<input>` font-size ≥16px to prevent iOS zoom
- NEVER: Disable browser zoom (`user-scalable=no`, `maximum-scale=1`)
- MUST: `touch-action: manipulation` to prevent double-tap zoom
- SHOULD: Set `-webkit-tap-highlight-color` to match design

### Forms

- MUST: Hydration-safe inputs (no lost focus/value)
- NEVER: Block paste in `<input>`/`<textarea>`
- MUST: Loading buttons show spinner and keep original label
- MUST: Enter submits focused input; in `<textarea>`, ⌘/Ctrl+Enter submits
- MUST: Keep submit enabled until request starts; then disable with spinner
- MUST: Accept free text, validate after—don't block typing
- MUST: Allow incomplete form submission to surface validation
- MUST: Errors inline next to fields; on submit, focus first error
- MUST: `autocomplete` + meaningful `name`; correct `type` and `inputmode`
- SHOULD: Disable spellcheck for emails/codes/usernames
- SHOULD: Placeholders end with `…` and show example pattern
- MUST: Warn on unsaved changes before navigation
- MUST: Compatible with password managers & 2FA; allow pasting codes
- MUST: Trim values to handle text expansion trailing spaces
- MUST: No dead zones on checkboxes/radios; label+control share one hit target

### State & Navigation

- MUST: URL reflects state (deep-link filters/tabs/pagination/expanded panels)
- MUST: Back/Forward restores scroll position
- MUST: Links use `<a>`/`<Link>` for navigation (support Cmd/Ctrl/middle-click)
- NEVER: Use `<div onClick>` for navigation

### Feedback

- SHOULD: Optimistic UI; reconcile on response; on failure rollback or offer Undo
- MUST: Confirm destructive actions or provide Undo window
- MUST: Use polite `aria-live` for toasts/inline validation
- SHOULD: Ellipsis (`…`) for options opening follow-ups ("Rename…") and loading states ("Loading…")

### Touch & Drag

- MUST: Generous targets, clear affordances; avoid finicky interactions
- MUST: Delay first tooltip; subsequent peers instant
- MUST: `overscroll-behavior: contain` in modals/drawers
- MUST: During drag, disable text selection and set `inert` on dragged elements
- MUST: Drag/swipe/pinch/path gestures have a tap/click and keyboard alternative unless essential
- MUST: If it looks clickable, it must be clickable

### Autofocus

- SHOULD: Autofocus on desktop with single primary input; rarely on mobile

## Animation

- MUST: Honor `prefers-reduced-motion` (provide reduced variant or disable)
- SHOULD: Prefer CSS > Web Animations API > JS libraries
- MUST: Animate compositor-friendly props (`transform`, `opacity`) only
- NEVER: Animate layout props (`top`, `left`, `width`, `height`)
- NEVER: `transition: all`—list properties explicitly
- SHOULD: Animate only to clarify cause/effect or add deliberate delight
- SHOULD: Choose easing to match the change (size/distance/trigger)
- MUST: Animations interruptible and input-driven; autoplay only for muted, non-essential loops
- MUST: Autoplay motion >5s alongside other content has pause, stop, or hide controls
- MUST: Correct `transform-origin` (motion starts where it "physically" should)
- MUST: SVG transforms on `<g>` wrapper with `transform-box: fill-box`

## Layout

- SHOULD: Optical alignment; adjust ±1px when perception beats geometry
- MUST: Deliberate alignment to grid/baseline/edges—no accidental placement
- SHOULD: Balance icon/text lockups (weight/size/spacing/color)
- MUST: Verify mobile, laptop, ultra-wide (simulate ultra-wide at 50% zoom)
- MUST: Respect safe areas (`env(safe-area-inset-*)`)
- MUST: Avoid unwanted scrollbars; fix overflows
- SHOULD: Flex/grid over JS measurement for layout

## Content & Accessibility

- SHOULD: Inline help first; tooltips last resort
- MUST: Skeletons mirror final content to avoid layout shift
- MUST: `<title>` matches current context
- MUST: No dead ends; always offer next step/recovery
- MUST: Design empty/sparse/dense/error states
- SHOULD: Curly quotes (“ ”); avoid widows/orphans (`text-wrap: balance`)
- MUST: `font-variant-numeric: tabular-nums` for number comparisons
- MUST: Redundant status cues (not color-only); icons have text labels
- MUST: Accessible names exist even when visuals omit labels
- MUST: Use `…` character (not `...`)
- MUST: `scroll-margin-top` on headings; "Skip to content" link; hierarchical `<h1>`–`<h6>`
- MUST: Resilient to user-generated content (short/avg/very long)
- MUST: Locale-aware dates/times/numbers (`Intl.DateTimeFormat`, `Intl.NumberFormat`)
- SHOULD: `translate="no"` on brand names, code tokens, & identifiers to prevent garbled auto-translation
- MUST: Accurate `aria-label`; decorative elements `aria-hidden`
- MUST: Icon-only buttons have descriptive `aria-label`
- MUST: Prefer native semantics (`button`, `a`, `label`, `table`) before ARIA
- MUST: Media has captions/transcripts/descriptions as applicable; controls are keyboard-operable; decorative media hidden from assistive tech
- MUST: Non-breaking spaces: `10&nbsp;MB`, `⌘&nbsp;K`, brand names

## Content Handling

- MUST: Text containers handle long content (`truncate`, `line-clamp-*`, `break-words`)
- MUST: Flex children need `min-w-0` to allow truncation
- MUST: Handle empty states—no broken UI for empty strings/arrays

## Performance

- SHOULD: Test iOS Low Power Mode and macOS Safari
- MUST: Measure reliably (disable extensions that skew runtime)
- MUST: Track and minimize re-renders (React DevTools/React Scan)
- MUST: Profile with CPU/network throttling
- MUST: Batch layout reads/writes; avoid reflows/repaints
- MUST: Mutations (`POST`/`PATCH`/`DELETE`) target <500ms
- SHOULD: Prefer uncontrolled inputs; controlled inputs cheap per keystroke
- MUST: Virtualize large lists (>50 items)
- MUST: Preload above-fold images; lazy-load the rest
- MUST: Prevent CLS (explicit image dimensions)
- SHOULD: `<link rel="preconnect">` for CDN domains
- SHOULD: Critical fonts: `<link rel="preload" as="font">` with `font-display: swap`
- SHOULD: `<video autoplay muted loop playsinline>` over animated GIF; provide still/reduced-motion alternative
- SHOULD: Short non-essential loops include a Safari H.264 MP4 `<picture>` source, `prefers-reduced-motion` media condition, and still fallback

## Dark Mode & Theming

- MUST: `color-scheme: dark` on `<html>` for dark themes
- SHOULD: `<meta name="theme-color">` matches page background
- MUST: Native `<select>`: explicit `background-color` and `color` (Windows fix)

## Hydration

- MUST: Inputs with `value` need `onChange` (or use `defaultValue`)
- SHOULD: Guard date/time rendering against hydration mismatch

## Design

- SHOULD: Layered shadows (ambient + direct)
- SHOULD: Crisp edges via semi-transparent borders + shadows
- SHOULD: Nested radii: child ≤ parent; concentric
- SHOULD: Hue consistency: tint borders/shadows/text toward bg hue
- MUST: Accessible charts (color-blind-friendly palettes)
- MUST: Meet contrast—prefer [APCA](https://apcacontrast.com/) over WCAG 2
- MUST: Increase contrast on `:hover`/`:active`/`:focus`
- SHOULD: Match browser UI to bg
- SHOULD: Avoid dark color gradient banding (use background images when needed)


- **CI Minute Budget Rule**: NEVER run local Gradle (`./gradlew`) or Rust/Tauri (`cargo build`) on this 8 GB RAM PC.
- **GitHub Actions Efficiency**: Heavy Android & Tauri workflows MUST trigger ONLY on `v*` tags or `workflow_dispatch` (never on normal `push`), MUST depend on a fast `preflight` job (`typecheck + lint + test + vite build`), MUST cache npm/Gradle/Rust, and MUST skip `macos-latest` unless explicitly requested.
- **Zero-Broken-Push Rule**: Always verify Java/Rust syntax carefully and pass `npm run typecheck && npm run lint && npm test && npm run build` locally before recommending a push or tag.
