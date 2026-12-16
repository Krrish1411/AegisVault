package io.aegisvault.app.autofill;

import android.app.PendingIntent;
import android.app.assist.AssistStructure;
import android.content.Intent;
import android.database.Cursor;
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

    private static final String PWD_UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    private static final String PWD_LOWER = "abcdefghijkmnopqrstuvwxyz";
    private static final String PWD_DIGITS = "23456789";
    private static final String PWD_SYMBOLS = "!@#$%^&*-_=+";
    private static final String PWD_ALL = PWD_UPPER + PWD_LOWER + PWD_DIGITS + PWD_SYMBOLS;

    private static final Set<String> TRUSTED_BROWSER_PACKAGES = new HashSet<>(Arrays.asList(
            "com.android.chrome",
            "com.chrome.beta",
            "com.chrome.dev",
            "com.brave.browser",
            "org.mozilla.firefox",
            "org.mozilla.fenix",
            "com.microsoft.emmx",
            "com.opera.browser",
            "com.vivaldi.browser",
            "com.sec.android.app.sbrowser",
            "com.duckduckgo.mobile.android"
    ));

    private static class FieldNode {
        AutofillId autofillId;
        boolean isUsername;
        boolean isPassword;
    }

    private static class ParseResult {
        String webDomain;
        String packageName;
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

        if (getPackageName().equalsIgnoreCase(parseResult.packageName)) {
            callback.onSuccess(null);
            return;
        }

        AutofillId usernameId = null;
        AutofillId passwordId = null;

        for (FieldNode fn : parseResult.fields) {
            if (fn.isUsername && usernameId == null) {
                usernameId = fn.autofillId;
            } else if (fn.isPassword && passwordId == null) {
                passwordId = fn.autofillId;
            }
        }

        if (usernameId == null && passwordId == null) {
            callback.onSuccess(null);
            return;
        }

        FillResponse.Builder responseBuilder = new FillResponse.Builder();

        // 1. Configure SaveInfo for capturing new/changed logins
        try {
            List<AutofillId> requiredList = new ArrayList<>();
            List<AutofillId> optionalList = new ArrayList<>();

            if (passwordId != null) {
                requiredList.add(passwordId);
                if (usernameId != null) {
                    optionalList.add(usernameId);
                }
            } else {
                requiredList.add(usernameId);
            }

            SaveInfo.Builder saveInfoBuilder = new SaveInfo.Builder(
                    SaveInfo.SAVE_DATA_TYPE_PASSWORD | SaveInfo.SAVE_DATA_TYPE_USERNAME,
                    requiredList.toArray(new AutofillId[0])
            );
            if (!optionalList.isEmpty()) {
                saveInfoBuilder.setOptionalIds(optionalList.toArray(new AutofillId[0]));
            }
            saveInfoBuilder.setFlags(SaveInfo.FLAG_SAVE_ON_ALL_VIEWS_INVISIBLE);
            responseBuilder.setSaveInfo(saveInfoBuilder.build());
        } catch (Exception e) {
            Log.w(TAG, "Failed to attach SaveInfo to FillResponse");
        }

        int datasetCount = 0;

        // 2. Query matching entries strictly by package or trusted-browser webDomain without decrypting secrets yet
        AegisSqliteHelper db = AegisSqliteHelper.getInstance(this);
        boolean isTrustedBrowser = parseResult.packageName != null
                && TRUSTED_BROWSER_PACKAGES.contains(parseResult.packageName);
        String searchDomain = (isTrustedBrowser && parseResult.webDomain != null)
                ? parseResult.webDomain
                : "";
        Cursor cursor = db.queryAutofillForPackageOrDomain(parseResult.packageName, searchDomain);

        InlineSuggestionsRequest inlineRequest = null;
        List<InlinePresentationSpec> inlineSpecs = null;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            inlineRequest = request.getInlineSuggestionsRequest();
            if (inlineRequest != null) {
                inlineSpecs = inlineRequest.getInlinePresentationSpecs();
            }
        }

        if (cursor != null) {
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
                        if (usernameId != null) {
                            authIntent.putExtra(AutofillAuthActivity.EXTRA_USERNAME_ID, usernameId);
                        }
                        if (passwordId != null) {
                            authIntent.putExtra(AutofillAuthActivity.EXTRA_PASSWORD_ID, passwordId);
                        }

                        int reqCode = (recordId.hashCode() & 0x7fffffff);
                        PendingIntent pi = PendingIntent.getActivity(
                                this,
                                reqCode,
                                authIntent,
                                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                        );

                        InlinePresentation inlinePresentation = null;
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                                && inlineSpecs != null
                                && datasetCount < inlineSpecs.size()) {
                            String sub = (username != null && !username.isEmpty()) ? username : "AegisVault";
                            inlinePresentation = buildInlinePresentation(
                                    pi,
                                    inlineSpecs.get(datasetCount),
                                    title,
                                    sub
                            );
                        }

                        Dataset.Builder datasetBuilder = new Dataset.Builder();
                        datasetBuilder.setAuthentication(pi.getIntentSender());
                        if (usernameId != null) {
                            if (inlinePresentation != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                                datasetBuilder.setValue(usernameId, null, remoteViews, inlinePresentation);
                            } else {
                                datasetBuilder.setValue(usernameId, null, remoteViews);
                            }
                        }
                        if (passwordId != null) {
                            if (inlinePresentation != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                                datasetBuilder.setValue(passwordId, null, remoteViews, inlinePresentation);
                            } else {
                                datasetBuilder.setValue(passwordId, null, remoteViews);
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

        // 3. Offer inline Password Generator for new password creation (save-before-fill)
        if (passwordId != null) {
            try {
                String generatedPassword = generateSecurePassword(20);
                String savePkg = parseResult.packageName != null ? parseResult.packageName : "";
                String saveTitle = !searchDomain.isEmpty() ? searchDomain : savePkg;
                db.saveCapturedCredential(saveDomainOrEmpty(searchDomain), savePkg, saveTitle, "", generatedPassword);

                RemoteViews genViews = new RemoteViews(getPackageName(), R.layout.aegis_autofill_item);
                genViews.setTextViewText(R.id.autofill_title, "Generate Strong Password");
                genViews.setTextViewText(R.id.autofill_subtitle, "AegisVault CSPRNG (20 chars)");

                InlinePresentation genInline = null;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                        && inlineSpecs != null
                        && datasetCount < inlineSpecs.size()) {
                    PendingIntent appPi = PendingIntent.getActivity(
                            this,
                            99999,
                            new Intent(this, MainActivity.class),
                            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                    );
                    genInline = buildInlinePresentation(
                            appPi,
                            inlineSpecs.get(datasetCount),
                            "Generate Password",
                            "AegisVault 20 chars"
                    );
                }

                Dataset.Builder genDatasetBuilder = new Dataset.Builder();
                if (genInline != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    genDatasetBuilder.setValue(passwordId, AutofillValue.forText(generatedPassword), genViews, genInline);
                } else {
                    genDatasetBuilder.setValue(passwordId, AutofillValue.forText(generatedPassword), genViews);
                }
                responseBuilder.addDataset(genDatasetBuilder.build());
                datasetCount++;
            } catch (Exception e) {
                Log.w(TAG, "Failed to attach generator dataset");
            }
        }

        if (datasetCount == 0) {
            callback.onSuccess(null);
            return;
        }
        callback.onSuccess(responseBuilder.build());
    }

    private static String saveDomainOrEmpty(String domain) {
        return domain != null ? domain : "";
    }

    @RequiresApi(api = Build.VERSION_CODES.R)
    @Nullable
    private InlinePresentation buildInlinePresentation(
            PendingIntent attributionIntent,
            InlinePresentationSpec spec,
            String title,
            String subtitle
    ) {
        try {
            InlineSuggestionUi.Content content = InlineSuggestionUi.newContentBuilder(attributionIntent)
                    .setTitle(title)
                    .setSubtitle(subtitle)
                    .build();
            return new InlinePresentation(content.getSlice(), spec, false);
        } catch (Exception e) {
            Log.w(TAG, "Failed to build InlinePresentation");
            return null;
        }
    }

    @Override
    public void onSaveRequest(@NonNull SaveRequest request, @NonNull SaveCallback callback) {
        try {
            List<FillContext> contexts = request.getFillContexts();
            if (contexts == null || contexts.isEmpty()) {
                callback.onSuccess();
                return;
            }

            FillContext latestContext = contexts.get(contexts.size() - 1);
            AssistStructure structure = latestContext.getStructure();
            if (structure == null) {
                callback.onSuccess();
                return;
            }

            SaveParseResult saveResult = new SaveParseResult();
            if (structure.getActivityComponent() != null) {
                saveResult.packageName = structure.getActivityComponent().getPackageName();
            }

            int nodeCount = structure.getWindowNodeCount();
            for (int i = 0; i < nodeCount; i++) {
                AssistStructure.WindowNode windowNode = structure.getWindowNodeAt(i);
                traverseSaveNode(windowNode.getRootViewNode(), saveResult);
            }

            String domain = saveResult.webDomain != null ? saveResult.webDomain : "";
            String pkg = saveResult.packageName != null ? saveResult.packageName : "";
            String username = saveResult.capturedUsername != null ? saveResult.capturedUsername.trim() : "";
            String password = saveResult.capturedPassword != null ? saveResult.capturedPassword : "";

            if (!username.isEmpty() || !password.isEmpty()) {
                String title = !domain.isEmpty() ? domain : (!pkg.isEmpty() ? cleanPackageName(pkg) : "Website Account");
                AegisSqliteHelper db = AegisSqliteHelper.getInstance(this);
                db.saveCapturedCredential(domain, pkg, title, username, password);
            }
        } catch (Exception e) {
            Log.e(TAG, "Error in onSaveRequest");
        } finally {
            callback.onSuccess();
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

        AutofillId id = node.getAutofillId();
        if (id != null) {
            String[] hints = node.getAutofillHints();
            int inputType = node.getInputType();
            String idEntry = node.getIdEntry();
            CharSequence hintText = node.getHint();
            CharSequence desc = node.getContentDescription();

            boolean isPassword = false;
            boolean isUsername = false;

            if (hints != null) {
                for (String hint : hints) {
                    if (View.AUTOFILL_HINT_PASSWORD.equalsIgnoreCase(hint)) {
                        isPassword = true;
                    } else if (View.AUTOFILL_HINT_USERNAME.equalsIgnoreCase(hint)
                            || View.AUTOFILL_HINT_EMAIL_ADDRESS.equalsIgnoreCase(hint)) {
                        isUsername = true;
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

            if (!isPassword && !isUsername) {
                if (combinedMeta.contains("password") || combinedMeta.contains("passwd") || combinedMeta.contains("secret")) {
                    isPassword = true;
                } else if (combinedMeta.contains("email") || combinedMeta.contains("user") || combinedMeta.contains("login") || combinedMeta.contains("account")) {
                    isUsername = true;
                }
            }

            if (isPassword || isUsername) {
                FieldNode fn = new FieldNode();
                fn.autofillId = id;
                fn.isPassword = isPassword;
                fn.isUsername = isUsername;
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
                    if (View.AUTOFILL_HINT_PASSWORD.equalsIgnoreCase(h)) {
                        isPassword = true;
                    } else if (View.AUTOFILL_HINT_USERNAME.equalsIgnoreCase(h)
                            || View.AUTOFILL_HINT_EMAIL_ADDRESS.equalsIgnoreCase(h)) {
                        isUsername = true;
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

            if (isPassword && result.capturedPassword == null) {
                result.capturedPassword = textValue;
            } else if (isUsername && result.capturedUsername == null) {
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
