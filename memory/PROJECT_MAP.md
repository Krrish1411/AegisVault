# AegisVault — Project Map

## Overview
**AegisVault** (`v0.1.0`, `krrish1411/AegisVault`) is a zero-knowledge, offline-first personal encrypted vault for passwords, 2FA/TOTP codes, banking/UPI details, payment cards, government IDs, secure notes, developer/crypto keys, and encrypted file attachments. It runs as a Web app (GitHub Pages / local browser) and as a native Android APK (`io.aegisvault.app` via Capacitor 8).

## Tech Stack
- **Frontend & State**: React 19, TypeScript 5.7, Vite 6, React Router v7, Zustand v5, Tailwind CSS v3, Lucide React, CVA
- **Cryptography & Validation**: `libsodium-wrappers-sumo` (Argon2id, XChaCha20-Poly1305 AEAD, `crypto_kdf_derive_from_key`, `sodium.memzero`), `@scure/bip39` (24-word mnemonic), Web Crypto API (TOTP HMAC-SHA1/256/512 & SHA-1/SHA-256), Zod v3
- **Storage**: Dual-path `SqliteVaultRepository` — native Android SQLite (`aegisvault.db` v3 via Capacitor `AegisSqlite` plugin) with automatic fallback and migration from IndexedDB (`aegisvault_db` Dexie v2 on Web)
- **Android Native**: Capacitor 8 (`compileSdkVersion 36`, `targetSdkVersion 35`, `minSdkVersion 24`, Java 21), `AegisKeystoreCrypto` (AndroidKeyStore AES-256-GCM), `AegisBiometricPlugin` (`BIOMETRIC_STRONG`), `AegisAutofillService` + `AutofillAuthActivity`
- **Testing & CI**: Vitest v3 (51 suites / 219 tests), Testing Library, `fake-indexeddb`, Playwright (E2E), ESLint 9, GitHub Actions (`.github/workflows/deploy.yml`, `.github/workflows/android-build.yml`)

## Folder & Route Map
- **`src/app/`**: App root (`App.tsx`), router (`router.tsx`), and auth gates (`routes/ProtectedRoute.tsx` -> `ProtectedRoute` & `RootRedirect`).
  - Public routes: `/` (smart redirect), `/welcome`, `/unlock`.
  - Protected routes (wrapped in `AppShell`): `/dashboard`, `/passwords`, `/generator`, `/banking`, `/cards`, `/identity`, `/documents`, `/notes`, `/wallets`, `/security-center`, `/settings`.
- **`src/application/services/`**: `AppVaultService.ts` (singleton orchestrator), `VaultService.ts` (interface), `SessionService.ts`, `SecurityAnalysisService.ts`.
- **`src/domain/`**: Pure business logic across 14 modules:
  - `vault/types.ts` (29 item types & domain model)
  - `totp/` (RFC 6238 TOTP & `otpauth://` parser)
  - `generator/` (CSPRNG passwords/passphrases/PINs, entropy meter, `wordlist.ts`, `burnerPersonaGenerator.ts`)
  - `cards/` (Luhn validation, card brand detection, Aadhaar/PAN masking)
  - `security-center/` (`securityAnalyzer.ts` across 11 secret-bearing item types, `commonPasswords.ts`)
  - `breach/` (k-Anonymity HIBP API checker)
  - `attachments/` (50 MB size check, SHA-256, chunked Base64, domain-separated encryption)
  - `emergency/` (`emergencyAccessEngine.ts` grants/wait periods, `emergencyKit.ts` printable HTML)
  - `sharing/` (ephemeral passphrase-wrapped `.json` item/folder packages)
  - `migration/` (`externalImporters.ts` RFC 4180 CSV/JSON for 13 formats, `migrationEngine.ts` version registry)
  - `organization/` (`searchIndex.ts` in-memory tokenizer, `folderTree.ts` hierarchy & cycle checks)
  - `shortcuts/` (`shortcutEngine.ts` customizable keybindings)
  - `wallets/` (seed validation, key masking, cold-storage printable card)
  - `demo/` (`demoSeeder.ts`, `demoVaultData.ts`)
- **`src/features/`**: Screen & modal UI organized by domain (`onboarding`, `unlock`, `dashboard`, `passwords`, `banking`, `cards`, `identity`, `documents`, `notes`, `wallets`, `generator`, `security-center`, `settings`, `items`, `autofill`, `backup`, `emergency`, `recovery`, `sharing`, `migration`, `shortcuts`, `pwa`).
- **`src/security/`**:
  - `crypto/`: `SodiumCryptoProvider.ts`, `vaultCrypto.ts`, `domain-separation.ts` (`DOMAIN_CONTEXTS`), `deviceAuth.ts` (Quick PIN v2), `biometricAuth.ts`, `bip39.ts`, `passwordPolicy.ts`.
  - `export/`: `vaultExport.ts` (`.aegisvault` standalone encrypted backup with bundled attachments).
  - `serialization/`: `vaultSerializer.ts` (Zod contracts + `BoundedArgon2KdfSchema`).
