# AegisVault — Current State & v1.0 Release Roadmap

## Verified Baseline
- **Repo**: `krrish1411/AegisVault` (`v0.1.0`, tag `v1.0.0-beta`, code HEAD `c9bf64d` + memory/AGENTS setup `8b65a5b`).
- **Checks**: `typecheck` 0 errors | `lint` 0 warnings | `tests` 51/51 files, 219/219 passing | `build` passes (`~1.71 MB` single JS bundle — needs splitting).
- **Stray / Dead Items to Remove (Phase 0)**: Root `AGENTS 2.md` duplicate, dead `src/security/crypto/kdf.ts`, unused `ImportExternalModal` mount inside `AppShell.tsx` (keep the one used in `SettingsScreen.tsx`).

## Known Security & Bug Debt (Audited Pass #1 & #2)
- **Critical Security**: `AegisKeystoreCrypto` (`setUserAuthenticationRequired(false)` on `AUTOFILL_KEY_ALIAS` + no `CryptoObject` in `AutofillAuthActivity`), `deviceAuth.ts` Quick PIN in `localStorage` (offline brute-forceable), `emergencyAccessEngine.ts` 6-char PIN + client-side `waitPeriodDays`, `SodiumCryptoProvider.ts` `toSodiumBytes()`/`memzero()` copy-only buffer leak, unrevoked attachment `blob:` URLs & no `BroadcastChannel`/`pagehide` lock in `AppVaultService.ts`, missing Step-Up Master Password re-auth, `Math.random()` `vaultId`, unconditional no-AAD fallback, `timeCost: 2` vs `WelcomeScreen` claiming 3, 8-char sharing passphrase, `WebClipboardPort` plaintext RAM cache & missing Android 13+ `EXTRA_IS_SENSITIVE`.
- **Bugs & UX Debt**: Stub `crypto.worker.ts`/`securityScan.worker.ts`, missing `public/sw.js`, Android WebView `blob:` export failure, fresh-device import/restore gap, `syncAutofillIndex` only indexing `urls[0]`, missing Android 11+ `InlinePresentation` & browser allowlist, `App.tsx` reinstalling guards on theme change, `UnlockScreen` `zoom: 1.15` + leaked demo button + fake `<0.05s` copy, hardcoded `pine` green, unloaded fonts, unused `ImportExternalModal` state in `AppShell.tsx`, fake `150+` search placeholder, stale `e2e/app.spec.ts`, stale `PROGRESS.md` & Android release notes, and deprecated `v1SigningEnabled`.

## 6-Phase v1.0 Release Roadmap
- **Phase 0 (Cleanup & Hygiene)** `[NEXT]`: Delete `AGENTS 2.md`, dead `kdf.ts`, unused `ImportExternalModal` mount in `AppShell.tsx`, fix `App.tsx` effect deps, fix `Math.random()` `vaultId`, clean stale Android release notes & `v1SigningEnabled`.
- **Phase 1 (Crypto, Memory & Session Hardening)**: Fix `SodiumCryptoProvider` in-place `memzero`, real Web Worker Argon2id (`64 MB`, `t=3`) + security scan worker, strict AAD (`v1`-only fallback), Step-Up Master Password re-auth, `BroadcastChannel` + `pagehide` lock + `blob:` URL revocation, remove/harden `localStorage` Quick PIN, strengthen sharing/emergency secrets, hash-based `WebClipboardPort` + Android 13+ `EXTRA_IS_SENSITIVE`.
- **Phase 2 (Android Native & Autofill v1.0)**: Hardware-backed `setUserAuthenticationRequired(true)` + `BiometricPrompt.CryptoObject`, index all URLs in `syncAutofillIndex`, Android 11+ `InlinePresentation` + transparent `AutofillAuthActivity` + browser package allowlist, Capacitor native export/share & fresh-device `.aegisvault` restore.
- **Phase 3 (Performance & Offline PWA)**: Route lazy-splitting + Vite `manualChunks` (`<350 KB` initial chunk), self-hosted WOFF2 fonts (`Plus Jakarta Sans` + `JetBrains Mono`), real offline-first `public/sw.js`.
- **Phase 4 (Cognitive UI/UX Redesign)**: Redesign `WelcomeScreen`, `UnlockScreen` (remove `zoom: 1.15`, demo leak, fake copy), `AppShell`/`MobileBottomNav` semantic `--accent-*` tokens, unified button/card hierarchy, honest search placeholder, and align `e2e/app.spec.ts`.
- **Phase 5 (Ecosystem & Release)**: WXT MV3 browser extension (`extension/`), Tauri v2 desktop wrapper (`src-tauri/`), Zero-Knowledge BYO Sync (Local Wi-Fi QR / WebDAV / Google Drive AppData encrypted blob), final security audit & `v1.0.0` GitHub Actions release.

## Exact First 3 Tasks (Phase 0)
1. Delete stray `AGENTS 2.md`, dead `src/security/crypto/kdf.ts` (verify zero imports), and unused `ImportExternalModal` mount/state in `src/ui/layout/AppShell.tsx` (preserving `SettingsScreen.tsx`'s import modal).
2. Fix `src/app/App.tsx` so `networkGuard` and PWA registration run once on mount (not re-triggered on theme changes), and replace `Math.random()` in `AppVaultService.ts` (`vaultId`) with `crypto.randomUUID()`.
3. Clean up `android/app/build.gradle` (remove deprecated `v1SigningEnabled`) and replace stale DuckDuckGo release notes in `.github/workflows/android-build.yml`, then run `npm run typecheck && npm run lint && npm test`.
