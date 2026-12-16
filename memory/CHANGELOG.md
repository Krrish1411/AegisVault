# AegisVault — Changelog

*(Keep only the latest 10 entries. Newest entry at the top.)*

## 2026-12-16 — Security Audit Pass #2, v1.0 Release Masterplan & Memory Merge
- Merged `aegisvault-agents-memory.zip` into the repository's `AGENTS.md` and `memory/*.md` files, combining our deep-audited route/schema/feature inventory with Security Audit Pass #1 & #2 findings and the 6-phase v1.0 Release Roadmap.
- Verified key audit claims against live code (confirmed dead `kdf.ts`, `App.tsx` effect deps, `Math.random()` `vaultId`, `UnlockScreen` `zoom: 1.15`, and clarified that `ImportExternalModal` is unused in `AppShell.tsx` while still actively used in `SettingsScreen.tsx`).
- Updated `memory/DECISIONS.md` and `AGENTS.md` with v1.0 target architecture rules (Web Worker Argon2id `64 MB / t=3`, hardware `CryptoObject`, self-hosted WOFF2 fonts, WXT MV3 extension, Tauri v2 desktop, Zero-Knowledge BYO Sync, and token/execution discipline).

## 2026-12-14 — Deep Repository Audit & Memory Enrichment
- Audited every `src/` folder, all 14 routes, all 29 item types, 13 external importers, storage schemas (`aegisvault.db` v3 & Dexie v2), `localStorage` keys, and native Android plugins.
- Expanded `memory/PROJECT_MAP.md` and `memory/DO_NOT_BREAK.md` with complete module connections, database schemas, and invariants, and added the missing `public/sw.js` note to `memory/STATE.md`.
- Verified `AGENTS.md` enforces reading `memory/` first, planning before edits, and auto-syncing `memory/` after every code change.

## 2026-12-14 — Baseline Sync & Memory System Setup (HEAD `c9bf64d`)
- Verified `origin/main` is synced at `c9bf64d` (`v1.0.0-beta` tagged earlier), incorporating Android Keystore/Autofill/SQLite v3 hardening, Web CSP & `sanitize.ts` XSS defenses, crypto AAD/subkeys/KDF bounds, Quick PIN v2, and `SaveInfo` credential capture.
- Verified clean health checks across the repository: `npm run typecheck` (0 errors), `npm run lint` (0 warnings), `npm test` (51/51 files, 219/219 tests passing), and `npm run build` (5.45s, ~1.71 MB JS bundle).
- Created the `memory/` knowledge base (`PROJECT_MAP.md`, `DO_NOT_BREAK.md`, `STATE.md`, `DECISIONS.md`, `CHANGELOG.md`) and updated `AGENTS.md` with automatic memory-sync rules.
