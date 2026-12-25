package io.aegisvault.app.biometric;

import android.app.StatusBarManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.drawable.Icon;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.security.keystore.KeyPermanentlyInvalidatedException;
import android.util.Base64;
import android.util.Log;
import android.view.autofill.AutofillManager;

import androidx.annotation.NonNull;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.FragmentActivity;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.Arrays;
import java.util.concurrent.Executor;

import javax.crypto.Cipher;

import io.aegisvault.app.R;
import io.aegisvault.app.autofill.AegisQuickFillTileService;
import io.aegisvault.app.security.AegisKeystoreCrypto;

/**
 * Hardware-backed Biometric & System Integration Plugin for AegisVault.
 * Exclusively binds BIOMETRIC_STRONG hardware biometrics to an AndroidKeyStore Cipher
 * via BiometricPrompt.CryptoObject. No vault keys are ever stored in WebView localStorage.
 */
@CapacitorPlugin(name = "AegisBiometric")
public class AegisBiometricPlugin extends Plugin {

    private static final String TAG = "AegisBiometricPlugin";
    private static final String PREFS_NAME = "aegis_biometric_keystore_prefs";
    private static final String PREF_WRAPPED_VAULT_KEY = "wrapped_vault_key_b64";
    private static final String PREF_WRAPPED_IV = "wrapped_vault_key_iv_b64";
    public static final String AUTOFILL_PREFS_NAME = "aegis_autofill_prefs";
    public static final String KEY_AUTOFILL_GEN_LENGTH = "autofill_gen_length";
    public static final int DEFAULT_AUTOFILL_GEN_LENGTH = 20;
    public static final String KEY_AUTOFILL_PRIVACY_MASK = "autofill_privacy_mask";
    public static final boolean DEFAULT_AUTOFILL_PRIVACY_MASK = true;

    private BiometricPrompt activePrompt;
    private PluginCall pendingBiometricCall;

