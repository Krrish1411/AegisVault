# Graph Report - Aegis Vault  (2026-12-24)

## Corpus Check
- 323 files · ~180,488 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 29 file(s) not represented in the graph (top: .xml 18, (none) 4, .properties 2)

## Summary
- 2347 nodes · 6390 edges · 120 communities (90 shown, 30 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 300 edges (avg confidence: 0.88)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `269e0998`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- SodiumCryptoProvider
- burnerPersonaGenerator.ts
- cardHelpers.ts
- app/App.tsx
- NetworkGuard
- router.tsx
- AppShell.tsx
- extension/package.json
- ref_react
- NativeAegisClipboardPlugin
- with
- SettingsScreen.tsx
- emergencyAccessEngine.ts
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
- EmergencyAccessModal.tsx
- VaultError.ts
- App
- useUiStore
- TauriSqliteRepository
- PasswordDetailSheet
- contrastEngine.ts
- biometricAuth.ts
- securityAnalyzer.ts
- AddEditItemModal.tsx
- KeyboardShortcutsModal.tsx
- AegisSqliteHelper
- demoSeeder.ts
- DexieVaultRepository
- VaultService
- AegisVault — Project Bio-Data & Architectural Reference Manual
- 🏛️ Institutional Craft & High-Aesthetic Frontend Design System
- UI & Accessibility Guidelines
- with
- smoothScrollToElement
- lib.rs
- cn
- AegisClipboardPlugin.java
- AegisVault — Changelog
- AppVaultService
- background.ts
- WelcomeScreen
- tauri.conf.json
- SodiumCryptoProvider.ts
- NotesScreen
- logger
- generateSecureId
- vitest
- scripts
- AegisVault — Pending & Future Features Roadmap
- WebClipboardPort
- ClockPort
- AttachmentRepository
- CapturedCredentialsBanner
- AddEditItemModal
- ExampleInstrumentedTest.java
- jobs
- SessionService
- externalImporters.ts
- ItemDetailSheet
- AegisSqlitePluginType
- StatusIndicator.tsx
- AegisVault: Android APK CI/CD & System Autofill Engineering Guide
- eslint.config.js
- with
- steps
- sharingEngine.ts
- ClipboardPort
- compilerOptions
- steps
- build_type
- build_windows
- android.text.TextWatcher
- android-build.yml
- build-desktop
- VaultItemEnvelope
- MockBroadcastChannel
- @vitejs/plugin-react
- Dialog.tsx
- db.ts
- env
- sanitize.ts
- default.json
- env
- preflight
- publish-release
- fake-indexeddb
- @capacitor/cli
- build-extension
- pickRandomRecoveryIndices
- 3. Native Android Service Configuration
- key-management.ts
- VaultFolder
- sw.js
- aegisvault
- Verified Working Core Features
- @playwright/test
- tailwindcss

## God Nodes (most connected - your core abstractions)
1. `AppVaultService` - 133 edges
2. `Button` - 100 edges
3. `useUiStore` - 94 edges
4. `Dialog()` - 82 edges
5. `vitest` - 68 edges
6. `cn()` - 67 edges
7. `SettingsScreen()` - 57 edges
8. `VaultItemEnvelope` - 54 edges
9. `Badge()` - 48 edges
10. `appVaultService` - 44 edges

## Surprising Connections (you probably didn't know these)
- `Graph-First Code Navigation (Graphify — Low-Token Discipline)` --references--> `AppVaultService`  [INFERRED]
  AGENTS.md → src/application/services/AppVaultService.ts
- `[fix/arch-pacman-sig] — 2026-12-23` --references--> `buildLinuxUpdateCommand()`  [INFERRED]
  memory/CHANGELOG.md → src/lib/updates/githubNoticeService.ts
- `2026-12-16 — Phase 5 Track B: Lightweight Desktop App (Tauri v2)` --references--> `VaultRepository`  [INFERRED]
  memory/CHANGELOG.md → src/storage/ports/VaultRepository.ts
- `Verified Working Core Features` --references--> `AegisAutofillService`  [INFERRED]
  memory/DO_NOT_BREAK.md → android/app/src/main/java/io/aegisvault/app/autofill/AegisAutofillService.java
- `How Key Modules Connect` --references--> `AegisAutofillService`  [INFERRED]
  memory/PROJECT_MAP.md → android/app/src/main/java/io/aegisvault/app/autofill/AegisAutofillService.java

## Import Cycles
- 3-file cycle: `src/app/router.tsx -> src/app/routes/ProtectedRoute.tsx -> src/ui/layout/AppShell.tsx -> src/app/router.tsx`

## Communities (120 total, 30 thin omitted)

### Community 0 - "SodiumCryptoProvider"
Cohesion: 0.33
Nodes (6): createEmergencyGrantPackage(), upgradeVaultKdfParams(), handleUpgrade(), CryptoOperationFailedError, SodiumCryptoProvider, exportEncryptedVault()

### Community 1 - "burnerPersonaGenerator.ts"
Cohesion: 0.17
Nodes (14): COMPANIES, EMAIL_PROVIDERS, FIRST_NAMES, formatAddress(), generateBurnerPersona(), getRandomAlpha(), getRandomDigits(), getRandomElement() (+6 more)

### Community 2 - "cardHelpers.ts"
Cohesion: 0.28
Nodes (9): CardIssuer, detectCardIssuer(), formatCardNumber(), formatPan(), maskAadhaar(), maskCardNumber(), validateLuhn(), applyCaretPreservingFormat() (+1 more)

### Community 3 - "app/App.tsx"
Cohesion: 0.05
Nodes (49): 2026-12-16 — Passwordless Demo Vault, Bank Hub, CSV Export, Platform Gating & GitHub Notice/Update Sync, 2026-12-16 — Phase 5 Track C: Zero-Knowledge BYO Sync, AegisVault — Current State & v1.0 Release Roadmap, Known Security & Bug Debt (Audited Pass #1 & #2), Next Tasks (Release Tagging), Verified Baseline, App(), hasStagedAutoBackup() (+41 more)

### Community 4 - "NetworkGuard"
Cohesion: 0.12
Nodes (17): GoogleDriveSyncConfig, GoogleDriveSyncProvider, LanSyncProvider, LanSyncQrEnvelope, getSyncMetadata(), performZeroKnowledgeSync(), saveSyncMetadata(), SyncMetadata (+9 more)

### Community 5 - "router.tsx"
Cohesion: 0.22
Nodes (11): 2026-12-16 — Phase 3: Bundle Splitting (<350 KB), Self-Hosted WOFF2 Fonts & Offline Service Worker, loadUnlock(), loadWelcome(), preloadAllVaultRoutes(), preloadVaultScreens(), router, routes, UnlockScreen (+3 more)

### Community 6 - "AppShell.tsx"
Cohesion: 0.17
Nodes (15): react-router-dom, preloadRoute(), matchesShortcut(), AnimatedVaultContent, AppShell(), AppShellProps, NAV_GROUPS, SidebarNav (+7 more)

### Community 7 - "extension/package.json"
Cohesion: 0.06
Nodes (38): dependencies, libsodium-wrappers-sumo@^0.8.4, lucide-react@^0.577.0, react@^19.0.0, react-dom@^19.0.0, @scure/bip39@^2.4.0, zod@^3.25.0, devDependencies (+30 more)

### Community 8 - "ref_react"
Cohesion: 0.09
Nodes (31): @capacitor/core, appVaultService, LoginPayload, AegisFileSharePluginType, ExportBackupModalProps, NativeAegisFileShare, ImportBackupModalProps, MONOGRAM_TINTS (+23 more)

### Community 10 - "with"
Cohesion: 0.06
Nodes (38): name, needs, runs-on, steps, strategy, default, description, type (+30 more)

### Community 11 - "SettingsScreen.tsx"
Cohesion: 0.06
Nodes (41): setAutoBackupMaxDays(), ExportBackupModal(), ExportCsvModal(), ExportCsvModalProps, ImportBackupModal(), handleFileChange(), processSelectedFile(), DashboardScreen() (+33 more)

### Community 12 - "emergencyAccessEngine.ts"
Cohesion: 0.11
Nodes (22): base64ToUint8Array(), buildEmergencyAad(), calculateWaitPeriodStatus(), EmergencyGrantPackage, EmergencyGrantPackageSchema, generateBeneficiaryCertificateHtml(), inspectEmergencyGrant(), UnencryptedEmergencyPayloadSchema (+14 more)

### Community 14 - "AegisAutofillService.java"
Cohesion: 0.18
Nodes (4): AegisAutofillService, FieldNode, ParseResult, SaveParseResult

### Community 15 - "cleanup-ci.yml"
Cohesion: 0.06
Nodes (33): default, description, type, name, runs-on, steps, concurrency, cancel-in-progress (+25 more)

### Community 16 - "compilerOptions"
Cohesion: 0.06
Nodes (33): compilerOptions, allowImportingTsExtensions, alwaysStrict, baseUrl, exactOptionalPropertyTypes, forceConsistentCasingInFileNames, isolatedModules, jsx (+25 more)

### Community 17 - "vaultExport.ts"
Cohesion: 0.17
Nodes (11): calculateSha256(), decryptAttachmentBlob(), encryptAttachmentBlob(), MAX_ATTACHMENT_SIZE_BYTES, RECOMMENDED_VAULT_TARGET_BYTES, StorageQuotaEstimate, uint8ArrayToBase64(), validateAttachmentSize() (+3 more)

### Community 18 - "package.json"
Cohesion: 0.07
Nodes (37): dependencies, @capacitor/core@^8.5.2, class-variance-authority@^0.7.1, clsx@^2.1.1, dexie@^4.4.5, @fontsource-variable/jetbrains-mono@^5.3.1, @fontsource-variable/plus-jakarta-sans@^5.3.1, libsodium-wrappers-sumo@^0.8.4 (+29 more)

### Community 20 - "steps"
Cohesion: 0.06
Nodes (31): environment, runs-on, steps, concurrency, cancel-in-progress, group, DEPLOY_TARGET, GITHUB_ACTIONS (+23 more)

### Community 21 - "vault/types.ts"
Cohesion: 0.07
Nodes (30): AadhaarPayload, ApiKeyPayload, AtmPinPayload, AttachmentId, AuditEvent, BankAccountPayload, BankLoginPayload, BankProfilePayload (+22 more)

### Community 22 - "vaultCrypto.ts"
Cohesion: 0.21
Nodes (20): AuthenticationFailedError, generateRecoveryPhrase(), normalizeRecoveryPhrase(), splitRecoveryPhrase(), validateRecoveryPhrase(), buildKeyWrapAad(), buildPayloadAad(), createEncryptedVault() (+12 more)

### Community 23 - "secretGenerator.ts"
Cohesion: 0.10
Nodes (34): AMBIGUOUS_CHARS, calculatePasswordEntropy(), CharClass, ClassifiedChar, classifyPasswordChars(), evaluateEntropy(), filterAmbiguous(), GeneratedSecret (+26 more)

### Community 25 - "devDependencies"
Cohesion: 0.08
Nodes (26): devDependencies, autoprefixer@^10.4.20, @capacitor/android@^8.5.2, eslint@^9.20.0, jsdom@^26.0.0, postcss@^8.5.2, prettier@^3.5.1, @tauri-apps/cli@^2.13.1 (+18 more)

### Community 26 - "EmergencyAccessModal.tsx"
Cohesion: 0.12
Nodes (14): ACCESS_LEVEL_OPTIONS, EmergencyAccessModal(), downloadGrantFile(), performCreateContact(), EmergencyAccessModalProps, WAIT_PERIOD_OPTIONS, FolderManagerModal(), handleDeleteFolder() (+6 more)

### Community 27 - "VaultError.ts"
Cohesion: 0.11
Nodes (21): AttachmentTooLargeError, BaseVaultError, ImportValidationFailedError, MigrationFailedError, NetworkRestrictedError, RecoveryVerificationFailedError, UnsupportedVaultVersionError, VaultCorruptedError (+13 more)

### Community 28 - "App"
Cohesion: 0.13
Nodes (10): ExtensionLoginSummary, findUsernameInput(), main(), attachBadge(), removeBadge(), setNativeInputValue(), App(), getMonogramTone() (+2 more)

### Community 29 - "useUiStore"
Cohesion: 0.07
Nodes (30): AppMode, ThemeMode, CreateVaultModal(), CreateVaultModalProps, PlatformDownloadModal(), PlatformDownloadModalProps, PlatformDownloadTab, PALETTE_DOTS (+22 more)

### Community 30 - "TauriSqliteRepository"
Cohesion: 0.16
Nodes (3): TauriSqlExecutor, TauriSqliteRepository, createMockSqlExecutor()

### Community 31 - "PasswordDetailSheet"
Cohesion: 0.11
Nodes (15): RFC-4226, RFC-4648, decodeBase32(), extractTotpSecret(), formatTotpCode(), generateTotp(), parseOtpauthUri(), RFC-6238 (+7 more)

### Community 32 - "contrastEngine.ts"
Cohesion: 0.13
Nodes (22): applyCustomAccentTokens(), blendHex(), clearCustomAccentTokens(), ContrastGrade, CUSTOM_CSS_VARS, deriveAccessibleAccentTokens(), minContrast(), DerivedAccentTokens (+14 more)

### Community 33 - "biometricAuth.ts"
Cohesion: 0.12
Nodes (14): AegisBiometric, aegisBiometricClient, AegisBiometricPluginInterface, AutofillStatusResult, BiometricAvailabilityResult, BiometricPromptResult, BiometricUnwrapResult, isNativeAndroid() (+6 more)

### Community 34 - "securityAnalyzer.ts"
Cohesion: 0.11
Nodes (22): 2026-12-17 — v1.0.3 (Instant Native-App Vault Navigation & 2,000+ Entry Performance), COMMON_COMPROMISED_PASSWORDS, isCommonPassword(), analyzeVaultHealth(), ExtractedSecret, extractSecretsFromItem(), FindingSeverity, isPredictablePattern() (+14 more)

### Community 36 - "AddEditItemModal.tsx"
Cohesion: 0.18
Nodes (15): CustomField, MpinHistoryEntry, PasswordHistoryEntry, LOWERCASE_SAVE_KEYS, UPPERCASE_SAVE_KEYS, BANK_ACCOUNT_TYPE_OPTIONS, BANK_LINKABLE_TYPES, DOCUMENT_TYPE_OPTIONS (+7 more)

### Community 37 - "KeyboardShortcutsModal.tsx"
Cohesion: 0.26
Nodes (10): DEFAULT_SHORTCUTS, formatShortcut(), getShortcuts(), resetAllShortcuts(), saveShortcut(), ShortcutAction, handleResetShortcuts(), handleSaveEdit() (+2 more)

### Community 38 - "AegisSqliteHelper"
Cohesion: 0.10
Nodes (3): AegisSqliteHelper, AutofillCredentialRecord, [1.0.9] — 2026-12-21

### Community 39 - "demoSeeder.ts"
Cohesion: 0.36
Nodes (5): createMockBinaryBlob(), seedActiveVaultWithDemoData(), DEMO_ATTACHMENTS, DEMO_FOLDERS, generateDemoVaultItems()

### Community 40 - "DexieVaultRepository"
Cohesion: 0.06
Nodes (17): AegisVault — Key Architecture & Design Decisions, MigrationStep, StorageQuotaExceededError, EncryptedVaultContainer, CreateVaultCryptoResult, validateEncryptedContainer(), createDefaultVaultRepository(), LazyTauriVaultRepository (+9 more)

### Community 41 - "VaultService"
Cohesion: 0.07
Nodes (9): SecurityAnalysisService, SecurityScoreSummary, CreateVaultInput, RecoverVaultInput, UnlockVaultInput, VaultService, AttachmentMetadata, VaultSettings (+1 more)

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

### Community 48 - "cn"
Cohesion: 0.06
Nodes (44): normalizeVaultPath(), VAULT_SCREEN_MAP, VaultRouteCache, getStorageQuotaEstimate(), SortOrder, BankingScreen(), CardsScreen(), DocumentsScreen() (+36 more)

### Community 49 - "AegisClipboardPlugin.java"
Cohesion: 0.09
Nodes (3): MainActivity, AegisClipboardPlugin, AegisFileSharePlugin

### Community 50 - "AegisVault — Changelog"
Cohesion: 0.13
Nodes (14): [1.0.10] — 2026-12-23, [1.0.6] — 2026-12-18, [1.0.7] — 2026-12-18, [1.0.8] — 2026-12-19, 2026-12-14 — Deep Repository Audit & Memory Enrichment, 2026-12-16 — Phase 1: Deep Crypto, RAM Hygiene, Worker KDF & Session Hardening, 2026-12-16 — Phase 4: Cognitive UI/UX Redesign (Stitch Design System + Semantic Tokens), 2026-12-16 — Phase 5 Track A: Cross-Browser Autofill Extension (WXT MV3) (+6 more)

### Community 51 - "AppVaultService"
Cohesion: 0.06
Nodes (22): [1.0.12] — 2026-12-24, AppVaultService, AutoBackupFlushResult, clearStagedAutoBackup(), flushPendingAutoBackup(), run(), getAutoBackupMaxDays(), getLastAutoBackupMeta() (+14 more)

### Community 52 - "background.ts"
Cohesion: 0.38
Nodes (8): ExtensionMessage, handleMessage(), lockVault(), resetAutoLockAlarm(), doesUrlMatchOrigin(), getRegistrableDomain(), isAllowedAutofillOrigin(), PUBLIC_MULTI_TLDS

### Community 53 - "WelcomeScreen"
Cohesion: 0.16
Nodes (11): [1.0.5] — 2026-12-17, 2026-12-16 — v1.0.0-rc2 Pre-Tag Hotfixes (4 Surgical Fixes), WelcomeScreen(), AssembleBlock, AssembleDirection, HIDDEN_TRANSFORM, RevealBlock(), RevealBlockProps (+3 more)

### Community 54 - "tauri.conf.json"
Cohesion: 0.11
Nodes (17): app, security, windows, build, beforeBuildCommand, beforeDevCommand, devUrl, frontendDist (+9 more)

### Community 55 - "SodiumCryptoProvider.ts"
Cohesion: 0.18
Nodes (10): executeContainerMigration(), MigrationRegistry, migrationRegistry, validateMigrationPreflight(), AeadEncryptionResult, KdfParams, cryptoProvider, WrappedBytes (+2 more)

### Community 56 - "NotesScreen"
Cohesion: 0.13
Nodes (3): getItemTypeIcon(), getItemTypeLabel(), NotesScreen()

### Community 57 - "logger"
Cohesion: 0.31
Nodes (5): LogContext, Logger, LogLevel, sanitizeContext(), SENSITIVE_KEY_PATTERNS

### Community 58 - "generateSecureId"
Cohesion: 0.20
Nodes (8): 2026-12-16 — Phase 0: Repo Cleanup, Effect Fix & Cryptographic ID Hygiene, handleSave(), validateItemRequiredFields(), handleAddChecklistItem(), handleSaveNote(), handleSave(), handleCommitImport(), generateSecureId()

### Community 59 - "vitest"
Cohesion: 0.13
Nodes (14): Folder & Route Map, @testing-library/react, @testing-library/user-event, vitest, ProtectedRoute(), RootRedirect(), inMemorySearchIndex, logger (+6 more)

### Community 60 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, build:android, build:tauri, cap:sync, dev, format, lint (+6 more)

### Community 61 - "AegisVault — Pending & Future Features Roadmap"
Cohesion: 0.14
Nodes (13): 1. Passkey Support (WebAuthn / FIDO2), 2. Scheduled Encrypted Auto-Backups, 3. Masked Email / Email Alias Integration, 4. Chrome & Firefox Extension Companion, AegisVault — Pending & Future Features Roadmap, Architecture & Technical Design, Architecture & Technical Design, Architecture & Technical Design (+5 more)

### Community 63 - "ClockPort"
Cohesion: 0.06
Nodes (19): ClockPort, SecureRandomPort, VisibilityListener, VisibilityPort, systemClock, SystemClockPort, webSecureRandom, WebSecureRandomPort (+11 more)

### Community 64 - "AttachmentRepository"
Cohesion: 0.14
Nodes (4): AttachmentRepository, EncryptedAttachmentStream, AuditRepository, EncryptedAuditEventRecord

### Community 66 - "AddEditItemModal"
Cohesion: 0.25
Nodes (5): AddEditItemModal(), addCustomField(), handleLinkedBankSelect(), handleQuickSaveBankAccount(), updateField()

### Community 68 - "jobs"
Cohesion: 0.17
Nodes (11): name, needs, runs-on, concurrency, cancel-in-progress, group, jobs, build-android (+3 more)

### Community 70 - "externalImporters.ts"
Cohesion: 0.36
Nodes (8): detectExternalFormat(), ExternalFormat, getColumnIndex(), importExternalPasswordFile(), parseCsvRows(), RFC-4180, handleFileSelect(), handleFormatChange()

### Community 73 - "StatusIndicator.tsx"
Cohesion: 0.40
Nodes (4): statusConfig, StatusIndicator, StatusIndicatorProps, StatusType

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

### Community 78 - "sharingEngine.ts"
Cohesion: 0.15
Nodes (15): BreachCheckResult, calculateSha1Hex(), checkPasswordBreachPwned(), buildSharingAad(), EncryptedSharingPackage, EncryptedSharingPackageSchema, exportSharingPackage(), importSharingPackage() (+7 more)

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

### Community 89 - "VaultItemEnvelope"
Cohesion: 0.10
Nodes (17): UnencryptedEmergencyPayload, IndexedItem, InMemorySearchIndex, SearchFilterOptions, DecryptedVaultDomain, DEFAULT_VAULT_SETTINGS, VaultItemEnvelope, VaultItemType (+9 more)

### Community 92 - "@vitejs/plugin-react"
Cohesion: 0.33
Nodes (4): vite@^6.1.0, @vitejs/plugin-react@^4.3.4, vite, @vitejs/plugin-react

### Community 93 - "Dialog.tsx"
Cohesion: 0.36
Nodes (5): acquireScrollLock(), FOCUSABLE_SELECTOR, useFocusTrap(), Sheet(), SheetProps

### Community 94 - "db.ts"
Cohesion: 0.29
Nodes (5): DB_NAME, DB_VERSION, EncryptedAttachmentRecord, EncryptedAuditRecord, EncryptedVaultRecord

### Community 95 - "env"
Cohesion: 0.33
Nodes (6): AEGIS_KEY_ALIAS, AEGIS_KEY_PASSWORD, AEGIS_KEYSTORE_PASSWORD, ANDROID_KEYSTORE_BASE64, GITHUB_TOKEN, env

### Community 96 - "sanitize.ts"
Cohesion: 0.05
Nodes (49): @tauri-apps/api@^2.13.0, @tauri-apps/api, EmergencyKitConfig, generateEmergencyKitHtml(), generateEmergencyPrintableHtml(), maskPrivateKey(), normalizeSeedPhrase(), SeedWordCount (+41 more)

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

### Community 123 - "Verified Working Core Features"
Cohesion: 0.13
Nodes (13): AutofillAuthActivity, 2026-12-16 — Phase 2: Android Hardware Keystore, Autofill v1.0 & Native Backup/Restore, 2026-12-16 — v1.0.1 (Linux WebKitGTK 60fps, Light Theme, Android Safe-Area/Biometrics, Native Auto-Backup & Extension Upgrade), AegisVault — Do Not Break (Invariants & Working Features), Non-Negotiable Security & Engineering Rules, Verified Working Core Features, AegisVault — Project Map, How Key Modules Connect (+5 more)

## Knowledge Gaps
- **7 isolated node(s):** `aegisvault`, `RFC-4180`, `RFC-6238`, `RFC-4648`, `RFC-6238` (+2 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 869 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **30 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `AppVaultService` connect `AppVaultService` to `SodiumCryptoProvider`, `app/App.tsx`, `NetworkGuard`, `AppShell.tsx`, `ref_react`, `SettingsScreen.tsx`, `vault/types.ts`, `secretGenerator.ts`, `EmergencyAccessModal.tsx`, `useUiStore`, `biometricAuth.ts`, `AddEditItemModal.tsx`, `demoSeeder.ts`, `DexieVaultRepository`, `VaultService`, `UI & Accessibility Guidelines`, `cn`, `vitest`, `VaultItemEnvelope`, `Verified Working Core Features`?**
  _High betweenness centrality (0.096) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `AppVaultService` (e.g. with `Graph-First Code Navigation (Graphify — Low-Token Discipline)` and `AegisVault — Key Architecture & Design Decisions`) actually correct?**
  _`AppVaultService` has 3 INFERRED edges - model-reasoned connections that need verification._
- **What connects `aegisvault`, `RFC-4180`, `RFC-6238` to the rest of the system?**
  _7 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `app/App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05126452494873548 - nodes in this community are weakly interconnected._
- **Why does `Verified Working Core Features` connect `Verified Working Core Features` to `SodiumCryptoProvider`, `app/App.tsx`, `AegisAutofillService.java`, `com.getcapacitor.PluginCall`, `DexieVaultRepository`, `AegisClipboardPlugin.java`, `WebClipboardPort`?**
  _High betweenness centrality (0.059) - this node is a cross-community bridge._
- **Should `NetworkGuard` be split into smaller, more focused modules?**
  _Cohesion score 0.11861861861861862 - nodes in this community are weakly interconnected._
- **Why does `How Key Modules Connect` connect `Verified Working Core Features` to `AegisAutofillService.java`, `DexieVaultRepository`, `AppVaultService`, `ClockPort`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._