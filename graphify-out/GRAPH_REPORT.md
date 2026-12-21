# Graph Report - Aegis Vault  (2026-12-21)

## Corpus Check
- 320 files · ~176,380 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 29 file(s) not represented in the graph (top: .xml 18, (none) 4, .properties 2)

## Summary
- 2317 nodes · 6280 edges · 123 communities (93 shown, 30 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 282 edges (avg confidence: 0.88)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `cf2a6f53`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- AppVaultService
- sanitize.ts
- SettingsScreen.tsx
- app/App.tsx
- NetworkGuard
- AppShell.tsx
- ref_react
- extension/package.json
- cn
- PasswordsScreen.tsx
- with
- SodiumCryptoProvider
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
- AppVaultService.ts
- VaultError.ts
- PasswordDetailSheet
- WelcomeScreen.tsx
- DexieVaultRepository.ts
- useUiStore
- contrastEngine.ts
- biometricAuth.ts
- securityAnalyzer.ts
- ItemDetailSheet.tsx
- AddEditItemModal.tsx
- generateSecureId
- AegisSqliteHelper
- App
- Badge
- VaultService
- AegisVault — Project Bio-Data & Architectural Reference Manual
- 🏛️ Institutional Craft & High-Aesthetic Frontend Design System
- UI & Accessibility Guidelines
- with
- lib.rs
- PasswordsScreen
- AegisClipboardPlugin.java
- AegisVault — Changelog
- DexieVaultRepository
- VaultItemEnvelope
- DashboardScreen.tsx
- tauri.conf.json
- burnerPersonaGenerator.ts
- NotesScreen
- logger
- SqliteVaultRepository
- vitest
- scripts
- AegisVault — Pending & Future Features Roadmap
- WebClipboardPort
- SecureRandomPort
- AttachmentRepository
- Verified Working Core Features
- SodiumCryptoProvider.ts
- ExampleInstrumentedTest.java
- jobs
- SessionService
- VaultFolder
- WebVisibilityPort.ts
- AegisSqlitePluginType
- TauriSqliteRepository
- AegisVault: Android APK CI/CD & System Autofill Engineering Guide
- eslint.config.js
- with
- steps
- demoSeeder.ts
- LazyTauriVaultRepository
- externalImporters.ts
- ClockPort
- compilerOptions
- steps
- build_type
- build_windows
- Sheet.tsx
- android-build.yml
- build-desktop
- EmergencyAccessModal
- AutofillAuthActivity
- src/main.tsx
- @vitejs/plugin-react
- aead.ts
- db.ts
- env
- breachChecker.ts
- default.json
- env
- preflight
- publish-release
- fake-indexeddb
- FolderManagerModal
- SystemClockPort
- @capacitor/cli
- build-extension
- pickRandomRecoveryIndices
- 3. Native Android Service Configuration
- key-management.ts
- createMockSqlExecutor
- useProgressiveList.ts
- sw.js
- aegisvault

## God Nodes (most connected - your core abstractions)
1. `AppVaultService` - 128 edges
2. `Button` - 100 edges
3. `useUiStore` - 92 edges
4. `Dialog()` - 80 edges
5. `cn()` - 67 edges
6. `vitest` - 66 edges
7. `SettingsScreen()` - 56 edges
8. `VaultItemEnvelope` - 52 edges
9. `Badge()` - 48 edges
10. `appVaultService` - 44 edges

## Surprising Connections (you probably didn't know these)
- `2026-12-16 — Phase 0: Repo Cleanup, Effect Fix & Cryptographic ID Hygiene` --references--> `generateSecureId()`  [INFERRED]
  memory/CHANGELOG.md → src/lib/security/ids.ts
- `2026-12-16 — Phase 5 Track B: Lightweight Desktop App (Tauri v2)` --references--> `VaultRepository`  [INFERRED]
  memory/CHANGELOG.md → src/storage/ports/VaultRepository.ts
- `Verified Working Core Features` --references--> `AegisAutofillService`  [INFERRED]
  memory/DO_NOT_BREAK.md → android/app/src/main/java/io/aegisvault/app/autofill/AegisAutofillService.java
- `How Key Modules Connect` --references--> `AegisAutofillService`  [INFERRED]
  memory/PROJECT_MAP.md → android/app/src/main/java/io/aegisvault/app/autofill/AegisAutofillService.java
- `Tech Stack` --references--> `AegisAutofillService`  [INFERRED]
  memory/PROJECT_MAP.md → android/app/src/main/java/io/aegisvault/app/autofill/AegisAutofillService.java

## Import Cycles
- 3-file cycle: `src/app/router.tsx -> src/app/routes/ProtectedRoute.tsx -> src/ui/layout/AppShell.tsx -> src/app/router.tsx`

## Communities (123 total, 30 thin omitted)

### Community 0 - "AppVaultService"
Cohesion: 0.07
Nodes (20): AppVaultService, AutoBackupFlushResult, clearStagedAutoBackup(), flushPendingAutoBackup(), run(), getLastAutoBackupMeta(), getLocalBackupDateStamp(), getTodayAutoBackupFilename() (+12 more)

### Community 1 - "sanitize.ts"
Cohesion: 0.05
Nodes (48): EmergencyKitConfig, generateEmergencyKitHtml(), generateEmergencyPrintableHtml(), maskPrivateKey(), normalizeSeedPhrase(), SeedWordCount, ValidatedSeedPhrase, validateWalletSeedPhrase() (+40 more)

### Community 2 - "SettingsScreen.tsx"
Cohesion: 0.07
Nodes (40): getAutoBackupMaxDays(), setAutoBackupEnabled(), setAutoBackupMaxDays(), resetAllShortcuts(), AegisFileSharePluginType, ExportBackupModal(), ExportBackupModalProps, NativeAegisFileShare (+32 more)

### Community 3 - "app/App.tsx"
Cohesion: 0.07
Nodes (52): 2026-12-16 — Passwordless Demo Vault, Bank Hub, CSV Export, Platform Gating & GitHub Notice/Update Sync, AegisVault — Current State & v1.0 Release Roadmap, Known Security & Bug Debt (Audited Pass #1 & #2), Next Tasks (Release Tagging), Verified Baseline, @tauri-apps/api@^2.13.0, @capacitor/core, @tauri-apps/api (+44 more)

### Community 4 - "NetworkGuard"
Cohesion: 0.07
Nodes (22): 2026-12-16 — Phase 5 Track C: Zero-Knowledge BYO Sync, GoogleDriveSyncConfig, GoogleDriveSyncProvider, LanSyncProvider, LanSyncQrEnvelope, getSyncMetadata(), performZeroKnowledgeSync(), saveSyncMetadata() (+14 more)

### Community 5 - "AppShell.tsx"
Cohesion: 0.06
Nodes (38): 2026-12-16 — Phase 3: Bundle Splitting (<350 KB), Self-Hosted WOFF2 Fonts & Offline Service Worker, 2026-12-17 — v1.0.3 (Instant Native-App Vault Navigation & 2,000+ Entry Performance), react-router-dom, loadUnlock(), loadWelcome(), preloadAllVaultRoutes(), preloadRoute(), preloadVaultScreens() (+30 more)

### Community 6 - "ref_react"
Cohesion: 0.11
Nodes (26): appVaultService, calculateWaitPeriodStatus(), ACCESS_LEVEL_OPTIONS, EmergencyAccessModalProps, WAIT_PERIOD_OPTIONS, EmergencyKitModalProps, EmergencyUnlockModalProps, ImportExternalModalProps (+18 more)

### Community 7 - "extension/package.json"
Cohesion: 0.06
Nodes (38): dependencies, libsodium-wrappers-sumo@^0.8.4, lucide-react@^0.577.0, react@^19.0.0, react-dom@^19.0.0, @scure/bip39@^2.4.0, zod@^3.25.0, devDependencies (+30 more)

### Community 8 - "cn"
Cohesion: 0.10
Nodes (25): CreateVaultModal(), SecurityCenterScreen(), UnlockScreen(), cn(), BuyMeCoffeeButton(), BuyMeCoffeeButtonProps, Card, CardContent (+17 more)

### Community 9 - "PasswordsScreen.tsx"
Cohesion: 0.12
Nodes (18): InMemorySearchIndex, inMemorySearchIndex, SearchFilterOptions, SortOrder, LoginPayload, IdentityScreen(), formatFieldLabel(), ObsidianItemInspector() (+10 more)

### Community 10 - "with"
Cohesion: 0.06
Nodes (38): name, needs, runs-on, steps, strategy, default, description, type (+30 more)

### Community 11 - "SodiumCryptoProvider"
Cohesion: 0.19
Nodes (22): createEmergencyGrantPackage(), upgradeVaultKdfParams(), buildSharingAad(), exportSharingPackage(), importSharingPackage(), handleUpgrade(), handleExport(), handleDecrypt() (+14 more)

### Community 12 - "emergencyAccessEngine.ts"
Cohesion: 0.09
Nodes (28): buildEmergencyAad(), EmergencyGrantPackage, EmergencyGrantPackageSchema, generateBeneficiaryCertificateHtml(), inspectEmergencyGrant(), UnencryptedEmergencyPayloadSchema, unlockEmergencyGrant(), WaitPeriodStatus (+20 more)

### Community 14 - "AegisAutofillService.java"
Cohesion: 0.10
Nodes (4): AegisAutofillService, FieldNode, ParseResult, SaveParseResult

### Community 15 - "cleanup-ci.yml"
Cohesion: 0.06
Nodes (33): default, description, type, name, runs-on, steps, concurrency, cancel-in-progress (+25 more)

### Community 16 - "compilerOptions"
Cohesion: 0.06
Nodes (33): compilerOptions, allowImportingTsExtensions, alwaysStrict, baseUrl, exactOptionalPropertyTypes, forceConsistentCasingInFileNames, isolatedModules, jsx (+25 more)

### Community 17 - "vaultExport.ts"
Cohesion: 0.10
Nodes (20): base64ToUint8Array(), calculateSha256(), decryptAttachmentBlob(), encryptAttachmentBlob(), MAX_ATTACHMENT_SIZE_BYTES, RECOMMENDED_VAULT_TARGET_BYTES, StorageQuotaEstimate, uint8ArrayToBase64() (+12 more)

### Community 18 - "package.json"
Cohesion: 0.08
Nodes (32): dependencies, @capacitor/core@^8.5.2, class-variance-authority@^0.7.1, clsx@^2.1.1, dexie@^4.4.5, libsodium-wrappers-sumo@^0.8.4, lucide-react@^1.16.0, react@^19.0.0 (+24 more)

### Community 20 - "steps"
Cohesion: 0.06
Nodes (31): environment, runs-on, steps, concurrency, cancel-in-progress, group, DEPLOY_TARGET, GITHUB_ACTIONS (+23 more)

### Community 21 - "vault/types.ts"
Cohesion: 0.08
Nodes (28): AadhaarPayload, ApiKeyPayload, AtmPinPayload, AttachmentId, BankAccountPayload, BankLoginPayload, BankProfilePayload, CardPayload (+20 more)

### Community 22 - "vaultCrypto.ts"
Cohesion: 0.14
Nodes (21): ExtensionMessage, handleMessage(), lockVault(), resetAutoLockAlarm(), doesUrlMatchOrigin(), getRegistrableDomain(), isAllowedAutofillOrigin(), PUBLIC_MULTI_TLDS (+13 more)

### Community 23 - "secretGenerator.ts"
Cohesion: 0.16
Nodes (21): AMBIGUOUS_CHARS, calculatePasswordEntropy(), CharClass, ClassifiedChar, classifyPasswordChars(), evaluateEntropy(), filterAmbiguous(), GeneratedSecret (+13 more)

### Community 25 - "devDependencies"
Cohesion: 0.07
Nodes (27): devDependencies, autoprefixer@^10.4.20, @capacitor/android@^8.5.2, eslint@^9.20.0, jsdom@^26.0.0, @playwright/test@^1.50.1, postcss@^8.5.2, prettier@^3.5.1 (+19 more)

### Community 26 - "AppVaultService.ts"
Cohesion: 0.13
Nodes (14): Folder & Route Map, ProtectedRoute(), RootRedirect(), MockBroadcastChannel, CreateVaultInput, RecoverVaultInput, UnlockVaultInput, AuditEvent (+6 more)

### Community 27 - "VaultError.ts"
Cohesion: 0.12
Nodes (13): executeContainerMigration(), MigrationRegistry, migrationRegistry, validateMigrationPreflight(), AttachmentTooLargeError, BaseVaultError, MigrationFailedError, RecoveryVerificationFailedError (+5 more)

### Community 28 - "PasswordDetailSheet"
Cohesion: 0.11
Nodes (15): RFC-4226, RFC-4648, decodeBase32(), extractTotpSecret(), formatTotpCode(), generateTotp(), parseOtpauthUri(), RFC-6238 (+7 more)

### Community 29 - "WelcomeScreen.tsx"
Cohesion: 0.11
Nodes (17): [1.0.5] — 2026-12-17, 2026-12-16 — v1.0.0-rc2 Pre-Tag Hotfixes (4 Surgical Fixes), ImportBackupModal(), PlatformDownloadModal(), PlatformDownloadModalProps, PlatformDownloadTab, PALETTE_DOTS, WelcomeScreen() (+9 more)

### Community 30 - "DexieVaultRepository.ts"
Cohesion: 0.14
Nodes (11): MigrationStep, EncryptedVaultContainer, CreateVaultCryptoResult, dexieVaultRepository, VaultDbRecord, AutofillIndexItem, CapturedCredentialRecord, extractCleanHostnames() (+3 more)

### Community 31 - "useUiStore"
Cohesion: 0.13
Nodes (18): AppMode, ThemeMode, ImportBackupModalProps, ChangePasswordModalProps, RecoveryUnlockModal(), handleRecover(), RecoveryUnlockModalProps, PasswordRequirements (+10 more)

### Community 32 - "contrastEngine.ts"
Cohesion: 0.13
Nodes (22): applyCustomAccentTokens(), blendHex(), clearCustomAccentTokens(), ContrastGrade, CUSTOM_CSS_VARS, deriveAccessibleAccentTokens(), minContrast(), DerivedAccentTokens (+14 more)

### Community 33 - "biometricAuth.ts"
Cohesion: 0.13
Nodes (14): AegisBiometric, aegisBiometricClient, AegisBiometricPluginInterface, AutofillStatusResult, BiometricAvailabilityResult, BiometricPromptResult, BiometricUnwrapResult, isNativeAndroid() (+6 more)

### Community 34 - "securityAnalyzer.ts"
Cohesion: 0.13
Nodes (18): COMMON_COMPROMISED_PASSWORDS, isCommonPassword(), analyzeVaultHealth(), ExtractedSecret, extractSecretsFromItem(), FindingSeverity, isPredictablePattern(), PREDICTABLE_PATTERNS (+10 more)

### Community 35 - "ItemDetailSheet.tsx"
Cohesion: 0.14
Nodes (10): CardIssuer, detectCardIssuer(), formatCardNumber(), formatPan(), maskAadhaar(), maskCardNumber(), validateLuhn(), MpinHistoryEntry (+2 more)

### Community 36 - "AddEditItemModal.tsx"
Cohesion: 0.13
Nodes (19): CustomField, PasswordHistoryEntry, handleSave(), LOWERCASE_SAVE_KEYS, UPPERCASE_SAVE_KEYS, BANK_ACCOUNT_TYPE_OPTIONS, BANK_LINKABLE_TYPES, DOCUMENT_TYPE_OPTIONS (+11 more)

### Community 37 - "generateSecureId"
Cohesion: 0.09
Nodes (13): AddEditItemModal(), addCustomField(), handleLinkedBankSelect(), handleQuickSaveBankAccount(), updateField(), handleRestoreMpin(), handleAddChecklistItem(), handleSaveNote() (+5 more)

### Community 39 - "App"
Cohesion: 0.12
Nodes (10): ExtensionLoginSummary, findUsernameInput(), main(), attachBadge(), removeBadge(), setNativeInputValue(), App(), getMonogramTone() (+2 more)

### Community 40 - "Badge"
Cohesion: 0.14
Nodes (12): class-variance-authority, getStorageQuotaEstimate(), DocumentsScreen(), VaultUpgradeModal(), VaultUpgradeModalProps, ImportShareModal(), ImportShareModalProps, Badge() (+4 more)

### Community 42 - "AegisVault — Project Bio-Data & Architectural Reference Manual"
Cohesion: 0.09
Nodes (21): 1. Executive Summary & Identity, 2. Technology Stack & Dependencies, 3. System Architecture & Component Topology, 4. Directory Structure & File Map, 5.1 Key Hierarchy & Envelope Encryption, 5.2 Cryptographic Invariants, 5. Cryptographic Specifications & Security Model, 6. Supported Domain Item Types (27 Item Types) (+13 more)

### Community 43 - "🏛️ Institutional Craft & High-Aesthetic Frontend Design System"
Cohesion: 0.09
Nodes (21): 1.1 The Dual-Theme Canvas Principle, 1.2 Multi-Theme CSS Variables (`src/index.css`), 1.3 Tailwind Configuration (`tailwind.config.js`), 🎨 1. Aesthetic Identity & Color Token Architecture, 📐 2. Canvas Sizing & Viewport Scaling Hierarchy, 3.1 The Flaw to Avoid, 3.2 Responsive Modal Matrix (`src/components/common/Modal.tsx`), 3.3 Modal Invariants (+13 more)

### Community 44 - "UI & Accessibility Guidelines"
Cohesion: 0.10
Nodes (20): Animation, Autofocus, Automatic Self-Updating Memory System, Content & Accessibility, Content Handling, Core Security & UI Rules, Dark Mode & Theming, Design (+12 more)

### Community 45 - "with"
Cohesion: 0.10
Nodes (21): with, body_path, cache, distribution, draft, fetch-depth, files, generate_release_notes (+13 more)

### Community 47 - "lib.rs"
Cohesion: 0.13
Nodes (10): ChromiumNativeManifest, FirefoxNativeManifest, KEYRING_SERVICE, NATIVE_HOST_NAME, open_backup_folder(), resolve_aegis_base_dir(), run(), save_rolling_backup() (+2 more)

### Community 48 - "PasswordsScreen"
Cohesion: 0.11
Nodes (5): normalizeVaultPath(), VAULT_SCREEN_MAP, VaultRouteCache, BankingScreen(), PasswordsScreen()

### Community 50 - "AegisVault — Changelog"
Cohesion: 0.12
Nodes (16): [1.0.6] — 2026-12-18, [1.0.7] — 2026-12-18, [1.0.8] — 2026-12-19, 2026-12-14 — Deep Repository Audit & Memory Enrichment, 2026-12-16 — Phase 0: Repo Cleanup, Effect Fix & Cryptographic ID Hygiene, 2026-12-16 — Phase 1: Deep Crypto, RAM Hygiene, Worker KDF & Session Hardening, 2026-12-16 — Phase 4: Cognitive UI/UX Redesign (Stitch Design System + Semantic Tokens), 2026-12-16 — Phase 5 Track A: Cross-Browser Autofill Extension (WXT MV3) (+8 more)

### Community 51 - "DexieVaultRepository"
Cohesion: 0.12
Nodes (4): AegisVault — Key Architecture & Design Decisions, StorageQuotaExceededError, AegisDexieDatabase, DexieVaultRepository

### Community 52 - "VaultItemEnvelope"
Cohesion: 0.15
Nodes (13): UnencryptedEmergencyPayload, IndexedItem, VaultItemEnvelope, VaultItemType, AddEditItemModalProps, ItemDetailSheetProps, ObsidianItemInspectorProps, AddEditPasswordModalProps (+5 more)

### Community 53 - "DashboardScreen.tsx"
Cohesion: 0.17
Nodes (12): analyzeVaultHealthInWorker(), getCachedSecurityReport(), setCachedSecurityReport(), DashboardScreen(), getBrandTint(), MONOGRAM_TINTS, CrossfadeIcon(), LiveTotpBadge (+4 more)

### Community 54 - "tauri.conf.json"
Cohesion: 0.11
Nodes (17): app, security, windows, build, beforeBuildCommand, beforeDevCommand, devUrl, frontendDist (+9 more)

### Community 55 - "burnerPersonaGenerator.ts"
Cohesion: 0.17
Nodes (14): COMPANIES, EMAIL_PROVIDERS, FIRST_NAMES, formatAddress(), generateBurnerPersona(), getRandomAlpha(), getRandomDigits(), getRandomElement() (+6 more)

### Community 56 - "NotesScreen"
Cohesion: 0.13
Nodes (3): getItemTypeIcon(), getItemTypeLabel(), NotesScreen()

### Community 57 - "logger"
Cohesion: 0.27
Nodes (6): LogContext, Logger, logger, LogLevel, sanitizeContext(), SENSITIVE_KEY_PATTERNS

### Community 59 - "vitest"
Cohesion: 0.24
Nodes (6): @testing-library/react@^16.2.0, @testing-library/user-event@^14.6.1, vitest@^3.0.5, @testing-library/react, @testing-library/user-event, vitest

### Community 60 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, build:android, build:tauri, cap:sync, dev, format, lint (+6 more)

### Community 61 - "AegisVault — Pending & Future Features Roadmap"
Cohesion: 0.14
Nodes (13): 1. Passkey Support (WebAuthn / FIDO2), 2. Scheduled Encrypted Auto-Backups, 3. Masked Email / Email Alias Integration, 4. Chrome & Firefox Extension Companion, AegisVault — Pending & Future Features Roadmap, Architecture & Technical Design, Architecture & Technical Design, Architecture & Technical Design (+5 more)

### Community 62 - "WebClipboardPort"
Cohesion: 0.21
Nodes (3): ClipboardPort, ClipboardWriteOptions, WebClipboardPort

### Community 63 - "SecureRandomPort"
Cohesion: 0.20
Nodes (7): SecureRandomPort, webSecureRandom, WebSecureRandomPort, generateAeadNonce(), CSPRNG_MINIMUM_ENTROPY_BYTES, generateSecureSalt(), generateVaultKeyMaterial()

### Community 64 - "AttachmentRepository"
Cohesion: 0.14
Nodes (4): AttachmentRepository, EncryptedAttachmentStream, AuditRepository, EncryptedAuditEventRecord

### Community 65 - "Verified Working Core Features"
Cohesion: 0.15
Nodes (10): 2026-12-16 — v1.0.0 Hotfixes & 70/30 Obsidian UI + Extension Alignment, 2026-12-16 — v1.0.1 (Linux WebKitGTK 60fps, Light Theme, Android Safe-Area/Biometrics, Native Auto-Backup & Extension Upgrade), AegisVault — Do Not Break (Invariants & Working Features), Non-Negotiable Security & Engineering Rules, Verified Working Core Features, AegisVault — Project Map, How Key Modules Connect, Overview (+2 more)

### Community 66 - "SodiumCryptoProvider.ts"
Cohesion: 0.29
Nodes (6): AeadEncryptionResult, KdfParams, cryptoProvider, WrappedBytes, CryptoWorkerRequest, CryptoWorkerResponse

### Community 68 - "jobs"
Cohesion: 0.17
Nodes (11): name, needs, runs-on, concurrency, cancel-in-progress, group, jobs, build-android (+3 more)

### Community 69 - "SessionService"
Cohesion: 0.17
Nodes (4): SecurityAnalysisService, SecurityScoreSummary, SessionService, SessionStatus

### Community 70 - "VaultFolder"
Cohesion: 0.26
Nodes (7): buildFolderTree(), buildNode(), FolderNode, getDescendantFolderIds(), validateFolderMove(), UnencryptedSharingPayload, VaultFolder

### Community 71 - "WebVisibilityPort.ts"
Cohesion: 0.23
Nodes (4): VisibilityListener, VisibilityPort, webVisibility, WebVisibilityPort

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

### Community 78 - "demoSeeder.ts"
Cohesion: 0.36
Nodes (5): createMockBinaryBlob(), seedActiveVaultWithDemoData(), DEMO_ATTACHMENTS, DEMO_FOLDERS, generateDemoVaultItems()

### Community 80 - "externalImporters.ts"
Cohesion: 0.36
Nodes (8): detectExternalFormat(), ExternalFormat, getColumnIndex(), importExternalPasswordFile(), parseCsvRows(), RFC-4180, handleFileSelect(), handleFormatChange()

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

### Community 86 - "Sheet.tsx"
Cohesion: 0.36
Nodes (5): acquireScrollLock(), FOCUSABLE_SELECTOR, useFocusTrap(), Sheet(), SheetProps

### Community 87 - "android-build.yml"
Cohesion: 0.25
Nodes (6): concurrency, cancel-in-progress, group, name, permissions, contents

### Community 88 - "build-desktop"
Cohesion: 0.25
Nodes (8): continue-on-error, name, needs, runs-on, strategy, build-desktop, fail-fast, matrix

### Community 89 - "EmergencyAccessModal"
Cohesion: 0.29
Nodes (3): EmergencyAccessModal(), downloadGrantFile(), performCreateContact()

### Community 90 - "AutofillAuthActivity"
Cohesion: 0.33
Nodes (5): AutofillAuthActivity, 2026-12-16 — Phase 2: Android Hardware Keystore, Autofill v1.0 & Native Backup/Restore, Tech Stack, 6-Phase v1.0 Release Roadmap, manualChunks()

### Community 91 - "src/main.tsx"
Cohesion: 0.29
Nodes (5): @fontsource-variable/jetbrains-mono@^5.3.1, @fontsource-variable/plus-jakarta-sans@^5.3.1, @fontsource-variable/jetbrains-mono, @fontsource-variable/plus-jakarta-sans, rootElement

### Community 92 - "@vitejs/plugin-react"
Cohesion: 0.33
Nodes (4): vite@^6.1.0, @vitejs/plugin-react@^4.3.4, vite, @vitejs/plugin-react

### Community 93 - "aead.ts"
Cohesion: 0.33
Nodes (5): AEAD_ALGORITHM, AEAD_KEY_BYTES, AEAD_NONCE_BYTES, AEAD_TAG_BYTES, AeadConfig

### Community 94 - "db.ts"
Cohesion: 0.29
Nodes (5): DB_NAME, DB_VERSION, EncryptedAttachmentRecord, EncryptedAuditRecord, EncryptedVaultRecord

### Community 95 - "env"
Cohesion: 0.33
Nodes (6): AEGIS_KEY_ALIAS, AEGIS_KEY_PASSWORD, AEGIS_KEYSTORE_PASSWORD, ANDROID_KEYSTORE_BASE64, GITHUB_TOKEN, env

### Community 96 - "breachChecker.ts"
Cohesion: 0.53
Nodes (4): BreachCheckResult, calculateSha1Hex(), checkPasswordBreachPwned(), handleScan()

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

### Community 102 - "FolderManagerModal"
Cohesion: 0.60
Nodes (4): FolderManagerModal(), handleDeleteFolder(), handleRenameFolder(), renderTreeNode()

### Community 105 - "@capacitor/cli"
Cohesion: 0.50
Nodes (3): config, @capacitor/cli@^8.5.2, @capacitor/cli

### Community 106 - "build-extension"
Cohesion: 0.50
Nodes (4): name, needs, runs-on, build-extension

### Community 108 - "3. Native Android Service Configuration"
Cohesion: 0.67
Nodes (3): 1. Register Service in `AndroidManifest.xml`, 2. Create Service Metadata: `res/xml/autofill_service_config.xml`, 3. Native Android Service Configuration

## Knowledge Gaps
- **7 isolated node(s):** `aegisvault`, `RFC-4180`, `RFC-6238`, `RFC-4648`, `RFC-6238` (+2 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 863 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **30 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `AppVaultService` connect `AppVaultService` to `SettingsScreen.tsx`, `app/App.tsx`, `NetworkGuard`, `AppShell.tsx`, `ref_react`, `cn`, `PasswordsScreen.tsx`, `SodiumCryptoProvider`, `vault/types.ts`, `vaultCrypto.ts`, `AppVaultService.ts`, `WelcomeScreen.tsx`, `DexieVaultRepository.ts`, `useUiStore`, `biometricAuth.ts`, `ItemDetailSheet.tsx`, `AddEditItemModal.tsx`, `Badge`, `VaultService`, `DexieVaultRepository`, `DashboardScreen.tsx`, `vitest`, `Verified Working Core Features`, `demoSeeder.ts`?**
  _High betweenness centrality (0.101) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `AppVaultService` (e.g. with `AegisVault — Key Architecture & Design Decisions` and `How Key Modules Connect`) actually correct?**
  _`AppVaultService` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `aegisvault`, `RFC-4180`, `RFC-6238` to the rest of the system?**
  _7 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `AppVaultService` be split into smaller, more focused modules?**
  _Cohesion score 0.06626262626262626 - nodes in this community are weakly interconnected._
- **Why does `Verified Working Core Features` connect `Verified Working Core Features` to `app/App.tsx`, `SodiumCryptoProvider`, `AegisAutofillService.java`, `com.getcapacitor.PluginCall`, `AegisClipboardPlugin.java`, `DexieVaultRepository`, `SqliteVaultRepository`, `WebClipboardPort`, `LazyTauriVaultRepository`, `AutofillAuthActivity`?**
  _High betweenness centrality (0.065) - this node is a cross-community bridge._
- **Should `sanitize.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05267778753292362 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `vitest` to `AppVaultService`, `sanitize.ts`, `app/App.tsx`, `NetworkGuard`, `AppShell.tsx`, `cn`, `PasswordsScreen.tsx`, `emergencyAccessEngine.ts`, `vaultExport.ts`, `package.json`, `vault/types.ts`, `vaultCrypto.ts`, `secretGenerator.ts`, `AppVaultService.ts`, `VaultError.ts`, `PasswordDetailSheet`, `DexieVaultRepository.ts`, `useUiStore`, `contrastEngine.ts`, `biometricAuth.ts`, `ItemDetailSheet.tsx`, `generateSecureId`, `VaultItemEnvelope`, `burnerPersonaGenerator.ts`, `logger`, `WebClipboardPort`, `SodiumCryptoProvider.ts`, `VaultFolder`, `demoSeeder.ts`, `externalImporters.ts`, `Sheet.tsx`, `@vitejs/plugin-react`, `breachChecker.ts`, `pickRandomRecoveryIndices`?**
  _High betweenness centrality (0.050) - this node is a cross-community bridge._