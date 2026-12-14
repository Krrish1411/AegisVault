# AegisVault — Key Architecture & Design Decisions

1. **Envelope Encryption (VEK wrapped by Argon2id PDK + BIP39 Recovery Wrap)**
   - *Why*: Lets users change their Master Password or recover via 24-word mnemonic in milliseconds without re-encrypting the entire vault or attachments.
2. **Domain-Separated Subkeys + Explicit AAD (`domain-separation.ts`, `vaultCrypto.ts`)**
   - *Why*: Prevents cross-context key reuse and binds ciphertext to format version, crypto profile, and KDF metadata to block tampering/downgrade attacks.
3. **Bounded Argon2id Schema (`BoundedArgon2KdfSchema` in `vaultSerializer.ts`)**
   - *Why*: Rejects untrusted backup/import containers with extreme memory/iteration parameters that could crash low-RAM browsers or mobile devices.
4. **Unified `SqliteVaultRepository` with `DexieVaultRepository` Fallback**
   - *Why*: Uses native SQLite (`aegisvault.db`) on Android for fast autofill queries and reliable persistence while keeping IndexedDB (Dexie) seamless on Web/PWA with automatic migration.
5. **AndroidKeyStore AES-GCM + Biometric-Gated `AutofillAuthActivity`**
   - *Why*: Keeps autofill secrets encrypted at rest in SQLite and forces per-fill `BIOMETRIC_STRONG` / device verification before releasing credentials to other apps.
6. **Quick PIN v2 with Argon2id + 3-Strike Lockout (`deviceAuth.ts`)**
   - *Why*: Replaces fast brute-forceable PBKDF2 PINs with memory-hard Argon2id (32 MB) and wipes the wrapped key after 3 wrong guesses, falling back to Master Password.
7. **Strict Offline `NetworkGuard` + CSP + `sanitize.ts` Helpers**
   - *Why*: Enforces zero-telemetry offline guarantees (only HIBP k-Anonymity prefix requests allowed) and blocks XSS via unsafe URLs, printable HTML, or spoofed PDF/SVG attachments.
8. **Clean Singleton Orchestrator (`AppVaultService`) + Zustand Micro-Stores**
   - *Why*: Keeps UI screens decoupled from crypto/storage internals and ensures locking the vault clears keys and search tokens in one place.
9. **Android APK Builds Restricted to GitHub Actions (`v*` Tags / Manual Dispatch)**
   - *Why*: Protects the user's 8 GB RAM CachyOS machine from heavy local Gradle/JDK builds and keeps release signing keystores strictly in GitHub Secrets.
10. **Vite Dual Base Path (`./` for Android vs `/AegisVault/` for GitHub Pages)**
    - *Why*: Prevents blank white screens in Capacitor's local WebView while keeping SPA routing working under the GitHub Pages subpath.
