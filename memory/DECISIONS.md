# AegisVault — Key Architecture & Design Decisions

1. **Envelope Encryption (VEK wrapped by Argon2id PDK + BIP39 Recovery Wrap)**
   - *Why*: Lets users rotate Master Password or recover via 24-word mnemonic in milliseconds without re-encrypting the vault/attachments.
2. **Domain-Separated Subkeys + Strict AAD (`domain-separation.ts`, `vaultCrypto.ts`)**
   - *Why*: Prevents cross-context key reuse and blocks ciphertext tampering/downgrade attacks (`v1`-only fallback).
3. **Bounded Argon2id Schema (`BoundedArgon2KdfSchema` in `vaultSerializer.ts`)**
   - *Why*: Rejects malicious backup files with extreme KDF params that would OOM low-RAM browsers or phones.
4. **Real Web Worker Argon2id (`64 MB`, `t=3`)**
   - *Why*: Keeps unlock/key derivation off the UI thread with OWASP-aligned strength matching `WelcomeScreen` claims.
5. **Unified `SqliteVaultRepository` + `DexieVaultRepository` Fallback**
   - *Why*: Native SQLite (`aegisvault.db` v3) powers fast Android autofill while Dexie IndexedDB keeps Web/PWA seamless with auto-migration.
6. **Hardware-Backed AndroidKeyStore + `BiometricPrompt.CryptoObject`**
   - *Why*: Cryptographically gates autofill key release behind `BIOMETRIC_STRONG` instead of a UI-only gate.
7. **No Offline-Brute-Forceable `localStorage` Quick PIN**
   - *Why*: Removes weak client-side PIN key wrapping from Web `localStorage`; relies on Master Password or OS-backed hardware biometrics.
8. **Strict Offline `NetworkGuard` + CSP + `sanitize.ts` + Self-Hosted WOFF2 Fonts**
   - *Why*: Guarantees zero telemetry (only HIBP k-Anonymity prefix allowed), blocks XSS/spoofed previews, and keeps typography 100% offline (`Plus Jakarta Sans` + `JetBrains Mono`).
9. **Clean Singleton (`AppVaultService`) + Zustand Micro-Stores + `BroadcastChannel` Lock**
   - *Why*: Decouples UI from crypto/storage and guarantees single-point key zeroing, `blob:` URL revocation, and multi-tab lock.
10. **Vite Dual Base Path (`./` Android vs `/AegisVault/` Pages) + Route Lazy-Splitting**
    - *Why*: Prevents blank Capacitor WebViews while cutting initial JS bundle from `1.71 MB` to `<350 KB`.
11. **Android Builds Strictly in GitHub Actions (`v*` Tags / Manual Dispatch)**
    - *Why*: Protects the 8 GB RAM CachyOS PC from heavy local Gradle builds and keeps signing keystores in GitHub Secrets.
12. **WXT Framework (MV3) for Browser Autofill**
    - *Why*: Cross-browser Chrome/Brave/Edge/Firefox extension reusing `src/security/crypto/` directly with minimal boilerplate.
13. **Tauri v2 Primary for Desktop (Electron Fallback)**
    - *Why*: Uses ~35–50 MB RAM on 8 GB machines with native SQLite + OS Keyring + Native Messaging instead of Chromium bloat.
14. **Zero-Knowledge BYO Sync**
    - *Why*: Optional encrypted-blob sync via Local Wi-Fi QR, WebDAV, or user's own Google Drive AppData so AegisVault never runs a centralized server.

15. **Hash-Only Clipboard Tracking + Step-Up Re-Auth (`WebClipboardPort.ts`, `StepUpAuthModal.tsx`)**
    - *Why*: Avoids keeping copied secrets in plaintext RAM and requires Master Password confirmation before exporting backups or creating emergency grants.