- **`src/storage/`**: `ports/VaultRepository.ts`, `sqlite/SqliteVaultRepository.ts`, `indexeddb/DexieVaultRepository.ts`.
- **`src/state/`**: `sessionStore.ts` (status, auto-lock, visibility lock, clipboard timeout) and `uiStore.ts` (theme, 6 palettes, `simple`/`advanced` mode, active vault space, toast queue, revision counter).
- **`src/platform/`**: Abstract ports (`ports/`) and browser adapters (`web/`: `WebClipboardPort`, `WebVisibilityPort`, `WebFilePort`, `SystemClockPort`, `WebSecureRandomPort`; `pwa/pwaService.ts`).
- **`src/lib/`**: `security/sanitize.ts`, `network/networkGuard.ts`, `native/biometrics.ts`, `errors/VaultError.ts`, `logger/logger.ts`, `ui/` (`useFocusTrap.ts`, `scrollLock.ts`), `utils.ts`.
- **`src/ui/`**: `layout/` (`AppShell.tsx`, `MobileBottomNav.tsx`), `navigation/` (`CommandPalette.tsx`, `VaultSwitcher.tsx`, `ModeToggle.tsx`, `ThemeSelector.tsx`), and accessible `primitives/` (`Button`, `Input`, `SecretInput`, `Dialog`, `Sheet`, `Card`, `Badge`, `CustomSelect`, `ListRow`, `EmptyState`, `StatusIndicator`, `Toast`, `RouteErrorBoundary`, `BuyMeACoffeeButton`).
- **`src/workers/`**: Web Worker stubs (`crypto.worker.ts`, `securityScan.worker.ts`).
- **`android/app/src/main/`**: `AndroidManifest.xml`, `MainActivity.java`, `security/AegisKeystoreCrypto.java`, `biometric/AegisBiometricPlugin.java`, `storage/AegisSqliteHelper.java`, `storage/AegisSqlitePlugin.java`, `autofill/AegisAutofillService.java`, `autofill/AutofillAuthActivity.java`, plus XML backup/autofill rules and launcher/shield drawables.
- **Top-Level Docs & CI**: `.github/workflows/` (`deploy.yml`, `android-build.yml`), `docs/ANDROID_AUTOFILL_AND_BUILD_GUIDE.md`, `PROGRESS.md`, `PROJECT_BIO.md`, `PENDING_FEATURES.md`, `e2e/app.spec.ts`.

## Storage & Database Schema
- **Android SQLite (`aegisvault.db`, v3)**:
  - `vault_metadata`: primary encrypted vault JSON container (`id = 'primary_vault'`).
  - `encrypted_attachments`: encrypted binary blobs (`id`, `nonce`, `ciphertext`, `size_bytes`, `checksum_sha256`, `updated_at`).
  - `autofill_index`: login metadata (`domain`, `package_id`, `title`, `username`) + `encrypted_secret` (AES-256-GCM via `AndroidKeyStore`).
  - `captured_credentials`: website/app logins captured by Autofill `SaveInfo` with Keystore-encrypted passwords awaiting in-app review.
- **Web IndexedDB (`aegisvault_db`, Dexie v2)**: `vault` and `attachments` tables mirroring encrypted container + attachment records.
- **Browser `localStorage` (Non-Secret / Wrapped Only)**: `aegis_theme`, `aegis_palette`, `aegis_shortcuts_v1`, `aegisvault_quick_pin_v1` (v2 Argon2id + XChaCha20-Poly1305 wrapped key), `aegisvault_biometric_enabled_v2` (boolean flag only; key material stays in `AndroidKeyStore`).

## How Key Modules Connect
1. **UI -> Service -> Crypto/Storage**: Feature screens and modals call `appVaultService` (`AppVaultService.ts`), which coordinates `vaultCrypto.ts` / `SodiumCryptoProvider.ts`, rebuilds `inMemorySearchIndex`, persists encrypted containers/attachments via `sqliteVaultRepository`, and updates `useSessionStore` + `useUiStore`.
2. **Dual Storage & Migration**: `SqliteVaultRepository` writes to native Android SQLite when `Capacitor` + `AegisSqlite` are present, and falls back to `DexieVaultRepository` on Web; on native startup it auto-migrates any legacy Dexie vault into SQLite.
3. **Android Autofill & Credential Capture**: On unlock or item save, `AppVaultService` syncs non-archived logins (`login`, `bank_login`, `application`, `email`) into `autofill_index`. `AegisAutofillService` matches strictly by package ID or exact/registrable parent domain and returns datasets locked behind `AutofillAuthActivity` (biometric/device prompt before decryption), plus an inline 20-char generator dataset. Submitting new credentials triggers `SaveInfo` -> encrypted `captured_credentials` -> `CapturedCredentialsBanner.tsx` inside `AppShell`.
4. **Security & Auto-Lock Lifecycle**: `App.tsx` installs `networkGuard` (intercepting `fetch`, `XHR`, `sendBeacon`), listens for user activity, locks on inactivity or `WebVisibilityPort` hide events, and receives `aegis_system_lock` from `MainActivity.onStop()` on Android. Locking zeroes the in-memory vault key via `cryptoProvider.memzero()` and clears `inMemorySearchIndex`.
