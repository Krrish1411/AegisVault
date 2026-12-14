# AegisVault — Current State

## Status (Verified 2026-12-14)
- **Git Branch / Head**: `main` at `c9bf64d` (synced with `origin/main`; latest release tag `v1.0.0-beta`).
- **Typecheck (`npm run typecheck`)**: Passing (0 errors).
- **Linter (`npm run lint`)**: Passing (0 warnings).
- **Unit & Integration Tests (`npm test`)**: Passing — **51 / 51 test files, 219 / 219 tests pass**.
- **Production Web Build (`npm run build`)**: Passing (`dist/assets/index-CMHWweRO.js` ~1,714.35 kB / 513.62 kB gzipped).
- **Done Recently**:
  - Commit `c9bf64d`: Comprehensive security hardening across Android Keystore (`AegisKeystoreCrypto`), biometric-gated Autofill (`AutofillAuthActivity`), encrypted SQLite v3 autofill/captured tables, Web CSP/XSS sanitization (`sanitize.ts`), crypto AAD/domain-separated subkeys/bounded Argon2id KDF, and Argon2id Quick PIN v2.
  - Commit `cbd3506`: Removed synthetic email aliases; added Android `SaveInfo` credential capture, inline autofill password generator dataset, and `CapturedCredentialsBanner.tsx`.
  - Deep-audited the entire repository (all `src/`, `android/`, `.github/`, and config files) and populated comprehensive `memory/` files and `AGENTS.md`.

## Known Issues & Tech Debt
1. **Large Single JS Bundle**: `npm run build` warns about a >500 kB chunk (`~1.71 MB` minified) because feature screens and libsodium are bundled together.
2. **Stubbed Web Workers**: `src/workers/crypto.worker.ts` and `src/workers/securityScan.worker.ts` are placeholders; Argon2id key derivation and security scans run on the main thread.
3. **Missing PWA Service Worker File**: `src/platform/pwa/pwaService.ts` registers `/sw.js`, which is not yet present in `public/` (catches silently and falls back offline).
4. **Stale E2E Spec & Minor Docs Drift**: `e2e/app.spec.ts` still tests old unauthenticated `/welcome` -> `/dashboard` and `/settings` flows incompatible with `ProtectedRoute` + `CreateVaultModal`; `PROGRESS.md` Section 9 does not yet log `c9bf64d`, and `.github/workflows/android-build.yml` release notes still mention removed DuckDuckGo aliases.

## Next 3 Priorities
1. **Route Code-Splitting**: Lazy-load heavy feature screens in `src/app/router.tsx` (and tune Vite manual chunks) to cut initial bundle size below 500 kB per chunk.
2. **Off-Thread Workers & E2E Alignment**: Wire real Argon2id/security scanning into `src/workers/` (or update `e2e/app.spec.ts` to match the current `CreateVaultModal` + `ProtectedRoute` flows) and verify cleanly.
3. **Next Roadmap Feature (`PENDING_FEATURES.md`)**: Implement Scheduled Encrypted Auto-Backups (OPFS / File System Access API) or WebAuthn Passkey vault items.
