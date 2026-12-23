# Graph Report - Aegis Vault  (2026-12-23)

## Corpus Check
- 321 files · ~178,391 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 29 file(s) not represented in the graph (top: .xml 18, (none) 4, .properties 2)

## Summary
- 2332 nodes · 6333 edges · 123 communities (91 shown, 32 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 293 edges (avg confidence: 0.88)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `40853e63`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- SodiumCryptoProvider
- sanitize.ts
- SettingsScreen.tsx
- githubNoticeService.ts
- NetworkGuard
- AppShell.tsx
- Sheet.tsx
- extension/package.json
- cn
- NativeAegisClipboardPlugin
- with
- useUiStore
- emergencyAccessEngine.ts
- AegisBiometricPlugin.java
- AegisAutofillService.java
- cleanup-ci.yml
- compilerOptions
- vaultExport.ts
- package.json
- AegisKeystoreCrypto
- steps
- vault/types.ts
- vaultCrypto.ts
- secretGenerator.ts
- com.getcapacitor.PluginCall
- devDependencies
- RecoverySetupModal
- VaultError.ts
- background.ts
- WelcomeScreen.tsx
- DexieVaultRepository
- DashboardScreen.tsx
- contrastEngine.ts
- biometricAuth.ts
- securityAnalyzer.ts
- cardHelpers.ts
- AddEditItemModal.tsx
- Badge
- AegisSqliteHelper
- Folder & Route Map
- android.text.TextWatcher
- VaultService
- AegisVault — Project Bio-Data & Architectural Reference Manual
- 🏛️ Institutional Craft & High-Aesthetic Frontend Design System
- UI & Accessibility Guidelines
- with
- smoothScrollToElement
- lib.rs
- ref_react
- AegisClipboardPlugin.java
- AegisVault — Changelog
- AppVaultService
- RouteLoadingFallback
- DeveloperNoticePayload
- tauri.conf.json
- burnerPersonaGenerator.ts
- generateSecureId
- logger
- AppVaultService.ts
- scripts
- AegisVault — Pending & Future Features Roadmap
- WebClipboardPort
- SecureRandomPort
- AttachmentRepository
- AegisVault — Project Map
- ExampleInstrumentedTest.java
- jobs
- SessionService
- WebVisibilityPort.ts
- AegisSqlitePluginType
- app/App.tsx
- AegisVault: Android APK CI/CD & System Autofill Engineering Guide
- eslint.config.js
- with
- steps
- SodiumCryptoProvider.ts
- LazyTauriVaultRepository
- ClockPort
- compilerOptions
- steps
- build_type
- build_windows
- android-build.yml
- build-desktop
- src/main.tsx
- @vitejs/plugin-react
- VaultService.ts
- db.ts
- env
- nativeFileSaver.ts
- default.json
- env
- preflight
- publish-release
- fake-indexeddb
- autoBackupQueue.ts
- @capacitor/cli
- build-extension
- pickRandomRecoveryIndices
- 3. Native Android Service Configuration
- key-management.ts
- VaultFolder
- sw.js
- aegisvault
- @capacitor/core
- aead.ts
- ClipboardPort
- FolderManagerModal
- SystemClockPort
- csvExport.ts
- @playwright/test
- MigrationRegistry
- tailwindcss

## God Nodes (most connected - your core abstractions)
1. `AppVaultService` - 130 edges
2. `Button` - 100 edges
3. `useUiStore` - 92 edges
4. `Dialog()` - 80 edges
5. `cn()` - 67 edges
6. `vitest` - 66 edges
7. `SettingsScreen()` - 57 edges
8. `VaultItemEnvelope` - 52 edges
9. `Badge()` - 48 edges
10. `appVaultService` - 44 edges

## Surprising Connections (you probably didn't know these)
- `Graph-First Code Navigation (Graphify — Low-Token Discipline)` --references--> `AppVaultService`  [INFERRED]
  AGENTS.md → src/application/services/AppVaultService.ts
- `2026-12-16 — Phase 5 Track B: Lightweight Desktop App (Tauri v2)` --references--> `VaultRepository`  [INFERRED]
  memory/CHANGELOG.md → src/storage/ports/VaultRepository.ts
- `2026-12-16 — Phase 0: Repo Cleanup, Effect Fix & Cryptographic ID Hygiene` --references--> `generateSecureId()`  [INFERRED]
  memory/CHANGELOG.md → src/lib/security/ids.ts
- `[1.0.9] — 2026-12-21` --references--> `AutofillAuthActivity`  [INFERRED]
  memory/CHANGELOG.md → android/app/src/main/java/io/aegisvault/app/autofill/AutofillAuthActivity.java
- `2026-12-16 — Phase 2: Android Hardware Keystore, Autofill v1.0 & Native Backup/Restore` --references--> `AutofillAuthActivity`  [INFERRED]
  memory/CHANGELOG.md → android/app/src/main/java/io/aegisvault/app/autofill/AutofillAuthActivity.java

## Import Cycles
- 3-file cycle: `src/app/router.tsx -> src/app/routes/ProtectedRoute.tsx -> src/ui/layout/AppShell.tsx -> src/app/router.tsx`

## Communities (123 total, 32 thin omitted)

### Community 0 - "SodiumCryptoProvider"
Cohesion: 0.18
Nodes (24): upgradeVaultKdfParams(), buildSharingAad(), exportSharingPackage(), importSharingPackage(), handleUpgrade(), handleExport(), handleDecrypt(), CryptoOperationFailedError (+16 more)

### Community 1 - "sanitize.ts"
Cohesion: 0.07
Nodes (34): EmergencyKitConfig, generateEmergencyKitHtml(), generateEmergencyPrintableHtml(), maskPrivateKey(), normalizeSeedPhrase(), SeedWordCount, ValidatedSeedPhrase, validateWalletSeedPhrase() (+26 more)

### Community 2 - "SettingsScreen.tsx"
Cohesion: 0.07
Nodes (39): setAutoBackupMaxDays(), resetAllShortcuts(), AegisFileSharePluginType, ExportBackupModal(), ExportBackupModalProps, NativeAegisFileShare, ExportCsvModal(), ExportCsvModalProps (+31 more)

### Community 3 - "githubNoticeService.ts"
Cohesion: 0.14
Nodes (22): DISTRO_TABS, UpdateAvailableModal(), UpdateAvailableModalProps, buildDirectAssetUrl(), buildLinuxUpdateCommand(), CURRENT_APP_VERSION, DetectedHostPlatform, detectHostPlatform() (+14 more)

### Community 4 - "NetworkGuard"
Cohesion: 0.07
Nodes (23): 2026-12-16 — Phase 5 Track C: Zero-Knowledge BYO Sync, AegisVault — Key Architecture & Design Decisions, GoogleDriveSyncConfig, GoogleDriveSyncProvider, LanSyncProvider, LanSyncQrEnvelope, getSyncMetadata(), performZeroKnowledgeSync() (+15 more)

### Community 5 - "AppShell.tsx"
Cohesion: 0.06
Nodes (41): Folder & Route Map, react-router-dom, loadUnlock(), loadWelcome(), preloadRoute(), preloadVaultScreens(), routes, UnlockScreen (+33 more)

### Community 6 - "Sheet.tsx"
Cohesion: 0.36
Nodes (5): acquireScrollLock(), FOCUSABLE_SELECTOR, useFocusTrap(), Sheet(), SheetProps

### Community 7 - "extension/package.json"
Cohesion: 0.06
Nodes (38): dependencies, libsodium-wrappers-sumo@^0.8.4, lucide-react@^0.577.0, react@^19.0.0, react-dom@^19.0.0, @scure/bip39@^2.4.0, zod@^3.25.0, devDependencies (+30 more)

### Community 8 - "cn"
Cohesion: 0.12
Nodes (22): ImportBackupModal(), ImportBackupModalProps, CreateVaultModal(), RecoveryUnlockModal(), RecoveryUnlockModalProps, UnlockScreen(), cn(), Card (+14 more)

### Community 10 - "with"
Cohesion: 0.06
Nodes (38): name, needs, runs-on, steps, strategy, default, description, type (+30 more)

### Community 11 - "useUiStore"
Cohesion: 0.08
Nodes (23): AppMode, ThemeMode, ChangePasswordModal(), ChangePasswordModalProps, handleRecover(), PasswordRequirements, PasswordValidationResult, validateMasterPassword() (+15 more)

### Community 12 - "emergencyAccessEngine.ts"
Cohesion: 0.06
Nodes (45): base64ToUint8Array(), uint8ArrayToBase64(), buildEmergencyAad(), calculateWaitPeriodStatus(), createEmergencyGrantPackage(), EmergencyGrantPackage, EmergencyGrantPackageSchema, generateBeneficiaryCertificateHtml() (+37 more)

### Community 14 - "AegisAutofillService.java"
Cohesion: 0.08
Nodes (4): AegisAutofillService, FieldNode, ParseResult, SaveParseResult

### Community 15 - "cleanup-ci.yml"
Cohesion: 0.06
Nodes (33): default, description, type, name, runs-on, steps, concurrency, cancel-in-progress (+25 more)

### Community 16 - "compilerOptions"
Cohesion: 0.06
Nodes (33): compilerOptions, allowImportingTsExtensions, alwaysStrict, baseUrl, exactOptionalPropertyTypes, forceConsistentCasingInFileNames, isolatedModules, jsx (+25 more)

### Community 17 - "vaultExport.ts"
Cohesion: 0.20
Nodes (8): calculateSha256(), decryptAttachmentBlob(), encryptAttachmentBlob(), MAX_ATTACHMENT_SIZE_BYTES, RECOMMENDED_VAULT_TARGET_BYTES, StorageQuotaEstimate, validateAttachmentSize(), CryptoProvider

### Community 18 - "package.json"
Cohesion: 0.07
Nodes (40): dependencies, @capacitor/core@^8.5.2, class-variance-authority@^0.7.1, clsx@^2.1.1, dexie@^4.4.5, @fontsource-variable/jetbrains-mono@^5.3.1, @fontsource-variable/plus-jakarta-sans@^5.3.1, libsodium-wrappers-sumo@^0.8.4 (+32 more)

### Community 20 - "steps"
Cohesion: 0.06
Nodes (31): environment, runs-on, steps, concurrency, cancel-in-progress, group, DEPLOY_TARGET, GITHUB_ACTIONS (+23 more)

### Community 21 - "vault/types.ts"
Cohesion: 0.07
Nodes (31): AadhaarPayload, ApiKeyPayload, AtmPinPayload, AttachmentId, AuditEvent, BankAccountPayload, BankLoginPayload, BankProfilePayload (+23 more)

### Community 22 - "vaultCrypto.ts"
Cohesion: 0.18
Nodes (8): DecryptedVaultDomain, DEFAULT_VAULT_SETTINGS, generateRecoveryPhrase(), normalizeRecoveryPhrase(), splitRecoveryPhrase(), validateRecoveryPhrase(), deriveRecoveryKey(), mockDomain

### Community 23 - "secretGenerator.ts"
Cohesion: 0.14
Nodes (24): AMBIGUOUS_CHARS, calculatePasswordEntropy(), CharClass, ClassifiedChar, classifyPasswordChars(), evaluateEntropy(), filterAmbiguous(), GeneratedSecret (+16 more)

### Community 24 - "com.getcapacitor.PluginCall"
Cohesion: 0.17
Nodes (3): AegisBiometricPlugin, AegisSqlitePlugin, Tech Stack

### Community 25 - "devDependencies"
Cohesion: 0.08
Nodes (24): devDependencies, autoprefixer@^10.4.20, eslint@^9.20.0, jsdom@^26.0.0, postcss@^8.5.2, prettier@^3.5.1, @tauri-apps/cli@^2.13.1, @testing-library/react@^16.2.0 (+16 more)

### Community 27 - "VaultError.ts"
Cohesion: 0.15
Nodes (13): executeContainerMigration(), migrationRegistry, MigrationStep, validateMigrationPreflight(), AttachmentTooLargeError, BaseVaultError, MigrationFailedError, RecoveryVerificationFailedError (+5 more)

### Community 28 - "background.ts"
Cohesion: 0.07
Nodes (32): RFC-4226, RFC-4648, ExtensionLoginSummary, ExtensionMessage, handleMessage(), lockVault(), resetAutoLockAlarm(), findUsernameInput() (+24 more)

### Community 29 - "WelcomeScreen.tsx"
Cohesion: 0.16
Nodes (11): [1.0.5] — 2026-12-17, 2026-12-16 — v1.0.0-rc2 Pre-Tag Hotfixes (4 Surgical Fixes), WelcomeScreen(), AssembleBlock, AssembleDirection, HIDDEN_TRANSFORM, RevealBlock(), RevealBlockProps (+3 more)

### Community 30 - "DexieVaultRepository"
Cohesion: 0.06
Nodes (16): StorageQuotaExceededError, EncryptedVaultContainer, validateEncryptedContainer(), AegisDexieDatabase, DexieVaultRepository, dexieVaultRepository, VaultDbRecord, EncryptedAttachmentRecord (+8 more)

### Community 31 - "DashboardScreen.tsx"
Cohesion: 0.11
Nodes (10): analyzeVaultHealthInWorker(), getCachedSecurityReport(), setCachedSecurityReport(), DashboardScreen(), getBrandTint(), MONOGRAM_TINTS, CrossfadeIcon(), LiveTotpBadge (+2 more)

### Community 32 - "contrastEngine.ts"
Cohesion: 0.13
Nodes (22): applyCustomAccentTokens(), blendHex(), clearCustomAccentTokens(), ContrastGrade, CUSTOM_CSS_VARS, deriveAccessibleAccentTokens(), minContrast(), DerivedAccentTokens (+14 more)

### Community 33 - "biometricAuth.ts"
Cohesion: 0.13
Nodes (14): AegisBiometric, aegisBiometricClient, AegisBiometricPluginInterface, AutofillStatusResult, BiometricAvailabilityResult, BiometricPromptResult, BiometricUnwrapResult, isNativeAndroid() (+6 more)

### Community 34 - "securityAnalyzer.ts"
Cohesion: 0.12
Nodes (20): 2026-12-17 — v1.0.3 (Instant Native-App Vault Navigation & 2,000+ Entry Performance), preloadAllVaultRoutes(), COMMON_COMPROMISED_PASSWORDS, isCommonPassword(), analyzeVaultHealth(), ExtractedSecret, extractSecretsFromItem(), FindingSeverity (+12 more)

### Community 35 - "cardHelpers.ts"
Cohesion: 0.28
Nodes (9): CardIssuer, detectCardIssuer(), formatCardNumber(), formatPan(), maskAadhaar(), maskCardNumber(), validateLuhn(), applyCaretPreservingFormat() (+1 more)

### Community 36 - "AddEditItemModal.tsx"
Cohesion: 0.18
Nodes (14): CustomField, LOWERCASE_SAVE_KEYS, UPPERCASE_SAVE_KEYS, BANK_ACCOUNT_TYPE_OPTIONS, BANK_LINKABLE_TYPES, DOCUMENT_TYPE_OPTIONS, INSURANCE_TYPE_OPTIONS, ITEM_TYPE_SELECT_OPTIONS (+6 more)

### Community 37 - "Badge"
Cohesion: 0.05
Nodes (21): VAULT_SCREEN_MAP, getStorageQuotaEstimate(), BankingScreen(), CardsScreen(), DocumentsScreen(), IdentityScreen(), AddEditItemModal(), handleLinkedBankSelect() (+13 more)

### Community 38 - "AegisSqliteHelper"
Cohesion: 0.09
Nodes (3): AegisSqliteHelper, AutofillCredentialRecord, [1.0.9] — 2026-12-21

### Community 39 - "Folder & Route Map"
Cohesion: 0.29
Nodes (6): FilePort, ReadFileOptions, SaveFileOptions, SelectedFile, WebFilePort, webFilePort

### Community 42 - "AegisVault — Project Bio-Data & Architectural Reference Manual"
Cohesion: 0.09
Nodes (21): 1. Executive Summary & Identity, 2. Technology Stack & Dependencies, 3. System Architecture & Component Topology, 4. Directory Structure & File Map, 5.1 Key Hierarchy & Envelope Encryption, 5.2 Cryptographic Invariants, 5. Cryptographic Specifications & Security Model, 6. Supported Domain Item Types (27 Item Types) (+13 more)

### Community 43 - "🏛️ Institutional Craft & High-Aesthetic Frontend Design System"
Cohesion: 0.09
Nodes (21): 1.1 The Dual-Theme Canvas Principle, 1.2 Multi-Theme CSS Variables (`src/index.css`), 1.3 Tailwind Configuration (`tailwind.config.js`), 🎨 1. Aesthetic Identity & Color Token Architecture, 📐 2. Canvas Sizing & Viewport Scaling Hierarchy, 3.1 The Flaw to Avoid, 3.2 Responsive Modal Matrix (`src/components/common/Modal.tsx`), 3.3 Modal Invariants (+13 more)

### Community 44 - "UI & Accessibility Guidelines"
Cohesion: 0.09
Nodes (21): Animation, Autofocus, Automatic Self-Updating Memory System, Content & Accessibility, Content Handling, Core Security & UI Rules, Dark Mode & Theming, Design (+13 more)

### Community 45 - "with"
Cohesion: 0.10
Nodes (21): with, body_path, cache, distribution, draft, fetch-depth, files, generate_release_notes (+13 more)

### Community 46 - "smoothScrollToElement"
Cohesion: 0.50
Nodes (4): 2026-12-17 — v1.0.2 (Linux Native-Hz GPU Smoothness, Sidebar Transitions & Smooth Scroll), smoothScrollToElement(), easeOutCubic(), step()

### Community 47 - "lib.rs"
Cohesion: 0.13
Nodes (10): ChromiumNativeManifest, FirefoxNativeManifest, KEYRING_SERVICE, NATIVE_HOST_NAME, open_backup_folder(), resolve_aegis_base_dir(), run(), save_rolling_backup() (+2 more)

### Community 48 - "ref_react"
Cohesion: 0.08
Nodes (53): appVaultService, IndexedItem, InMemorySearchIndex, inMemorySearchIndex, SearchFilterOptions, SortOrder, LoginPayload, VaultItemEnvelope (+45 more)

### Community 49 - "AegisClipboardPlugin.java"
Cohesion: 0.08
Nodes (5): MainActivity, AegisClipboardPlugin, AegisFileSharePlugin, 2026-12-16 — v1.0.1 (Linux WebKitGTK 60fps, Light Theme, Android Safe-Area/Biometrics, Native Auto-Backup & Extension Upgrade), Verified Working Core Features

### Community 50 - "AegisVault — Changelog"
Cohesion: 0.12
Nodes (15): [1.0.10] — 2026-12-23, [1.0.6] — 2026-12-18, [1.0.7] — 2026-12-18, [1.0.8] — 2026-12-19, 2026-12-14 — Deep Repository Audit & Memory Enrichment, 2026-12-16 — Phase 0: Repo Cleanup, Effect Fix & Cryptographic ID Hygiene, 2026-12-16 — Phase 1: Deep Crypto, RAM Hygiene, Worker KDF & Session Hardening, 2026-12-16 — Phase 2: Android Hardware Keystore, Autofill v1.0 & Native Backup/Restore (+7 more)

### Community 51 - "AppVaultService"
Cohesion: 0.07
Nodes (12): AegisVault — Do Not Break (Invariants & Working Features), Non-Negotiable Security & Engineering Rules, AppVaultService, flushPendingAutoBackup(), getLastAutoBackupMeta(), stageEncryptedAutoBackup(), EmergencyContact, VaultRecord (+4 more)

### Community 52 - "RouteLoadingFallback"
Cohesion: 0.67
Nodes (3): 2026-12-16 — Phase 3: Bundle Splitting (<350 KB), Self-Hosted WOFF2 Fonts & Offline Service Worker, withSuspense(), RouteLoadingFallback()

### Community 54 - "tauri.conf.json"
Cohesion: 0.11
Nodes (17): app, security, windows, build, beforeBuildCommand, beforeDevCommand, devUrl, frontendDist (+9 more)

### Community 55 - "burnerPersonaGenerator.ts"
Cohesion: 0.17
Nodes (14): COMPANIES, EMAIL_PROVIDERS, FIRST_NAMES, formatAddress(), generateBurnerPersona(), getRandomAlpha(), getRandomDigits(), getRandomElement() (+6 more)

### Community 56 - "generateSecureId"
Cohesion: 0.07
Nodes (19): detectExternalFormat(), ExternalFormat, getColumnIndex(), importExternalPasswordFile(), parseCsvRows(), RFC-4180, addCustomField(), handleQuickSaveBankAccount() (+11 more)

### Community 57 - "logger"
Cohesion: 0.29
Nodes (5): LogContext, Logger, LogLevel, sanitizeContext(), SENSITIVE_KEY_PATTERNS

### Community 59 - "AppVaultService.ts"
Cohesion: 0.10
Nodes (18): @testing-library/react, @testing-library/user-event, vitest, MockBroadcastChannel, BreachCheckResult, calculateSha1Hex(), checkPasswordBreachPwned(), SecureNotePayload (+10 more)

### Community 60 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, build:android, build:tauri, cap:sync, dev, format, lint (+6 more)

### Community 61 - "AegisVault — Pending & Future Features Roadmap"
Cohesion: 0.14
Nodes (13): 1. Passkey Support (WebAuthn / FIDO2), 2. Scheduled Encrypted Auto-Backups, 3. Masked Email / Email Alias Integration, 4. Chrome & Firefox Extension Companion, AegisVault — Pending & Future Features Roadmap, Architecture & Technical Design, Architecture & Technical Design, Architecture & Technical Design (+5 more)

### Community 63 - "SecureRandomPort"
Cohesion: 0.20
Nodes (7): SecureRandomPort, webSecureRandom, WebSecureRandomPort, generateAeadNonce(), CSPRNG_MINIMUM_ENTROPY_BYTES, generateSecureSalt(), generateVaultKeyMaterial()

### Community 64 - "AttachmentRepository"
Cohesion: 0.14
Nodes (4): AttachmentRepository, EncryptedAttachmentStream, AuditRepository, EncryptedAuditEventRecord

### Community 65 - "AegisVault — Project Map"
Cohesion: 0.40
Nodes (4): AegisVault — Project Map, How Key Modules Connect, Overview, Storage & Database Schemas

### Community 68 - "jobs"
Cohesion: 0.17
Nodes (11): name, needs, runs-on, concurrency, cancel-in-progress, group, jobs, build-android (+3 more)

### Community 69 - "SessionService"
Cohesion: 0.17
Nodes (4): SecurityAnalysisService, SecurityScoreSummary, SessionService, SessionStatus

### Community 71 - "WebVisibilityPort.ts"
Cohesion: 0.23
Nodes (4): VisibilityListener, VisibilityPort, webVisibility, WebVisibilityPort

### Community 73 - "app/App.tsx"
Cohesion: 0.20
Nodes (17): App(), router, hasStagedAutoBackup(), isAutoBackupEnabled(), isTauriRuntime(), PwaUpdateBanner(), isSystemDialogActive(), canShowNoticeToday() (+9 more)

### Community 74 - "AegisVault: Android APK CI/CD & System Autofill Engineering Guide"
Cohesion: 0.18
Nodes (11): 1. Automated GitHub Actions APK Build Pipeline, 2. Android System Autofill Architecture ("Awakening on Passwords"), 4. Complete Kotlin Implementation: `AegisVaultAutofillService.kt`, 5. Inline Keyboard Suggestions & UI Layouts, 6. Credential Auto-Capture (`onSaveRequest`), 7. Device Setup: Enabling AegisVault as Default Autofill Provider, AegisVault: Android APK CI/CD & System Autofill Engineering Guide, Creating the RemoteViews Layout: `res/layout/autofill_dataset_item.xml` (+3 more)

### Community 75 - "eslint.config.js"
Cohesion: 0.18
Nodes (10): @eslint/js@^9.20.0, eslint-plugin-react-hooks@^5.1.0, eslint-plugin-react-refresh@^0.4.19, globals@^15.14.0, typescript-eslint@^8.24.0, @eslint/js, eslint-plugin-react-hooks, eslint-plugin-react-refresh (+2 more)

### Community 76 - "with"
Cohesion: 0.18
Nodes (11): with, cache, distribution, java-version, key, name, node-version, packages (+3 more)

### Community 77 - "steps"
Cohesion: 0.38
Nodes (11): steps, steps, steps, steps, steps, id, if, name (+3 more)

### Community 78 - "SodiumCryptoProvider.ts"
Cohesion: 0.17
Nodes (11): createMockBinaryBlob(), seedActiveVaultWithDemoData(), DEMO_ATTACHMENTS, DEMO_FOLDERS, generateDemoVaultItems(), logger, AeadEncryptionResult, KdfParams (+3 more)

### Community 82 - "compilerOptions"
Cohesion: 0.22
Nodes (8): compilerOptions, baseUrl, jsx, paths, skipLibCheck, strict, extends, @aegis/*

### Community 83 - "steps"
Cohesion: 0.22
Nodes (9): name, runs-on, steps, jobs, build-android, if, name, run (+1 more)

### Community 84 - "build_type"
Cohesion: 0.22
Nodes (9): default, description, options, required, type, build_type, on, workflow_dispatch (+1 more)

### Community 85 - "build_windows"
Cohesion: 0.22
Nodes (9): default, description, type, build_windows, on, push, workflow_dispatch, tags (+1 more)

### Community 87 - "android-build.yml"
Cohesion: 0.25
Nodes (6): concurrency, cancel-in-progress, group, name, permissions, contents

### Community 88 - "build-desktop"
Cohesion: 0.25
Nodes (8): continue-on-error, name, needs, runs-on, strategy, build-desktop, fail-fast, matrix

### Community 92 - "@vitejs/plugin-react"
Cohesion: 0.29
Nodes (5): vite@^6.1.0, @vitejs/plugin-react@^4.3.4, vite, @vitejs/plugin-react, manualChunks()

### Community 93 - "VaultService.ts"
Cohesion: 0.22
Nodes (6): CreateVaultInput, RecoverVaultInput, UnlockVaultInput, AttachmentMetadata, VaultSettings, SessionState

### Community 94 - "db.ts"
Cohesion: 0.29
Nodes (5): DB_NAME, DB_VERSION, EncryptedAttachmentRecord, EncryptedAuditRecord, EncryptedVaultRecord

### Community 95 - "env"
Cohesion: 0.33
Nodes (6): AEGIS_KEY_ALIAS, AEGIS_KEY_PASSWORD, AEGIS_KEYSTORE_PASSWORD, ANDROID_KEYSTORE_BASE64, GITHUB_TOKEN, env

### Community 96 - "nativeFileSaver.ts"
Cohesion: 0.22
Nodes (10): AegisFileShare, AegisFileShareNative, SavedFileResult, beginSystemDialog(), clearSafetyTimer(), endSystemDialog(), guardedConfirm(), installGlobalFilePickerGuard() (+2 more)

### Community 97 - "default.json"
Cohesion: 0.33
Nodes (5): description, identifier, permissions, $schema, windows

### Community 98 - "env"
Cohesion: 0.40
Nodes (5): AEGIS_KEY_ALIAS, AEGIS_KEY_PASSWORD, AEGIS_KEYSTORE_PASSWORD, ANDROID_KEYSTORE_BASE64, env

### Community 99 - "preflight"
Cohesion: 0.40
Nodes (5): preflight, desktop_matrix, name, outputs, runs-on

### Community 100 - "publish-release"
Cohesion: 0.40
Nodes (5): publish-release, if, name, needs, runs-on

### Community 101 - "fake-indexeddb"
Cohesion: 0.40
Nodes (4): fake-indexeddb@^6.2.5, @testing-library/jest-dom@^6.6.3, fake-indexeddb, @testing-library/jest-dom

### Community 102 - "autoBackupQueue.ts"
Cohesion: 0.21
Nodes (13): @tauri-apps/api, AutoBackupFlushResult, clearStagedAutoBackup(), run(), getAutoBackupMaxDays(), getLocalBackupDateStamp(), getTodayAutoBackupFilename(), isAndroidNativeRuntime() (+5 more)

### Community 105 - "@capacitor/cli"
Cohesion: 0.50
Nodes (3): config, @capacitor/cli@^8.5.2, @capacitor/cli

### Community 106 - "build-extension"
Cohesion: 0.50
Nodes (4): name, needs, runs-on, build-extension

### Community 108 - "3. Native Android Service Configuration"
Cohesion: 0.67
Nodes (3): 1. Register Service in `AndroidManifest.xml`, 2. Create Service Metadata: `res/xml/autofill_service_config.xml`, 3. Native Android Service Configuration

### Community 110 - "VaultFolder"
Cohesion: 0.26
Nodes (7): buildFolderTree(), buildNode(), FolderNode, getDescendantFolderIds(), validateFolderMove(), UnencryptedSharingPayload, VaultFolder

### Community 123 - "@capacitor/core"
Cohesion: 0.22
Nodes (8): 2026-12-16 — Passwordless Demo Vault, Bank Hub, CSV Export, Platform Gating & GitHub Notice/Update Sync, AegisVault — Current State & v1.0 Release Roadmap, Known Security & Bug Debt (Audited Pass #1 & #2), Next Tasks (Release Tagging), Verified Baseline, @capacitor/core, getPlatformCapabilities(), PlatformCapabilities

### Community 128 - "aead.ts"
Cohesion: 0.33
Nodes (5): AEAD_ALGORITHM, AEAD_KEY_BYTES, AEAD_NONCE_BYTES, AEAD_TAG_BYTES, AeadConfig

### Community 130 - "FolderManagerModal"
Cohesion: 0.60
Nodes (4): FolderManagerModal(), handleDeleteFolder(), handleRenameFolder(), renderTreeNode()

### Community 132 - "csvExport.ts"
Cohesion: 0.60
Nodes (3): buildVaultCsv(), escapeCsvCell(), RFC-4180

## Knowledge Gaps
- **7 isolated node(s):** `aegisvault`, `RFC-4180`, `RFC-4180`, `RFC-4226`, `RFC-4648` (+2 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 868 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **32 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `AppVaultService` connect `AppVaultService` to `SodiumCryptoProvider`, `SettingsScreen.tsx`, `NetworkGuard`, `AppShell.tsx`, `cn`, `useUiStore`, `vault/types.ts`, `vaultCrypto.ts`, `DashboardScreen.tsx`, `biometricAuth.ts`, `AddEditItemModal.tsx`, `Badge`, `VaultService`, `UI & Accessibility Guidelines`, `ref_react`, `AppVaultService.ts`, `AegisVault — Project Map`, `app/App.tsx`, `SodiumCryptoProvider.ts`?**
  _High betweenness centrality (0.113) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `AppVaultService` (e.g. with `Graph-First Code Navigation (Graphify — Low-Token Discipline)` and `AegisVault — Key Architecture & Design Decisions`) actually correct?**
  _`AppVaultService` has 3 INFERRED edges - model-reasoned connections that need verification._
- **What connects `aegisvault`, `RFC-4180`, `RFC-4180` to the rest of the system?**
  _7 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `sanitize.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06826241134751773 - nodes in this community are weakly interconnected._
- **Why does `Verified Working Core Features` connect `AegisClipboardPlugin.java` to `SodiumCryptoProvider`, `AegisBiometricPlugin.java`, `AegisAutofillService.java`, `com.getcapacitor.PluginCall`, `DexieVaultRepository`, `AppVaultService`, `WebClipboardPort`, `LazyTauriVaultRepository`, `@capacitor/core`?**
  _High betweenness centrality (0.056) - this node is a cross-community bridge._
- **Should `SettingsScreen.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06682692307692308 - nodes in this community are weakly interconnected._
- **Why does `How Key Modules Connect` connect `AegisVault — Project Map` to `AegisBiometricPlugin.java`, `AegisAutofillService.java`, `DexieVaultRepository`, `AegisClipboardPlugin.java`, `AppVaultService`, `WebVisibilityPort.ts`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._