package io.aegisvault.app.security;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyPermanentlyInvalidatedException;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.util.Log;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.security.SecureRandom;
import java.util.Arrays;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.Mac;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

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
    public static final String AUTOFILL_AUTH_KEY_ALIAS = "aegis_autofill_auth_key_v2";
    private static final String ENCRYPTED_PREFIX = "enc_v1:";
    private static final String ENCRYPTED_V2_PREFIX = "enc_v2:";
    private static final String PREFS_AUTOFILL_KEYS = "aegis_autofill_keystore_prefs";
    private static final String PREF_WRAPPED_DATA_KEY_IV = "wrapped_data_key_iv";
    private static final String PREF_WRAPPED_DATA_KEY_CT = "wrapped_data_key_ct";

    private static final String CREDENTIAL_HMAC_KEY_ALIAS = "aegis_credential_hmac_key_v1";
    private static byte[] inMemoryAutofillDataKey = null;
    private static byte[] inMemoryCredentialHmacKey = null;

    private AegisKeystoreCrypto() {}

    /**
     * Keyed hash used to notice that a login is already saved.
     * The key comes from AndroidKeyStore, so a copied database can't be used to test password guesses.
     */
    public static synchronized byte[] credentialHmac(byte[] data) throws Exception {
        if (inMemoryCredentialHmacKey == null) {
            KeyStore ks = KeyStore.getInstance(ANDROID_KEYSTORE);
            ks.load(null);
            SecretKey deviceKey = (SecretKey) ks.getKey(CREDENTIAL_HMAC_KEY_ALIAS, null);
            if (deviceKey == null) {
                KeyGenerator generator = KeyGenerator.getInstance(
                        KeyProperties.KEY_ALGORITHM_HMAC_SHA256, ANDROID_KEYSTORE);
                generator.init(new KeyGenParameterSpec.Builder(
                        CREDENTIAL_HMAC_KEY_ALIAS, KeyProperties.PURPOSE_SIGN).build());
                deviceKey = generator.generateKey();
            }
            Mac deviceMac = Mac.getInstance("HmacSHA256");
            deviceMac.init(deviceKey);
            // One Keystore call per app start. Hashing a whole vault with it directly would be slow.
            inMemoryCredentialHmacKey = deviceMac.doFinal(
                    "aegis-credential-hash-v1".getBytes(StandardCharsets.UTF_8));
        }
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(inMemoryCredentialHmacKey, "HmacSHA256"));
        return mac.doFinal(data);
    }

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

    /**
     * Hardware-gated key for unwrapping the autofill data key via BiometricPrompt.CryptoObject.
     */
    public static SecretKey getOrCreateAutofillAuthKey(boolean forceRecreate) throws Exception {
        KeyStore ks = KeyStore.getInstance(ANDROID_KEYSTORE);
        ks.load(null);

        if (forceRecreate && ks.containsAlias(AUTOFILL_AUTH_KEY_ALIAS)) {
            ks.deleteEntry(AUTOFILL_AUTH_KEY_ALIAS);
        }

        if (ks.containsAlias(AUTOFILL_AUTH_KEY_ALIAS)) {
            SecretKey existing = (SecretKey) ks.getKey(AUTOFILL_AUTH_KEY_ALIAS, null);
            if (existing != null) {
                return existing;
            }
        }

        KeyGenerator keyGenerator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE);
        KeyGenParameterSpec.Builder builder = new KeyGenParameterSpec.Builder(
                AUTOFILL_AUTH_KEY_ALIAS,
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

    public static void clearAutofillAuthKey(Context context) {
        try {
            KeyStore ks = KeyStore.getInstance(ANDROID_KEYSTORE);
            ks.load(null);
            if (ks.containsAlias(AUTOFILL_AUTH_KEY_ALIAS)) {
                ks.deleteEntry(AUTOFILL_AUTH_KEY_ALIAS);
            }
        } catch (Exception e) {
            Log.w(TAG, "Failed to delete autofill auth keystore entry");
        }
        if (context != null) {
            context.getSharedPreferences(PREFS_AUTOFILL_KEYS, Context.MODE_PRIVATE)
                    .edit()
                    .remove(PREF_WRAPPED_DATA_KEY_IV)
                    .remove(PREF_WRAPPED_DATA_KEY_CT)
                    .apply();
        }
        if (inMemoryAutofillDataKey != null) {
            Arrays.fill(inMemoryAutofillDataKey, (byte) 0);
            inMemoryAutofillDataKey = null;
        }
    }

    public static boolean hasWrappedAutofillDataKey(Context context) {
        if (context == null) return false;
        SharedPreferences prefs = context.getSharedPreferences(PREFS_AUTOFILL_KEYS, Context.MODE_PRIVATE);
        return prefs.contains(PREF_WRAPPED_DATA_KEY_IV) && prefs.contains(PREF_WRAPPED_DATA_KEY_CT);
    }

    public static byte[] getWrappedAutofillDataKeyIv(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_AUTOFILL_KEYS, Context.MODE_PRIVATE);
        String ivB64 = prefs.getString(PREF_WRAPPED_DATA_KEY_IV, null);
        return ivB64 != null ? Base64.decode(ivB64, Base64.NO_WRAP) : null;
    }

    public static Cipher initAutofillDecryptCipher(byte[] iv) throws Exception {
        KeyStore ks = KeyStore.getInstance(ANDROID_KEYSTORE);
        ks.load(null);
        SecretKey key = (SecretKey) ks.getKey(AUTOFILL_AUTH_KEY_ALIAS, null);
        if (key == null) {
            throw new IllegalStateException("Autofill auth Keystore key missing");
        }
        Cipher cipher = Cipher.getInstance(TRANSFORMATION);
        try {
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(GCM_TAG_BITS, iv));
        } catch (KeyPermanentlyInvalidatedException e) {
            throw e;
        }
        return cipher;
    }

    public static Cipher initAutofillEncryptCipher() throws Exception {
        SecretKey key = getOrCreateAutofillAuthKey(true);
        Cipher cipher = Cipher.getInstance(TRANSFORMATION);
        cipher.init(Cipher.ENCRYPT_MODE, key);
        return cipher;
    }

    public static void storeWrappedAutofillDataKey(Context context, Cipher authenticatedEncryptCipher) throws Exception {
        byte[] dataKey = new byte[32];
        new SecureRandom().nextBytes(dataKey);
        try {
            byte[] iv = authenticatedEncryptCipher.getIV();
            byte[] wrapped = authenticatedEncryptCipher.doFinal(dataKey);
            context.getSharedPreferences(PREFS_AUTOFILL_KEYS, Context.MODE_PRIVATE)
                    .edit()
                    .putString(PREF_WRAPPED_DATA_KEY_IV, Base64.encodeToString(iv, Base64.NO_WRAP))
                    .putString(PREF_WRAPPED_DATA_KEY_CT, Base64.encodeToString(wrapped, Base64.NO_WRAP))
                    .apply();
            if (inMemoryAutofillDataKey != null) {
                Arrays.fill(inMemoryAutofillDataKey, (byte) 0);
            }
            inMemoryAutofillDataKey = Arrays.copyOf(dataKey, dataKey.length);
        } finally {
            Arrays.fill(dataKey, (byte) 0);
        }
    }

    public static byte[] unwrapAutofillDataKey(Context context, Cipher authenticatedDecryptCipher) throws Exception {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_AUTOFILL_KEYS, Context.MODE_PRIVATE);
        String ctB64 = prefs.getString(PREF_WRAPPED_DATA_KEY_CT, null);
        if (ctB64 == null) {
            throw new IllegalStateException("Wrapped autofill data key missing");
        }
        byte[] wrapped = Base64.decode(ctB64, Base64.NO_WRAP);
        return authenticatedDecryptCipher.doFinal(wrapped);
    }

    public static String decryptAutofillSecretWithDataKey(String stored, byte[] dataKey) {
        if (stored == null || stored.isEmpty()) {
            return "";
        }
        if (stored.startsWith(ENCRYPTED_PREFIX)) {
            return decryptAutofillSecret(stored);
        }
        if (!stored.startsWith(ENCRYPTED_V2_PREFIX) || dataKey == null || dataKey.length != 32) {
            return "";
        }
        String body = stored.substring(ENCRYPTED_V2_PREFIX.length());
        int sep = body.indexOf(':');
        if (sep <= 0 || sep >= body.length() - 1) {
            return "";
        }
        byte[] iv = Base64.decode(body.substring(0, sep), Base64.NO_WRAP);
        byte[] ciphertext = Base64.decode(body.substring(sep + 1), Base64.NO_WRAP);
        byte[] plainBytes = null;
        try {
            SecretKeySpec keySpec = new SecretKeySpec(dataKey, "AES");
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(Cipher.DECRYPT_MODE, keySpec, new GCMParameterSpec(GCM_TAG_BITS, iv));
            plainBytes = cipher.doFinal(ciphertext);
            return new String(plainBytes, StandardCharsets.UTF_8);
        } catch (Exception e) {
            Log.e(TAG, "Failed to decrypt v2 autofill secret");
            return "";
        } finally {
            if (plainBytes != null) {
                Arrays.fill(plainBytes, (byte) 0);
            }
        }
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
            if (inMemoryAutofillDataKey != null && inMemoryAutofillDataKey.length == 32) {
                SecretKeySpec keySpec = new SecretKeySpec(inMemoryAutofillDataKey, "AES");
                Cipher cipher = Cipher.getInstance(TRANSFORMATION);
                cipher.init(Cipher.ENCRYPT_MODE, keySpec);
                byte[] iv = cipher.getIV();
                byte[] ciphertext = cipher.doFinal(plainBytes);
                return ENCRYPTED_V2_PREFIX
                        + Base64.encodeToString(iv, Base64.NO_WRAP)
                        + ":"
                        + Base64.encodeToString(ciphertext, Base64.NO_WRAP);
            }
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
