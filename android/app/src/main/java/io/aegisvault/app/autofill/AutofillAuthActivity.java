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
    public static final String EXTRA_USERNAME_IDS = "aegis_autofill_username_ids";
    public static final String EXTRA_PASSWORD_IDS = "aegis_autofill_password_ids";
    public static final String EXTRA_PICKER_MODE = "aegis_autofill_picker_mode";
    public static final String EXTRA_SEARCH_HINT = "aegis_autofill_search_hint";
    public static final String EXTRA_MATCHED_IDS = "aegis_autofill_matched_ids";
    public static final String EXTRA_CLIPBOARD_MODE = "aegis_autofill_clipboard_mode";

    private static final android.os.Handler CLIPBOARD_CLEAR_HANDLER =
            new android.os.Handler(android.os.Looper.getMainLooper());
    private static Runnable pendingClipboardClearRunnable = null;

    private byte[] unwrappedDataKey = null;
    private boolean isClipboardMode = false;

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
        AutofillId usernameId;
        AutofillId passwordId;
        java.util.ArrayList<AutofillId> usernameIds;
        java.util.ArrayList<AutofillId> passwordIds;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            usernameId = getIntent().getParcelableExtra(EXTRA_USERNAME_ID, AutofillId.class);
            passwordId = getIntent().getParcelableExtra(EXTRA_PASSWORD_ID, AutofillId.class);
            usernameIds = getIntent().getParcelableArrayListExtra(EXTRA_USERNAME_IDS, AutofillId.class);
            passwordIds = getIntent().getParcelableArrayListExtra(EXTRA_PASSWORD_IDS, AutofillId.class);
        } else {
            @SuppressWarnings("deprecation")
            AutofillId legacyUser = getIntent().getParcelableExtra(EXTRA_USERNAME_ID);
            @SuppressWarnings("deprecation")
            AutofillId legacyPass = getIntent().getParcelableExtra(EXTRA_PASSWORD_ID);
            @SuppressWarnings("deprecation")
            java.util.ArrayList<AutofillId> legacyUsers = getIntent().getParcelableArrayListExtra(EXTRA_USERNAME_IDS);
            @SuppressWarnings("deprecation")
            java.util.ArrayList<AutofillId> legacyPasses = getIntent().getParcelableArrayListExtra(EXTRA_PASSWORD_IDS);
            usernameId = legacyUser;
            passwordId = legacyPass;
            usernameIds = legacyUsers;
            passwordIds = legacyPasses;
        }

        final java.util.ArrayList<AutofillId> resolvedUsernameIds = new java.util.ArrayList<>();
        if (usernameIds != null) {
            for (AutofillId id : usernameIds) {
                if (id != null && !resolvedUsernameIds.contains(id)) resolvedUsernameIds.add(id);
            }
        }
        if (usernameId != null && !resolvedUsernameIds.contains(usernameId)) {
            resolvedUsernameIds.add(0, usernameId);
        }

        final java.util.ArrayList<AutofillId> resolvedPasswordIds = new java.util.ArrayList<>();
        if (passwordIds != null) {
            for (AutofillId id : passwordIds) {
                if (id != null && !resolvedPasswordIds.contains(id)) resolvedPasswordIds.add(id);
            }
        }
        if (passwordId != null && !resolvedPasswordIds.contains(passwordId)) {
            resolvedPasswordIds.add(0, passwordId);
        }

        final boolean clipboardMode = getIntent().getBooleanExtra(EXTRA_CLIPBOARD_MODE, false);
        this.isClipboardMode = clipboardMode;

        if (!clipboardMode && ((!pickerMode && recordId == null) || (resolvedUsernameIds.isEmpty() && resolvedPasswordIds.isEmpty()))) {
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
                if (pickerMode || clipboardMode) {
                    showVaultPicker(searchHint, matchedIds, resolvedUsernameIds, resolvedPasswordIds);
                } else {
                    releaseDecryptedDataset(recordId, resolvedUsernameIds, resolvedPasswordIds);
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

    private static class PickerEntry {
        final String id;
        final String title;
        final String username;
        final String domain;
        final boolean isMatched;

        PickerEntry(String id, String title, String username, String domain, boolean isMatched) {
            this.id = id;
            this.title = title;
            this.username = username;
            this.domain = domain;
            this.isMatched = isMatched;
        }

        String subtitle() {
            if (!username.isEmpty() && !domain.isEmpty()) return username + " • " + domain;
            if (!username.isEmpty()) return username;
            if (!domain.isEmpty()) return domain;
            return "Saved login";
        }

        String avatarChar() {
            String t = title.trim();
            if (t.isEmpty()) return "A";
            return t.substring(0, 1).toUpperCase(java.util.Locale.ROOT);
        }

        boolean matchesQuery(String q) {
            if (q.isEmpty()) return true;
            return title.toLowerCase(java.util.Locale.ROOT).contains(q)
                    || username.toLowerCase(java.util.Locale.ROOT).contains(q)
                    || domain.toLowerCase(java.util.Locale.ROOT).contains(q);
        }
    }

    private void showVaultPicker(
            String searchHint,
            java.util.ArrayList<String> matchedIds,
            final java.util.ArrayList<AutofillId> usernameIds,
            final java.util.ArrayList<AutofillId> passwordIds
    ) {
        java.util.Set<String> matchedSet = matchedIds != null
                ? new java.util.HashSet<>(matchedIds)
                : java.util.Collections.emptySet();
        java.util.List<PickerEntry> allEntries = new java.util.ArrayList<>();
        AegisSqliteHelper db = AegisSqliteHelper.getInstance(this);
        try (android.database.Cursor c = db.queryAllAutofillMetadata()) {
            if (c != null && c.moveToFirst()) {
                do {
                    String id = c.getString(0);
                    String title = c.getString(1) != null ? c.getString(1) : "Login";
                    String user = c.getString(2) != null ? c.getString(2) : "";
                    String domain = c.getString(3) != null ? c.getString(3) : "";
                    boolean matched = matchedSet.contains(id);
                    PickerEntry entry = new PickerEntry(id, title, user, domain, matched);
                    if (matched) {
                        allEntries.add(0, entry);
                    } else {
                        allEntries.add(entry);
                    }
                } while (c.moveToNext());
            }
        }
        if (allEntries.isEmpty()) {
            Toast.makeText(this, "No synced logins found. Open AegisVault to sync.", Toast.LENGTH_SHORT).show();
            setResult(Activity.RESULT_CANCELED);
            finish();
            return;
        }

        android.app.Dialog dialog = new android.app.Dialog(this);
        dialog.requestWindowFeature(android.view.Window.FEATURE_NO_TITLE);
        android.view.View contentView = getLayoutInflater().inflate(R.layout.aegis_autofill_picker_dialog, null);
        dialog.setContentView(contentView);

        if (dialog.getWindow() != null) {
            dialog.getWindow().setBackgroundDrawableResource(android.R.color.transparent);
            android.view.WindowManager.LayoutParams lp = new android.view.WindowManager.LayoutParams();
            lp.copyFrom(dialog.getWindow().getAttributes());
            int margin = Math.round(24 * getResources().getDisplayMetrics().density);
            lp.width = getResources().getDisplayMetrics().widthPixels - margin;
            lp.height = android.view.WindowManager.LayoutParams.WRAP_CONTENT;
            dialog.getWindow().setAttributes(lp);
        }

        android.widget.TextView subtitleView = contentView.findViewById(R.id.aegis_picker_subtitle);
        if (subtitleView != null && searchHint != null && !searchHint.trim().isEmpty()) {
            subtitleView.setText("For " + searchHint.trim());
        }

        android.widget.Button cancelBtn = contentView.findViewById(R.id.aegis_picker_cancel);
        if (cancelBtn != null) {
            cancelBtn.setOnClickListener(v -> {
                dialog.dismiss();
                setResult(Activity.RESULT_CANCELED);
                finish();
            });
        }

        android.widget.EditText searchInput = contentView.findViewById(R.id.aegis_picker_search);
        android.widget.ListView listView = contentView.findViewById(R.id.aegis_picker_list);
        android.widget.TextView emptyView = contentView.findViewById(R.id.aegis_picker_empty);

        final java.util.List<PickerEntry> filtered = new java.util.ArrayList<>(allEntries);
        android.widget.BaseAdapter adapter = new android.widget.BaseAdapter() {
            @Override public int getCount() { return filtered.size(); }
            @Override public Object getItem(int position) { return filtered.get(position); }
            @Override public long getItemId(int position) { return position; }

            @Override
            public android.view.View getView(int position, android.view.View convertView, android.view.ViewGroup parent) {
                android.view.View row = convertView != null
                        ? convertView
                        : getLayoutInflater().inflate(R.layout.aegis_autofill_picker_row, parent, false);
                PickerEntry entry = filtered.get(position);
                android.widget.TextView avatar = row.findViewById(R.id.aegis_row_avatar);
                android.widget.TextView titleTv = row.findViewById(R.id.aegis_row_title);
                android.widget.TextView badgeTv = row.findViewById(R.id.aegis_row_match_badge);
                android.widget.TextView subTv = row.findViewById(R.id.aegis_row_subtitle);
                if (avatar != null) avatar.setText(entry.avatarChar());
                if (titleTv != null) titleTv.setText(entry.title);
                if (badgeTv != null) badgeTv.setVisibility(entry.isMatched ? android.view.View.VISIBLE : android.view.View.GONE);
                if (subTv != null) subTv.setText(entry.subtitle());
                return row;
            }
        };

        Runnable applyFilter = () -> {
            String q = searchInput != null && searchInput.getText() != null
                    ? searchInput.getText().toString().trim().toLowerCase(java.util.Locale.ROOT)
                    : "";
            filtered.clear();
            for (PickerEntry entry : allEntries) {
                if (entry.matchesQuery(q)) {
                    filtered.add(entry);
                }
            }
            if (emptyView != null) {
                emptyView.setVisibility(filtered.isEmpty() ? android.view.View.VISIBLE : android.view.View.GONE);
            }
            if (listView != null) {
                listView.setVisibility(filtered.isEmpty() ? android.view.View.GONE : android.view.View.VISIBLE);
            }
            adapter.notifyDataSetChanged();
        };

        if (listView != null) {
            listView.setAdapter(adapter);
            listView.setOnItemClickListener((parent, view, position, rowId) -> {
                dialog.dismiss();
                if (position >= 0 && position < filtered.size()) {
                    releaseDecryptedDataset(filtered.get(position).id, usernameIds, passwordIds);
                } else {
                    setResult(Activity.RESULT_CANCELED);
                    finish();
                }
            });
        }
        applyFilter.run();

        if (searchInput != null) {
            searchInput.addTextChangedListener(new android.text.TextWatcher() {
                @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
                @Override public void onTextChanged(CharSequence s, int start, int before, int count) { applyFilter.run(); }
                @Override public void afterTextChanged(android.text.Editable s) {}
            });
        }

        dialog.setOnCancelListener(d -> {
            setResult(Activity.RESULT_CANCELED);
            finish();
        });
        dialog.show();
    }

    private void releaseDecryptedDataset(
            String recordId,
            java.util.List<AutofillId> usernameIds,
            java.util.List<AutofillId> passwordIds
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
        if (isClipboardMode) {
            if (secret != null && !secret.isEmpty()) {
                copySecretToSensitiveClipboard(secret, "Password copied (60s) — long-press password box → Paste");
            }
            try {
                db.recordAutofillUsage(recordId, System.currentTimeMillis());
            } catch (Exception ignored) {}
            setResult(Activity.RESULT_OK);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                finishAndRemoveTask();
            } else {
                finish();
            }
            return;
        }

        if ((passwordIds == null || passwordIds.isEmpty()) && secret != null && !secret.isEmpty()) {
            copySecretToSensitiveClipboard(secret, "Email filled • Password copied (60s) — long-press password box → Paste");
        }

        String title = (rec.title != null && !rec.title.isEmpty()) ? rec.title : "AegisVault Account";

        RemoteViews remoteViews = new RemoteViews(getPackageName(), R.layout.aegis_autofill_item);
        remoteViews.setTextViewText(R.id.autofill_title, title);
        remoteViews.setTextViewText(R.id.autofill_subtitle,
                rec.username != null && !rec.username.isEmpty() ? rec.username : "Fill Credentials");

        Dataset.Builder datasetBuilder = new Dataset.Builder();
        boolean hasAnyValue = false;

        if (passwordIds != null && secret != null && !secret.isEmpty()) {
            for (AutofillId pid : passwordIds) {
                if (pid != null) {
                    datasetBuilder.setValue(pid, AutofillValue.forText(secret), remoteViews);
                    hasAnyValue = true;
                }
            }
        }
        if (usernameIds != null && rec.username != null && !rec.username.isEmpty()) {
            for (AutofillId uid : usernameIds) {
                if (uid != null && (passwordIds == null || !passwordIds.contains(uid))) {
                    datasetBuilder.setValue(uid, AutofillValue.forText(rec.username), remoteViews);
                    hasAnyValue = true;
                }
            }
        }

        if (!hasAnyValue) {
            setResult(Activity.RESULT_CANCELED);
            finish();
            return;
        }

        try {
            db.recordAutofillUsage(recordId, System.currentTimeMillis());
        } catch (Exception ignored) {}

        Intent replyIntent = new Intent();
        replyIntent.putExtra(AutofillManager.EXTRA_AUTHENTICATION_RESULT, datasetBuilder.build());
        setResult(Activity.RESULT_OK, replyIntent);
        finish();
    }

    private void copySecretToSensitiveClipboard(final String secret, final String toastMsg) {
        final android.content.Context appCtx = getApplicationContext();
        final android.content.ClipboardManager cm =
                (android.content.ClipboardManager) appCtx.getSystemService(android.content.Context.CLIPBOARD_SERVICE);
        if (cm == null) return;

        android.content.ClipData clip = android.content.ClipData.newPlainText("AegisVault Password", secret);
        android.os.PersistableBundle extras = new android.os.PersistableBundle();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            extras.putBoolean(android.content.ClipDescription.EXTRA_IS_SENSITIVE, true);
        } else {
            extras.putBoolean("android.content.extra.IS_SENSITIVE", true);
        }
        clip.getDescription().setExtras(extras);
        cm.setPrimaryClip(clip);

        Toast.makeText(appCtx, toastMsg, Toast.LENGTH_LONG).show();

        if (pendingClipboardClearRunnable != null) {
            CLIPBOARD_CLEAR_HANDLER.removeCallbacks(pendingClipboardClearRunnable);
        }

        pendingClipboardClearRunnable = () -> {
            try {
                android.content.ClipboardManager delayedCm =
                        (android.content.ClipboardManager) appCtx.getSystemService(android.content.Context.CLIPBOARD_SERVICE);
                if (delayedCm != null) {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                        delayedCm.clearPrimaryClip();
                    } else {
                        delayedCm.setPrimaryClip(android.content.ClipData.newPlainText("", ""));
                    }
                }
            } catch (Exception ignored) {
            } finally {
                pendingClipboardClearRunnable = null;
            }
        };
        CLIPBOARD_CLEAR_HANDLER.postDelayed(pendingClipboardClearRunnable, 60_000L);
    }
}
