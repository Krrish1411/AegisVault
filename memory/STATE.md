# AegisVault — Current State & v1.0 Release Roadmap

## Verified Baseline
- **Repo**: `krrish1411/AegisVault` (`v1.3.0` / `versionCode 29`).
- **Checks**: `typecheck` 0 errors | `lint` 0 warnings | `tests` 73/73 files (323/323 tests) | `build` passes | `extension` typecheck & Chromium/Firefox builds pass | **Graphify**: AST knowledge graph ignored in `.gitignore`.
- **Final 100/100 Polish — Phase 3 Completed (Modularized `AppVaultService.ts` & `ItemDetailSheet.tsx`)**:
  - Split `AppVaultService.ts` (2,151 → **1,085** LOC) into `src/application/services/vault/` (`vaultFolderOps`, `vaultAttachmentOps`, `vaultLinkAndRecordOps`, `vaultBackupAndItemOps`, `vaultDemoAndHistoryOps`) with 100% preserved public API.
  - Split `ItemDetailSheet.tsx` (1,728 → **477** LOC) into `src/features/items/detail-sections/` (`BankAccountDetailSection`, `CardAndIdentityDetailSection`, `SecretAndLinkedRecordsSection`).
- **Final 100/100 Polish — Phase 2 Completed (Zero Post-Unlock Preloads)**:
  - Lazy-loaded `PasswordDetailSheet`, `ItemDetailSheet`, `AddEditItemModal` (`OpenItemSheet.tsx`), `AddEditPasswordModal` (`CapturedCredentialsBanner.tsx`), `StepUpAuthModal` (`RecoveryReminderBanner.tsx`), `ImportBackupModal` (`WelcomeScreen.tsx`, `UnlockScreen.tsx`), and `EmergencyUnlockModal` (`UnlockScreen.tsx`).
  - Removed circular `chunk-items`, `chunk-security-ops`, and `chunk-settings` buckets from `vite.config.ts` so `dist/index.html` preloads zero post-unlock chunks.
- **Final 100/100 Polish — Phase 1 Completed (PWA Manifest, OG Meta Tags, v1.3.0 Offline Notice & Welcome Copy)**:
  - Added `public/manifest.webmanifest` and linked it + `apple-touch-icon` + OpenGraph/Twitter meta tags in `index.html` (CSP untouched).
  - Synced `FALLBACK_DEVELOPER_NOTICE` in `githubNoticeService.ts` to `notice-v1.3.0` and simplified `WelcomeScreen.tsx` copy (`"Restore Backup File (.aegisvault)"`, `"Multiple Vaults & Split-Screen Notes"`).
- **Phase 3 Cleanup Completed (Plain-English Copy Polish)**:
  - Replaced crypto jargon with plain-English guidance in `ExportBackupModal.tsx`, `ExportCsvModal.tsx`, `RecoverySetupModal.tsx`, `CreateVaultModal.tsx`, and `UnlockScreen.tsx`.
  - Passed all jargon greps, zero `"Chrome"` check, `tsc`, `lint`, `npm test`, web build (`index` `59.03 kB`), and extension build (`1.59 MB`).
- **Phase 2 Cleanup Completed (Modularized 3 God-Files)**:
  - Split `SettingsScreen.tsx` (2,245 → **664** LOC) into `src/features/settings/sections/` (`SecuritySettingsSection`, `BackupsSettingsSection`, `AppearanceSettingsSection`, `SharingSettingsSection`, `SystemSettingsSection`, `ShortcutEditDialog`).
  - Split `AddEditItemModal.tsx` (2,140 → **593** LOC) into `src/features/items/form-sections/` (`LoginAndCardFields`, `BankingAndPaymentFields`, `IdentityAndDocumentFields`, `SecretAndDeveloperFields`).
  - Split `extension/entrypoints/background.ts` (1,752 → **1,093** LOC) into `extension/lib/background/` (`sessionAndDomainIndex`, `itemSummaries`, `healthAndImportHelpers`, `messages`, `queryHandlers`).
- **Phase 1 Cleanup Completed (True `React.lazy()` Route Split)**:
  - Created `src/app/lazyVaultScreens.ts` holding shared `screenLoaders`, 11 `React.lazy()` screen exports, and `VAULT_SCREEN_MAP`.
  - Updated `src/app/routes/VaultRouteCache.tsx` to use `VAULT_SCREEN_MAP` inside `<React.Suspense fallback={<RouteLoadingFallback />}>` and updated `src/app/router.tsx` to reuse `./lazyVaultScreens`.
  - Deleted static barrel `src/app/vaultScreens.ts`; entry chunk `index` dropped to `59.03 kB` (`16.26 kB` gzip) with individual screen chunks emitted.
