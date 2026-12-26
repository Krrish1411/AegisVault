# AegisVault — Changelog

*(Keep only the latest 10 entries. Newest entry at the top.)*

## [100/100 Polish Phase 3] — 2026-12-26
- **Modularized Core Files**: Split `AppVaultService.ts` (2,151 → 1,085 LOC) into 5 helpers under `src/application/services/vault/` and `ItemDetailSheet.tsx` (1,728 → 477 LOC) into 3 section components under `src/features/items/detail-sections/`.
- **Final Verification**: Passed line-count, zero-`"Chrome"`, zero-preload, `tsc`, `lint`, `npm test` (73/73 files, 323/323 tests), web build, and extension build.

## [100/100 Polish Phase 2] — 2026-12-26
- **Zero Post-Unlock Preloads (`OpenItemSheet.tsx`, `CapturedCredentialsBanner.tsx`, `RecoveryReminderBanner.tsx`, `WelcomeScreen.tsx`, `UnlockScreen.tsx`, `vite.config.ts`)**: Lazy-loaded heavy sheets/modals and removed over-broad `chunk-items`/`chunk-security-ops`/`chunk-settings` manual buckets that were hoisting shared UI primitives.
- **Verification**: `dist/index.html` contains zero `chunk-items`/`chunk-security-ops`/`chunk-settings` preloads; `tsc` and `npm test` (73/73 files, 323/323 tests) pass.

## [100/100 Polish Phase 1] — 2026-12-26
- **PWA Manifest & Social Previews (`public/manifest.webmanifest`, `index.html`)**: Added standalone web app manifest with relative paths (`./`) and OpenGraph/Twitter meta tags without altering CSP.
- **Offline Notice & Welcome Copy (`githubNoticeService.ts`, `WelcomeScreen.tsx`)**: Updated `FALLBACK_DEVELOPER_NOTICE` to `notice-v1.3.0` and simplified `"Obsidian 2-Pane UI"` → `"Multiple Vaults & Split-Screen Notes"`.

## [Cleanup Phase 3] — 2026-12-26
- **Plain-English Copy Polish**: Updated user-facing copy in `ExportBackupModal.tsx`, `ExportCsvModal.tsx`, `RecoverySetupModal.tsx`, `CreateVaultModal.tsx`, and `UnlockScreen.tsx` to remove crypto jargon while preserving security warnings.
- **Final Verification**: Passed all copy/no-`"Chrome"` checks, `tsc`, `lint`, `npm test` (73/73 files, 323/323 tests), web build (`index` `59.03 kB`), and extension build (`1.59 MB`).

## [Cleanup Phase 2] — 2026-12-26
- **Modularized 3 God-Files**: Split `SettingsScreen.tsx` (2,245 → 664 LOC), `AddEditItemModal.tsx` (2,140 → 593 LOC), and `extension/entrypoints/background.ts` (1,752 → 1,093 LOC) into focused section/form/helper modules with zero behavior changes.
- **Verification**: `tsc`, `lint`, `npm test` (73/73 files, 323/323 tests), and `extension` build all passed.

## [Cleanup Phase 1] — 2026-12-26
- **True `React.lazy()` Route Splitting (`src/app/lazyVaultScreens.ts`, `VaultRouteCache.tsx`, `router.tsx`)**: Extracted shared lazy screen definitions and `VAULT_SCREEN_MAP` into `src/app/lazyVaultScreens.ts`, wrapped `VaultRouteCache` in `<React.Suspense>`, and deleted static barrel `src/app/vaultScreens.ts`.
- **Bundle Impact**: `dist/assets/index-*.js` dropped to `59.03 kB` (`16.26 kB` gzip) with separate lazy chunks emitted for vault screens.

