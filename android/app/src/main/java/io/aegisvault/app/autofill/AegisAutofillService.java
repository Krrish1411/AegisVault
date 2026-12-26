package io.aegisvault.app.autofill;

import android.app.PendingIntent;
import android.app.assist.AssistStructure;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.CancellationSignal;
import android.service.autofill.AutofillService;
import android.service.autofill.Dataset;
import android.service.autofill.FillCallback;
import android.service.autofill.FillContext;
import android.service.autofill.FillRequest;
import android.service.autofill.FillResponse;
import android.service.autofill.InlinePresentation;
import android.service.autofill.SaveCallback;
import android.service.autofill.SaveInfo;
import android.service.autofill.SaveRequest;
import android.text.InputType;
import android.util.Log;
import android.view.View;
import android.view.autofill.AutofillId;
import android.view.autofill.AutofillValue;
import android.view.inputmethod.InlineSuggestionsRequest;
import android.widget.RemoteViews;
import android.widget.inline.InlinePresentationSpec;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.annotation.RequiresApi;
import androidx.autofill.inline.v1.InlineSuggestionUi;

import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.regex.Pattern;

import io.aegisvault.app.MainActivity;
import io.aegisvault.app.R;
import io.aegisvault.app.storage.AegisSqliteHelper;

/**
 * Native Android AutofillService for AegisVault.
 * Secrets stay Keystore-encrypted in SQLite and are decrypted only after user
 * biometric/device verification in AutofillAuthActivity.
 */
@RequiresApi(api = Build.VERSION_CODES.O)
public class AegisAutofillService extends AutofillService {

    private static final String TAG = "AegisAutofillService";
    private static final AtomicInteger REQUEST_CODE_SEQ = new AtomicInteger(10000);
    private static final Pattern MATCH_ALL_PATTERN = Pattern.compile(".*", Pattern.DOTALL);

    private static final String PWD_UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    private static final String PWD_LOWER = "abcdefghijkmnopqrstuvwxyz";
    private static final String PWD_DIGITS = "23456789";
    private static final String PWD_SYMBOLS = "!@#$%^&*-_=+";
    private static final String PWD_ALL = PWD_UPPER + PWD_LOWER + PWD_DIGITS + PWD_SYMBOLS;

    private static final Set<String> TRUSTED_BROWSER_PACKAGES = new HashSet<>(Arrays.asList(
            "com.android.chrome",
            "com.chrome.beta",
            "com.chrome.dev",
            "com.chrome.canary",
            "com.brave.browser",
            "com.brave.browser_beta",
            "com.brave.browser_nightly",
            "org.cromite.cromite",
            "app.vanadium.browser",
            "org.mozilla.firefox",
            "org.mozilla.firefox_beta",
            "org.mozilla.fenix",
            "org.mozilla.fennec_fdroid",
            "us.spotco.fennec_dos",
            "org.torproject.torbrowser",
            "com.microsoft.emmx",
            "com.opera.browser",
            "com.opera.gx",
            "com.opera.mini.native",
            "com.vivaldi.browser",
            "com.sec.android.app.sbrowser",
            "com.duckduckgo.mobile.android",
            "com.kiwibrowser.browser",
            "com.mi.globalbrowser",
            "com.heytap.browser",
            "com.android.browser"
    ));

    private static final Set<String> TRUSTED_APP_STORES = new HashSet<>(Arrays.asList(
            "com.android.vending",
            "com.sec.android.app.samsungapps",
            "com.amazon.venezia",
            "app.grapheneos.apps",
            "org.fdroid.fdroid",
            "com.aurora.store",
            "dev.imranr.obtainium",
            "com.xiaomi.mipicks",
            "com.heytap.market",
            "com.oppo.market",
            "com.vivo.appstore",
            "com.huawei.appmarket",
            "com.oneplus.market"
    ));

    /**
     * A web address is only believed when a real browser reports it. A fake app can use a browser's
     * package name on a phone without that browser, so the name alone isn't enough: the browser must be
     * part of the phone's system or come from an app store.
     */
    private boolean isTrustedBrowser(@Nullable String packageName) {
        if (packageName == null || !TRUSTED_BROWSER_PACKAGES.contains(packageName)) return false;
        try {
            PackageManager pm = getPackageManager();
            ApplicationInfo info = pm.getApplicationInfo(packageName, 0);
            if ((info.flags & (ApplicationInfo.FLAG_SYSTEM | ApplicationInfo.FLAG_UPDATED_SYSTEM_APP)) != 0) {
                return true;
            }
            String installer = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                    ? pm.getInstallSourceInfo(packageName).getInstallingPackageName()
                    : pm.getInstallerPackageName(packageName);
            return installer != null && TRUSTED_APP_STORES.contains(installer);
        } catch (Exception e) {
            return false;
        }
    }

