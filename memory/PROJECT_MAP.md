# AegisVault — Project Map

## Overview
**AegisVault** (`v1.0.0`, `krrish1411/AegisVault`) is a zero-knowledge, offline-first personal encrypted vault for passwords, 2FA/TOTP codes, banking/UPI details, payment cards, government IDs, secure notes, developer/crypto keys, and encrypted file attachments. It runs as a Web/PWA app (GitHub Pages), a native Android APK (`io.aegisvault.app` via Capacitor 8), a cross-browser MV3 extension (`extension/`), and a Tauri v2 desktop app (`src-tauri/`).

## Tech Stack
- **Web / PWA**: React 19, TypeScript 5.7, Vite 6 (`manualChunks` + `React.lazy`), React Router v7, Zustand v5, Tailwind CSS v3, Self-Hosted WOFF2 (`@fontsource-variable/plus-jakarta-sans`, `@fontsource-variable/jetbrains-mono`), `public/sw.js` offline PWA shell, Lucide React, CVA, Zod v3.
- **Crypto**: `libsodium-wrappers-sumo` (`^0.8.4`, Argon2id + XChaCha20-Poly1305 AEAD + BLAKE2b + `crypto_kdf_derive_from_key` + `sodium.memzero`), `@scure/bip39` (`^2.4.0`), Web Crypto API (TOTP HMAC-SHA1/256/512 & SHA-1/SHA-256).
- **Storage**: Dual-path `SqliteVaultRepository` — native Android SQLite (`aegisvault.db` v3 via `AegisSqlitePlugin`) with automatic fallback/migration from IndexedDB via Dexie v4 (`aegisvault_db` v2).
- **Mobile**: Capacitor 8 (`^8.5.2`, Android `compileSdk 36`, `targetSdk 35`, `minSdk 24`, Java 21), `AegisKeystoreCrypto` (AndroidKeyStore AES-256-GCM), `AegisBiometricPlugin` (`BIOMETRIC_STRONG`), `AegisAutofillService` + `AutofillAuthActivity`, built in GitHub Actions only.
- **Testing & CI**: Vitest v3 (56 suites), Testing Library, `fake-indexeddb`, Playwright (E2E), ESLint 9, GitHub Actions (`.github/workflows/deploy.yml`, `.github/workflows/android-build.yml`, `.github/workflows/desktop-build.yml`).
- **Browser Extension (`extension/`)**: WXT MV3 React extension (`wxt.config.ts` aliasing `@/*` -> `../src/*`) reusing `src/security/crypto/`, `src/security/export/`, `src/domain/totp/`, and `src/domain/generator/` with RAM-only VEK (`background.ts`), strict `https:`/`localhost` `eTLD+1` matching (`domainMatch.ts`), Shadow DOM inline autofill (`content.ts`), and Obsidian dark popup (`entrypoints/popup/`).
- **Desktop App (`src-tauri/`)**: Tauri v2 wrapper (`Cargo.toml`, `tauri.conf.json`, `lib.rs` with `tauri-plugin-sql` SQLite, `keyring` OS Keyring commands, and Native Messaging manifest generator) + `src/storage/tauri/TauriSqliteRepository.ts`, built in GitHub Actions (`.github/workflows/desktop-build.yml`).
- **Zero-Knowledge BYO Sync (`src/domain/sync/`)**: `SyncProvider` adapters for WebDAV (`webdavSyncProvider.ts`), Google Drive AppData (`googleDriveSyncProvider.ts`), and LAN QR (`lanSyncHelper.ts`) with local-RAM merge (`syncEngine.ts`) and dynamic `networkGuard` allowlisting.

## Folder & Route Map
- **`src/app/`**: `App.tsx` (theme/guard/PWA bootstrap), `router.tsx` (14 routes), `routes/ProtectedRoute.tsx` (`ProtectedRoute` & `RootRedirect`).
  - Public routes: `/`, `/welcome`, `/unlock`.
  - Protected routes (wrapped in `AppShell`): `/dashboard`, `/passwords`, `/generator`, `/banking`, `/cards`, `/identity`, `/documents`, `/notes`, `/wallets`, `/security-center`, `/settings`.
- **`src/application/services/`**: `AppVaultService.ts` (singleton orchestrator: unlock, lock, CRUD, export/import, attachments, autofill sync), `VaultService.ts`, `SessionService.ts`, `SecurityAnalysisService.ts`.
- **`src/domain/`**: 14 pure logic modules: `vault/types.ts` (29 item types), `totp/` (RFC 6238 & `otpauth://`), `generator/` (CSPRNG passwords/passphrases/PINs, `wordlist.ts`, `burnerPersonaGenerator.ts`), `cards/` (Luhn, card brands, Aadhaar/PAN masking), `security-center/` (`securityAnalyzer.ts` across 11 credential types, `commonPasswords.ts`), `breach/` (HIBP k-Anonymity), `attachments/` (50 MB limit, SHA-256, chunked Base64), `emergency/` (`emergencyAccessEngine.ts`, `emergencyKit.ts`), `sharing/` (ephemeral passphrase packages), `migration/` (`externalImporters.ts` for 13 formats, `migrationEngine.ts`), `organization/` (`searchIndex.ts`, `folderTree.ts`), `shortcuts/` (`shortcutEngine.ts`), `wallets/`, `demo/`.
- **`src/features/`**: Screen & modal UI (`onboarding`, `unlock`, `dashboard`, `passwords`, `banking`, `cards`, `identity`, `documents`, `notes`, `wallets`, `generator`, `security-center`, `settings`, `items`, `autofill`, `backup`, `emergency`, `recovery`, `sharing`, `migration`, `shortcuts`, `pwa`).
- **`src/security/`**:
  - `crypto/`: `SodiumCryptoProvider.ts`, `vaultCrypto.ts` (envelope VEK/PDK + AAD), `domain-separation.ts` (`DOMAIN_CONTEXTS`), `aead.ts`, `deviceAuth.ts` (Quick PIN v2), `biometricAuth.ts`, `bip39.ts`, `passwordPolicy.ts`.
  - `export/vaultExport.ts` & `serialization/vaultSerializer.ts` (`.aegisvault` encrypted backup + `BoundedArgon2KdfSchema`).
