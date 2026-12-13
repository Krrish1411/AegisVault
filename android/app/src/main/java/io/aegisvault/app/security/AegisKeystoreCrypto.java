package io.aegisvault.app.security;

import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyPermanentlyInvalidatedException;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.util.Log;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.Arrays;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Hardware-backed AndroidKeyStore cryptography utilities for AegisVault.
 * - Biometric key requires per-use BIOMETRIC_STRONG verification via BiometricPrompt.CryptoObject.
 * - Autofill storage key encrypts local SQLite credentials at rest (never plaintext on disk).
 */
public final class AegisKeystoreCrypto {

    private static final String TAG = "AegisKeystoreCrypto";
    private static final String ANDROID_KEYSTORE = "AndroidKeyStore";
    private static final String TRANSFORMATION = "AES/GCM/NoPadding";
    private static final int GCM_TAG_BITS = 128;

    public static final String BIOMETRIC_KEY_ALIAS = "aegis_biometric_master_key_v1";
    public static final String AUTOFILL_KEY_ALIAS = "aegis_autofill_storage_key_v1";
    private static final String ENCRYPTED_PREFIX = "enc_v1:";

    private AegisKeystoreCrypto() {}

    public static SecretKey getOrCreateBiometricKey(boolean forceRecreate) throws Exception {
        KeyStore ks = KeyStore.getInstance(ANDROID_KEYSTORE);
        ks.load(null);

        if (forceRecreate && ks.containsAlias(BIOMETRIC_KEY_ALIAS)) {
            ks.deleteEntry(BIOMETRIC_KEY_ALIAS);
        }

        if (ks.containsAlias(BIOMETRIC_KEY_ALIAS)) {
            SecretKey existing = (SecretKey) ks.getKey(BIOMETRIC_KEY_ALIAS, null);
            if (existing != null) {
                return existing;
            }
        }

        KeyGenerator keyGenerator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE);
        KeyGenParameterSpec.Builder builder = new KeyGenParameterSpec.Builder(
                BIOMETRIC_KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT
        )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .setUserAuthenticationRequired(true);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            builder.setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG);
        } else {
            builder.setUserAuthenticationValidityDurationSeconds(-1);
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            builder.setInvalidatedByBiometricEnrollment(true);
        }

        keyGenerator.init(builder.build());
        return keyGenerator.generateKey();
    }

    public static void deleteBiometricKey() {
        try {
            KeyStore ks = KeyStore.getInstance(ANDROID_KEYSTORE);
            ks.load(null);
            if (ks.containsAlias(BIOMETRIC_KEY_ALIAS)) {
                ks.deleteEntry(BIOMETRIC_KEY_ALIAS);
            }
        } catch (Exception e) {
            Log.w(TAG, "Failed to delete biometric keystore entry");
        }
    }

    public static Cipher initBiometricEncryptCipher() throws Exception {
        SecretKey key = getOrCreateBiometricKey(true);
        Cipher cipher = Cipher.getInstance(TRANSFORMATION);
        cipher.init(Cipher.ENCRYPT_MODE, key);
        return cipher;
    }

    public static Cipher initBiometricDecryptCipher(byte[] iv) throws Exception {
        KeyStore ks = KeyStore.getInstance(ANDROID_KEYSTORE);
        ks.load(null);
        SecretKey key = (SecretKey) ks.getKey(BIOMETRIC_KEY_ALIAS, null);
        if (key == null) {
            throw new IllegalStateException("Biometric Keystore key missing");
        }
        Cipher cipher = Cipher.getInstance(TRANSFORMATION);
        try {
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(GCM_TAG_BITS, iv));
        } catch (KeyPermanentlyInvalidatedException e) {
            deleteBiometricKey();
            throw e;
        }
        return cipher;
    }

    private static synchronized SecretKey getOrCreateAutofillKey() throws Exception {
        KeyStore ks = KeyStore.getInstance(ANDROID_KEYSTORE);
        ks.load(null);
        if (ks.containsAlias(AUTOFILL_KEY_ALIAS)) {
            SecretKey existing = (SecretKey) ks.getKey(AUTOFILL_KEY_ALIAS, null);
            if (existing != null) {
                return existing;
            }
        }

        KeyGenerator keyGenerator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE);
        KeyGenParameterSpec.Builder builder = new KeyGenParameterSpec.Builder(
                AUTOFILL_KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT
        )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .setUserAuthenticationRequired(false);

        keyGenerator.init(builder.build());
        return keyGenerator.generateKey();
    }

    /**
     * Encrypts a credential secret for local SQLite storage using AndroidKeyStore AES-256-GCM.
     */
    public static String encryptAutofillSecret(String plaintext) {
        if (plaintext == null || plaintext.isEmpty()) {
            return "";
        }
        byte[] plainBytes = plaintext.getBytes(StandardCharsets.UTF_8);
        try {
            SecretKey key = getOrCreateAutofillKey();
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(Cipher.ENCRYPT_MODE, key);
            byte[] iv = cipher.getIV();
            byte[] ciphertext = cipher.doFinal(plainBytes);
            String ivB64 = Base64.encodeToString(iv, Base64.NO_WRAP);
            String ctB64 = Base64.encodeToString(ciphertext, Base64.NO_WRAP);
            return ENCRYPTED_PREFIX + ivB64 + ":" + ctB64;
        } catch (Exception e) {
            Log.e(TAG, "Failed to encrypt autofill secret with AndroidKeyStore");
            throw new IllegalStateException("Keystore encryption failed", e);
        } finally {
            Arrays.fill(plainBytes, (byte) 0);
        }
    }

    /**
     * Decrypts a stored SQLite credential secret. Fails closed on unencrypted or tampered records.
     */
    public static String decryptAutofillSecret(String stored) {
        if (stored == null || stored.isEmpty()) {
            return "";
        }
        if (!stored.startsWith(ENCRYPTED_PREFIX)) {
            // Fail closed: reject legacy plaintext rows
            Log.w(TAG, "Rejected non-encrypted legacy secret record");
            return "";
        }
        String body = stored.substring(ENCRYPTED_PREFIX.length());
        int sep = body.indexOf(':');
        if (sep <= 0 || sep >= body.length() - 1) {
            return "";
        }
        byte[] iv = Base64.decode(body.substring(0, sep), Base64.NO_WRAP);
        byte[] ciphertext = Base64.decode(body.substring(sep + 1), Base64.NO_WRAP);
        byte[] plainBytes = null;
        try {
            SecretKey key = getOrCreateAutofillKey();
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(GCM_TAG_BITS, iv));
            plainBytes = cipher.doFinal(ciphertext);
            return new String(plainBytes, StandardCharsets.UTF_8);
        } catch (Exception e) {
            Log.e(TAG, "Failed to decrypt autofill secret");
            return "";
        } finally {
            if (plainBytes != null) {
                Arrays.fill(plainBytes, (byte) 0);
            }
        }
    }
}