- **v1.3.0 Completed (Simple Mode UX, Device Guide & Full Manifest Parity)**:
  - Added `simpleNavMode` (`aegis_simple_nav`, default `true`) in `src/state/uiStore.ts` and collapsible `"More Vault Tools (6)"` + `Simple View` / `Show All Categories` toggle in `src/ui/layout/AppShell.tsx`.
  - Updated `SecurityCenterScreen.tsx` subtitle to plain-English (`"100% Private Local Check — finds weak, repeated, or old passwords right on your device."`).
  - Added dismissible 3-step `DeviceTransferGuideCard` (`aegisvault_sync_guide_dismissed`) in `src/features/dashboard/DashboardScreen.tsx`.
  - Synced all 8 version manifests, both lockfiles, and `public/dev-notice.json` to `1.3.0` (Android `versionCode 29`).
- **Phase 3 Partial Completed (`React.lazy` Routes, Repo/AI Hygiene & 2-Job Pages CI)**:
  - Converted all 11 vault routes in `src/app/router.tsx` to `React.lazy()` + `withSuspense()` with `preloadRoute()`/`preloadAllVaultRoutes()`.
  - Updated `FALLBACK_DEVELOPER_NOTICE` in `src/lib/updates/githubNoticeService.ts` from `v1.0.0` to `v1.2.0`, updated `Next Tasks` in `memory/STATE.md`, added `graphify-out/` to `.gitignore`, moved `aegisvault_ai_buildbook/` → `docs/archive/buildbook-v1/`, created `.aiignore`, and added the Single Source of Truth note to `AGENTS.md`.
  - Split `.github/workflows/deploy.yml` into the official 2-job `build` → `deploy` GitHub Pages workflow.
- **Phase 2 Security & Native Hardening Completed**:
  - Gated `GET_STATUS` inside `extOnlyTypes` in `extension/entrypoints/background.ts`.
  - Added inline 2FA `CLIPBOARD_COPIED` 30s auto-clear, smarter shield gating (`hasMatch || hasPasswordOnPage`), and RAM-only `PENDING_CAPTURE_KEY` (`CONSUME_PENDING_CAPTURE`, 15s TTL) across classic form submits.
  - Added SHA-256 hash check before auto-clearing clipboard in `AegisClipboardPlugin.java` (keeping `EXTRA_IS_SENSITIVE`) and added Firefox Beta, Fennec, Mull, and Tor Browser to `TRUSTED_BROWSER_PACKAGES` in `AegisAutofillService.java`.
  - Added `write_private_file` (`0o600` on Unix) and `open_backup_folder` base-directory containment (`starts_with`) in `src-tauri/src/lib.rs`.
- **Phase 1 P0 Completed (Theme RGB Tokens, Extension Standalone TOTP & Offline Purity)**:
  - Restored missing `--color-*-rgb` & `--surface-*-rgb` triplet variables across `proton`, `indigo`, `slate`, `amber`, `pine`, and high-contrast blocks in `src/styles/tokens.css` (+ `--accent-subtle` in `[data-theme='cyan'].dark`).
  - Updated `extension/entrypoints/background.ts` to support standalone `totp` items (`payload.secret`) in `GET_TOTP` and replaced hardcoded metadata with `FORMAT_VERSION` / `CRYPTO_PROFILE`.
  - Deleted orphaned `src/features/security-center/OnlineBreachCheckModal.tsx` while keeping `src/domain/breach/breachChecker.ts` and tests intact.
- **v1.2.0 Completed (Complete Second-App Extension & Native Motion)**:
  - **Obsidian Design System + GPU Motion Kit (`style.css`, `motion.tsx`)**: Added `Luma Cyan` + `Proton Violet` palettes, Dark/Light/System themes, `.ext-page-bg`, `.vault-panel`, `.hero-weave`/`.hero-sheen`, `useSlidingPill`, `CopyChipButton` (blur-crossfade), `HoldToDeleteButton` (1.1s safety sweep), and `prefers-reduced-motion`.
  - **Universal 29-Type Vault Engine (`background.ts`, `types.ts`)**: Added `SET_PALETTE`, category `counts` in `GET_STATUS`, `LIST_ITEMS` (deep search + `recent`/`title`/`updated` sort), `GET_FULL_ITEM`, `UPSERT_ITEM` (with `passwordHistory` archiving), and offline `GET_HEALTH_SUMMARY` (hash-only reuse detection).
  - **Rich Native Viewers, Dashboard & Health (`VisualPaymentCard`, `UniversalItemPane`, `UniversalItemForm`, `ExtensionDashboard`, `ExtensionHealthView`, `App.tsx`)**: Interactive 3D-tilt payment card, Banking/UPI/Identity/Docs/Notes/Dev Key viewers & editors, Vault Hero + KPI Dashboard, Security Health Center, Popup (`392×600px`) with sliding category/bottom-nav pills, Full-Tab 3-column Master-Detail shell, and polished `content.ts` dropdown animation.