- **`src/storage/`**: `ports/VaultRepository.ts`, `sqlite/SqliteVaultRepository.ts` (primary on Android), `tauri/TauriSqliteRepository.ts` (Tauri v2 desktop SQLite), `indexeddb/DexieVaultRepository.ts` (web fallback + migration).
- **`src/state/`**: Zustand micro-stores — `sessionStore.ts` (lock status, timers) and `uiStore.ts` (theme, 6 palettes, `simple`/`advanced` mode, active vault space, toast queue, revision counter).
- **`src/platform/`**: Abstract `ports/`, browser adapters (`web/`: `WebClipboardPort`, `WebVisibilityPort`, `WebFilePort`, `SystemClockPort`, `WebSecureRandomPort`), and `pwa/pwaService.ts`.
- **`src/lib/`**: `security/sanitize.ts`, `security/ids.ts` (`generateSecureId`), `network/networkGuard.ts`, `native/biometrics.ts`, `errors/VaultError.ts`, `logger/logger.ts`, `ui/` (`useFocusTrap.ts`, `scrollLock.ts`), `utils.ts`.
- **`src/ui/` & `src/styles/`**: `AppShell.tsx`, `MobileBottomNav.tsx`, `CommandPalette.tsx`, `VaultSwitcher.tsx`, `ModeToggle.tsx`, `ThemeSelector.tsx`, accessible `primitives/` (`RouteLoadingFallback.tsx`), `tokens.css` (6 palettes: `cyan`, `proton`, `indigo`, `pine`, `slate`, `amber`), `globals.css`.
- **`src/workers/`**: `crypto.worker.ts` (real Argon2id KDF), `securityScan.worker.ts` (real off-thread health scan).
- **`android/app/src/main/`**: `AndroidManifest.xml`, `MainActivity.java`, `security/AegisKeystoreCrypto.java`, `security/AegisClipboardPlugin.java`, `biometric/AegisBiometricPlugin.java`, `storage/AegisSqliteHelper.java`, `storage/AegisSqlitePlugin.java`, `storage/AegisFileSharePlugin.java`, `autofill/AegisAutofillService.java`, `autofill/AutofillAuthActivity.java`, XML rules, `res/values/styles.xml`, drawables.
- **Root Docs & CI**: `.github/workflows/` (`deploy.yml`, `android-build.yml`), `docs/ANDROID_AUTOFILL_AND_BUILD_GUIDE.md`, `PROGRESS.md`, `PROJECT_BIO.md`, `PENDING_FEATURES.md`, `e2e/app.spec.ts`.

## Storage & Database Schemas
- **Android SQLite (`aegisvault.db`, v3)**:
  - `vault_metadata`: encrypted vault JSON container (`id = 'primary_vault'`).
  - `encrypted_attachments`: encrypted blobs (`id`, `nonce`, `ciphertext`, `size_bytes`, `checksum_sha256`, `updated_at`).
  - `autofill_index`: login metadata (`domain`, `package_id`, `title`, `username`) + `encrypted_secret` (AES-256-GCM via `AndroidKeyStore`).
  - `captured_credentials`: Autofill `SaveInfo` captures with Keystore-encrypted passwords awaiting in-app review.
- **Web IndexedDB (`aegisvault_db`, Dexie v2)**: `vault` and `attachments` tables mirroring encrypted container + attachment records.
- **Browser `localStorage` (Non-Secret / Transitional)**: `aegis_theme`, `aegis_palette`, `aegis_shortcuts_v1`, `aegisvault_biometric_enabled_v2` (boolean flag only), and `aegisvault_quick_pin_v1` (Phase 1 target to harden/remove).

## How Key Modules Connect
1. **UI -> Service -> Crypto/Storage**: Feature screens and modals call `appVaultService`, which coordinates `vaultCrypto.ts` / `SodiumCryptoProvider.ts`, updates `inMemorySearchIndex`, persists via `sqliteVaultRepository`, and updates `useSessionStore` + `useUiStore`.
2. **Dual Storage & Migration**: `SqliteVaultRepository` uses Capacitor `AegisSqlite` on native Android and falls back to `DexieVaultRepository` on Web, auto-migrating legacy Dexie vaults into SQLite on native startup.
3. **Android Autofill & Credential Capture**: `AppVaultService` syncs active logins into `autofill_index`. `AegisAutofillService` queries package ID or exact/registrable parent domain, returns datasets gated behind `AutofillAuthActivity`, and offers an inline 20-char password generator dataset. `SaveInfo` writes captured logins to `captured_credentials` -> `CapturedCredentialsBanner.tsx` in `AppShell`.
4. **Security & Auto-Lock Lifecycle**: `App.tsx` installs `networkGuard` (`fetch`, `XHR`, `sendBeacon`), watches inactivity/visibility (`WebVisibilityPort`), and receives `aegis_system_lock` from `MainActivity.onStop()` on Android. Locking zeroes the vault key and clears `inMemorySearchIndex`.
