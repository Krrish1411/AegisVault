# AegisVault — Do Not Break

## Working Features (Verified Baseline)
- **Vault Lifecycle & 4 Unlock Methods**: Create vault (12+ char Master Password policy), unlock via Master Password, 24-word BIP39 recovery phrase, Quick PIN v2 (6–12 digits), or Android hardware biometrics (`BIOMETRIC_STRONG`), instant Master Password rotation (VEK re-wrap), and full key/search-index scrubbing on lock.
- **Multi-Vault Spaces & 29 Vault Item Types**: Single encrypted container supports multiple `VaultRecord` spaces (`VaultSwitcher` + `'all'` view) and 29 item types: `login`, `email`, `application`, `bank_login`, `bank_account`, `bank_profile`, `debit_card`, `credit_card`, `upi`, `upi_pin`, `atm_pin`, `identity`, `address`, `pan`, `aadhaar`, `passport`, `driving_license`, `voter_id`, `tax_id`, `insurance`, `emergency_contact`, `secure_note`, `totp`, `api_key`, `ssh_key`, `wallet_seed`, `private_key`, `document`, `custom`.
- **Specialized Screens & Workflows**:
  - **Passwords & TOTP**: Live RFC 6238 TOTP countdown (`SHA1`/`SHA256`/`SHA512`, `otpauth://` parsing), password history restore/clear, 1-click Quick Generate in `AddEditPasswordModal`.
  - **Banking, Cards & Identity**: Indian NetBanking/IFSC/UPI/MPIN fields, 3D card preview with Luhn & issuer detection, Indian KYC masking (Aadhaar/PAN), and offline Burner Persona generator.
  - **Documents & Notes**: Encrypted file attachments up to 50 MB with SHA-256 verification and safe preview; Markdown notes with folders, interactive checklists, and 2-way item linking.
  - **Security Center & Generators**: Offline health scan across 11 credential-bearing item types (weak, reused, common, predictable, old, expired, missing 2FA), opt-in HIBP k-Anonymity breach check, and CSPRNG password/passphrase/PIN generator.
  - **Backups, Sharing, Importers & Emergency**: `.aegisvault` encrypted export/import (including attachments), ephemeral passphrase sharing, RFC 4180 CSV/JSON importer (13 formats: Bitwarden JSON/CSV, 1Password, LastPass, Dashlane, KeePass, Chrome, Firefox, Safari, Proton, RoboForm, Enpass, generic/browser CSV), printable Emergency Kit, Emergency Access grants/wait-periods, and format migration registry.
  - **UX & Customization**: `AppShell` (`lg` 1024px breakpoint), 5-tab `MobileBottomNav`, `CommandPalette` (`Cmd/Ctrl+K`), customizable shortcuts (`shortcutEngine.ts`), `simple`/`advanced` mode toggle, and 6 theme palettes (`cyan`, `proton`, `indigo`, `pine`, `slate`, `amber`) in dark/light/system.
- **Android Native Integration**: SQLite v3 (`aegisvault.db`) with auto-migration from Dexie, Keystore-encrypted `autofill_index`, biometric-gated `AutofillAuthActivity`, `SaveInfo` capture -> `CapturedCredentialsBanner`, inline password generator dataset, `FLAG_SECURE`, and `onStop()` system lock.

## Critical Flows & Strict Invariants
1. **Zero-Knowledge Cryptography & Compatibility**:
   - Preserve Argon2id KDF (64 MB / 2 iterations), XChaCha20-Poly1305 AEAD, domain-separated subkeys (`DOMAIN_CONTEXTS`), AAD bindings (`buildKeyWrapAad`, `buildPayloadAad`, export/sharing/Quick PIN AAD), and legacy v1 decryption fallbacks in `vaultCrypto.ts`.
   - Keep `BoundedArgon2KdfSchema` bounds in `vaultSerializer.ts` to prevent untrusted import/backup DoS.
   - Always zero sensitive keys/buffers with `cryptoProvider.memzero(...)` and clear `inMemorySearchIndex` on lock or purge.
2. **Offline Isolation, XSS & Secret-Redaction Safety**:
   - Keep `networkGuard` active (`fetch`, `XHR`, `sendBeacon` blocked except same-origin, localhost, and `api.pwnedpasswords.com`) and maintain the strict CSP in `index.html`.
   - Route external links through `sanitizeExternalUrl`, printable HTML through `escapeHtml` + `openPrintableHtmlSafely`, and file previews through `createSafeAttachmentPreview` (`src/lib/security/sanitize.ts`).
   - Keep `logger.ts` secret-key redaction (`[REDACTED_SECRET]`) and `WebClipboardPort` auto-clear timer intact; never log plaintext secrets or keys.
3. **Device Auth, Routing & Android Keystore Security**:
   - Never store raw biometric keys, vault keys, or plaintext autofill/captured secrets in `localStorage`, SQLite, or logs.
   - Quick PIN v2 (`deviceAuth.ts`) must preserve Argon2id + trivial-PIN blocking + 3-attempt lockout; Biometrics must keep `BIOMETRIC_STRONG` + `AndroidKeyStore` `CryptoObject` binding (`promptBiometric` stays fail-closed).
   - Keep `AegisSqliteHelper` strict host/registrable-domain matching (`PUBLIC_MULTI_TLDS` prevents subdomain spoofing) and keep `backup_rules.xml` / `data_extraction_rules.xml` excluding databases, sharedprefs, files, and WebView data.
   - Keep `ProtectedRoute` / `RootRedirect` enforcing auth state before rendering vault screens.
4. **Accessibility, UI, Build & Environment Rules**:
   - Preserve `useFocusTrap` (`Dialog`/`Sheet`), reference-counted `scrollLock`, `Input` ARIA error linking (`aria-invalid`/`aria-describedby`), >=44px mobile touch targets, >=16px mobile inputs, and `tabular-nums`.
   - Keep `vite.config.ts` `base: './'` for `--mode android` and `/AegisVault/` for `GITHUB_ACTIONS`.
   - **Never run local Gradle/APK builds** on this 8 GB RAM PC — APK builds run only in GitHub Actions (`v*` tags or manual `workflow_dispatch`); never commit `*.keystore`, `*.jks`, or `keystore.properties`.
   - Keep `npm run typecheck`, `npm run lint` (`--max-warnings 0`), and `npm test` (`vitest run`) green after every change.
