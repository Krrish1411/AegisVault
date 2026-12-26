package io.aegisvault.app.security;

import android.content.ClipData;
import android.content.ClipDescription;
import android.content.ClipboardManager;
import android.content.Context;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PersistableBundle;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Native Android clipboard plugin that marks copied secrets with
 * ClipDescription.EXTRA_IS_SENSITIVE on Android 13+ (API 33+) and auto-clears.
 */
@CapacitorPlugin(name = "AegisClipboard")
public class AegisClipboardPlugin extends Plugin {

    private final Handler handler = new Handler(Looper.getMainLooper());
    private Runnable pendingClear;
    private String lastCopiedSha256 = null;

    private static String sha256Hex(String input) {
        if (input == null) {
            return null;
        }
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(hash.length * 2);
            for (byte b : hash) {
                hex.append(String.format("%02x", b));
            }
            return hex.toString();
        } catch (NoSuchAlgorithmException e) {
            return null;
        }
    }

    @PluginMethod
    public void writeSensitive(PluginCall call) {
        String text = call.getString("text", "");
        int autoClearMs = call.getInt("autoClearMs", 20000);

        ClipboardManager cm = (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
        if (cm == null) {
            call.reject("Clipboard service unavailable");
            return;
        }

        if (pendingClear != null) {
            handler.removeCallbacks(pendingClear);
            pendingClear = null;
        }
        lastCopiedSha256 = null;

        String safeText = text != null ? text : "";
        ClipData clip = ClipData.newPlainText("AegisVault", safeText);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            PersistableBundle extras = new PersistableBundle();
            extras.putBoolean(ClipDescription.EXTRA_IS_SENSITIVE, true);
            clip.getDescription().setExtras(extras);
        }
        cm.setPrimaryClip(clip);
        lastCopiedSha256 = sha256Hex(safeText);

        if (autoClearMs > 0) {
            pendingClear = () -> {
                ClipData current = cm.getPrimaryClip();
                if (current != null && current.getItemCount() > 0 && lastCopiedSha256 != null) {
                    CharSequence cs = current.getItemAt(0).getText();
                    String currentText = cs != null ? cs.toString() : "";
                    String currentHash = sha256Hex(currentText);
                    if (!currentText.isEmpty() && !lastCopiedSha256.equals(currentHash)) {
                        lastCopiedSha256 = null;
                        return;
                    }
                }
                lastCopiedSha256 = null;
                clearClipboardInternal(cm);
            };
            handler.postDelayed(pendingClear, autoClearMs);
        }

        JSObject ret = new JSObject();
        ret.put("success", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void clear(PluginCall call) {
        if (pendingClear != null) {
            handler.removeCallbacks(pendingClear);
            pendingClear = null;
        }
        lastCopiedSha256 = null;
        ClipboardManager cm = (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
        if (cm != null) {
            clearClipboardInternal(cm);
        }
        JSObject ret = new JSObject();
        ret.put("success", true);
        call.resolve(ret);
    }

    private void clearClipboardInternal(ClipboardManager cm) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            cm.clearPrimaryClip();
        } else {
            cm.setPrimaryClip(ClipData.newPlainText("", ""));
        }
    }
}
