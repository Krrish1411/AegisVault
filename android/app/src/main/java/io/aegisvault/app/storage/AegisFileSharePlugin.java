package io.aegisvault.app.storage;

import android.content.Intent;
import android.net.Uri;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;

/**
 * Native Android export/share helper for .aegisvault encrypted backups.
 * Writes to app cache/exports/ and shares via FileProvider + ACTION_SEND.
 */
@CapacitorPlugin(name = "AegisFileShare")
public class AegisFileSharePlugin extends Plugin {

    private File getExportDir() {
        File dir = new File(getContext().getCacheDir(), "exports");
        if (!dir.exists()) {
            dir.mkdirs();
        }
        return dir;
    }

    private void cleanupExportDir() {
        File dir = new File(getContext().getCacheDir(), "exports");
        if (dir.exists() && dir.isDirectory()) {
            File[] files = dir.listFiles();
            if (files != null) {
                for (File f : files) {
                    f.delete();
                }
            }
        }
    }

    @PluginMethod
    public void shareTextFile(PluginCall call) {
        String filename = call.getString("filename", "aegisvault-backup.aegisvault");
        String content = call.getString("content", "");
        String mimeType = call.getString("mimeType", "application/octet-stream");

        if (content == null || content.isEmpty()) {
            call.reject("Backup content is empty");
            return;
        }

        String safeName = new File(filename != null ? filename : "aegisvault-backup.aegisvault").getName();
        cleanupExportDir();

        try {
            File outFile = new File(getExportDir(), safeName);
            try (FileOutputStream fos = new FileOutputStream(outFile)) {
                fos.write(content.getBytes(StandardCharsets.UTF_8));
                fos.flush();
            }

            String authority = getContext().getPackageName() + ".fileprovider";
            Uri uri = FileProvider.getUriForFile(getContext(), authority, outFile);

            Intent shareIntent = new Intent(Intent.ACTION_SEND);
            shareIntent.setType(mimeType);
            shareIntent.putExtra(Intent.EXTRA_STREAM, uri);
            shareIntent.putExtra(Intent.EXTRA_SUBJECT, safeName);
            shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

            Intent chooser = Intent.createChooser(shareIntent, "Save or Share Encrypted Backup");
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(chooser);

            JSObject ret = new JSObject();
            ret.put("success", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to share backup file: " + e.getMessage());
        }
    }

    @PluginMethod
    public void saveRollingBackup(PluginCall call) {
        String filename = call.getString("filename");
        String content = call.getString("content");
        Integer maxKeepObj = call.getInt("maxKeep", 5);
        int maxKeep = maxKeepObj != null ? Math.max(1, maxKeepObj) : 5;

        if (filename == null || content == null) {
            call.reject("filename and content are required");
            return;
        }

        try {
            File backupDir = new File(getContext().getExternalFilesDir(null), "AegisVault-Backups");
            if (!backupDir.exists()) {
                backupDir.mkdirs();
            }
            String safeName = new File(filename).getName();
            File outFile = new File(backupDir, safeName);
            try (FileOutputStream fos = new FileOutputStream(outFile)) {
                fos.write(content.getBytes(StandardCharsets.UTF_8));
                fos.flush();
            }

            File[] files = backupDir.listFiles((dir, name) -> name.endsWith(".aegisvault"));
            if (files != null && files.length > maxKeep) {
                java.util.Arrays.sort(files, (a, b) -> Long.compare(b.lastModified(), a.lastModified()));
                for (int i = maxKeep; i < files.length; i++) {
                    files[i].delete();
                }
            }

            JSObject ret = new JSObject();
            ret.put("folderPath", backupDir.getAbsolutePath());
            ret.put("filePath", outFile.getAbsolutePath());
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to save rolling backup: " + e.getMessage());
        }
    }

    @Override
    protected void handleOnDestroy() {
        cleanupExportDir();
        super.handleOnDestroy();
    }
}
