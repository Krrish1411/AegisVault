# AegisVault — Current State & v1.0 Release Roadmap

## Verified Baseline
- **Repo**: `krrish1411/AegisVault` (`v1.0.10` / `versionCode 11`).
- **Checks**: `typecheck` 0 errors | `lint` 0 warnings | `tests` 63/63 files | `build` passes | **Graphify**: AST knowledge graph active in `graphify-out/` (2,317 nodes, 6,280 edges, 123 communities).
- **Pre-Release Polish, Demo Vault, Bank Hub & Developer Notice Completed**:
  - **Offline Purity & Passwordless Demo Vault**: Removed Online Breach Check UI (`api.pwnedpasswords.com`) from `SecurityCenterScreen`; added RAM-only passwordless `Explore Demo Vault (No Password)` on `WelcomeScreen` (`AppVaultService.enterDemoVault()`); removed `Load 150 Demo Records` from user-created vault Settings.
  - **Visible Optional Fields, Dashboard `+ Add Item` & Bank Hub**: Promoted 2FA TOTP, Expiry/CVV, and IFSC to main forms of `AddEditPasswordModal`/`AddEditItemModal`; upgraded Dashboard `+ Add Login` to comprehensive `+ Add Item` (excluding `secure_note`); added Bank Account Hub quick-add sub-record buttons (`+ NetBanking`, `+ Card`, `+ UPI`, `+ ATM PIN`) and upgraded `BankingScreen`, `CardsScreen`, and `IdentityScreen` to two-pane Obsidian Master-Detail (`ObsidianItemInspector`).
  - **CSV Export, Platform Gating, Vault Rename & Notices/Updates**: Added UTF-8 BOM `.csv` export (`csvExport.ts` + `ExportCsvModal` with security warning & `StepUpAuthModal`), vault rename (`VaultSwitcher` + Settings), Step-Up Master Password gate on Clear/Delete Vault, Plain English + Technical KDF specs in `VaultUpgradeModal`, `getPlatformCapabilities()` gating (hiding shortcuts on Android & Android biometrics/autofill on Web/Desktop), removed `All Sections` & hid Sync UI (`SHOW_SYNC_UI = false`), added 3-step `OnboardingTourModal`, 6h `public/dev-notice.json` + 1h GitHub release checker (`githubNoticeService.ts` + `DeveloperNoticeModal` in notice & update modes), and `@krrish_1411` + GitHub Issues contact card in Settings.

## Known Security & Bug Debt (Audited Pass #1 & #2)
- **Critical Security**: None outstanding in Phases 0–2 (Android APK compilation pending GitHub Actions CI).
- **Bugs & UX Debt**: `FolderManagerModal.tsx` still uses native `window.confirm` for folder delete; stale `e2e/app.spec.ts` and `PROGRESS.md`. (`importModalOpen` dead state in `AppShell.tsx`, all native `<select>` tags, and cursor/backspace issues resolved.)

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
