# AegisVault — Current State & v1.0 Release Roadmap

## Verified Baseline
- **Repo**: `krrish1411/AegisVault` (`v1.0.0` release-ready).
- **Checks**: `typecheck` 0 errors | `lint` 0 warnings | `tests` 56/56 files (228/228 tests) passing | `build` passes (`index` entry **228.63 kB**, `dist/sw.js` 2.1 KB) | `extension` Chrome MV3 & Firefox MV2 builds (`1.41 MB` each).
- **v1.0.0 Hotfixes & 70/30 Obsidian UI Completed**:
  - Hotfixes: `WebClipboardPort` realm-safe `sodium.from_string`, legacy `timeCost: 2` BIP-39 recovery fallback + `kdf` persistence, Android `enc_v2:` `bindAutofillAuthKey` + `syncNativeAutofillIndex` wiring, Tauri `keyring` OS backends + `createDefaultVaultRepository()` + `desktop-build.yml` `build_windows` gate.
  - 70/30 Obsidian UI + Extension Alignment: `#090D16` canvas, `.vault-panel` milled glass (`#111827`, `1px solid #1E293B`, `inset 0 1px 0 rgba(255,255,255,0.06)`), zero 24px dot-grid, `VaultMotion.tsx` (`RevealBlock`, `ScrollProgressBar`), `BuyMeCoffeeButton.tsx`, redesigned `WelcomeScreen`, `AppShell` (3 grouped nav sections, no duplicate Settings icon), `UnlockScreen`, `DashboardScreen` (open 4-col hairline metric strip, deterministic brand monograms, color-shifting TOTP rings), and `extension/` (`popup/style.css`, `popup/App.tsx`, `content.ts`) aligned to Obsidian tokens.

## Known Security & Bug Debt (Audited Pass #1 & #2)
- **Critical Security**: None outstanding in Phases 0–2 (Android APK compilation pending GitHub Actions CI).
- **Bugs & UX Debt**: Unused `ImportExternalModal` state in `AppShell.tsx`, stale `e2e/app.spec.ts`, stale `PROGRESS.md`.

## 6-Phase v1.0 Release Roadmap
- **Phase 0 (Cleanup & Hygiene)** `[DONE]`: Deleted dead `kdf.ts`, fixed `App.tsx` effect deps, replaced all 21 `Math.random()` IDs with `generateSecureId`, removed `v1SigningEnabled` & stale DuckDuckGo release notes.
- **Phase 1 (Crypto, Memory & Session Hardening)** `[DONE]`: In-place `memzero` + clone zeroing, Argon2id `64 MB / t=3` in `crypto.worker.ts`, `securityScan.worker.ts`, strict `v1`-only AAD, purged `localStorage` Quick PIN, `BlobUrlRegistry`, `BroadcastChannel` + `pagehide` lock, `StepUpAuthModal`, and hash-only `WebClipboardPort`.
- **Phase 2 (Android Native & Autofill v1.0)** `[DONE]`: Hardware-backed `setUserAuthenticationRequired(true)` + `BiometricPrompt.CryptoObject`, multi-URL `syncAutofillIndex`, Android 11+ `InlinePresentation` + transparent `AutofillAuthActivity` + `TRUSTED_BROWSER_PACKAGES`, `AegisClipboardPlugin` (`EXTRA_IS_SENSITIVE`), `AegisFileSharePlugin` native export & fresh-device `.aegisvault` restore.
- **Phase 3 (Performance & Offline PWA)** `[DONE]`: Route `React.lazy` splitting + Vite `manualChunks` (`226.17 kB` entry chunk), self-hosted WOFF2 fonts (`Plus Jakarta Sans` + `JetBrains Mono`), real offline-first `public/sw.js` (`2.1 KB`).
- **Phase 4 (Cognitive UI/UX Redesign)** `[DONE]`: Stitch-aligned `UnlockScreen`, `WelcomeScreen`, `DashboardScreen` (Zeigarnik ring + quick-copy TOTP grid), live clipboard countdown `Toast`, semantic `accent` tokens across `AppShell`/`MobileBottomNav`/`CommandPalette`/primitives, and `prefers-reduced-motion`.
- **Phase 5 — Track A (Browser Extension)** `[DONE]`: WXT MV3 extension in `extension/` reusing `src/security/crypto/`, `src/security/export/`, `src/domain/totp/`, and `src/domain/generator/` (zero duplicated crypto), RAM-only VEK with `alarms`/`idle` auto-lock + `memzero`, strict `https:`/`localhost` `eTLD+1` matching, Shadow DOM `content.ts`, Obsidian popup UI, Chrome & Firefox builds verified.
- **Phase 5 — Track B (Desktop App)** `[DONE]`: Tauri v2 wrapper in `src-tauri/` (`Cargo.toml`, `tauri.conf.json`, `lib.rs` with `tauri-plugin-sql`, `keyring` OS Keyring commands, and Native Messaging manifest generator), `TauriSqliteRepository.ts` (+ unit tests), and `.github/workflows/desktop-build.yml` (Linux & Windows CI on `v*` tags / `workflow_dispatch`).
- **Phase 5 — Track C (Zero-Knowledge BYO Sync)** `[DONE]`: `src/domain/sync/` (`syncTypes.ts`, `webdavSyncProvider.ts`, `lanSyncHelper.ts`, `googleDriveSyncProvider.ts`, `syncEngine.ts` + tests), dynamic `networkGuard` sync domain allowlisting, and `"Zero-Knowledge Sync"` section in `SettingsScreen.tsx`.
- **Phase 5 — Track D (Final Security Audit & v1.0.0 Release Gate)** `[DONE]`: Passed all security audit greps (`0 Math.random`, `0 secret/key localStorage writes`, `0 zoom:`, `0 DemoPassword123`), bumped `package.json` to `1.0.0`, verified `typecheck`/`lint`/`test` (56/56 files) & `build` (`index` 226.92 kB, `dist/sw.js` 2.1 KB, 8 `.woff2` fonts).

## Next Tasks (Release Tagging)
1. Review `git status` / `git diff`, commit all `v1.0.0` changes, and push to `origin/main`.
2. Tag `git tag v1.0.0 && git push origin v1.0.0` to trigger GitHub Actions Android APK & Tauri Desktop release builds.
