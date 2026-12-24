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
    public static final String EXTRA_PICKER_MODE = "aegis_autofill_picker_mode";
    public static final String EXTRA_SEARCH_HINT = "aegis_autofill_search_hint";
    public static final String EXTRA_MATCHED_IDS = "aegis_autofill_matched_ids";

    private byte[] unwrappedDataKey = null;

    @Override
    protected void onDestroy() {
        if (unwrappedDataKey != null) {
            Arrays.fill(unwrappedDataKey, (byte) 0);
            unwrappedDataKey = null;
        }
        super.onDestroy();
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setFlags(
                WindowManager.LayoutParams.FLAG_SECURE,
                WindowManager.LayoutParams.FLAG_SECURE
        );

        boolean pickerMode = getIntent().getBooleanExtra(EXTRA_PICKER_MODE, false);
        String searchHint = getIntent().getStringExtra(EXTRA_SEARCH_HINT);
        java.util.ArrayList<String> matchedIds = getIntent().getStringArrayListExtra(EXTRA_MATCHED_IDS);
        String recordId = getIntent().getStringExtra(EXTRA_RECORD_ID);
        AutofillId usernameId = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                ? getIntent().getParcelableExtra(EXTRA_USERNAME_ID, AutofillId.class)
                : getIntent().getParcelableExtra(EXTRA_USERNAME_ID);
        AutofillId passwordId = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                ? getIntent().getParcelableExtra(EXTRA_PASSWORD_ID, AutofillId.class)
                : getIntent().getParcelableExtra(EXTRA_PASSWORD_ID);

        if ((!pickerMode && recordId == null) || (usernameId == null && passwordId == null)) {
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
                if (authedCipher != null) {
                    try {
                        unwrappedDataKey = AegisKeystoreCrypto.unwrapAutofillDataKey(AutofillAuthActivity.this, authedCipher);
                    } catch (Exception e) {
                        Toast.makeText(AutofillAuthActivity.this, "Biometric key unlock failed. Re-open AegisVault.", Toast.LENGTH_LONG).show();
                        setResult(Activity.RESULT_CANCELED);
                        finish();
                        return;
                    }
                }
                if (pickerMode) {
                    showVaultPicker(searchHint, matchedIds, usernameId, passwordId);
                } else {
                    releaseDecryptedDataset(recordId, usernameId, passwordId);
                }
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

    private void showVaultPicker(
            String searchHint,
            java.util.ArrayList<String> matchedIds,
            AutofillId usernameId,
            AutofillId passwordId
    ) {
        java.util.Set<String> matchedSet = matchedIds != null
                ? new java.util.HashSet<>(matchedIds)
                : java.util.Collections.emptySet();
        java.util.List<String> ids = new java.util.ArrayList<>();
        java.util.List<String> labels = new java.util.ArrayList<>();
        AegisSqliteHelper db = AegisSqliteHelper.getInstance(this);
        try (android.database.Cursor c = db.queryAllAutofillMetadata()) {
            if (c != null && c.moveToFirst()) {
                do {
                    String id = c.getString(0);
                    String title = c.getString(1) != null ? c.getString(1) : "Login";
                    String user = c.getString(2) != null ? c.getString(2) : "";
                    String domain = c.getString(3) != null ? c.getString(3) : "";
                    String line2 = !user.isEmpty() ? user : domain;
                    if (!user.isEmpty() && !domain.isEmpty()) line2 = user + " (" + domain + ")";
                    String baseLabel = line2.isEmpty() ? title : title + "\n" + line2;
                    if (matchedSet.contains(id)) {
                        ids.add(0, id);
                        labels.add(0, "★ " + baseLabel);
                    } else {
                        ids.add(id);
                        labels.add(baseLabel);
                    }
                } while (c.moveToNext());
            }
        }
        if (ids.isEmpty()) {
            Toast.makeText(this, "No synced logins found. Open AegisVault to sync.", Toast.LENGTH_SHORT).show();
            setResult(Activity.RESULT_CANCELED);
            finish();
            return;
        }
        android.widget.LinearLayout container = new android.widget.LinearLayout(this);
        container.setOrientation(android.widget.LinearLayout.VERTICAL);
        container.setPadding(32, 24, 32, 16);

        android.widget.EditText searchInput = new android.widget.EditText(this);
        searchInput.setHint("Search logins…");
        if (searchHint != null && !searchHint.isEmpty()) {
            String hintLower = searchHint.trim().toLowerCase(java.util.Locale.ROOT);
            boolean looksLikeBrowserPkg = hintLower.startsWith("com.android.")
                    || hintLower.startsWith("com.chrome.")
                    || hintLower.startsWith("com.brave.")
                    || hintLower.startsWith("org.mozilla.")
                    || hintLower.startsWith("com.microsoft.")
                    || hintLower.startsWith("com.opera.")
                    || hintLower.startsWith("com.vivaldi.")
                    || hintLower.startsWith("com.sec.android.")
                    || hintLower.startsWith("com.duckduckgo.")
                    || hintLower.startsWith("com.kiwibrowser.");
            boolean hasMatch = false;
            if (!looksLikeBrowserPkg && hintLower.contains(".")) {
                for (String lbl : labels) {
                    if (lbl.toLowerCase(java.util.Locale.ROOT).contains(hintLower)) {
                        hasMatch = true;
                        break;
                    }
                }
            }
            if (hasMatch) {
                searchInput.setText(searchHint);
                searchInput.setSelection(searchHint.length());
            }
        }
        container.addView(searchInput);

        android.widget.ListView listView = new android.widget.ListView(this);
        float density = getResources().getDisplayMetrics().density;
        android.widget.LinearLayout.LayoutParams listParams = new android.widget.LinearLayout.LayoutParams(
                android.widget.LinearLayout.LayoutParams.MATCH_PARENT,
                Math.round(320 * density)
        );
        listParams.topMargin = Math.round(8 * density);
        listView.setLayoutParams(listParams);
        android.widget.ArrayAdapter<String> adapter = new android.widget.ArrayAdapter<>(
                this,
                android.R.layout.simple_list_item_1,
                new java.util.ArrayList<>(labels)
        );
        final java.util.List<String> filteredIds = new java.util.ArrayList<>(ids);
        Runnable applyFilter = () -> {
            String q = searchInput.getText() != null
                    ? searchInput.getText().toString().trim().toLowerCase(java.util.Locale.ROOT)
                    : "";
            filteredIds.clear();
            adapter.clear();
            for (int i = 0; i < ids.size(); i++) {
                if (q.isEmpty() || labels.get(i).toLowerCase(java.util.Locale.ROOT).contains(q)) {
                    filteredIds.add(ids.get(i));
                    adapter.add(labels.get(i));
                }
            }
            if (filteredIds.isEmpty() && !q.isEmpty()) {
                filteredIds.addAll(ids);
                adapter.addAll(labels);
            }
            adapter.notifyDataSetChanged();
        };
        listView.setAdapter(adapter);
        applyFilter.run();
        searchInput.addTextChangedListener(new android.text.TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) { applyFilter.run(); }
            @Override public void afterTextChanged(android.text.Editable s) {}
        });
        container.addView(listView);

        androidx.appcompat.app.AlertDialog dialog = new androidx.appcompat.app.AlertDialog.Builder(
                this,
                androidx.appcompat.R.style.Theme_AppCompat_DayNight_Dialog_Alert
        )
                .setTitle("Choose from AegisVault")
                .setView(container)
                .setNegativeButton("Cancel", (d, w) -> {
                    setResult(Activity.RESULT_CANCELED);
                    finish();
                })
                .setOnCancelListener(d -> {
                    setResult(Activity.RESULT_CANCELED);
                    finish();
                })
                .create();

        listView.setOnItemClickListener((parent, view, position, rowId) -> {
            dialog.dismiss();
            if (position >= 0 && position < filteredIds.size()) {
                releaseDecryptedDataset(filteredIds.get(position), usernameId, passwordId);
            } else {
                setResult(Activity.RESULT_CANCELED);
                finish();
            }
        });
        dialog.show();
    }

    private void releaseDecryptedDataset(
            String recordId,
            AutofillId usernameId,
            AutofillId passwordId
    ) {
        AegisSqliteHelper db = AegisSqliteHelper.getInstance(this);
        AegisSqliteHelper.AutofillCredentialRecord rec = db.getAutofillRecordForAuth(recordId);
        if (rec == null) {
            setResult(Activity.RESULT_CANCELED);
            finish();
            return;
        }

        String secret = "";
        try {
            if (unwrappedDataKey != null) {
                secret = AegisKeystoreCrypto.decryptAutofillSecretWithDataKey(rec.encryptedSecret, unwrappedDataKey);
            } else if (rec.encryptedSecret != null && rec.encryptedSecret.startsWith("enc_v2:")) {
                Toast.makeText(this, "Unlock AegisVault with Biometrics to re-sync autofill credentials.", Toast.LENGTH_LONG).show();
                setResult(Activity.RESULT_CANCELED);
                finish();
                return;
            } else {
                secret = AegisKeystoreCrypto.decryptAutofillSecret(rec.encryptedSecret);
            }
        } catch (Exception e) {
            setResult(Activity.RESULT_CANCELED);
            finish();
            return;
        } finally {
            if (unwrappedDataKey != null) {
                Arrays.fill(unwrappedDataKey, (byte) 0);
                unwrappedDataKey = null;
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
