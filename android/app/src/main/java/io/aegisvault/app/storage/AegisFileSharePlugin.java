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
    public void shareBackupFile(PluginCall call) {
        shareTextFile(call);
    }

    @PluginMethod
    public void saveToDownloads(PluginCall call) {
        String filename = call.getString("filename");
        String content = call.getString("content");
        String mimeType = call.getString("mimeType", "text/plain");

        if (filename == null || filename.isEmpty() || content == null) {
            call.reject("filename and content are required");
            return;
        }

        try {
            String safeName = new File(filename).getName();
            byte[] bytes = content.getBytes(StandardCharsets.UTF_8);

            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.Q) {
                android.content.ContentResolver resolver = getContext().getContentResolver();
                android.net.Uri collection = android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI;
                String relPath = android.os.Environment.DIRECTORY_DOWNLOADS + "/AegisVault/";

                android.net.Uri targetUri = null;
                String[] projection = new String[] {
                    android.provider.MediaStore.Downloads._ID,
                    android.provider.MediaStore.Downloads.DISPLAY_NAME
                };
                String selection = android.provider.MediaStore.Downloads.RELATIVE_PATH + " LIKE ? AND "
                    + android.provider.MediaStore.Downloads.DISPLAY_NAME + " = ?";
                try (android.database.Cursor cursor = resolver.query(
                    collection,
                    projection,
                    selection,
                    new String[] { "%Download/AegisVault%", safeName },
                    null
                )) {
                    if (cursor != null && cursor.moveToFirst()) {
                        long id = cursor.getLong(cursor.getColumnIndexOrThrow(android.provider.MediaStore.Downloads._ID));
                        targetUri = android.content.ContentUris.withAppendedId(collection, id);
                    }
                }

                android.content.ContentValues values = new android.content.ContentValues();
                values.put(android.provider.MediaStore.Downloads.DISPLAY_NAME, safeName);
                values.put(android.provider.MediaStore.Downloads.MIME_TYPE, mimeType != null && !mimeType.isEmpty() ? mimeType : "text/plain");
                values.put(android.provider.MediaStore.Downloads.RELATIVE_PATH, relPath);
                values.put(android.provider.MediaStore.Downloads.IS_PENDING, 1);

                if (targetUri == null) {
                    targetUri = resolver.insert(collection, values);
                } else {
                    resolver.update(targetUri, values, null, null);
                }

                if (targetUri == null) {
                    call.reject("Failed to create file in Downloads/AegisVault/");
                    return;
                }

                try (java.io.OutputStream os = resolver.openOutputStream(targetUri, "wt")) {
                    if (os == null) {
                        call.reject("Failed to open output stream for Downloads/AegisVault/" + safeName);
                        return;
                    }
                    os.write(bytes);
                    os.flush();
                }

                android.content.ContentValues doneValues = new android.content.ContentValues();
                doneValues.put(android.provider.MediaStore.Downloads.IS_PENDING, 0);
                resolver.update(targetUri, doneValues, null, null);
            } else {
                File dir = new File(getContext().getExternalFilesDir(android.os.Environment.DIRECTORY_DOWNLOADS), "AegisVault");
                if (!dir.exists() && !dir.mkdirs()) {
                    dir = new File(getContext().getExternalFilesDir(null), "AegisVault");
                    dir.mkdirs();
                }
                File outFile = new File(dir, safeName);
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    fos.write(bytes);
                    fos.flush();
                }
            }

            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("folderPath", "Downloads/AegisVault/");
            ret.put("filePath", "Downloads/AegisVault/" + safeName);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to save file to Downloads: " + e.getMessage());
        }
    }

    @PluginMethod
    public void saveRollingBackup(PluginCall call) {
        String filename = call.getString("filename");
        String content = call.getString("content");
        Integer maxKeepObj = call.getInt("maxKeep", 7);
        int maxKeep = maxKeepObj != null ? Math.max(1, maxKeepObj) : 7;

        if (filename == null || content == null) {
            call.reject("filename and content are required");
            return;
        }

        try {
            String safeName = new File(filename).getName();
            byte[] bytes = content.getBytes(StandardCharsets.UTF_8);

            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.Q) {
                android.content.ContentResolver resolver = getContext().getContentResolver();
                android.net.Uri collection = android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI;
                String relPath = android.os.Environment.DIRECTORY_DOWNLOADS + "/AegisVault/";

                // Overwrite existing same-day file in-place if present
                android.net.Uri targetUri = null;
                String[] projection = new String[] {
                    android.provider.MediaStore.Downloads._ID,
                    android.provider.MediaStore.Downloads.DISPLAY_NAME
                };
                String selection = android.provider.MediaStore.Downloads.RELATIVE_PATH + " LIKE ? AND "
                    + android.provider.MediaStore.Downloads.DISPLAY_NAME + " = ?";
                try (android.database.Cursor cursor = resolver.query(
                    collection,
                    projection,
                    selection,
                    new String[] { "%Download/AegisVault%", safeName },
                    null
                )) {
                    if (cursor != null && cursor.moveToFirst()) {
                        long id = cursor.getLong(0);
                        targetUri = android.content.ContentUris.withAppendedId(collection, id);
                    }
                }

                if (targetUri == null) {
                    android.content.ContentValues values = new android.content.ContentValues();
                    values.put(android.provider.MediaStore.Downloads.DISPLAY_NAME, safeName);
                    values.put(android.provider.MediaStore.Downloads.MIME_TYPE, "application/octet-stream");
                    values.put(android.provider.MediaStore.Downloads.RELATIVE_PATH, relPath);
                    values.put(android.provider.MediaStore.Downloads.IS_PENDING, 1);
                    targetUri = resolver.insert(collection, values);
                } else {
                    android.content.ContentValues pendingValues = new android.content.ContentValues();
                    pendingValues.put(android.provider.MediaStore.Downloads.IS_PENDING, 1);
                    resolver.update(targetUri, pendingValues, null, null);
                }

                if (targetUri == null) {
                    call.reject("Failed to create MediaStore entry in Downloads/AegisVault/");
                    return;
                }

                try (java.io.OutputStream os = resolver.openOutputStream(targetUri, "wt")) {
                    if (os == null) {
                        call.reject("Failed to open output stream for rolling backup");
                        return;
                    }
                    os.write(bytes);
                    os.flush();
                }

                android.content.ContentValues doneValues = new android.content.ContentValues();
                doneValues.put(android.provider.MediaStore.Downloads.IS_PENDING, 0);
                resolver.update(targetUri, doneValues, null, null);

                // Prune auto-backups older than maxKeep
                String pruneSelection = android.provider.MediaStore.Downloads.RELATIVE_PATH + " LIKE ? AND ("
                    + android.provider.MediaStore.Downloads.DISPLAY_NAME + " LIKE ? OR "
                    + android.provider.MediaStore.Downloads.DISPLAY_NAME + " LIKE ?)";
                try (android.database.Cursor pruneCursor = resolver.query(
                    collection,
                    new String[] { android.provider.MediaStore.Downloads._ID },
                    pruneSelection,
                    new String[] { "%Download/AegisVault%", "AegisVault_AutoBackup_%.aegisvault", "AegisVault-AutoBackup-%.aegisvault" },
                    android.provider.MediaStore.Downloads.DATE_MODIFIED + " DESC"
                )) {
                    if (pruneCursor != null) {
                        int index = 0;
                        while (pruneCursor.moveToNext()) {
                            if (index >= maxKeep) {
                                long oldId = pruneCursor.getLong(0);
                                resolver.delete(android.content.ContentUris.withAppendedId(collection, oldId), null, null);
                            }
                            index++;
                        }
                    }
                }

                JSObject ret = new JSObject();
                ret.put("folderPath", "Downloads/AegisVault/");
                ret.put("filePath", "Downloads/AegisVault/" + safeName);
                call.resolve(ret);
                return;
            }

            File backupDir = new File(getContext().getExternalFilesDir(null), "AegisVault-Backups");
            if (!backupDir.exists()) {
                backupDir.mkdirs();
            }
            File outFile = new File(backupDir, safeName);
            try (FileOutputStream fos = new FileOutputStream(outFile)) {
                fos.write(bytes);
                fos.flush();
            }

            File[] files = backupDir.listFiles((dir, name) ->
                name.startsWith("AegisVault-AutoBackup-") && name.endsWith(".aegisvault")
            );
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
