package io.aegisvault.app.autofill;

import android.app.Activity;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.security.keystore.KeyPermanentlyInvalidatedException;
import android.service.autofill.Dataset;
import android.view.WindowManager;
import android.view.autofill.AutofillId;
import android.view.autofill.AutofillManager;
import android.view.autofill.AutofillValue;
import android.widget.RemoteViews;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.annotation.RequiresApi;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.FragmentActivity;

import java.util.Arrays;
import java.util.concurrent.Executor;

import javax.crypto.Cipher;

import io.aegisvault.app.R;
import io.aegisvault.app.security.AegisKeystoreCrypto;
import io.aegisvault.app.storage.AegisSqliteHelper;

/**
 * Biometric authentication gate for Android Autofill datasets.
 * Ensures stored credentials are decrypted and released only after user verification.
 */
@RequiresApi(api = Build.VERSION_CODES.O)
public class AutofillAuthActivity extends FragmentActivity {

    public static final String EXTRA_RECORD_ID = "aegis_autofill_record_id";
    public static final String EXTRA_USERNAME_ID = "aegis_autofill_username_id";
    public static final String EXTRA_PASSWORD_ID = "aegis_autofill_password_id";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setFlags(
                WindowManager.LayoutParams.FLAG_SECURE,
                WindowManager.LayoutParams.FLAG_SECURE
        );

        String recordId = getIntent().getStringExtra(EXTRA_RECORD_ID);
        AutofillId usernameId = getIntent().getParcelableExtra(EXTRA_USERNAME_ID);
        AutofillId passwordId = getIntent().getParcelableExtra(EXTRA_PASSWORD_ID);

        if (recordId == null || (usernameId == null && passwordId == null)) {
            setResult(Activity.RESULT_CANCELED);
            finish();
            return;
        }

        BiometricManager bm = BiometricManager.from(this);
        boolean hasStrongBio = bm.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG)
                == BiometricManager.BIOMETRIC_SUCCESS;
        int allowedAuth = hasStrongBio
                ? BiometricManager.Authenticators.BIOMETRIC_STRONG
                : (BiometricManager.Authenticators.BIOMETRIC_STRONG | BiometricManager.Authenticators.DEVICE_CREDENTIAL);

        if (bm.canAuthenticate(allowedAuth) != BiometricManager.BIOMETRIC_SUCCESS) {
            setResult(Activity.RESULT_CANCELED);
            finish();
            return;
        }

        Executor executor = ContextCompat.getMainExecutor(this);
        BiometricPrompt.PromptInfo.Builder promptBuilder = new BiometricPrompt.PromptInfo.Builder()
                .setTitle("AegisVault Autofill")
                .setSubtitle("Verify your identity to decrypt and fill credentials")
                .setAllowedAuthenticators(allowedAuth);

        if (hasStrongBio) {
            promptBuilder.setNegativeButtonText("Cancel");
        }

        BiometricPrompt.CryptoObject cryptoObject = null;
        if (hasStrongBio && AegisKeystoreCrypto.hasWrappedAutofillDataKey(this)) {
            try {
                byte[] wrappedIv = AegisKeystoreCrypto.getWrappedAutofillDataKeyIv(this);
                if (wrappedIv != null) {
                    Cipher decryptCipher = AegisKeystoreCrypto.initAutofillDecryptCipher(wrappedIv);
                    cryptoObject = new BiometricPrompt.CryptoObject(decryptCipher);
                }
            } catch (KeyPermanentlyInvalidatedException e) {
                AegisKeystoreCrypto.clearAutofillAuthKey(this);
                Toast.makeText(this, "Biometrics changed. Re-unlock AegisVault to re-bind autofill.", Toast.LENGTH_LONG).show();
                setResult(Activity.RESULT_CANCELED);
                finish();
                return;
            } catch (Exception e) {
                // Fall back to prompt authentication for legacy enc_v1 rows
                cryptoObject = null;
            }
        }

        BiometricPrompt prompt = new BiometricPrompt(this, executor, new BiometricPrompt.AuthenticationCallback() {
            @Override
            public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                super.onAuthenticationSucceeded(result);
                Cipher authedCipher = result.getCryptoObject() != null ? result.getCryptoObject().getCipher() : null;
                releaseDecryptedDataset(recordId, usernameId, passwordId, authedCipher);
            }

            @Override
            public void onAuthenticationError(int errorCode, @NonNull CharSequence errString) {
                super.onAuthenticationError(errorCode, errString);
                setResult(Activity.RESULT_CANCELED);
                finish();
            }
        });

        if (cryptoObject != null) {
            prompt.authenticate(promptBuilder.build(), cryptoObject);
        } else {
            prompt.authenticate(promptBuilder.build());
        }
    }

    private void releaseDecryptedDataset(
            String recordId,
            AutofillId usernameId,
            AutofillId passwordId,
            Cipher authedCipher
    ) {
        AegisSqliteHelper db = AegisSqliteHelper.getInstance(this);
        AegisSqliteHelper.AutofillCredentialRecord rec = db.getAutofillRecordForAuth(recordId);
        if (rec == null) {
            setResult(Activity.RESULT_CANCELED);
            finish();
            return;
        }

        String secret = "";
        byte[] dataKey = null;
        try {
            if (authedCipher != null) {
                dataKey = AegisKeystoreCrypto.unwrapAutofillDataKey(this, authedCipher);
                secret = AegisKeystoreCrypto.decryptAutofillSecretWithDataKey(rec.encryptedSecret, dataKey);
            } else {
                secret = AegisKeystoreCrypto.decryptAutofillSecret(rec.encryptedSecret);
            }
        } catch (Exception e) {
            setResult(Activity.RESULT_CANCELED);
            finish();
            return;
        } finally {
            if (dataKey != null) {
                Arrays.fill(dataKey, (byte) 0);
            }
        }
        String title = (rec.title != null && !rec.title.isEmpty()) ? rec.title : "AegisVault Account";

        RemoteViews remoteViews = new RemoteViews(getPackageName(), R.layout.aegis_autofill_item);
        remoteViews.setTextViewText(R.id.autofill_title, title);
        remoteViews.setTextViewText(R.id.autofill_subtitle,
                rec.username != null && !rec.username.isEmpty() ? rec.username : "Fill Credentials");

        Dataset.Builder datasetBuilder = new Dataset.Builder();
        boolean hasAnyValue = false;

        if (usernameId != null && rec.username != null && !rec.username.isEmpty()) {
            datasetBuilder.setValue(usernameId, AutofillValue.forText(rec.username), remoteViews);
            hasAnyValue = true;
        }
        if (passwordId != null && secret != null && !secret.isEmpty()) {
            datasetBuilder.setValue(passwordId, AutofillValue.forText(secret), remoteViews);
            hasAnyValue = true;
        }

        if (!hasAnyValue) {
            setResult(Activity.RESULT_CANCELED);
            finish();
            return;
        }

        Intent replyIntent = new Intent();
        replyIntent.putExtra(AutofillManager.EXTRA_AUTHENTICATION_RESULT, datasetBuilder.build());
        setResult(Activity.RESULT_OK, replyIntent);
        finish();
    }
}