- **v1.1.0 Completed (Browser Extension v2 Native Overhaul)**:
  - **Obsidian Light/Dark/System Design System & 3-Column Full Tab**: Scoped `body[data-view="popup"]` (`384×580px`) vs `body[data-view="fulltab"]` (`100%`), added `data-theme="dark"|"light"|"system"` tokens, modularized into `extension/components/` (`types.ts`, `VaultItemRow.tsx`, `ItemDetailPane.tsx`, `GeneratorPanel.tsx`, `ImportWizard.tsx`, `SettingsPanel.tsx`).
  - **Full CRUD, Multi-Manager Import & Create Vault**: Reused `externalImporters.ts` inside `background.ts` for Bitwarden/Proton Pass/1Password/LastPass/Dashlane/KeePass/Brave/Edge/Firefox CSV/JSON import, added `CREATE_NEW_VAULT`, `UPDATE_LOGIN`, `DELETE_LOGIN`, `TOGGLE_FAVORITE`, `GET_ITEM_DETAIL`, `LIST_OTHER_ITEMS` (read-only Cards & Notes), `RECORD_USAGE`, `SET_THEME`, and `CHECK_CAPTURE_LOGIN`/`SAVE_CAPTURED_LOGIN`.
  - **1-Click Popup Fill, Save Banner, Inline Generator & Shortcuts**: Added `Ctrl+Shift+L` (`autofill-current-site`) + `Ctrl+Shift+Y`, always-available Shadow DOM shield icon on auth fields with inline `Generate & Fill Strong Password`, top-right Save/Update Login banner on form submit, 2-step SPA email+clipboard helper, and 1-click `Fill` buttons in Popup.
- **v1.0.13 Completed (Phases 1–4)**:
  - **Android Zero-Leak Privacy Gate & Settings Toggle**: `autofill_privacy_mask` (default `true`) shows only `"Unlock AegisVault"` until biometric unlock; single match auto-fills, 2+ matches open `FLAG_SECURE` picker with `★ ` exact matches first.
  - **Browser Extension Zero-Leak Autofill & 6-Digit PIN**: Salted SHA-256 domain hash index (`storage.local`), Argon2id 6-digit session PIN (`storage.session` RAM-only, 5-strike wipe), anti-phishing `sender.url` + cross-origin iframe checks, email+password badge only on matching sites, isolated `chrome-extension://` PIN unlock popup, password peek, 30s clipboard auto-clear, and `5m`/`10m`/`every_fill` auto-lock controls.
- **Pre-Release Polish, Demo Vault, Bank Hub & Developer Notice Completed**:
  - **Offline Purity & Passwordless Demo Vault**: Removed Online Breach Check UI (`api.pwnedpasswords.com`) from `SecurityCenterScreen`; added RAM-only passwordless `Explore Demo Vault (No Password)` on `WelcomeScreen` (`AppVaultService.enterDemoVault()`); removed `Load 150 Demo Records` from user-created vault Settings.
  - **Visible Optional Fields, Dashboard `+ Add Item` & Bank Hub**: Promoted 2FA TOTP, Expiry/CVV, and IFSC to main forms of `AddEditPasswordModal`/`AddEditItemModal`; upgraded Dashboard `+ Add Login` to comprehensive `+ Add Item` (excluding `secure_note`); added Bank Account Hub quick-add sub-record buttons (`+ NetBanking`, `+ Card`, `+ UPI`, `+ ATM PIN`) and upgraded `BankingScreen`, `CardsScreen`, and `IdentityScreen` to two-pane Obsidian Master-Detail (`ObsidianItemInspector`).
  - **CSV Export, Platform Gating, Vault Rename & Notices/Updates**: Added UTF-8 BOM `.csv` export (`csvExport.ts` + `ExportCsvModal` with security warning & `StepUpAuthModal`), vault rename (`VaultSwitcher` + Settings), Step-Up Master Password gate on Clear/Delete Vault, Plain English + Technical KDF specs in `VaultUpgradeModal`, `getPlatformCapabilities()` gating (hiding shortcuts on Android & Android biometrics/autofill on Web/Desktop), removed `All Sections` & hid Sync UI (`SHOW_SYNC_UI = false`), added 3-step `OnboardingTourModal`, 6h `public/dev-notice.json` + 1h GitHub release checker (`githubNoticeService.ts` + `DeveloperNoticeModal` in notice & update modes), and `@krrish_1411` + GitHub Issues contact card in Settings.

## Known Security & Bug Debt (Audited Pass #1 & #2)
- **Critical Security**: None outstanding in Phases 0–2 (Android APK compilation pending GitHub Actions CI).
- **Bugs & UX Debt**: None outstanding (`FolderManagerModal.tsx` and `EmergencyAccessModal.tsx` migrated from native `window.confirm` to in-app `ConfirmDialog`; stale root `PROGRESS.md` removed).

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

## Next Tasks (v1.2.x → v1.3.0)
1. Complete Phase 3 modular refactor, true `React.lazy` route splitting, repo/AI hygiene, and 2-job GitHub Pages CI.
2. Commit locally and verify CI builds on next release tag when ready.