    private int getAutofillAuthPendingIntentFlags() {
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            flags |= PendingIntent.FLAG_MUTABLE;
        }
        return flags;
    }

    private void addDatasetValue(
            @NonNull Dataset.Builder builder,
            @NonNull AutofillId id,
            @Nullable AutofillValue value,
            @NonNull RemoteViews remoteViews,
            @Nullable InlinePresentation inlinePresentation
    ) {
        if (inlinePresentation != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            builder.setValue(id, value, MATCH_ALL_PATTERN, remoteViews, inlinePresentation);
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            builder.setValue(id, value, MATCH_ALL_PATTERN, remoteViews);
        } else {
            builder.setValue(id, value, remoteViews);
        }
    }

    private void attachAuthExtras(
            @NonNull Intent intent,
            @NonNull ArrayList<AutofillId> usernameIds,
            @NonNull ArrayList<AutofillId> passwordIds
    ) {
        if (!usernameIds.isEmpty()) {
            intent.putExtra(AutofillAuthActivity.EXTRA_USERNAME_ID, usernameIds.get(0));
            intent.putParcelableArrayListExtra(AutofillAuthActivity.EXTRA_USERNAME_IDS, usernameIds);
        }
        if (!passwordIds.isEmpty()) {
            intent.putExtra(AutofillAuthActivity.EXTRA_PASSWORD_ID, passwordIds.get(0));
            intent.putParcelableArrayListExtra(AutofillAuthActivity.EXTRA_PASSWORD_IDS, passwordIds);
        }
    }

    private static class FieldNode {
        AutofillId autofillId;
        boolean isUsername;
        boolean isPassword;
        boolean isFocused;
    }

    private static class ParseResult {
        String webDomain;
        String packageName;
        AutofillId focusedEditableId;
        boolean focusedEditableLooksLikePassword;
        boolean isNewPasswordForm;
        final List<FieldNode> fields = new ArrayList<>();
    }

    private static class SaveParseResult {
        String webDomain;
        String packageName;
        String capturedUsername;
        String capturedPassword;
    }

    @Override
    public void onFillRequest(
            @NonNull FillRequest request,
            @NonNull CancellationSignal cancellationSignal,
            @NonNull FillCallback callback) {

        if (cancellationSignal.isCanceled()) {
            return;
        }

        List<FillContext> contexts = request.getFillContexts();
        if (contexts == null || contexts.isEmpty()) {
            callback.onSuccess(null);
            return;
        }

        FillContext latestContext = contexts.get(contexts.size() - 1);
        AssistStructure structure = latestContext.getStructure();
        if (structure == null) {
            callback.onSuccess(null);
            return;
        }

        ParseResult parseResult = new ParseResult();
        if (structure.getActivityComponent() != null) {
            parseResult.packageName = structure.getActivityComponent().getPackageName();
        }

        int nodeCount = structure.getWindowNodeCount();
        for (int i = 0; i < nodeCount; i++) {
            AssistStructure.WindowNode windowNode = structure.getWindowNodeAt(i);
            AssistStructure.ViewNode rootNode = windowNode.getRootViewNode();
            traverseNode(rootNode, parseResult);
        }

        // Fallback: on 2-step logins, recover webDomain from earlier FillContexts if missing on Step 2
        if ((parseResult.webDomain == null || parseResult.webDomain.isEmpty()) && contexts.size() > 1) {
            for (int c = contexts.size() - 2; c >= 0; c--) {
                AssistStructure prevStruct = contexts.get(c).getStructure();
                if (prevStruct == null) continue;
                for (int i = 0; i < prevStruct.getWindowNodeCount(); i++) {
                    String found = extractWebDomain(prevStruct.getWindowNodeAt(i).getRootViewNode());
                    if (found != null && !found.isEmpty()) {
                        parseResult.webDomain = AegisSqliteHelper.normalizeHost(found);
                        break;
                    }
                }
                if (parseResult.webDomain != null && !parseResult.webDomain.isEmpty()) break;
            }
        }

        if (getPackageName().equalsIgnoreCase(parseResult.packageName)) {
            callback.onSuccess(null);
            return;
        }

        ArrayList<AutofillId> usernameIds = new ArrayList<>();
        ArrayList<AutofillId> passwordIds = new ArrayList<>();

        // Focused fields first so index 0 is always the active field
        for (FieldNode fn : parseResult.fields) {
            if (fn.isFocused && fn.isPassword && !passwordIds.contains(fn.autofillId)) {
                passwordIds.add(fn.autofillId);
            } else if (fn.isFocused && fn.isUsername && !usernameIds.contains(fn.autofillId)) {
                usernameIds.add(fn.autofillId);
            }
        }
        for (FieldNode fn : parseResult.fields) {
            if (fn.isPassword && !passwordIds.contains(fn.autofillId)) {
                passwordIds.add(fn.autofillId);
            } else if (fn.isUsername && !usernameIds.contains(fn.autofillId) && !passwordIds.contains(fn.autofillId)) {
                usernameIds.add(fn.autofillId);
            }
        }

        boolean isManualRequest = (request.getFlags() & FillRequest.FLAG_MANUAL_REQUEST) != 0;
        boolean hasRealClassifiedAuthField = !usernameIds.isEmpty() || !passwordIds.isEmpty();
        boolean isBrowserContext = isTrustedBrowser(parseResult.packageName);

        if (parseResult.focusedEditableId != null
                && !passwordIds.contains(parseResult.focusedEditableId)
                && !usernameIds.contains(parseResult.focusedEditableId)) {
            if (parseResult.focusedEditableLooksLikePassword) {
                passwordIds.add(0, parseResult.focusedEditableId);
                hasRealClassifiedAuthField = true;
            } else if (passwordIds.isEmpty() && isBrowserContext && (contexts.size() > 1 || !usernameIds.isEmpty())) {
                // 2-step browser SPA login where Step 2 password input is focused
                passwordIds.add(0, parseResult.focusedEditableId);
                hasRealClassifiedAuthField = true;
            } else if (isManualRequest) {
                // ONLY allow generic focused text box when user explicitly long-pressed -> Autofill
                usernameIds.add(0, parseResult.focusedEditableId);
            }
        }

        AutofillId usernameId = !usernameIds.isEmpty() ? usernameIds.get(0) : null;
        AutofillId passwordId = !passwordIds.isEmpty() ? passwordIds.get(0) : null;

        if (usernameIds.isEmpty() && passwordIds.isEmpty()) {
            callback.onSuccess(null);
            return;
        }

        FillResponse.Builder responseBuilder = new FillResponse.Builder();

        AegisSqliteHelper db = AegisSqliteHelper.getInstance(this);
        boolean isTrustedBrowser = isBrowserContext;
        String searchDomain = (isTrustedBrowser && parseResult.webDomain != null)
                ? parseResult.webDomain
                : "";
        Cursor cursor = db.queryAutofillForPackageOrDomain(parseResult.packageName, searchDomain);

        // Only attach SaveInfo when we have a real classified auth field (never on folder/search/note boxes)
        boolean hasSaveInfo = false;
        try {
            if (hasRealClassifiedAuthField && passwordId != null) {
                List<AutofillId> requiredList = new ArrayList<>();
                List<AutofillId> optionalList = new ArrayList<>();
                requiredList.add(passwordId);
                int saveTypes = SaveInfo.SAVE_DATA_TYPE_PASSWORD;
                if (usernameId != null) {
                    optionalList.add(usernameId);
                    saveTypes |= SaveInfo.SAVE_DATA_TYPE_USERNAME;
                }
                SaveInfo.Builder saveInfoBuilder = new SaveInfo.Builder(
                        saveTypes,
                        requiredList.toArray(new AutofillId[0])
                );
                if (!optionalList.isEmpty()) {
                    saveInfoBuilder.setOptionalIds(optionalList.toArray(new AutofillId[0]));
                }
                saveInfoBuilder.setFlags(SaveInfo.FLAG_SAVE_ON_ALL_VIEWS_INVISIBLE);
                responseBuilder.setSaveInfo(saveInfoBuilder.build());
                hasSaveInfo = true;
            } else if (hasRealClassifiedAuthField && usernameId != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                // Multi-step login Step 1 (email/username only): carry FillContext forward without prompting Save yet
                SaveInfo.Builder delayedBuilder = new SaveInfo.Builder(
                        SaveInfo.SAVE_DATA_TYPE_USERNAME,
                        new AutofillId[]{usernameId}
                );
                delayedBuilder.setFlags(SaveInfo.FLAG_DELAY_SAVE);
                responseBuilder.setSaveInfo(delayedBuilder.build());
                hasSaveInfo = true;
            }
        } catch (Exception e) {
            Log.w(TAG, "Failed to attach SaveInfo to FillResponse");
        }

        int datasetCount = 0;

        InlineSuggestionsRequest inlineRequest = null;
        List<InlinePresentationSpec> inlineSpecs = null;
        int maxInlineCount = 0;
        int inlineDatasetCount = 0;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            inlineRequest = request.getInlineSuggestionsRequest();
            if (inlineRequest != null) {
                inlineSpecs = inlineRequest.getInlinePresentationSpecs();
                maxInlineCount = inlineRequest.getMaxSuggestionCount();
            }
        }

        android.content.SharedPreferences privacyPrefs = getSharedPreferences(
                io.aegisvault.app.biometric.AegisBiometricPlugin.AUTOFILL_PREFS_NAME,
                MODE_PRIVATE
        );
        boolean privacyMask = privacyPrefs.getBoolean(
                io.aegisvault.app.biometric.AegisBiometricPlugin.KEY_AUTOFILL_PRIVACY_MASK,
                io.aegisvault.app.biometric.AegisBiometricPlugin.DEFAULT_AUTOFILL_PRIVACY_MASK
        );

        if (privacyMask) {
            ArrayList<String> matchedIds = new ArrayList<>();
            if (cursor != null) {
                try {
                    if (cursor.moveToFirst()) {
                        do {
                            String recordId = cursor.getString(cursor.getColumnIndexOrThrow(AegisSqliteHelper.COL_AUTO_ID));
                            if (recordId != null && !recordId.isEmpty()) matchedIds.add(recordId);
                        } while (cursor.moveToNext());
                    }
                } finally {
                    cursor.close();
                }
            }
            if ((usernameId != null || passwordId != null) && (!matchedIds.isEmpty() || db.getAutofillIndexCount() > 0)) {
                try {
                    String sub = !matchedIds.isEmpty()
                            ? (matchedIds.size() + (matchedIds.size() == 1 ? " match • Verify to fill" : " matches • Verify to fill"))
                            : "Verify to search vault";
                    RemoteViews unlockViews = new RemoteViews(getPackageName(), R.layout.aegis_autofill_item);
                    unlockViews.setTextViewText(R.id.autofill_title, "Unlock AegisVault");
                    unlockViews.setTextViewText(R.id.autofill_subtitle, sub);

                    Intent authIntent = new Intent(this, AutofillAuthActivity.class);
                    if (matchedIds.size() == 1) {
                        authIntent.putExtra(AutofillAuthActivity.EXTRA_RECORD_ID, matchedIds.get(0));
                        authIntent.putExtra(AutofillAuthActivity.EXTRA_PICKER_MODE, false);
                    } else {
                        authIntent.putExtra(AutofillAuthActivity.EXTRA_PICKER_MODE, true);
                        authIntent.putStringArrayListExtra(AutofillAuthActivity.EXTRA_MATCHED_IDS, matchedIds);
                        authIntent.putExtra(AutofillAuthActivity.EXTRA_SEARCH_HINT, !searchDomain.isEmpty() ? searchDomain : "");
                    }
                    attachAuthExtras(authIntent, usernameIds, passwordIds);

                    PendingIntent pi = PendingIntent.getActivity(this, REQUEST_CODE_SEQ.incrementAndGet(), authIntent, getAutofillAuthPendingIntentFlags());
                    InlinePresentation inlinePresentation = null;
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                            && inlineSpecs != null
                            && !inlineSpecs.isEmpty()
                            && inlineDatasetCount < maxInlineCount) {
                        InlinePresentationSpec spec = inlineSpecs.get(Math.min(inlineDatasetCount, inlineSpecs.size() - 1));
                        String chipSub = !matchedIds.isEmpty()
                                ? (matchedIds.size() == 1 ? "1 match" : matchedIds.size() + " matches")
                                : "Unlock";
                        inlinePresentation = buildInlinePresentation(spec, "AegisVault", chipSub);
                        if (inlinePresentation != null) inlineDatasetCount++;
                    }
                    Dataset.Builder dsBuilder = new Dataset.Builder();
                    dsBuilder.setAuthentication(pi.getIntentSender());
                    for (AutofillId uid : usernameIds) {
                        addDatasetValue(dsBuilder, uid, null, unlockViews, inlinePresentation);
                    }
                    for (AutofillId pid : passwordIds) {
                        if (!usernameIds.contains(pid)) {
                            addDatasetValue(dsBuilder, pid, null, unlockViews, inlinePresentation);
                        }
                    }
                    responseBuilder.addDataset(dsBuilder.build());
                    datasetCount++;

                    // Compact pinned shield icon chip for quick vault picker access
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                            && inlineSpecs != null
                            && !inlineSpecs.isEmpty()
                            && inlineDatasetCount < maxInlineCount
                            && hasRealClassifiedAuthField
                            && db.getAutofillIndexCount() > 0) {
                        InlinePresentationSpec pinSpec = inlineSpecs.get(Math.min(inlineDatasetCount, inlineSpecs.size() - 1));
                        InlinePresentation pinnedShield = buildPinnedShieldPresentation(pinSpec);
                        if (pinnedShield != null) {
                            Intent pinIntent = new Intent(this, AutofillAuthActivity.class);
                            pinIntent.putExtra(AutofillAuthActivity.EXTRA_PICKER_MODE, true);
                            pinIntent.putExtra(AutofillAuthActivity.EXTRA_SEARCH_HINT, !searchDomain.isEmpty() ? searchDomain : "");
                            attachAuthExtras(pinIntent, usernameIds, passwordIds);
                            PendingIntent pinPi = PendingIntent.getActivity(
                                    this,
                                    REQUEST_CODE_SEQ.incrementAndGet(),
                                    pinIntent,
                                    getAutofillAuthPendingIntentFlags()
                            );
                            Dataset.Builder pinBuilder = new Dataset.Builder();
                            pinBuilder.setAuthentication(pinPi.getIntentSender());
                            for (AutofillId uid : usernameIds) {
                                addDatasetValue(pinBuilder, uid, null, unlockViews, pinnedShield);
                            }
                            for (AutofillId pid : passwordIds) {
                                if (!usernameIds.contains(pid)) {
                                    addDatasetValue(pinBuilder, pid, null, unlockViews, pinnedShield);
                                }
                            }
                            responseBuilder.addDataset(pinBuilder.build());
                            datasetCount++;
                            inlineDatasetCount++;
                        }
                    }
                } catch (Exception e) {
                    Log.e(TAG, "Error generating privacy-masked unlock dataset");
                }
            }
        } else if (cursor != null) {
            try {
                if (cursor.moveToFirst()) {
                    do {
                        if (cancellationSignal.isCanceled()) {
                            return;
                        }

                        String recordId = cursor.getString(cursor.getColumnIndexOrThrow(AegisSqliteHelper.COL_AUTO_ID));
                        String title = cursor.getString(cursor.getColumnIndexOrThrow(AegisSqliteHelper.COL_AUTO_TITLE));
                        String username = cursor.getString(cursor.getColumnIndexOrThrow(AegisSqliteHelper.COL_AUTO_USERNAME));

                        if (title == null || title.isEmpty()) {
                            title = "AegisVault Account";
                        }

                        RemoteViews remoteViews = new RemoteViews(getPackageName(), R.layout.aegis_autofill_item);
                        remoteViews.setTextViewText(R.id.autofill_title, title);
                        remoteViews.setTextViewText(R.id.autofill_subtitle,
                                (username != null && !username.isEmpty() ? username + " • " : "") + "Verify to Fill");

                        Intent authIntent = new Intent(this, AutofillAuthActivity.class);
                        authIntent.putExtra(AutofillAuthActivity.EXTRA_RECORD_ID, recordId);
                        attachAuthExtras(authIntent, usernameIds, passwordIds);

                        int reqCode = (recordId.hashCode() & 0x7fffffff);
                        PendingIntent pi = PendingIntent.getActivity(
                                this,
                                reqCode,
                                authIntent,
                                getAutofillAuthPendingIntentFlags()
                        );

                        InlinePresentation inlinePresentation = null;
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                                && inlineSpecs != null
                                && !inlineSpecs.isEmpty()
                                && inlineDatasetCount < maxInlineCount) {
                            String sub = (username != null && !username.isEmpty()) ? username : "AegisVault";
                            InlinePresentationSpec spec = inlineSpecs.get(Math.min(inlineDatasetCount, inlineSpecs.size() - 1));
                            inlinePresentation = buildInlinePresentation(spec, title, sub);
                            if (inlinePresentation != null) inlineDatasetCount++;
                        }

                        Dataset.Builder datasetBuilder = new Dataset.Builder();
                        datasetBuilder.setAuthentication(pi.getIntentSender());
                        for (AutofillId uid : usernameIds) {
                            addDatasetValue(datasetBuilder, uid, null, remoteViews, inlinePresentation);
                        }
                        for (AutofillId pid : passwordIds) {
                            if (!usernameIds.contains(pid)) {
                                addDatasetValue(datasetBuilder, pid, null, remoteViews, inlinePresentation);
                            }
                        }

                        responseBuilder.addDataset(datasetBuilder.build());
                        datasetCount++;

                        if (datasetCount >= 5) {
                            break;
                        }
                    } while (cursor.moveToNext());
                }
            } catch (Exception e) {
                Log.e(TAG, "Error generating authenticated autofill datasets");
            } finally {
                cursor.close();
            }
        }

        // 2b. Biometric-gated "Choose from AegisVault" searchable picker fallback (only when privacyMask is off)
        if (!privacyMask && (usernameId != null || passwordId != null) && db.getAutofillIndexCount() > 0) {
            try {
                RemoteViews pickerViews = new RemoteViews(getPackageName(), R.layout.aegis_autofill_item);
                pickerViews.setTextViewText(R.id.autofill_title, "Choose from AegisVault");
                pickerViews.setTextViewText(R.id.autofill_subtitle, "Tap to search your vault");

                Intent pickerIntent = new Intent(this, AutofillAuthActivity.class);
                pickerIntent.putExtra(AutofillAuthActivity.EXTRA_PICKER_MODE, true);
                pickerIntent.putExtra(
                        AutofillAuthActivity.EXTRA_SEARCH_HINT,
                        !searchDomain.isEmpty() ? searchDomain : (parseResult.packageName != null ? parseResult.packageName : "")
                );
                attachAuthExtras(pickerIntent, usernameIds, passwordIds);

                PendingIntent pickerPi = PendingIntent.getActivity(
                        this,
                        REQUEST_CODE_SEQ.incrementAndGet(),
                        pickerIntent,
                        getAutofillAuthPendingIntentFlags()
                );

                InlinePresentation pickerInline = null;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                        && inlineSpecs != null
                        && !inlineSpecs.isEmpty()
                        && inlineDatasetCount < maxInlineCount) {
                    InlinePresentationSpec spec = inlineSpecs.get(Math.min(inlineDatasetCount, inlineSpecs.size() - 1));
                    pickerInline = buildInlinePresentation(spec, "AegisVault", "Vault");
                    if (pickerInline != null) inlineDatasetCount++;
                }

                Dataset.Builder pickerBuilder = new Dataset.Builder();
                pickerBuilder.setAuthentication(pickerPi.getIntentSender());
                for (AutofillId uid : usernameIds) {
                    addDatasetValue(pickerBuilder, uid, null, pickerViews, pickerInline);
                }
                for (AutofillId pid : passwordIds) {
                    if (!usernameIds.contains(pid)) {
                        addDatasetValue(pickerBuilder, pid, null, pickerViews, pickerInline);
                    }
                }
                responseBuilder.addDataset(pickerBuilder.build());
                datasetCount++;
            } catch (Exception e) {
                Log.w(TAG, "Failed to attach picker dataset");
            }
        }

        // 3. Offer inline Password Generator for new password creation (never spam captured_credentials here)
        if (passwordId != null) {
            try {
                android.content.SharedPreferences prefs = getSharedPreferences(
                        io.aegisvault.app.biometric.AegisBiometricPlugin.AUTOFILL_PREFS_NAME,
                        MODE_PRIVATE
                );
                int genLength = prefs.getInt(
                        io.aegisvault.app.biometric.AegisBiometricPlugin.KEY_AUTOFILL_GEN_LENGTH,
                        io.aegisvault.app.biometric.AegisBiometricPlugin.DEFAULT_AUTOFILL_GEN_LENGTH
                );
                if (genLength < 8 || genLength > 64) genLength = 20;
                String generatedPassword = generateSecurePassword(genLength);

                RemoteViews genViews = new RemoteViews(getPackageName(), R.layout.aegis_autofill_item);
                genViews.setTextViewText(R.id.autofill_title, "Generate Strong Password");
                genViews.setTextViewText(R.id.autofill_subtitle, genLength + " characters, made by AegisVault");

                InlinePresentation genInline = null;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                        && inlineSpecs != null
                        && !inlineSpecs.isEmpty()
                        && inlineDatasetCount < maxInlineCount) {
                    PendingIntent appPi = PendingIntent.getActivity(
                            this,
                            99999,
                            new Intent(this, MainActivity.class),
                            getAutofillAuthPendingIntentFlags()
                    );
                    InlinePresentationSpec spec = inlineSpecs.get(Math.min(inlineDatasetCount, inlineSpecs.size() - 1));
                    genInline = buildInlinePresentation(spec, "New Password", genLength + " chars");
                    if (genInline != null) inlineDatasetCount++;
                }

                Dataset.Builder genDatasetBuilder = new Dataset.Builder();
                for (AutofillId pid : passwordIds) {
                    addDatasetValue(genDatasetBuilder, pid, AutofillValue.forText(generatedPassword), genViews, genInline);
                }
                responseBuilder.addDataset(genDatasetBuilder.build());
                datasetCount++;
            } catch (Exception e) {
                Log.w(TAG, "Failed to attach generator dataset");
            }
        }

        if (datasetCount == 0 && !hasSaveInfo) {
            callback.onSuccess(null);
            return;
        }
        callback.onSuccess(responseBuilder.build());
    }

    private static String saveDomainOrEmpty(String domain) {
        return domain != null ? domain : "";
    }

    private PendingIntent createInlineAttributionIntent() {
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        Intent intent = new Intent(this, MainActivity.class);
        return PendingIntent.getActivity(this, REQUEST_CODE_SEQ.incrementAndGet(), intent, flags);
    }

    @Nullable
    private String extractWebDomain(@Nullable AssistStructure.ViewNode node) {
        if (node == null) return null;
        String domain = node.getWebDomain();
        if (domain != null && !domain.isEmpty()) return domain;
        for (int i = 0; i < node.getChildCount(); i++) {
            String found = extractWebDomain(node.getChildAt(i));
            if (found != null && !found.isEmpty()) return found;
        }
        return null;
    }

    @RequiresApi(api = Build.VERSION_CODES.R)
    @Nullable
    private InlinePresentation buildInlinePresentation(
            @Nullable InlinePresentationSpec spec,
            @NonNull String title,
            @Nullable String subtitle
    ) {
        if (spec == null) return null;
        try {
            Icon icon = Icon.createWithResource(this, R.drawable.ic_shield_blue);
            InlineSuggestionUi.Content.Builder contentBuilder = InlineSuggestionUi
                    .newContentBuilder(createInlineAttributionIntent())
                    .setStartIcon(icon)
                    .setTitle(title);
            if (subtitle != null && !subtitle.trim().isEmpty()) {
                contentBuilder.setSubtitle(subtitle.trim());
                contentBuilder.setContentDescription(title + " — " + subtitle.trim());
            } else {
                contentBuilder.setContentDescription(title);
            }
            return new InlinePresentation(contentBuilder.build().getSlice(), spec, false);
        } catch (Exception e) {
            Log.w(TAG, "Failed to build InlinePresentation", e);
            return null;
        }
    }

    @RequiresApi(api = Build.VERSION_CODES.R)
    @Nullable
    private InlinePresentation buildPinnedShieldPresentation(@Nullable InlinePresentationSpec spec) {
        if (spec == null) return null;
        try {
            Icon icon = Icon.createWithResource(this, R.drawable.ic_shield_blue);
            InlineSuggestionUi.Content content = InlineSuggestionUi
                    .newContentBuilder(createInlineAttributionIntent())
                    .setStartIcon(icon)
                    .setContentDescription("AegisVault Autofill")
                    .build();
            return new InlinePresentation(content.getSlice(), spec, true);
        } catch (Exception e) {
            return null;
        }
    }

    private static boolean isExcludedNonAuthMeta(@NonNull String meta) {
        if (meta.isEmpty()) return false;
        return meta.contains("folder")
                || meta.contains("directory")
                || meta.contains("filename")
                || meta.contains("file_name")
                || meta.contains("file name")
                || meta.contains("rename")
                || meta.contains("search")
                || meta.contains("query")
                || meta.contains("filter")
                || meta.contains("message")
                || meta.contains("comment")
                || meta.contains("caption")
                || meta.contains("description")
                || meta.contains("note")
                || meta.contains("subject")
                || meta.contains("title")
                || meta.contains("tag")
                || meta.contains("address")
                || meta.contains("city")
                || meta.contains("zip")
                || meta.contains("postal")
                || meta.contains("amount")
                || meta.contains("price")
                || meta.contains("otp")
                || meta.contains("verification");
    }

    @Override
    public void onSaveRequest(@NonNull SaveRequest request, @NonNull SaveCallback callback) {
        boolean callbackDispatched = false;
        try {
            List<FillContext> contexts = request.getFillContexts();
            if (contexts == null || contexts.isEmpty()) {
                callback.onSuccess();
                callbackDispatched = true;
                return;
            }

            SaveParseResult saveResult = new SaveParseResult();
            for (FillContext ctx : contexts) {
                AssistStructure structure = ctx.getStructure();
                if (structure == null) continue;
                if (structure.getActivityComponent() != null) {
                    saveResult.packageName = structure.getActivityComponent().getPackageName();
                }
                int nodeCount = structure.getWindowNodeCount();
                for (int i = 0; i < nodeCount; i++) {
                    AssistStructure.WindowNode windowNode = structure.getWindowNodeAt(i);
                    traverseSaveNode(windowNode.getRootViewNode(), saveResult);
                }
            }

            String domain = saveResult.webDomain != null ? saveResult.webDomain : "";
            String pkg = saveResult.packageName != null ? saveResult.packageName : "";
            String username = saveResult.capturedUsername != null ? saveResult.capturedUsername.trim() : "";
            String password = saveResult.capturedPassword != null ? saveResult.capturedPassword : "";

            if (!password.isEmpty()) {
                AegisSqliteHelper db = AegisSqliteHelper.getInstance(this);
                if (db.hasMatchingCredentialHash(this, domain, pkg, username, password)) {
                    return;
                }
                String title = !domain.isEmpty() ? domain : (!pkg.isEmpty() ? cleanPackageName(pkg) : "Website Account");
                db.saveCapturedCredential(domain, pkg, title, username, password);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    Intent launchIntent = new Intent(this, MainActivity.class);
                    launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                    PendingIntent openPi = PendingIntent.getActivity(
                            this,
                            REQUEST_CODE_SEQ.incrementAndGet(),
                            launchIntent,
                            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                    );
                    callback.onSuccess(openPi.getIntentSender());
                    callbackDispatched = true;
                } else {
                    new android.os.Handler(android.os.Looper.getMainLooper()).post(() ->
                        android.widget.Toast.makeText(
                            getApplicationContext(),
                            "Saved to AegisVault — open app to confirm",
                            android.widget.Toast.LENGTH_SHORT
                        ).show()
                    );
                }
            }
        } catch (Exception e) {
            Log.e(TAG, "Error in onSaveRequest");
        } finally {
            if (!callbackDispatched) {
                callback.onSuccess();
            }
        }
    }

    private void traverseNode(@Nullable AssistStructure.ViewNode node, @NonNull ParseResult result) {
        if (node == null) return;

        if (result.webDomain == null || result.webDomain.isEmpty()) {
            String domain = node.getWebDomain();
            if (domain != null && !domain.isEmpty()) {
                result.webDomain = AegisSqliteHelper.normalizeHost(domain);
            }
        }

        // Do NOT prune subtree when parent is invisible; only skip classifying the node itself
        boolean nodeIsInvisible = (node.getVisibility() == View.GONE || node.getVisibility() == View.INVISIBLE) && !node.isFocused();

        android.view.ViewStructure.HtmlInfo htmlInfo = node.getHtmlInfo();
        boolean isHtmlInput = htmlInfo != null && ("input".equalsIgnoreCase(htmlInfo.getTag()) || "textarea".equalsIgnoreCase(htmlInfo.getTag()));
        AutofillId id = node.getAutofillId();
        if (!nodeIsInvisible && id != null && (node.getAutofillType() != View.AUTOFILL_TYPE_NONE || isHtmlInput)) {
            String[] hints = node.getAutofillHints();
            int inputType = node.getInputType();
            String idEntry = node.getIdEntry();
            CharSequence hintText = node.getHint();
            CharSequence desc = node.getContentDescription();

            boolean isPassword = false;
            boolean isUsername = false;

            if (hints != null) {
                for (String hint : hints) {
                    if (hint == null) continue;
                    String h = hint.toLowerCase(java.util.Locale.ROOT);
                    if (View.AUTOFILL_HINT_PASSWORD.equalsIgnoreCase(hint)
                            || h.equals("password")
                            || h.equals("current-password")
                            || h.equals("new-password")) {
                        isPassword = true;
                        if (h.equals("new-password")) result.isNewPasswordForm = true;
                    } else if (View.AUTOFILL_HINT_USERNAME.equalsIgnoreCase(hint)
                            || View.AUTOFILL_HINT_EMAIL_ADDRESS.equalsIgnoreCase(hint)
                            || h.equals("username")
                            || h.equals("email")
                            || h.equals("emailaddress")
                            || h.equals("email-address")) {
                        isUsername = true;
                    }
                }
            }

            String htmlType = "";
            String htmlAuto = "";
            String htmlName = "";
            boolean excludedHtmlType = false;
            if (htmlInfo != null && "input".equalsIgnoreCase(htmlInfo.getTag())) {
                List<android.util.Pair<String, String>> attrs = htmlInfo.getAttributes();
                if (attrs != null) {
                    for (android.util.Pair<String, String> pair : attrs) {
                        if (pair.first == null || pair.second == null) continue;
                        String k = pair.first.toLowerCase(java.util.Locale.ROOT);
                        String v = pair.second.toLowerCase(java.util.Locale.ROOT);
                        if ("type".equals(k)) htmlType = v;
                        else if ("autocomplete".equals(k)) htmlAuto = v;
                        else if ("name".equals(k) || "id".equals(k) || "placeholder".equals(k) || "aria-label".equals(k) || "title".equals(k)) htmlName += " " + v;
                    }
                    if ("hidden".equals(htmlType) || "submit".equals(htmlType) || "button".equals(htmlType)
                            || "checkbox".equals(htmlType) || "radio".equals(htmlType) || "search".equals(htmlType)) {
                        excludedHtmlType = true;
                        isPassword = false;
                        isUsername = false;
                    } else if ("password".equals(htmlType) || htmlAuto.contains("password")) {
                        isPassword = true;
                        if (htmlAuto.contains("new-password")) result.isNewPasswordForm = true;
                    } else if ("email".equals(htmlType) || htmlAuto.contains("username") || htmlAuto.contains("email")) {
                        isUsername = true;
                    } else if ("text".equals(htmlType) || htmlType.isEmpty()) {
                        if (htmlName.contains("pass") || htmlName.contains("pwd")) isPassword = true;
                        else if (htmlName.contains("user") || htmlName.contains("email") || htmlName.contains("login") || htmlName.contains("phone")) isUsername = true;
                    }
                }
            }

            int variation = inputType & InputType.TYPE_MASK_VARIATION;
            if (variation == InputType.TYPE_TEXT_VARIATION_PASSWORD
                    || variation == InputType.TYPE_TEXT_VARIATION_WEB_PASSWORD
                    || variation == InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD) {
                isPassword = true;
            } else if (variation == InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS
                    || variation == InputType.TYPE_TEXT_VARIATION_WEB_EMAIL_ADDRESS) {
                isUsername = true;
            }

            String combinedMeta = ((idEntry != null ? idEntry : "") + " "
                    + (hintText != null ? hintText : "") + " "
                    + (desc != null ? desc : "")).toLowerCase();

            String allMeta = (htmlName + " " + combinedMeta).toLowerCase(java.util.Locale.ROOT);
            if (!isPassword && isExcludedNonAuthMeta(allMeta)) {
                isUsername = false;
                excludedHtmlType = true;
            } else if (!isPassword && !isUsername) {
                if (combinedMeta.contains("password") || combinedMeta.contains("passwd") || combinedMeta.contains("secret")) {
                    isPassword = true;
                } else if (combinedMeta.contains("email") || combinedMeta.contains("user") || combinedMeta.contains("login") || combinedMeta.contains("account")
                        || combinedMeta.contains("identifier") || combinedMeta.contains("signin") || combinedMeta.contains("userid") || combinedMeta.contains("uname") || combinedMeta.contains("login_field")) {
                    isUsername = true;
                }
            }

            if (node.isFocused() && !excludedHtmlType) {
                result.focusedEditableId = id;
                if (isPassword || "password".equals(htmlType) || combinedMeta.contains("pass") || htmlName.contains("pass")) {
                    result.focusedEditableLooksLikePassword = true;
                }
            }

            if (isPassword || isUsername) {
                FieldNode fn = new FieldNode();
                fn.autofillId = id;
                fn.isPassword = isPassword;
                fn.isUsername = isUsername;
                fn.isFocused = node.isFocused();
                result.fields.add(fn);
            }
        }

        int childCount = node.getChildCount();
        for (int i = 0; i < childCount; i++) {
            traverseNode(node.getChildAt(i), result);
        }
    }

    private void traverseSaveNode(@Nullable AssistStructure.ViewNode node, @NonNull SaveParseResult result) {
        if (node == null) return;

        if (result.webDomain == null || result.webDomain.isEmpty()) {
            String domain = node.getWebDomain();
            if (domain != null && !domain.isEmpty()) {
                result.webDomain = AegisSqliteHelper.normalizeHost(domain);
            }
        }

        String textValue = null;
        AutofillValue autofillValue = node.getAutofillValue();
        if (autofillValue != null && autofillValue.isText()) {
            CharSequence textSeq = autofillValue.getTextValue();
            if (textSeq != null) textValue = textSeq.toString().trim();
        }
        if (textValue == null || textValue.isEmpty()) {
            CharSequence rawText = node.getText();
            if (rawText != null) textValue = rawText.toString().trim();
        }

        if (textValue != null && !textValue.isEmpty()) {
            String[] hints = node.getAutofillHints();
            int inputType = node.getInputType();
            String idEntry = node.getIdEntry();
            CharSequence hint = node.getHint();
            CharSequence desc = node.getContentDescription();

            boolean isPassword = false;
            boolean isUsername = false;

            if (hints != null) {
                for (String h : hints) {
                    if (h == null) continue;
                    String hl = h.toLowerCase(java.util.Locale.ROOT);
                    if (View.AUTOFILL_HINT_PASSWORD.equalsIgnoreCase(h)
                            || hl.equals("password")
                            || hl.equals("current-password")
                            || hl.equals("new-password")) {
                        isPassword = true;
                    } else if (View.AUTOFILL_HINT_USERNAME.equalsIgnoreCase(h)
                            || View.AUTOFILL_HINT_EMAIL_ADDRESS.equalsIgnoreCase(h)
                            || hl.equals("username")
                            || hl.equals("email")
                            || hl.equals("emailaddress")
                            || hl.equals("email-address")) {
                        isUsername = true;
                    }
                }
            }

            android.view.ViewStructure.HtmlInfo htmlInfo = node.getHtmlInfo();
            if (htmlInfo != null && "input".equalsIgnoreCase(htmlInfo.getTag())) {
                List<android.util.Pair<String, String>> attrs = htmlInfo.getAttributes();
                if (attrs != null) {
                    String htmlType = "";
                    String htmlAuto = "";
                    String htmlName = "";
                    for (android.util.Pair<String, String> pair : attrs) {
                        if (pair.first == null || pair.second == null) continue;
                        String k = pair.first.toLowerCase(java.util.Locale.ROOT);
                        String v = pair.second.toLowerCase(java.util.Locale.ROOT);
                        if ("type".equals(k)) htmlType = v;
                        else if ("autocomplete".equals(k)) htmlAuto = v;
                        else if ("name".equals(k) || "id".equals(k) || "placeholder".equals(k)) htmlName += " " + v;
                    }
                    if ("hidden".equals(htmlType) || "submit".equals(htmlType) || "button".equals(htmlType)
                            || "checkbox".equals(htmlType) || "radio".equals(htmlType) || "search".equals(htmlType)) {
                        isPassword = false;
                        isUsername = false;
                    } else if ("password".equals(htmlType) || htmlAuto.contains("password")) {
                        isPassword = true;
                    } else if ("email".equals(htmlType) || htmlAuto.contains("username") || htmlAuto.contains("email")) {
                        isUsername = true;
                    } else if ("text".equals(htmlType) || htmlType.isEmpty()) {
                        if (htmlName.contains("pass") || htmlName.contains("pwd")) isPassword = true;
                        else if (htmlName.contains("user") || htmlName.contains("email") || htmlName.contains("login") || htmlName.contains("identifier")) isUsername = true;
                    }
                }
            }

            int variation = inputType & InputType.TYPE_MASK_VARIATION;
            if (variation == InputType.TYPE_TEXT_VARIATION_PASSWORD
                    || variation == InputType.TYPE_TEXT_VARIATION_WEB_PASSWORD
                    || variation == InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD) {
                isPassword = true;
            } else if (variation == InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS
                    || variation == InputType.TYPE_TEXT_VARIATION_WEB_EMAIL_ADDRESS) {
                isUsername = true;
            }

            String meta = ((idEntry != null ? idEntry : "") + " "
                    + (hint != null ? hint : "") + " "
                    + (desc != null ? desc : "")).toLowerCase();

            if (!isPassword && !isUsername) {
                if (meta.contains("password") || meta.contains("passwd") || meta.contains("secret")) {
                    isPassword = true;
                } else if (meta.contains("email") || meta.contains("user") || meta.contains("login") || meta.contains("account")) {
                    isUsername = true;
                } else if (textValue.contains("@") && textValue.contains(".") && textValue.length() > 5) {
                    isUsername = true;
                }
            }

            if (isPassword) {
                result.capturedPassword = textValue;
            } else if (isUsername) {
                result.capturedUsername = textValue;
            }
        }

        int childCount = node.getChildCount();
        for (int i = 0; i < childCount; i++) {
            traverseSaveNode(node.getChildAt(i), result);
        }
    }

    private static String generateSecurePassword(int length) {
        SecureRandom random = new SecureRandom();
        StringBuilder sb = new StringBuilder(length);
        sb.append(PWD_UPPER.charAt(random.nextInt(PWD_UPPER.length())));
        sb.append(PWD_LOWER.charAt(random.nextInt(PWD_LOWER.length())));
        sb.append(PWD_DIGITS.charAt(random.nextInt(PWD_DIGITS.length())));
        sb.append(PWD_SYMBOLS.charAt(random.nextInt(PWD_SYMBOLS.length())));
        for (int i = 4; i < length; i++) {
            sb.append(PWD_ALL.charAt(random.nextInt(PWD_ALL.length())));
        }
        char[] chars = sb.toString().toCharArray();
        for (int i = chars.length - 1; i > 0; i--) {
            int j = random.nextInt(i + 1);
            char temp = chars[i];
            chars[i] = chars[j];
            chars[j] = temp;
        }
        return new String(chars);
    }

    private String cleanPackageName(String pkg) {
        if (pkg == null || pkg.isEmpty()) return "App Account";
        String[] parts = pkg.split("\\.");
        if (parts.length > 0) {
            String last = parts[parts.length - 1];
            if (last.length() > 1) {
                return Character.toUpperCase(last.charAt(0)) + last.substring(1);
            }
            return last;
        }
        return pkg;
    }
}