    private SharedPreferences getBioPrefs() {
        return getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    private void purgeStoredBiometricMaterial() {
        getBioPrefs().edit().clear().apply();
        AegisKeystoreCrypto.deleteBiometricKey();
        AegisKeystoreCrypto.clearAutofillAuthKey(getContext());
    }

    @Override
    protected void handleOnPause() {
        super.handleOnPause();
        if (activePrompt != null) {
            try {
                activePrompt.cancelAuthentication();
            } catch (Exception ignored) {}
            activePrompt = null;
        }
        if (pendingBiometricCall != null) {
            pendingBiometricCall.reject("Authentication cancelled because app went to background", "USER_CANCELLED");
            pendingBiometricCall = null;
        }
    }

    @PluginMethod
    public void checkBiometricAvailability(PluginCall call) {
        JSObject ret = new JSObject();
        try {
            BiometricManager biometricManager = BiometricManager.from(getContext());
            int canAuth = biometricManager.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG);

            boolean available = (canAuth == BiometricManager.BIOMETRIC_SUCCESS);
            String reason;

            switch (canAuth) {
                case BiometricManager.BIOMETRIC_SUCCESS:
                    reason = "AVAILABLE";
                    break;
                case BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE:
                    reason = "NO_HARDWARE";
                    break;
                case BiometricManager.BIOMETRIC_ERROR_HW_UNAVAILABLE:
                    reason = "HARDWARE_UNAVAILABLE";
                    break;
                case BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED:
                    reason = "NOT_ENROLLED";
                    break;
                case BiometricManager.BIOMETRIC_STATUS_UNKNOWN:
                default:
                    reason = "UNKNOWN";
                    break;
            }

            ret.put("available", available);
            ret.put("reason", reason);
            ret.put("biometryType", available ? "biometric" : "none");
            call.resolve(ret);
        } catch (Exception e) {
            Log.e(TAG, "Error checking biometric availability", e);
            ret.put("available", false);
            ret.put("reason", "UNKNOWN");
            ret.put("biometryType", "none");
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void hasBiometricVaultKey(PluginCall call) {
        SharedPreferences prefs = getBioPrefs();
        boolean configured = prefs.contains(PREF_WRAPPED_VAULT_KEY) && prefs.contains(PREF_WRAPPED_IV);
        JSObject ret = new JSObject();
        ret.put("configured", configured);
        call.resolve(ret);
    }

    @PluginMethod
    public void clearBiometricVaultKey(PluginCall call) {
        purgeStoredBiometricMaterial();
        JSObject ret = new JSObject();
        ret.put("success", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void bindAutofillAuthKey(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                if (!(getActivity() instanceof FragmentActivity)) {
                    JSObject err = new JSObject();
                    err.put("success", false);
                    err.put("error", "Activity must be a FragmentActivity");
                    call.resolve(err);
                    return;
                }

                Cipher encCipher = AegisKeystoreCrypto.initAutofillEncryptCipher();
                FragmentActivity activity = (FragmentActivity) getActivity();
                Executor executor = ContextCompat.getMainExecutor(activity);

                BiometricPrompt.PromptInfo promptInfo = new BiometricPrompt.PromptInfo.Builder()
                        .setTitle("Bind Hardware Autofill Key")
                        .setSubtitle("Verify biometrics to seal autofill secrets in Android Keystore")
                        .setNegativeButtonText("Cancel")
                        .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG)
                        .build();

                BiometricPrompt biometricPrompt = new BiometricPrompt(activity, executor,
                        new BiometricPrompt.AuthenticationCallback() {
                            @Override
                            public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                                super.onAuthenticationSucceeded(result);
                                activePrompt = null;
                                pendingBiometricCall = null;
                                try {
                                    Cipher authCipher = result.getCryptoObject() != null
                                            ? result.getCryptoObject().getCipher()
                                            : null;
                                    if (authCipher == null) {
                                        JSObject err = new JSObject();
                                        err.put("success", false);
                                        err.put("error", "Hardware CryptoObject missing");
                                        call.resolve(err);
                                        return;
                                    }
                                    AegisKeystoreCrypto.storeWrappedAutofillDataKey(getContext(), authCipher);
                                    JSObject ret = new JSObject();
                                    ret.put("success", true);
                                    call.resolve(ret);
                                } catch (Exception e) {
                                    JSObject err = new JSObject();
                                    err.put("success", false);
                                    err.put("error", e.getMessage());
                                    call.resolve(err);
                                }
                            }

                            @Override
                            public void onAuthenticationError(int errorCode, @NonNull CharSequence errString) {
                                super.onAuthenticationError(errorCode, errString);
                                activePrompt = null;
                                pendingBiometricCall = null;
                                JSObject err = new JSObject();
                                err.put("success", false);
                                err.put("error", errString.toString());
                                call.resolve(err);
                            }
                        });

                activePrompt = biometricPrompt;
                pendingBiometricCall = call;
                biometricPrompt.authenticate(promptInfo, new BiometricPrompt.CryptoObject(encCipher));
            } catch (Exception e) {
                JSObject err = new JSObject();
                err.put("success", false);
                err.put("error", e.getMessage());
                call.resolve(err);
            }
        });
    }

    @PluginMethod
    public void wrapSecretWithBiometric(PluginCall call) {
        String secretBase64 = call.getString("secretBase64");
        if (secretBase64 == null || secretBase64.isEmpty()) {
            call.reject("secretBase64 is required");
            return;
        }

        getActivity().runOnUiThread(() -> {
            try {
                if (!(getActivity() instanceof FragmentActivity)) {
                    call.reject("Activity must be a FragmentActivity");
                    return;
                }

                Cipher cipher = AegisKeystoreCrypto.initBiometricEncryptCipher();
                FragmentActivity activity = (FragmentActivity) getActivity();
                Executor executor = ContextCompat.getMainExecutor(activity);

                String title = call.getString("title", "Enable Biometric Unlock");
                String subtitle = call.getString("subtitle", "Verify fingerprint or face to seal vault key in Android Keystore");
                String negativeButtonText = call.getString("negativeButtonText", "Cancel");

                BiometricPrompt.PromptInfo promptInfo = new BiometricPrompt.PromptInfo.Builder()
                        .setTitle(title)
                        .setSubtitle(subtitle)
                        .setNegativeButtonText(negativeButtonText)
                        .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG)
                        .build();

                BiometricPrompt biometricPrompt = new BiometricPrompt(activity, executor,
                        new BiometricPrompt.AuthenticationCallback() {
                            @Override
                            public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                                super.onAuthenticationSucceeded(result);
                                activePrompt = null;
                                pendingBiometricCall = null;
                                byte[] rawSecret = null;
                                try {
                                    Cipher authCipher = result.getCryptoObject() != null
                                            ? result.getCryptoObject().getCipher()
                                            : null;
                                    if (authCipher == null) {
                                        call.reject("Hardware CryptoObject missing");
                                        return;
                                    }

                                    rawSecret = Base64.decode(secretBase64, Base64.NO_WRAP);
                                    byte[] encrypted = authCipher.doFinal(rawSecret);
                                    byte[] iv = authCipher.getIV();

                                    getBioPrefs().edit()
                                            .putString(PREF_WRAPPED_VAULT_KEY, Base64.encodeToString(encrypted, Base64.NO_WRAP))
                                            .putString(PREF_WRAPPED_IV, Base64.encodeToString(iv, Base64.NO_WRAP))
                                            .apply();

                                    JSObject ret = new JSObject();
                                    ret.put("success", true);
                                    call.resolve(ret);
                                } catch (Exception e) {
                                    Log.e(TAG, "Failed encrypting vault key under biometric CryptoObject", e);
                                    purgeStoredBiometricMaterial();
                                    JSObject ret = new JSObject();
                                    ret.put("success", false);
                                    ret.put("error", "Hardware biometric encryption failed");
                                    call.resolve(ret);
                                } finally {
                                    if (rawSecret != null) {
                                        Arrays.fill(rawSecret, (byte) 0);
                                    }
                                }
                            }

                            @Override
                            public void onAuthenticationError(int errorCode, @NonNull CharSequence errString) {
                                super.onAuthenticationError(errorCode, errString);
                                activePrompt = null;
                                pendingBiometricCall = null;
                                JSObject ret = new JSObject();
                                ret.put("success", false);
                                ret.put("error", errString.toString());
                                ret.put("errorCode", errorCode);
                                call.resolve(ret);
                            }
                        });

                activePrompt = biometricPrompt;
                pendingBiometricCall = call;
                biometricPrompt.authenticate(promptInfo, new BiometricPrompt.CryptoObject(cipher));
            } catch (Exception e) {
                Log.e(TAG, "Exception during wrapSecretWithBiometric", e);
                JSObject ret = new JSObject();
                ret.put("success", false);
                ret.put("error", e.getMessage());
                call.resolve(ret);
            }
        });
    }

    @PluginMethod
    public void unwrapSecretWithBiometric(PluginCall call) {
        SharedPreferences prefs = getBioPrefs();
        String encryptedB64 = prefs.getString(PREF_WRAPPED_VAULT_KEY, null);
        String ivB64 = prefs.getString(PREF_WRAPPED_IV, null);

        if (encryptedB64 == null || ivB64 == null) {
            JSObject ret = new JSObject();
            ret.put("success", false);
            ret.put("error", "Biometric unlock is not configured on this device");
            call.resolve(ret);
            return;
        }

        getActivity().runOnUiThread(() -> {
            try {
                if (!(getActivity() instanceof FragmentActivity)) {
                    call.reject("Activity must be a FragmentActivity");
                    return;
                }

                byte[] iv = Base64.decode(ivB64, Base64.NO_WRAP);
                byte[] encryptedBytes = Base64.decode(encryptedB64, Base64.NO_WRAP);
                Cipher cipher;
                try {
                    cipher = AegisKeystoreCrypto.initBiometricDecryptCipher(iv);
                } catch (KeyPermanentlyInvalidatedException e) {
                    purgeStoredBiometricMaterial();
                    JSObject ret = new JSObject();
                    ret.put("success", false);
                    ret.put("invalidated", true);
                    ret.put("error", "Device biometrics changed. Please unlock with your Master Password and re-enable biometrics.");
                    call.resolve(ret);
                    return;
                }

                FragmentActivity activity = (FragmentActivity) getActivity();
                Executor executor = ContextCompat.getMainExecutor(activity);

                String title = call.getString("title", "AegisVault Unlock");
                String subtitle = call.getString("subtitle", "Verify fingerprint or face to decrypt your vault");
                String negativeButtonText = call.getString("negativeButtonText", "Use password");

                BiometricPrompt.PromptInfo promptInfo = new BiometricPrompt.PromptInfo.Builder()
                        .setTitle(title)
                        .setSubtitle(subtitle)
                        .setNegativeButtonText(negativeButtonText)
                        .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG)
                        .build();

                BiometricPrompt biometricPrompt = new BiometricPrompt(activity, executor,
                        new BiometricPrompt.AuthenticationCallback() {
                            @Override
                            public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                                super.onAuthenticationSucceeded(result);
                                activePrompt = null;
                                pendingBiometricCall = null;
                                byte[] decrypted = null;
                                try {
                                    Cipher authCipher = result.getCryptoObject() != null
                                            ? result.getCryptoObject().getCipher()
                                            : null;
                                    if (authCipher == null) {
                                        call.reject("Hardware CryptoObject missing");
                                        return;
                                    }

                                    decrypted = authCipher.doFinal(encryptedBytes);
                                    JSObject ret = new JSObject();
                                    ret.put("success", true);
                                    ret.put("secretBase64", Base64.encodeToString(decrypted, Base64.NO_WRAP));
                                    call.resolve(ret);
                                } catch (Exception e) {
                                    Log.e(TAG, "Failed decrypting vault key under biometric CryptoObject", e);
                                    JSObject ret = new JSObject();
                                    ret.put("success", false);
                                    ret.put("error", "Biometric key unwrap failed");
                                    call.resolve(ret);
                                } finally {
                                    if (decrypted != null) {
                                        Arrays.fill(decrypted, (byte) 0);
                                    }
                                }
                            }

                            @Override
                            public void onAuthenticationError(int errorCode, @NonNull CharSequence errString) {
                                super.onAuthenticationError(errorCode, errString);
                                activePrompt = null;
                                pendingBiometricCall = null;
                                JSObject ret = new JSObject();
                                ret.put("success", false);
                                ret.put("error", errString.toString());
                                ret.put("errorCode", errorCode);
                                call.resolve(ret);
                            }
                        });

                activePrompt = biometricPrompt;
                pendingBiometricCall = call;
                biometricPrompt.authenticate(promptInfo, new BiometricPrompt.CryptoObject(cipher));
            } catch (Exception e) {
                Log.e(TAG, "Exception during unwrapSecretWithBiometric", e);
                JSObject ret = new JSObject();
                ret.put("success", false);
                ret.put("error", e.getMessage());
                call.resolve(ret);
            }
        });
    }

    @PluginMethod
    public void promptBiometric(PluginCall call) {
        // Legacy prompt-only method kept fail-closed to prevent UI-only auth bypass
        JSObject ret = new JSObject();
        ret.put("success", false);
        ret.put("error", "Use hardware-bound wrapSecretWithBiometric / unwrapSecretWithBiometric");
        call.resolve(ret);
    }

    @PluginMethod
    public void checkAutofillStatus(PluginCall call) {
        JSObject ret = new JSObject();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            try {
                AutofillManager afm = getContext().getSystemService(AutofillManager.class);
                boolean supported = afm != null && afm.isAutofillSupported();
                boolean enabled = afm != null && afm.hasEnabledAutofillServices();
                ret.put("supported", supported);
                ret.put("enabled", enabled);
            } catch (Exception e) {
                ret.put("supported", false);
                ret.put("enabled", false);
            }
        } else {
            ret.put("supported", false);
            ret.put("enabled", false);
        }
        try {
            ret.put("syncedCount", io.aegisvault.app.storage.AegisSqliteHelper.getInstance(getContext()).getAutofillIndexCount());
        } catch (Exception e) {
            ret.put("syncedCount", 0);
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void openAutofillSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            try {
                Intent intent = new Intent(Settings.ACTION_REQUEST_SET_AUTOFILL_SERVICE);
                intent.setData(Uri.parse("package:" + getContext().getPackageName()));
                intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(intent);
                JSObject ret = new JSObject();
                ret.put("success", true);
                call.resolve(ret);
            } catch (Exception e) {
                Log.w(TAG, "Could not launch ACTION_REQUEST_SET_AUTOFILL_SERVICE directly, trying general settings", e);
                try {
                    Intent generalIntent = new Intent(Settings.ACTION_SETTINGS);
                    generalIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    getContext().startActivity(generalIntent);
                    JSObject ret = new JSObject();
                    ret.put("success", true);
                    call.resolve(ret);
                } catch (Exception ex) {
                    call.reject("Failed to open Android settings: " + ex.getMessage());
                }
            }
        } else {
            call.reject("Android Autofill is not supported on this Android version (< API 26)");
        }
    }

    @PluginMethod
    public void requestAddQuickTile(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            try {
                android.content.Context ctx = getContext();
                StatusBarManager sbm = ctx.getSystemService(StatusBarManager.class);
                if (sbm == null) {
                    JSObject ret = new JSObject();
                    ret.put("supported", false);
                    ret.put("status", "unavailable");
                    call.resolve(ret);
                    return;
                }
                ComponentName tileComponent = new ComponentName(ctx, AegisQuickFillTileService.class);
                Icon tileIcon = Icon.createWithResource(ctx, R.drawable.ic_shield_blue);
                sbm.requestAddTileService(
                        tileComponent,
                        "AegisVault",
                        tileIcon,
                        ctx.getMainExecutor(),
                        resultCode -> {
                            JSObject ret = new JSObject();
                            ret.put("supported", true);
                            if (resultCode == StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ADDED) {
                                ret.put("status", "added");
                            } else if (resultCode == StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ALREADY_ADDED) {
                                ret.put("status", "already_added");
                            } else {
                                ret.put("status", "dismissed");
                            }
                            call.resolve(ret);
                        }
                );
            } catch (Exception e) {
                Log.w(TAG, "requestAddQuickTile failed", e);
                JSObject ret = new JSObject();
                ret.put("supported", false);
                ret.put("status", "error");
                call.resolve(ret);
            }
        } else {
            JSObject ret = new JSObject();
            ret.put("supported", false);
            ret.put("status", "manual_required");
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void getAutofillGeneratorLength(PluginCall call) {
        android.content.SharedPreferences prefs = getContext().getSharedPreferences(AUTOFILL_PREFS_NAME, Context.MODE_PRIVATE);
        int length = prefs.getInt(KEY_AUTOFILL_GEN_LENGTH, DEFAULT_AUTOFILL_GEN_LENGTH);
        if (length < 8 || length > 64) length = DEFAULT_AUTOFILL_GEN_LENGTH;
        JSObject ret = new JSObject();
        ret.put("length", length);
        call.resolve(ret);
    }

    @PluginMethod
    public void setAutofillGeneratorLength(PluginCall call) {
        Integer length = call.getInt("length");
        if (length == null || length < 8 || length > 64) {
            call.reject("length must be between 8 and 64");
            return;
        }
        android.content.SharedPreferences prefs = getContext().getSharedPreferences(AUTOFILL_PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().putInt(KEY_AUTOFILL_GEN_LENGTH, length).apply();
        JSObject ret = new JSObject();
        ret.put("length", length);
        call.resolve(ret);
    }

    @PluginMethod
    public void getAutofillPrivacyMask(PluginCall call) {
        android.content.SharedPreferences prefs = getContext().getSharedPreferences(AUTOFILL_PREFS_NAME, Context.MODE_PRIVATE);
        boolean enabled = prefs.getBoolean(KEY_AUTOFILL_PRIVACY_MASK, DEFAULT_AUTOFILL_PRIVACY_MASK);
        JSObject ret = new JSObject();
        ret.put("enabled", enabled);
        call.resolve(ret);
    }

    @PluginMethod
    public void setAutofillPrivacyMask(PluginCall call) {
        Boolean enabled = call.getBoolean("enabled");
        if (enabled == null) {
            call.reject("enabled boolean is required");
            return;
        }
        android.content.SharedPreferences prefs = getContext().getSharedPreferences(AUTOFILL_PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().putBoolean(KEY_AUTOFILL_PRIVACY_MASK, enabled).apply();
        JSObject ret = new JSObject();
        ret.put("enabled", enabled);
        call.resolve(ret);
    }
}