## [1.3.0] — 2026-12-26
- **Simple Mode Sidebar & UX (`uiStore.ts`, `AppShell.tsx`, `SecurityCenterScreen.tsx`, `DashboardScreen.tsx`)**: Added `simpleNavMode` (`aegis_simple_nav`) with 5 everyday links upfront + collapsible `More Vault Tools (6)`, updated Security Center plain-English subtitle, and added dismissible 3-step offline device transfer guide (`aegisvault_sync_guide_dismissed`).
- **Version Parity**: Synced all 8 manifests (`package.json`, `extension/package.json`, `extension/wxt.config.ts`, `android/app/build.gradle`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`), both lockfiles, and `public/dev-notice.json` to `1.3.0` (Android `versionCode 29`).

## [Phase 3 Hygiene & CI] — 2026-12-26
- **Route Splitting (`src/app/router.tsx`)**: Converted all 11 vault screens to `React.lazy()` + `withSuspense()` with working `preloadRoute()` and `preloadAllVaultRoutes()`.
- **AI/Repo Hygiene**: Updated `FALLBACK_DEVELOPER_NOTICE` (`githubNoticeService.ts`) and `memory/STATE.md` from `v1.0.0` to `v1.2.0`, added `graphify-out/` to `.gitignore`, moved `aegisvault_ai_buildbook/` to `docs/archive/buildbook-v1/`, created `.aiignore`, and added the Single Source of Truth header to `AGENTS.md`.
- **GitHub Pages CI (`.github/workflows/deploy.yml`)**: Upgraded to the official 2-job `build` → `deploy` pattern.

## [Phase 2 Security] — 2026-12-26
- **Extension (`background.ts`, `content.ts`)**: Gated `GET_STATUS` in `extOnlyTypes`, added inline 2FA `CLIPBOARD_COPIED` 30s auto-clear, skipped shield on non-login email inputs, and added `CONSUME_PENDING_CAPTURE` (15s RAM-only TTL) for cross-navigation saves.
- **Android (`AegisClipboardPlugin.java`, `AegisAutofillService.java`)**: Added SHA-256 hash check before auto-clearing clipboard (keeping `EXTRA_IS_SENSITIVE`) and added Firefox Beta, Fennec, Mull, and Tor Browser to `TRUSTED_BROWSER_PACKAGES`.
- **Tauri (`src-tauri/src/lib.rs`)**: Added `write_private_file` (`0o600` on Unix) for backup writes and enforced `resolve_aegis_base_dir()` containment in `open_backup_folder`.

## [Phase 1 P0] — 2026-12-26
- **Theme Engine (`src/styles/tokens.css`)**: Added missing `--color-*-rgb` and `--surface-*-rgb` triplet variables across all 6 palettes (light/dark) and high-contrast blocks, plus `--accent-subtle` in `[data-theme='cyan'].dark`.
- **Extension Standalone TOTP & Metadata (`extension/entrypoints/background.ts`)**: Fixed `GET_TOTP` to fall back to `payload.secret` for `item.type === 'totp'` and replaced hardcoded `formatVersion`/`cryptoProfile` with `FORMAT_VERSION`/`CRYPTO_PROFILE`.
- **Offline Purity Cleanup**: Deleted orphaned `src/features/security-center/OnlineBreachCheckModal.tsx` (zero remaining imports; domain checker & tests preserved).

## [AGENTS.md] — 2026-12-26
- Added **Debugging, Lean Code & Verification Rules** section to `AGENTS.md` and linked `memory/FAILED_ATTEMPTS.md` + global master Gemini rules in `BEFORE ANY TASK`.
- Created `memory/FAILED_ATTEMPTS.md` to track failed debugging approaches.

## [1.2.0] — 2026-12-25
- **Obsidian Design System, Palettes & Motion Kit (`style.css`, `motion.tsx`)**: Added 1-to-1 `Luma Cyan` + `Proton Violet` palettes, `.ext-page-bg`/`.vault-panel`/`.hero-weave`/`.hero-sheen`, popup `392×600px`, `useSlidingPill`, `CopyChipButton`, `HoldToDeleteButton`, and `prefers-reduced-motion`.
- **Universal 29-Type Engine & Rich Viewers (`background.ts`, `types.ts`, `VisualPaymentCard.tsx`, `UniversalItemPane.tsx`, `UniversalItemForm.tsx`)**: Added `LIST_ITEMS`, `GET_FULL_ITEM`, `UPSERT_ITEM` (with `passwordHistory`), `GET_HEALTH_SUMMARY`, `SET_PALETTE`, interactive 3D card preview, and full Banking/UPI/Identity/Docs/Notes/Dev viewers & editors.
- **Dashboard, Health Center & Second-App Shell (`ExtensionDashboard.tsx`, `ExtensionHealthView.tsx`, `SettingsPanel.tsx`, `popup/App.tsx`, `content.ts`)**: Added Hero + KPI Dashboard, offline Security Health Center, Palette switcher, sliding-pill Popup & 3-column Full-Tab shell, and polished Shadow DOM dropdown animation.
- **Version Bump**: Synced all 6 manifests, both lockfiles, and `public/dev-notice.json` to `1.2.0` (Android `versionCode 28`).

## [1.1.0] — 2026-12-25
- **Obsidian Light/Dark/System Extension UI & 3-Column Full Tab (`style.css`, `popup/`, `vault/`, `extension/components/`)**: Scoped popup dimensions via `data-view="popup"` (`384×580px`) and unlocked full-viewport 3-column Master-Detail in `vault.html`; added modular `VaultItemRow`, `ItemDetailPane`, `GeneratorPanel`, `ImportWizard`, and `SettingsPanel`.
- **Multi-Manager Import, Create Vault & Full CRUD (`background.ts`, `ImportWizard.tsx`)**: Added `CREATE_NEW_VAULT`, `IMPORT_EXTERNAL_FILE` (reusing `externalImporters.ts` for Bitwarden/Proton/1Pass/CSV), `UPDATE_LOGIN`, `DELETE_LOGIN`, `TOGGLE_FAVORITE`, `GET_ITEM_DETAIL`, `LIST_OTHER_ITEMS` (Cards & Notes), `RECORD_USAGE`, and `SET_THEME`.
- **1-Click Fill, Save/Update Banner, Inline Generator & Shortcuts (`wxt.config.ts`, `content.ts`, `popup/App.tsx`)**: Added `Ctrl+Shift+L` (`autofill-current-site`), always-available shield icon with inline generator, Shadow DOM Save/Update Login capture banner on form submit, 2-step SPA clipboard helper, and 1-click popup `Fill`.
- **Version Bump**: Synced all 6 manifests, both lockfiles, and `public/dev-notice.json` to `1.1.0` (Android `versionCode 27`).

## [1.0.25] — 2026-12-25
- **Instant Last Backup Sync (`autoBackupQueue.ts`, `ExportBackupModal.tsx`, `DashboardScreen.tsx`)**: Fixed the swapped `aegisvault_last_auto_backup_at` key and added `aegisvault:backup-updated` + `visibilitychange` listeners so Dashboard updates instantaneously for both Auto and Manual backups.
- **Autofill `::idx` Normalization & Resume Refresh (`AegisSqliteHelper.java`, `SqliteVaultRepository.ts`, `PasswordsScreen.tsx`, `DashboardScreen.tsx`)**: Normalized `${item.id}::${idx}` SQLite IDs across native and JS lookups, refreshed usage on WebView resume, and synced Dashboard `Pinned & Recently Used` with autofill history.
- **Quick Tile Overlay & Update/Notice Hardening (`QuickFillTileActivity.java`, `AndroidManifest.xml`, `AegisQuickFillTileService.java`, `AutofillAuthActivity.java`, `githubNoticeService.ts`, `SettingsScreen.tsx`, `DeveloperNoticeModal.tsx`, `App.tsx`, `public/dev-notice.json`)**: Isolated Quick Settings Tile into a `singleInstance` empty-`taskAffinity` floating overlay (`finishAndRemoveTask()`), added `dev-notice.json` fallback to Update Checker with typed outcomes, and acknowledged each Developer Notice ID once on close.
- **Version Bump**: Synced all 6 manifests and both lockfiles to `1.0.25` (Android `versionCode 26`, `versionName "1.0.25"`).

## [1.0.24] — 2026-12-25
- **Android 60s Clipboard & 1-Tap Quick Tile (`AutofillAuthActivity.java`, `AegisBiometricPlugin.java`, `biometrics.ts`, `SettingsScreen.tsx`)**: Switched background clipboard auto-clear to an application-context direct clear on a 60s timer (canceling prior timers cleanly), added `requestAddQuickTile` (Android 13+ `StatusBarManager.requestAddTileService`), and added the `Add AegisVault Quick Tile` button in Settings.
- **Dashboard Auto-Backup Sync & Top Settings Strip (`autoBackupQueue.ts`, `DashboardScreen.tsx`, `SettingsScreen.tsx`, `public/dev-notice.json`)**: Synced `aegisvault_last_backup_at` on auto-backup, updated Dashboard to compare auto/manual timestamps with an `Auto`/`Manual` badge, added a top-level version/update/notice strip in Settings, and refreshed `public/dev-notice.json`.
- **Passwords Recently Autofilled Sort (`AegisSqliteHelper.java`, `AegisSqlitePlugin.java`, `SqliteVaultRepository.ts`, `searchIndex.ts`, `PasswordsScreen.tsx`)**: Added bulk `getAllAutofillHistory` SQLite query and `recently_autofilled` sort option with `Last 7 Days` / `Last 30 Days` / `Older / Never Autofilled` bucket headers.
- **Version Bump**: Synced all 6 manifests and both lockfiles to `1.0.24` (Android `versionCode 25`, `versionName "1.0.24"`).

## [1.0.23] — 2026-12-25
- **Mobile UI Overflow & Biometric Label (`AppShell.tsx`, `SettingsScreen.tsx`, `AegisBiometricPlugin.java`, `biometricAuth.ts`)**: Shortened biometric fallback to `"Use password"`, fixed mobile header Lock button overflow (`overflow-x-clip`, `min-w-0`, `shrink-0`), wrapped Settings Master Password button row, and added the Brave/Chromium Autofill tip.
- **Pro Android Autofill (`AegisAutofillService.java`, `AutofillAuthActivity.java`, `AegisQuickFillTileService.java`, `AndroidManifest.xml`)**: Added strict auth-only field detection (`isExcludedNonAuthMeta`, `hasRealClassifiedAuthField`), crisp short chips + pinned shield icon, locked-vault `SaveCallback.onSuccess(IntentSender)` unlock flow, Step-1-to-Step-2 30s sensitive clipboard helper, and Android Quick Settings Tile.
- **Version Bump**: Synced all 6 manifests and both lockfiles to `1.0.23` (Android `versionCode 24`, `versionName "1.0.23"`).

## [1.0.22] — 2026-12-25
- **Android 2-Step SPA Autofill (`AegisAutofillService.java`, `AutofillAuthActivity.java`)**: Collected and bound all candidate username/password `AutofillId`s (focused fields first), fixed the Step-2 SPA `focusedEditableId` fallback when hidden email nodes remain mounted, and wired `EXTRA_USERNAME_IDS`/`EXTRA_PASSWORD_IDS` end-to-end through biometric auth and dataset release.
- **Universal Keyboard & OEM Store Compatibility (`AegisAutofillService.java`)**: Added `addDatasetValue()` with API 28/30 guards and `MATCH_ALL_PATTERN` across all 4 dataset blocks, hardened `buildInlinePresentation()` against empty subtitles, and expanded `TRUSTED_APP_STORES` with Xiaomi, Oppo/Realme, Vivo, Huawei, and OnePlus stores.
- **Version Bump**: Synced all 6 manifests and both lockfiles to `1.0.22` (Android `versionCode 23`, `versionName "1.0.22"`).

## [1.0.21] — 2026-12-25 (Android javac Fix)
- **Android `javac` Fix (`AegisAutofillService.java`)**: Removed stray `result.isNewPasswordForm = true;` inside `traverseSaveNode` (`SaveParseResult` has no such field).
- **2-Step Save Hash Fix (`AegisSqliteHelper.java`)**: Added `COL_AUTO_CRED_HASH` to `queryAutofillForPackageOrDomain` projection so `hasMatchingCredentialHash` never throws `IllegalArgumentException`.

## [1.0.21] — 2026-12-25 (Cleanup)
- **In-App `ConfirmDialog` (`src/ui/primitives/ConfirmDialog.tsx`, `FolderManagerModal.tsx`, `EmergencyAccessModal.tsx`)**: Replaced remaining native `window.confirm` (`guardedConfirm`) calls with an accessible, focus-trapped, theme-consistent in-app `ConfirmDialog`.
- **Docs Cleanup (`PROGRESS.md`, `memory/STATE.md`)**: Deleted stale root `PROGRESS.md` and cleared the resolved UX debt item in `memory/STATE.md`.

## [1.0.21] — 2026-12-24
- **Android Build Fix (`AutofillAuthActivity.java`)**: Resolved Java `effectively final` compilation error in `BiometricPrompt.AuthenticationCallback` by binding `resolvedUsernameId` and `resolvedPasswordId` as `final` locals so signed Android release APK builds pass cleanly.
- **CI Lockfile & Fresh-Checkout Test Fixes (`package-lock.json`, `extension/package-lock.json`, `vitest.config.ts`, `test/setup.ts`)**: Synced both lockfiles for `zod ^4.6.7` and `react-router-dom ^7.18.8` (fixing `npm ci` failures), added string `esbuild.tsconfigRaw` in `vitest.config.ts` so `extension/lib/fieldMatch.test.ts` runs on fresh checkouts without `.wxt/tsconfig.json`, and polyfilled `crypto.subtle` from `node:crypto` in `test/setup.ts` (73/73 test suites, 323/323 tests passing).
- **Release Workflow APK Verification (`.github/workflows/release.yml`)**: Kept mandatory `apksigner` signature verification on every Android release APK while enforcing certificate pinning when `ANDROID_CERT_SHA256` repository variable is configured and emitting a clear fingerprint warning when unset.
- **Version Bump**: Synced all 6 manifests to `1.0.21` (Android `versionCode 22`, `versionName "1.0.21"`).

## [1.0.20] — 2026-12-24
- **Import, vault key & recovery**: CSV round trips no longer change passwords, imports skip copies and keep notes, custom fields and every site; master passwords need 60 bits; people who skip the recovery words are reminded; changing the password can also replace the vault key.
- **Extension**: Add logins, refresh from a new backup, stay unlocked when Chrome restarts the worker, page through long lists, and clear the clipboard after the popup closes.
- **App, Android & releases**: 30-day bin, search opens the item, a fairer Security Center score, plainer wording, checksum-checked Linux updates, Keystore-keyed login hashes, stricter browser trust, read-only build jobs and a pinned signing certificate.

## [1.0.19] — 2026-12-24
- **Extension Popup Copy/Peek Fix (`extension/entrypoints/background.ts`)**: Allowed trusted extension popup `GET_CREDENTIALS` requests without an `origin` field so Copy Username, Copy Password, and Peek work again, while keeping strict `sender.url` + origin checks for content scripts; only trigger `every_fill` auto-lock on webpage fills.
- **Extension Auto-Lock Mode Alignment (`extension/entrypoints/background.ts`)**: Added `normalizeLockMode()` supporting both `'5m'`/`'10m'` and legacy `'5min'`/`'10min'`, default `'5m'`, and synced `browser.idle.setDetectionInterval()` on `SET_PREFS`.
- **Version Bump**: Synced all 6 manifests to `1.0.19` (Android `versionCode 20`, `versionName "1.0.19"`).

## [1.0.18] — 2026-12-24
- **Android Gboard Inline Chips & Duplicate Save Suppression (`autofill_service_config.xml`, `AegisSqliteHelper.java`, `AegisSqlitePlugin.java`, `AegisAutofillService.java`, `AutofillAuthActivity.java`)**: Enabled `android:supportsInlineSuggestions="true"`, removed early subtree pruning in `traverseNode`, bumped SQLite to v5 with per-install random-peppered SHA-256 `credential_hash`, suppressed redundant OS `"Save to AegisVault?"` prompts when matching logins exist, and added `EXTRA_USERNAME_IDS`/`EXTRA_PASSWORD_IDS`.
- **Browser Extension Security Hardening (`background.ts`, `content.ts`)**: Upgraded `PIN_KDF_PARAMS.memoryCost` to `67108864` (64 MB), enforced `isExtensionPageSender` + `sender.url` origin checks (blocking cross-origin iframes), wired `SET_PREFS` (`5min`/`10min`/`every_fill`), switched domain hashing to `getRegistrableDomain` for `.co.in`/`.co.uk`, and fixed scroll repositioning, pre-focused inputs, `type="tel"`, and search-box exclusion.
- **Web Core Security, CSV Round-Trip & UX (`AppVaultService.ts`, `WebClipboardPort.ts`, `externalImporters.ts`, `ImportExternalModal.tsx`, `PasswordsScreen.tsx`, `SecurityCenterScreen.tsx`, `WelcomeScreen.tsx`, `AppShell.tsx`)**: Made `lockVault()` instantaneous, added clipboard clear retry on focus, requested `navigator.storage.persist()`, unescaped OWASP formula apostrophes + 0-row CSV guard, updated safety labels to truthful copy, added `aria-label="Lock Vault"` + `aria-hidden` on closed mobile drawer, and bumped all 6 manifests to `1.0.18` (`versionCode 19`).

## [1.0.17] — 2026-12-24
- **Native Recovery Kit Saver & `shareBackupFile` Fix (`AegisFileSharePlugin.java`, `nativeFileSaver.ts`, `RecoverySetupModal.tsx`)**: Added `shareBackupFile` alias and `saveToDownloads` (`MediaStore` on Android 10+ → `Downloads/AegisVault/`) so downloading the 24-word recovery sheet works reliably on Android.
- **Immediate Biometrics, Auto-Resume Prompt & Lock Guard (`CreateVaultModal.tsx`, `UnlockScreen.tsx`, `systemDialogGuard.ts`)**: Verified biometrics immediately during Create Vault, auto-prompted Fingerprint on app switch back (with cancel guard), and replaced the 120s ref-counter lock guard with a bounded `30s`/`45s` single-session guard listening to `visibilitychange`.
- **Android Autofill Overhaul & Activity History (`AegisAutofillService.java`, `autofill_service_config.xml`, `AutofillAuthActivity.java`, `AegisSqliteHelper.java`, `AegisSqlitePlugin.java`, `SqliteVaultRepository.ts`, `PasswordDetailSheet.tsx`)**: Added Gboard shield icon + `FLAG_IMMUTABLE` attribution intent + `MATCH_ALL_PATTERN` anti-flicker, 2-step login & `FLAG_MANUAL_REQUEST` password detection, 7 more browsers, custom dark-slate picker UI, SQLite v4 `last_autofilled_at`/`prev_autofilled_at` tracking, and **Recent Autofill Activity** in `PasswordDetailSheet`.

## [1.0.16] — 2026-12-24
- **Welcome Grid Overflow & Portal-Scroll Detail Sheets (`WelcomeScreen.tsx`, `Sheet.tsx`, `PasswordDetailSheet.tsx`, `ItemDetailSheet.tsx`)**: Fixed `grid-cols-1 lg:grid-cols-12` (eliminating 352px mobile gap overflow), unwrapped preview status text, wrapped `Sheet` in `createPortal(..., document.body)` with `h-[100dvh]` + `touch-pan-y` scrolling, and added `flex-wrap` to detail sheet action bars.
- **Sidebar Edge Padding & Security Center Badge (`AppShell.tsx`, `SecurityCenterScreen.tsx`)**: Added `px-1.5 pb-4` to `SidebarNav` and stacked/wrapped the Security Center hero score card so `CRITICAL` never overflows 360px.
- **Protected Vault Reset & Version Bump (`UnlockScreen.tsx`, 6 manifests)**: Gated `"Delete / Reset Vault"` behind a collapsible disclosure + Master Password / Biometric verification (with a 3s `HoldToConfirmButton` emergency wipe fallback for forgotten/corrupted vaults), and synced all 6 manifests to `1.0.16` (`versionCode 17`).

## [1.0.15] — 2026-12-24
- **Welcome Screen & Native Android Polish (`VaultMotion.tsx`, `WelcomeScreen.tsx`)**: Added `min-w-0` on hero grid tracks & `RevealBlock`, wrapped preview rows to eliminate 360px right-edge clipping, fixed `sticky top-0`, improved Light-mode badge contrast, hid the desktop Download Hub on native Android, and updated branding to `"Chromium-based browsers"`.
- **Inline Fingerprint Opt-In & Auto-Lock Race Fix (`CreateVaultModal.tsx`, `RecoverySetupModal.tsx`, `App.tsx`, `biometricAuth.ts`, `SettingsScreen.tsx`)**: Added inline Fingerprint `SquashSwitch` in Create Vault, synced `isRecoverySetupOpen` in `RecoverySetupModal`, and wrapped biometric/autofill prompts in `beginSystemDialog()` / `endSystemDialog()`.
- **Mobile Shell Overhaul & Android Back Button (`AppShell.tsx`, `MobileBottomNav.tsx`, `Toast.tsx`, `Sheet.tsx`, 5 list screens, `MainActivity.java`, `App.tsx`)**: Full-height solid mobile drawer, 5-column equal bottom nav, safe-area `Toast`/`Sheet`, zero mobile double scrollbars, Settings/Import 360px polish, `OnBackPressedCallback` back handler, and version bump to `1.0.15` (`versionCode 16`).

## [1.0.14] — 2026-12-24
- **Notch Safe-Area & 360px Mobile Overflow Fixes (`globals.css`, `WelcomeScreen.tsx`, `AppShell.tsx`, `UnlockScreen.tsx`, `Dialog.tsx`, `CreateVaultModal.tsx`)**: Applied unified `--safe-top`/`--safe-bottom` (`env()` + Capacitor 8 `--safe-area-inset-*`), added `overflow-x-hidden` viewport clamping, responsive mobile header CTA, and wrap-safe dialog/criteria rows to eliminate clipping on 360px phones.
- **Android Biometric Onboarding Step (`CreateVaultModal.tsx`)**: Added an optional Fingerprint / Face (`BIOMETRIC_STRONG`) setup dialog after `RecoverySetupModal` on native platforms that awaits `appVaultService.setupBiometricUnlock()` before navigating to `/dashboard`.
- **Version Bump**: Synced all 6 manifests to `1.0.14` (Android `versionCode 15`, `versionName "1.0.14"`).

## [1.0.13] — 2026-12-24
- **Zero-Leak Android Autofill Privacy Gate (`AegisBiometricPlugin.java`, `AegisAutofillService.java`, `AutofillAuthActivity.java`)**: Added `autofill_privacy_mask` (default `true`) so keyboards only see `"Unlock AegisVault"` before biometric verification, auto-filling directly on 1 match or prioritizing `★ ` exact matches at the top of the `FLAG_SECURE` picker.
- **Android Privacy Mode Toggle (`biometrics.ts`, `SettingsScreen.tsx`)**: Added `"Hide Account & Email Until Unlocked"` `<SquashSwitch>` toggle inside Settings → System-Wide Android Autofill.
- **Extension Salted Domain Hash, 6-Digit PIN & Isolated Autofill Popup (`background.ts`, `content.ts`, `popup/App.tsx`, `wxt.config.ts`)**: Added salted SHA-256 domain hash index, Argon2id RAM-only 6-digit session PIN with 5-strike wipe + progressive delays, anti-phishing `sender.url` / iframe checks, email+password badge injection only on matching sites, isolated PIN unlock popup with password peek & 30s clipboard auto-clear, and auto-lock mode selector (`5m` / `10m` / `every_fill`).

## [1.0.12] — 2026-12-24
- **Zero-Key Corruption Fix (`vaultCrypto.ts`, `AppVaultService.ts`)**: Added `VaultLockedError` zero-key guard in `reencryptVaultPayload()`, serialized writes with `enqueuePersist` + lock barrier (`isLocking`) + temporary `keyCopy` zeroed in `finally`, and removed duplicate `syncNativeAutofillIndex()` in `saveItem()`.
- **Instant 1-Write Bulk Import & Unlock Reset (`saveItemsBulk`, `ImportExternalModal`, `ImportShareModal`, `NotesScreen`, `UnlockScreen`)**: Added atomic `saveItemsBulk()` so 200+ CSV/share imports execute in 1 SQLite write instead of 200+, and added 2-step **Delete / Reset Vault on This Device** dialog requiring `DELETE` on `UnlockScreen`.

## [1.0.11] — 2026-12-23
- **Android Autofill Overhaul (`AegisAutofillService.java`, `AutofillAuthActivity.java`, `AegisBiometricPlugin.java`)**: Prioritized focused username/password fields, fixed 2-step logins with `FLAG_DELAY_SAVE` + multi-context `onSaveRequest` (`HtmlInfo` + Toast), fixed `Choose from AegisVault` AppCompat picker (`320dp` list + immediate `unwrappedDataKey` unwrap), and added configurable generator length (`SharedPreferences`, `12/16/20/24/32`).
- **Settings, Captured Banner & Android File Picker (`biometrics.ts`, `SettingsScreen.tsx`, `CapturedCredentialsBanner.tsx`, `ImportExternalModal.tsx`, `DocumentsScreen.tsx`)**: Added Autofill Password Generator Length selector in Settings, instant `focus`/`visibilitychange` refresh on `CapturedCredentialsBanner`, Android `accept="*/*"` fix on `ImportExternalModal`, and touch-friendly `"Tap to Select"` copy on Android native.

## [fix/arch-pacman-sig] — 2026-12-23
- **Fixed Arch/CachyOS `pacman -U` `.sig` 404 (`.github/workflows/release.yml`, `githubNoticeService.ts`)**: Switched Arch/CachyOS, Fedora, and Debian 1-line install/update commands to download to `/tmp/aegisvault.*` first (`LocalFileSigLevel`) and append `; rm -f /tmp/aegisvault.*` for guaranteed cleanup even on cancel.
- **Updated Unit Tests (`githubNoticeService.test.ts`)**: Matched `buildLinuxUpdateCommand` expectations for `arch`, `fedora`, and `debian`.

## [1.0.10] — 2026-12-23
- **Fixed 404 In-App Updater URLs (`githubNoticeService.ts`)**: Separated `tag` (`v1.0.10`) from filename `ver` (`1.0.10`) so Linux 1-line commands and direct download buttons match GitHub Release asset filenames.
- **RGB CSS-Variable Opacity Tokens (`tokens.css`, `tailwind.config.ts`)**: Added `--color-*-rgb` triplets for `:root` and `.dark` and switched Tailwind theme colors to `rgb(var(--color-*-rgb) / <alpha-value>)`, fixing 160+ `/opacity` modifiers globally.
- **Latin-Only Offline Fonts & Split Chunks (`fonts.css`, `vite.config.ts`)**: Bundled only Latin `.woff2` variable fonts (~73 KB saved) and split `vault-screens` into `chunk-settings`, `chunk-items`, and `chunk-security-ops` to clear Rollup 600 KB chunk warnings.

## [1.0.9] — 2026-12-21
- **Android 12–16 Autofill & Browser Compatibility**: Added `<compatibility-package>` entries for Chrome/Brave/Edge/Firefox/Samsung/Opera/Vivaldi/Kiwi/DuckDuckGo, switched Autofill Auth `PendingIntent` to `FLAG_MUTABLE` on API 31+, parsed `ViewNode.getHtmlInfo()` & W3C hints while skipping `AUTOFILL_TYPE_NONE` labels, and fixed Gboard inline chip spec capping.
- **Biometric-Gated Vault Picker & Smart Native-App Matching**: Added `"Choose from AegisVault"` searchable picker dataset (`AutofillAuthActivity`), brand-token fallback matching + `getAutofillIndexCount()` / `queryAllAutofillMetadata()` in `AegisSqliteHelper`, and removed premature `captured_credentials` spam from `onFillRequest()`.
- **Biometric Leak, SQLite Null Guard & Live Sync**: Cleared `activePrompt`/`pendingBiometricCall` in all 3 `AegisBiometricPlugin` callbacks, exposed `syncedCount`, added null-safe `isNull(...)` guards in `AegisSqlitePlugin`, and wired live `syncNativeAutofillIndex()` inside `AppVaultService.persistDomain()`.

## [chore/graphify] — 2026-12-21
- **Graphify Local AST Code Graph**: Added `.graphifyignore`, ignored `graphify-out/cache/` & `graphify-out/graph.html` in `.gitignore`, and generated `graphify-out/GRAPH_REPORT.md` + `graphify-out/graph.json` (2,317 nodes, 6,280 edges, 123 communities; AST-only, zero LLM cost).
- **Graph-First Low-Token Rules (`AGENTS.md`)**: Configured Graph-First navigation (`graphify query` / `explain` / `path`) and updated the 8 GB RAM host rule to cover both Rust/Tauri and Gradle/Android builds.

## [1.0.8] — 2026-12-19
- **7-Day Rolling Encrypted Auto-Backup Rewrite (`autoBackupQueue.ts`)**: Staged the real encrypted `EncryptedVaultContainer` JSON on `createVault()`, `unlockVault()`, `unlockWithBiometric()`, `importVault()`, and `persistDomain()` (debounced 2.5s flush), wired Tauri `onCloseRequested` (2s safety timeout) + `visibilitychange`/`pagehide` flush in `App.tsx`, fixed Capacitor 8 `registerPlugin` invocation, added Android `MediaStore` `IS_PENDING` atomic writes, and added `"Backup Now"` + `"Last Auto-Backup"` status in Settings.
- **2FA Circular Countdown SVG Track Fix (`LiveTotpBadge.tsx`)**: Fixed black fallback track on WebKitGTK/Chromium by replacing invalid `text-border/60` and `bg-border/40` opacity modifiers with explicit `var(--color-line)` opacity styling.
- **`<SquashSwitch />` Primitive**: Added GPU-only squash-and-stretch toggle switch primitive and wired it into `SettingsScreen` (Auto-Backup, Tab Switch Lock, Background Update Checks) and `AccentPickerModal` (High-Contrast Readability Mode).
- **Android Capacitor 8 Fixes**: Removed duplicate `ViewCompat.setOnApplyWindowInsetsListener` in `MainActivity.java`, enabled `SystemBars.insetsHandling: 'css'` in `capacitor.config.ts`, and fixed greyed-out `.aegisvault`/`.aegis-emergency`/`.aegispkg` files in Android native file pickers (`accept="*/*"`).

## [1.0.7] — 2026-12-18
- **🐧 Native Arch Linux (`.pkg.tar.zst`) & Fedora/openSUSE (`.rpm`) Packages:** Added lightweight ~5–6 MB native Arch Linux (`pacman -U`) and `.rpm` packages to CI releases using native system `webkit2gtk-4.1`, Wayland, and `libsecret`; clearly marked `.AppImage` as `FALLBACK_ONLY`.
- **⚡ 0ms Keep-Alive Sidebar Navigation (`VaultRouteCache.tsx`):** Cached visited inside-vault screens inside `ProtectedRoute` to eliminate WebKitGTK DOM remount micro-freezes on sidebar clicks while preserving full RAM wipe on vault lock.
- **📂 Fixed Linux `Open Backup Folder` & Removed 0-Byte `.keep` Files:** Stripped AppImage library environment variables before spawning `xdg-open` in `src-tauri/src/lib.rs`, auto-cleaned legacy `.keep` files, and removed the `.keep` write hack in `SettingsScreen.tsx`.
- **🎨 Password Detail & Auto-Backup Polish:** Moved **Password Age & Expiration Policy** below the **2FA Hero Card** in `PasswordsScreen.tsx`, upgraded the Auto-Backup checkbox to an animated **Toggle Squash & Stretch Switch** with reactive retention pill state, and upgraded GitHub Release notes to the structured GrowLedger showcase format.

## [1.0.6] — 2026-12-18
- **Bitwarden/Proton-Grade 2FA Hero UI & Extension Live 2FA**: Upgraded `LiveTotpBadge` with `variant="hero"` (large `XXX XXX` `tabular-nums` code, SVG circular countdown ring, 1-click Copy with `<CrossfadeIcon />` + pulse, and collapsible Setup Key/URI in `PasswordsScreen`), plus live 6-digit 2FA countdown codes inside the Chromium/Firefox extension popup.
- **7-Day Daily Rolling Encrypted Auto-Backup (`autoBackupQueue.ts`)**: Added `AegisVault-AutoBackup-YYYY-MM-DD.aegisvault` daily in-place overwrite with 7-day rolling retention (`5–30` days configurable) to `Documents/AegisVault/Auto-Backups/` on Desktop and `Downloads/AegisVault/` (`MediaStore.Downloads`, zero storage permissions) on Android.
- **Welcome Card Reveals & Zero Typewriter Scroll Jitter**: Locked `TypewriterHeadline` exact multi-line height from frame 0 and wrapped individual Welcome bento/download cards in directional `AssembleBlock`s.
- **Platform-Pure Settings & Test Flake Fix**: Isolated Web IndexedDB cache-wipe warnings strictly to Web Browser (`caps.isWebBrowser`), and fixed false-positive BIP39 `"salt"` word collision in `AppVaultServicePhase3.test.ts`.

## [1.0.5] — 2026-12-17
- **OS-Dialog Auto-Lock Guard (`systemDialogGuard.ts`)**: Protected all file pickers (`<input type="file">`), Save-As/Export downloads, and `confirm()` dialogs across Linux, Windows, macOS, Android, and Web so opening an OS dialog never triggers background auto-lock.
- **0ms Instant Sidebar Navigation (`router.tsx`)**: Replaced `React.lazy` + `Suspense` on all 11 inside-vault screens with static synchronous imports from `vaultScreens.ts` for zero blank-screen delay.
- **Wired Performance & Welcome Motion (`PasswordsScreen`, `VaultMotion.tsx`, `WelcomeScreen`)**: Replaced remaining 1s `PasswordsScreen` TOTP timer with `<LiveTotpBadge />`, added `TypewriterHeadline`, directional `AssembleBlock`, and GPU `scaleX` `ScrollProgressBar`.
- **macOS Apple Silicon `.dmg` & Auto-Changelog Release (`release.yml`)**: Added `macos-latest` (`aarch64-apple-darwin`) `.dmg` build and automated `### What's New` release notes from `memory/CHANGELOG.md`.

## 2026-12-17 — v1.0.3 (Instant Native-App Vault Navigation & 2,000+ Entry Performance)
- Isolated `useLocation()` + `mainScrollRef` into `<AnimatedVaultContent />` and hoisted `NAV_GROUPS` in `AppShell.tsx` so sidebar clicks never re-render the persistent shell; added `preloadRoute()` / `preloadAllVaultRoutes()` and `withVaultSuspense` (`fallback={null}`) in `router.tsx` to eliminate the `"Preparing Vault…"` flash.
- Throttled `sessionStore.recordActivity()` (`5000ms`), removed redundant `mousedown` listener, cached `VaultSecurityReport` by `vaultRevision` + offloaded Dashboard health scan to `analyzeVaultHealthInWorker`, isolated 1s TOTP timers into `LiveTotpBadge.tsx`, added `useProgressiveList.ts` + `.vault-list-row`, optimized `searchIndex.ts` date sorting, and bumped version to `1.0.3`.

## 2026-12-17 — v1.0.2 (Linux Native-Hz GPU Smoothness, Sidebar Transitions & Smooth Scroll)
- Restored full Linux Wayland/X11 GPU compositing by removing `WEBKIT_DISABLE_DMABUF_RENDERER=1` in `src-tauri/src/main.rs` and removing `background-attachment: fixed` from `.page-bg` in `src/styles/globals.css`.
- Fixed `AppShell.tsx` missing `useLocation()` import (so sidebar route transitions now fire in Tauri & Android) + scroll-to-top on route change, added `smoothScrollToElement` (`requestAnimationFrame` native-Hz smooth scroll) for `WelcomeScreen`, moved `anim-backdrop` to `Dialog` backdrop (removing `anim-fade-up` popup glitch), removed redundant Linux `.tar.gz` from CI, and bumped version to `1.0.2`.
- Added `.github/workflows/cleanup-ci.yml` (prunes old CI runs keeping latest 10 and temporary artifacts >3d while keeping GitHub Releases untouched) and lowered intermediate artifact retention (`3d` in `release.yml`, `5d` in `android-build.yml`/`desktop-build.yml`).

## 2026-12-16 — v1.0.1 (Linux WebKitGTK 60fps, Light Theme, Android Safe-Area/Biometrics, Native Auto-Backup & Extension Upgrade)
- **Linux Desktop (WebKitGTK)**: Set `WEBKIT_DISABLE_DMABUF_RENDERER=1` in `src-tauri/src/main.rs`, added `html.tauri-linux` backdrop-filter bypass, smooth `anim-fade-up` route transitions in `AppShell`, `scrollToSection` anchor buttons on `WelcomeScreen`, and 1500ms-graced `window.blur` lock in `App.tsx`.
- **Light Theme, Demo & Storage**: Defaulted fresh installs to `'light'` theme (`uiStore.ts`, `index.html`), fixed AAA contrast on Demo Mode ribbon, added `<Shield />` `RouteLoadingFallback`, and displayed total vault + attachment storage in `DocumentsScreen`.
- **Android UX, Biometrics & Notifications**: Removed unconditional `onStop()` lock in `MainActivity.java`, defaulted `lockOnVisibilityHidden` to `false`, added 300ms visibility delay + 12s timeout on `UnlockScreen` biometric unlock, gated `DeveloperNoticeModal` on `!isRecoverySetupOpen`, and capped toasts to max 2 (`3000ms`).
- **Native File Save & Auto-Backup**: Added `save_vault_file`, `save_rolling_backup`, `open_backup_folder` (Tauri `lib.rs`) and `saveRollingBackup` (Android `AegisFileSharePlugin.java`), `nativeFileSaver.ts`, and Auto Encrypted Backup on Lock in `SettingsScreen` + `AppVaultService.lockVault()`.
- **Browser Extension & v1.0.1 Bump**: Added PNG shield icons (`extension/public/icon/`), `vault.html` Full-Tab view, and bumped version to `1.0.1` across all manifests.

## 2026-12-16 — v1.0.0-rc2 Pre-Tag Hotfixes (4 Surgical Fixes)
- Fixed `WebClipboardPort.hashText()` non-HTTPS / JSDOM crash by calling `sodium.crypto_generichash(32, text)` directly without `null` key argument.
- Hardened `csvExport.ts` against OWASP CWE-1236 formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`) and formatted `urls` arrays with ` ; ` delimiter.
- Added persistent Demo Mode RAM-only warning banner in `AppShell.tsx` with a `Create My Real Vault →` action; kept background GitHub Notice & Update Sync on by default (gated to unlocked non-demo mode, with Settings opt-out toggle, `force = true` on manual checks, and `0 Network Calls*` asterisk note on `WelcomeScreen`).
- Upgraded `WelcomeScreen.tsx` `#features` showcase with sharpened 6-card v1.0.0 bento copy, the 29-template 4-column capability strip, Linked Bank Hub highlight, and a `Try Live Demo Vault` CTA bar.
- Unified `v*` tag release CI into `.github/workflows/release.yml` (shared `preflight`, parallel signed Android APK, Tauri v2 Desktop, and WXT Chrome/Firefox Extension builds, plus `SHA256SUMS.txt` & atomic GitHub Release), fixed `desktop-build.yml` (`fromJson(needs.preflight.outputs.desktop_matrix)` replacing forbidden `if: matrix.enabled`), and set `android-build.yml`/`desktop-build.yml` to `workflow_dispatch`-only.
- Fixed Windows Tauri build (`src-tauri/icons/icon.ico` + `tauri.conf.json`), extension `wxt prepare` before `typecheck`, Linux universal `.tar.gz` archive packaging, `keytool` keystore verification + `release_build.log` diagnostics in `release.yml`, and `deploy.yml` `upload-pages-artifact@v4`.
- Added root `npm ci` to `build-extension` in `.github/workflows/release.yml` so `@aegis/*` shared imports resolve during CI typecheck.
- Fixed `ANDROID_KEY_ALIAS` secret name typo in `.github/workflows/release.yml` and removed Debug/unsigned APK builds so only the signed `AegisVault-${TAG}-Android.apk` is published.
- Fixed Desktop & Android blank screens (`vite.config.ts` `DEPLOY_TARGET=github-pages` + `build:tauri` `./` base, `router.tsx` `createHashRouter` on native runtimes), added Android 15/16 `WindowInsetsCompat` notch/gesture safe-area padding (`MainActivity.java`), hardened Capacitor/Autofill ProGuard rules (`proguard-rules.pro`), and standardized platform-tagged release filenames in `release.yml`/`desktop-build.yml`.

## 2026-12-16 — Passwordless Demo Vault, Bank Hub, CSV Export, Platform Gating & GitHub Notice/Update Sync
- Removed Online Breach Check (`api.pwnedpasswords.com`) from `SecurityCenterScreen`, added passwordless RAM-only `Explore Demo Vault (No Password)` on `WelcomeScreen`, removed `Load 150 Demo Records` from user Settings, and added 3-step `OnboardingTourModal`.
- Upgraded Dashboard `+ Add Login` to comprehensive `+ Add Item` (excluding `secure_note`), surfaced TOTP/CVV/Expiry/IFSC visibly in main add/edit forms, turned `bank_account` into a linked sub-record hub (`+ NetBanking`, `+ Card`, `+ UPI`, `+ ATM PIN`), and refactored `BankingScreen`, `CardsScreen`, and `IdentityScreen` to two-pane Obsidian Master-Detail (`ObsidianItemInspector`).
- Added UTF-8 BOM CSV export (`csvExport.ts` + `ExportCsvModal` + `StepUpAuthModal`), Vault Rename (`VaultSwitcher` + Settings), Step-Up Master Password gating on Clear/Destroy Vault, Plain English + Technical KDF specs in `VaultUpgradeModal`, `getPlatformCapabilities()` Android vs Desktop gating, `public/dev-notice.json` + `githubNoticeService.ts` (6h notice & 1h update popup via `DeveloperNoticeModal`), and `@krrish_1411` + GitHub Issues contact card in Settings.

## 2026-12-16 — Obsidian Popup Polish, Contrast Engine, Reordering & Platform Hub
- Built `contrastEngine.ts` (+ 5 tests) & `AccentPickerModal.tsx` with automatic WCAG `>= 4.5:1` luminance/contrast enforcement and High-Contrast Mode; organized `SettingsScreen.tsx` into 6 category tabs including all 6 presets (`cyan` restored) + custom accent trigger.
- Upgraded `Dialog`/`Sheet` Obsidian backdrops (`#04070D/80`), enlarged password requirement text (`13px–14px`), replaced fixed `3, 12, 21` recovery word challenge with Web Crypto CSPRNG `pickRandomRecoveryIndices` (`recoveryChallenge.ts`), replaced all native `<select>` tags with portal/ARIA/searchable `CustomSelect`, fixed non-sensitive input caret/backspace bugs (`caretInput.ts`, `AppShell.tsx`), and removed dead `importModalOpen` state.
- Bifurcated Required vs. Optional item forms across all 29 types (`itemFormConfig.ts`, `AddEditItemModal`, `AddEditPasswordModal`) with Bank Account linking + inline `+ Add Bank Account…`; polished `PasswordsScreen` & rebuilt `WalletsScreen` with `BrandMonogram` + encrypted `ReorderControls`; added single-issue isolation in `SecurityCenterScreen`, Back-to-Welcome on `UnlockScreen`, and `PlatformDownloadModal` (Android APK safety/SHA-256/manifest audit, Linux `.AppImage`/`.deb`/`.rpm`, Windows `.msi`/`.exe`, iOS/macOS PWA + Browser Enclave, Extension install guide).

## 2026-12-16 — v1.0.0 Hotfixes & 70/30 Obsidian UI + Extension Alignment
- Fixed 4 v1.0.0 bugs: `WebClipboardPort` `sodium.from_string`, legacy `timeCost: 2` BIP-39 recovery fallback, Android `bindAutofillAuthKey` + `syncNativeAutofillIndex`, and Tauri `keyring` OS features + `createDefaultVaultRepository()` + `desktop-build.yml` `build_windows` gate.
- Implemented the 70/30 Obsidian Security & Creator Craft UI overhaul across `tokens.css`/`globals.css` (`#090D16`, `.vault-panel`, zero dot-grid), `VaultMotion.tsx`, `BuyMeCoffeeButton.tsx`, `WelcomeScreen.tsx`, `AppShell.tsx`, `UnlockScreen.tsx`, `DashboardScreen.tsx`, and aligned `extension/` (`popup/style.css`, `popup/App.tsx`, `content.ts`).
- Verified `WebClipboardPort.test.ts` (1/1), `npm run typecheck` (0 errors), `npm run lint` (0 warnings), `npm test` (56/56 files, 228/228 tests), `npm run build` (`index` 228.63 kB), and `extension` Chrome/Firefox builds (`1.41 MB` each).

## 2026-12-16 — Phase 5 Track D: v1.0.0 Final Security Audit & Release Gate
- Verified zero `Math.random`, zero secret/key `localStorage` writes in `src/security/`, zero `zoom:` CSS, and zero `DemoPassword123` in `src/features/unlock/`.
- Bumped `package.json` to `1.0.0` and verified `typecheck` (0 errors), `lint` (0 warnings), `test` (56/56 files passing), `build` (`index` 226.92 kB, `dist/sw.js` 2.1 KB, 8 self-hosted `.woff2` fonts).
- Ready to tag `v1.0.0` for GitHub Actions Android APK & Tauri Desktop release builds.

## 2026-12-16 — Phase 5 Track C: Zero-Knowledge BYO Sync
- Created `src/domain/sync/` (`syncTypes.ts`, `webdavSyncProvider.ts`, `lanSyncHelper.ts`, `googleDriveSyncProvider.ts`, `syncEngine.ts` + `syncEngine.test.ts`) transmitting only encrypted `.aegisvault` JSON blobs + SHA-256 revisions with local-RAM merge.
- Updated `src/lib/network/networkGuard.ts` with `setSyncAllowedDomains()` / `clearSyncAllowedDomains()` so sync hosts are allowlisted only while BYO Sync runs.
- Added `"Zero-Knowledge Sync"` section to `src/features/settings/SettingsScreen.tsx` and verified `typecheck`, `lint`, `test` (56/56 files), and `build`.

## 2026-12-16 — Phase 5 Track B: Lightweight Desktop App (Tauri v2)
- Installed `@tauri-apps/cli`, `@tauri-apps/api`, and `@tauri-apps/plugin-sql`, and scaffolded `src-tauri/` (`Cargo.toml`, `tauri.conf.json`, `capabilities/default.json`, `src/lib.rs`) with `tauri-plugin-sql` SQLite migrations, `keyring` OS Keyring commands, and Native Messaging host manifest generator.
- Created `src/storage/tauri/TauriSqliteRepository.ts` (+ `TauriSqliteRepository.test.ts`) implementing `VaultRepository` over `tauri-plugin-sql`.
- Added `.github/workflows/desktop-build.yml` (triggered on `v*` tags / `workflow_dispatch`, gated on `preflight`, building Linux & Windows in CI) and verified `typecheck`, `lint`, `test` (55/55 files), and `build`.

## 2026-12-16 — Phase 5 Track A: Cross-Browser Autofill Extension (WXT MV3)
- Scaffolded `extension/` with WXT + React (`extension/wxt.config.ts`, `tsconfig.json`) aliasing `@/*` and `@aegis/*` directly to `../src/*` so zero crypto/TOTP/generator logic is duplicated.
- Implemented `extension/entrypoints/background.ts` & `extension/lib/domainMatch.ts` (RAM-only VEK with `alarms`/`idle` auto-lock + `memzero`, strict `https:`/`localhost` `eTLD+1` matching), Shadow DOM `extension/entrypoints/content.ts`, and Obsidian dark `extension/entrypoints/popup/`.
- Verified Chrome MV3 (`extension/.output/chrome-mv3/`) and Firefox (`extension/.output/firefox-mv2/`) production builds (`1.41 MB` total each).

## 2026-12-16 — Phase 4: Cognitive UI/UX Redesign (Stitch Design System + Semantic Tokens)
- Redesigned `UnlockScreen.tsx` (removed `zoom: 1.15`, `DemoPassword123!` autofill leak, and `<0.05s` copy; centered `420px` Obsidian card) and `WelcomeScreen.tsx` (Stitch minimal navbar, hero preview card, 3-step strip, 3 spotlights, single-line footer).
- Upgraded `DashboardScreen.tsx` (Zeigarnik 4-step SVG progress ring, 4 hairline KPI tiles, quick-copy grid with live `tabular-nums` TOTP) and `Toast.tsx` (live clipboard auto-clear countdown + `Clear now` calling `webClipboard.clear()`).
- Replaced `150+` placeholders in `AppShell.tsx` and `CommandPalette.tsx`, migrated hardcoded `pine-*` navigation/button/focus tokens across `src/ui/` to semantic `accent`/`emerald` tokens, and added `@media (prefers-reduced-motion: reduce)` in `globals.css`.

## 2026-12-16 — Phase 3: Bundle Splitting (<350 KB), Self-Hosted WOFF2 Fonts & Offline Service Worker
- Converted all 13 route screens in `src/app/router.tsx` to `React.lazy` with `RouteLoadingFallback` (`src/ui/primitives/RouteLoadingFallback.tsx`), and added `rollupOptions.output.manualChunks` in `vite.config.ts` (reducing `index` entry chunk from `1.72 MB` to `226.17 kB` / `67.49 kB` gzip).
- Installed and bundled self-hosted `@fontsource-variable/plus-jakarta-sans` and `@fontsource-variable/jetbrains-mono` in `src/main.tsx`, `src/styles/globals.css`, and `tailwind.config.ts` with zero external CDN requests.
- Created offline-first `public/sw.js` (`aegisvault-shell-v1`, `SKIP_WAITING`, same-origin `GET`-only caching) and updated `src/platform/pwa/pwaService.ts` to register `${import.meta.env.BASE_URL}sw.js`.

## 2026-12-16 — Phase 2: Android Hardware Keystore, Autofill v1.0 & Native Backup/Restore
- Added hardware-gated `AUTOFILL_AUTH_KEY_ALIAS` (`enc_v2:` wrapped `autofillDataKey` + `BiometricPrompt.CryptoObject`) in `AegisKeystoreCrypto.java` & `AutofillAuthActivity.java` with `KeyPermanentlyInvalidatedException` recovery.
- Updated `SqliteVaultRepository.ts` (`extractCleanHostnames`) to index all unique URLs per login, and upgraded `AegisAutofillService.java` with `TRUSTED_BROWSER_PACKAGES`, Android 11+ `InlinePresentation`, save-before-fill, transparent `AutofillAuthActivity` theme, and `AegisClipboardPlugin.java` (`EXTRA_IS_SENSITIVE`).
- Added `AegisFileSharePlugin.java` for native Android `.aegisvault` export, `restoreVaultFromBackup()` in `AppVaultService.ts`, and `freshDeviceMode` in `ImportBackupModal.tsx` wired to `WelcomeScreen.tsx` & `UnlockScreen.tsx`.

## 2026-12-16 — Phase 1: Deep Crypto, RAM Hygiene, Worker KDF & Session Hardening
- Fixed `SodiumCryptoProvider.ts` in-place `memzero` & temporary clone zeroing, upgraded Argon2id to `timeCost: 3`, enforced strict `v1`-only AAD fallback across vault/export/sharing/emergency, and raised sharing/emergency secret minimums to 12 chars.
- Implemented real `crypto.worker.ts` (`workerKdfClient.ts`) and `securityScan.worker.ts` (`workerScanClient.ts`) with automatic JSDOM fallback, and purged/disabled offline-brute-forceable `localStorage` Quick PIN (`deviceAuth.ts`, `QuickPinModal.tsx`, `UnlockScreen.tsx`).
- Added `blobUrlRegistry.ts`, `BroadcastChannel` multi-tab lock, `pagehide` lock, `StepUpAuthModal` (`verifyMasterPassword`) on backup export & emergency grants, hash-only `WebClipboardPort.ts`, and verified `typecheck`, `lint`, `test` (54/54 files, 220/220 tests), and `build`.

## 2026-12-16 — Phase 0: Repo Cleanup, Effect Fix & Cryptographic ID Hygiene
- Deleted dead `src/security/crypto/kdf.ts` (0 imports) and split `src/app/App.tsx` into mount-only `networkGuard`/PWA bootstrap (`[]` deps) and theme-sync `useEffect`.
- Created `src/lib/security/ids.ts` (`generateSecureId`) + `ids.test.ts`, replacing all 21 `Math.random()` ID generation sites across 10 files (`grep -rn "Math\.random" src/` = 0 matches).
- Removed deprecated `v1SigningEnabled true` from `android/app/build.gradle`, replaced stale DuckDuckGo release notes in `.github/workflows/android-build.yml`, and verified `typecheck`, `lint`, `test` (52/52 files, 221/221 tests), and `build`.

## 2026-12-16 — Security Audit Pass #2, v1.0 Release Masterplan & Memory Merge
- Merged `aegisvault-agents-memory.zip` into the repository's `AGENTS.md` and `memory/*.md` files, combining our deep-audited route/schema/feature inventory with Security Audit Pass #1 & #2 findings and the 6-phase v1.0 Release Roadmap.
- Verified key audit claims against live code (confirmed dead `kdf.ts`, `App.tsx` effect deps, `Math.random()` `vaultId`, `UnlockScreen` `zoom: 1.15`, and clarified that `ImportExternalModal` is unused in `AppShell.tsx` while still actively used in `SettingsScreen.tsx`).
- Updated `memory/DECISIONS.md` and `AGENTS.md` with v1.0 target architecture rules (Web Worker Argon2id `64 MB / t=3`, hardware `CryptoObject`, self-hosted WOFF2 fonts, WXT MV3 extension, Tauri v2 desktop, Zero-Knowledge BYO Sync, and token/execution discipline).

## 2026-12-14 — Deep Repository Audit & Memory Enrichment
- Audited every `src/` folder, all 14 routes, all 29 item types, 13 external importers, storage schemas (`aegisvault.db` v3 & Dexie v2), `localStorage` keys, and native Android plugins.
- Expanded `memory/PROJECT_MAP.md` and `memory/DO_NOT_BREAK.md` with complete module connections, database schemas, and invariants, and added the missing `public/sw.js` note to `memory/STATE.md`.
- Verified `AGENTS.md` enforces reading `memory/` first, planning before edits, and auto-syncing `memory/` after every code change.
