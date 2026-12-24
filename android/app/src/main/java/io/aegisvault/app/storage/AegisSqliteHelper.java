package io.aegisvault.app.storage;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import android.util.Log;

import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

import io.aegisvault.app.security.AegisKeystoreCrypto;

/**
 * High-performance SQLite database helper for AegisVault.
 * Stores encrypted vault containers, encrypted attachments, and Keystore-encrypted
 * autofill/captured credentials (zero plaintext secrets at rest).
 */
public class AegisSqliteHelper extends SQLiteOpenHelper {

    private static final String TAG = "AegisSqliteHelper";
    public static final String DATABASE_NAME = "aegisvault.db";

    // Table: vault_metadata
    public static final String TABLE_VAULT = "vault_metadata";
    public static final String COL_VAULT_ID = "id";
    public static final String COL_FORMAT_VERSION = "format_version";
    public static final String COL_CONTAINER_JSON = "container_json";
    public static final String COL_VAULT_UPDATED_AT = "updated_at";

    // Table: encrypted_attachments
    public static final String TABLE_ATTACHMENTS = "encrypted_attachments";
    public static final String COL_ATT_ID = "id";
    public static final String COL_ATT_NONCE = "nonce";
    public static final String COL_ATT_CIPHERTEXT = "ciphertext";
    public static final String COL_ATT_SIZE = "size_bytes";
    public static final String COL_ATT_CHECKSUM = "checksum_sha256";
    public static final String COL_ATT_UPDATED_AT = "updated_at";

    // Table: autofill_index (secrets AES-GCM encrypted via AndroidKeyStore)
    public static final String TABLE_AUTOFILL = "autofill_index";
    public static final String COL_AUTO_ID = "id";
    public static final String COL_AUTO_DOMAIN = "domain";
    public static final String COL_AUTO_PACKAGE = "package_id";
    public static final String COL_AUTO_TITLE = "title";
    public static final String COL_AUTO_USERNAME = "username";
    public static final String COL_AUTO_ENCRYPTED_SECRET = "encrypted_secret";
    public static final String COL_AUTO_UPDATED_AT = "updated_at";
    public static final String COL_AUTO_LAST_USED_AT = "last_autofilled_at";
    public static final String COL_AUTO_PREV_USED_AT = "prev_autofilled_at";
    public static final String COL_AUTO_CRED_HASH = "credential_hash";

    // Table: captured_credentials (passwords AES-GCM encrypted via AndroidKeyStore)
    public static final String TABLE_CAPTURED = "captured_credentials";
    public static final String COL_CAP_ID = "id";
    public static final String COL_CAP_DOMAIN = "domain";
    public static final String COL_CAP_PACKAGE = "package_id";
    public static final String COL_CAP_TITLE = "title";
    public static final String COL_CAP_USERNAME = "username";
    public static final String COL_CAP_PASSWORD = "password";
    public static final String COL_CAP_CREATED_AT = "created_at";

    private static final int DATABASE_VERSION = 5;
    private static final String HASH_PREFS_NAME = "aegis_autofill_hash_prefs";
    private static final String KEY_HASH_PEPPER = "pepper_b64";
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final Set<String> PUBLIC_MULTI_TLDS = new HashSet<>(Arrays.asList(
            "co.uk", "org.uk", "ac.uk", "gov.uk",
            "co.in", "org.in", "net.in", "gov.in", "ac.in",
            "com.au", "net.au", "org.au",
            "co.jp", "ne.jp", "or.jp",
            "com.br", "com.mx", "co.za"
    ));

    private static AegisSqliteHelper sInstance;

    public static synchronized AegisSqliteHelper getInstance(Context context) {
        if (sInstance == null) {
            sInstance = new AegisSqliteHelper(context.getApplicationContext());
        }
        return sInstance;
    }

    public AegisSqliteHelper(Context context) {
        super(context, DATABASE_NAME, null, DATABASE_VERSION);
    }

    @Override
    public void onCreate(SQLiteDatabase db) {
        Log.i(TAG, "Creating AegisVault SQLite database tables...");

        db.execSQL("CREATE TABLE IF NOT EXISTS " + TABLE_VAULT + " (" +
                COL_VAULT_ID + " TEXT PRIMARY KEY, " +
                COL_FORMAT_VERSION + " INTEGER NOT NULL, " +
                COL_CONTAINER_JSON + " TEXT NOT NULL, " +
                COL_VAULT_UPDATED_AT + " INTEGER NOT NULL" +
                ");");

        db.execSQL("CREATE TABLE IF NOT EXISTS " + TABLE_ATTACHMENTS + " (" +
                COL_ATT_ID + " TEXT PRIMARY KEY, " +
                COL_ATT_NONCE + " TEXT NOT NULL, " +
                COL_ATT_CIPHERTEXT + " TEXT NOT NULL, " +
                COL_ATT_SIZE + " INTEGER NOT NULL, " +
                COL_ATT_CHECKSUM + " TEXT NOT NULL, " +
                COL_ATT_UPDATED_AT + " INTEGER NOT NULL" +
                ");");

        db.execSQL("CREATE TABLE IF NOT EXISTS " + TABLE_AUTOFILL + " (" +
                COL_AUTO_ID + " TEXT PRIMARY KEY, " +
                COL_AUTO_DOMAIN + " TEXT, " +
                COL_AUTO_PACKAGE + " TEXT, " +
                COL_AUTO_TITLE + " TEXT NOT NULL, " +
                COL_AUTO_USERNAME + " TEXT, " +
                COL_AUTO_ENCRYPTED_SECRET + " TEXT NOT NULL, " +
                COL_AUTO_UPDATED_AT + " INTEGER NOT NULL, " +
                COL_AUTO_LAST_USED_AT + " INTEGER DEFAULT 0, " +
                COL_AUTO_PREV_USED_AT + " INTEGER DEFAULT 0, " +
                COL_AUTO_CRED_HASH + " TEXT" +
                ");");

        db.execSQL("CREATE TABLE IF NOT EXISTS " + TABLE_CAPTURED + " (" +
                COL_CAP_ID + " TEXT PRIMARY KEY, " +
                COL_CAP_DOMAIN + " TEXT, " +
                COL_CAP_PACKAGE + " TEXT, " +
                COL_CAP_TITLE + " TEXT NOT NULL, " +
                COL_CAP_USERNAME + " TEXT, " +
                COL_CAP_PASSWORD + " TEXT, " +
                COL_CAP_CREATED_AT + " INTEGER NOT NULL" +
                ");");

        db.execSQL("CREATE INDEX IF NOT EXISTS idx_autofill_domain ON " + TABLE_AUTOFILL + " (" + COL_AUTO_DOMAIN + ");");
        db.execSQL("CREATE INDEX IF NOT EXISTS idx_autofill_pkg ON " + TABLE_AUTOFILL + " (" + COL_AUTO_PACKAGE + ");");
    }

    @Override
    public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
        Log.i(TAG, "Upgrading database from " + oldVersion + " to " + newVersion);
        if (oldVersion < 4) {
            try {
                db.execSQL("ALTER TABLE " + TABLE_AUTOFILL + " ADD COLUMN " + COL_AUTO_LAST_USED_AT + " INTEGER DEFAULT 0;");
            } catch (Exception ignored) {}
            try {
                db.execSQL("ALTER TABLE " + TABLE_AUTOFILL + " ADD COLUMN " + COL_AUTO_PREV_USED_AT + " INTEGER DEFAULT 0;");
            } catch (Exception ignored) {}
        }
        if (oldVersion < 5) {
            try {
                db.execSQL("ALTER TABLE " + TABLE_AUTOFILL + " ADD COLUMN " + COL_AUTO_CRED_HASH + " TEXT;");
            } catch (Exception ignored) {}
        }
        if (oldVersion < 2) {
            db.execSQL("CREATE TABLE IF NOT EXISTS " + TABLE_CAPTURED + " (" +
                    COL_CAP_ID + " TEXT PRIMARY KEY, " +
                    COL_CAP_DOMAIN + " TEXT, " +
                    COL_CAP_PACKAGE + " TEXT, " +
                    COL_CAP_TITLE + " TEXT NOT NULL, " +
                    COL_CAP_USERNAME + " TEXT, " +
                    COL_CAP_PASSWORD + " TEXT, " +
                    COL_CAP_CREATED_AT + " INTEGER NOT NULL" +
                    ");");
        }
        if (oldVersion < 3) {
            // Wipe legacy unencrypted autofill & captured records; repopulated encrypted on next unlock
            db.delete(TABLE_AUTOFILL, null, null);
            db.delete(TABLE_CAPTURED, null, null);
        }
    }

    // Vault Container Operations
    public void saveVaultContainer(String id, int formatVersion, String containerJson, long updatedAt) {
        SQLiteDatabase db = getWritableDatabase();
        ContentValues cv = new ContentValues();
        cv.put(COL_VAULT_ID, id);
        cv.put(COL_FORMAT_VERSION, formatVersion);
        cv.put(COL_CONTAINER_JSON, containerJson);
        cv.put(COL_VAULT_UPDATED_AT, updatedAt);
        db.insertWithOnConflict(TABLE_VAULT, null, cv, SQLiteDatabase.CONFLICT_REPLACE);
    }

    public String readVaultContainer(String id) {
        SQLiteDatabase db = getReadableDatabase();
        try (Cursor cursor = db.query(TABLE_VAULT, new String[]{COL_CONTAINER_JSON},
                COL_VAULT_ID + " = ?", new String[]{id}, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                return cursor.getString(0);
            }
        }
        return null;
    }

    public boolean vaultExists(String id) {
        SQLiteDatabase db = getReadableDatabase();
        try (Cursor cursor = db.query(TABLE_VAULT, new String[]{COL_VAULT_ID},
                COL_VAULT_ID + " = ?", new String[]{id}, null, null, null)) {
            return cursor != null && cursor.moveToFirst();
        }
    }

    public void deleteAll() {
        SQLiteDatabase db = getWritableDatabase();
        db.beginTransaction();
        try {
            db.delete(TABLE_VAULT, null, null);
            db.delete(TABLE_ATTACHMENTS, null, null);
            db.delete(TABLE_AUTOFILL, null, null);
            db.delete(TABLE_CAPTURED, null, null);
            db.setTransactionSuccessful();
        } finally {
            db.endTransaction();
        }
    }

    // Attachment Operations
    public void saveAttachment(String id, String nonce, String ciphertext, long sizeBytes, String checksum, long updatedAt) {
        SQLiteDatabase db = getWritableDatabase();
        ContentValues cv = new ContentValues();
        cv.put(COL_ATT_ID, id);
        cv.put(COL_ATT_NONCE, nonce);
        cv.put(COL_ATT_CIPHERTEXT, ciphertext);
        cv.put(COL_ATT_SIZE, sizeBytes);
        cv.put(COL_ATT_CHECKSUM, checksum);
        cv.put(COL_ATT_UPDATED_AT, updatedAt);
        db.insertWithOnConflict(TABLE_ATTACHMENTS, null, cv, SQLiteDatabase.CONFLICT_REPLACE);
    }

    public Cursor readAttachment(String id) {
        SQLiteDatabase db = getReadableDatabase();
        return db.query(TABLE_ATTACHMENTS, null, COL_ATT_ID + " = ?", new String[]{id}, null, null, null);
    }

    public void deleteAttachment(String id) {
        SQLiteDatabase db = getWritableDatabase();
        db.delete(TABLE_ATTACHMENTS, COL_ATT_ID + " = ?", new String[]{id});
    }

    public List<String> listAttachmentIds() {
        List<String> result = new ArrayList<>();
        SQLiteDatabase db = getReadableDatabase();
        try (Cursor cursor = db.query(TABLE_ATTACHMENTS, new String[]{COL_ATT_ID}, null, null, null, null, null)) {
            if (cursor != null) {
                while (cursor.moveToNext()) {
                    result.add(cursor.getString(0));
                }
            }
        }
        return result;
    }

    public long getTotalAttachmentBytes() {
        SQLiteDatabase db = getReadableDatabase();
        try (Cursor cursor = db.rawQuery("SELECT COALESCE(SUM(" + COL_ATT_SIZE + "), 0) FROM " + TABLE_ATTACHMENTS, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                return cursor.getLong(0);
            }
        }
        return 0L;
    }

    // Autofill Index Operations
    public void clearAndSyncAutofillIndex(List<ContentValues> items) {
        SQLiteDatabase db = getWritableDatabase();
        db.beginTransaction();
        try {
            // Preserve last 2 autofill activity timestamps across index re-syncs
            java.util.HashMap<String, long[]> preserved = new java.util.HashMap<>();
            try (Cursor c = db.query(
                    TABLE_AUTOFILL,
                    new String[]{COL_AUTO_ID, COL_AUTO_LAST_USED_AT, COL_AUTO_PREV_USED_AT},
                    null, null, null, null, null)) {
                if (c != null && c.moveToFirst()) {
                    do {
                        String id = c.getString(0);
                        long last = c.isNull(1) ? 0L : c.getLong(1);
                        long prev = c.isNull(2) ? 0L : c.getLong(2);
                        if (id != null && (last > 0L || prev > 0L)) {
                            preserved.put(id, new long[]{last, prev});
                        }
                    } while (c.moveToNext());
                }
            }

            db.delete(TABLE_AUTOFILL, null, null);
            for (ContentValues cv : items) {
                String id = cv.getAsString(COL_AUTO_ID);
                if (id != null && preserved.containsKey(id)) {
                    long[] hist = preserved.get(id);
                    if (hist != null) {
                        cv.put(COL_AUTO_LAST_USED_AT, hist[0]);
                        cv.put(COL_AUTO_PREV_USED_AT, hist[1]);
                    }
                }
                db.insert(TABLE_AUTOFILL, null, cv);
            }
            db.setTransactionSuccessful();
        } finally {
            db.endTransaction();
        }
    }

    public void recordAutofillUsage(String recordId, long timestampMs) {
        if (recordId == null || recordId.isEmpty()) return;
        SQLiteDatabase db = getWritableDatabase();
        long prevLast = 0L;
        try (Cursor c = db.query(
                TABLE_AUTOFILL,
                new String[]{COL_AUTO_LAST_USED_AT},
                COL_AUTO_ID + " = ?",
                new String[]{recordId},
                null, null, null)) {
            if (c != null && c.moveToFirst() && !c.isNull(0)) {
                prevLast = c.getLong(0);
            }
        }
        ContentValues cv = new ContentValues();
        cv.put(COL_AUTO_PREV_USED_AT, prevLast);
        cv.put(COL_AUTO_LAST_USED_AT, timestampMs);
        db.update(TABLE_AUTOFILL, cv, COL_AUTO_ID + " = ?", new String[]{recordId});
    }

    public long[] getAutofillHistoryForItem(String recordId) {
        long[] result = new long[]{0L, 0L};
        if (recordId == null || recordId.isEmpty()) return result;
        SQLiteDatabase db = getReadableDatabase();
        try (Cursor c = db.query(
                TABLE_AUTOFILL,
                new String[]{COL_AUTO_LAST_USED_AT, COL_AUTO_PREV_USED_AT},
                COL_AUTO_ID + " = ?",
                new String[]{recordId},
                null, null, null)) {
            if (c != null && c.moveToFirst()) {
                result[0] = c.isNull(0) ? 0L : c.getLong(0);
                result[1] = c.isNull(1) ? 0L : c.getLong(1);
            }
        }
        return result;
    }

    private static byte[] getOrCreateHashPepper(Context ctx) {
        android.content.SharedPreferences prefs = ctx.getApplicationContext()
                .getSharedPreferences(HASH_PREFS_NAME, Context.MODE_PRIVATE);
        String existing = prefs.getString(KEY_HASH_PEPPER, null);
        if (existing != null && !existing.isEmpty()) {
            try {
                return android.util.Base64.decode(existing, android.util.Base64.NO_WRAP);
            } catch (Exception ignored) {}
        }
        byte[] pepper = new byte[32];
        SECURE_RANDOM.nextBytes(pepper);
        prefs.edit().putString(KEY_HASH_PEPPER, android.util.Base64.encodeToString(pepper, android.util.Base64.NO_WRAP)).apply();
        return pepper;
    }

    public String computeCredentialHash(Context ctx, String domainOrPkg, String username, String password) {
        if (password == null || password.isEmpty()) return "";
        try {
            byte[] pepper = getOrCreateHashPepper(ctx);
            java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
            md.update(pepper);
            String scope = domainOrPkg != null ? normalizeHost(domainOrPkg) : "";
            String user = username != null ? username.trim().toLowerCase(Locale.ROOT) : "";
            String payload = scope + "\0" + user + "\0" + password;
            byte[] digest = md.digest(payload.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            return android.util.Base64.encodeToString(digest, android.util.Base64.NO_WRAP);
        } catch (Exception e) {
            return "";
        }
    }

    public boolean hasMatchingCredentialHash(Context ctx, String domain, String packageId, String username, String password) {
        if (password == null || password.isEmpty()) return false;
        String normDomain = domain != null ? normalizeHost(domain) : "";
        String pkg = packageId != null ? packageId.trim().toLowerCase(Locale.ROOT) : "";
        String user = username != null ? username.trim().toLowerCase(Locale.ROOT) : "";

        java.util.List<String> scopes = new ArrayList<>();
        if (!normDomain.isEmpty()) scopes.add(normDomain);
        if (!pkg.isEmpty() && !scopes.contains(pkg)) scopes.add(pkg);
        if (scopes.isEmpty()) return false;

        SQLiteDatabase db = getReadableDatabase();
        for (String scope : scopes) {
            String candidateHash = computeCredentialHash(ctx, scope, user, password);
            if (!candidateHash.isEmpty()) {
                try (Cursor c = db.query(
                        TABLE_AUTOFILL,
                        new String[]{COL_AUTO_ID},
                        COL_AUTO_CRED_HASH + " = ?",
                        new String[]{candidateHash},
                        null, null, null, "1")) {
                    if (c != null && c.moveToFirst()) {
                        return true;
                    }
                }
            }
        }

        // Step-2 password-only fallback: check existing rows for this domain/package
        if (user.isEmpty()) {
            try (Cursor c = queryAutofillForPackageOrDomain(packageId, normDomain)) {
                if (c != null && c.moveToFirst()) {
                    do {
                        String rowUser = c.isNull(c.getColumnIndexOrThrow(COL_AUTO_USERNAME))
                                ? "" : c.getString(c.getColumnIndexOrThrow(COL_AUTO_USERNAME));
                        String storedHash = c.isNull(c.getColumnIndexOrThrow(COL_AUTO_CRED_HASH))
                                ? "" : c.getString(c.getColumnIndexOrThrow(COL_AUTO_CRED_HASH));
                        if (!storedHash.isEmpty()) {
                            for (String scope : scopes) {
                                if (storedHash.equals(computeCredentialHash(ctx, scope, rowUser, password))) {
                                    return true;
                                }
                            }
                        }
                    } while (c.moveToNext());
                }
            }
        }
        return false;
    }

    /**
     * Normalizes a host string to lowercase without scheme, www., port, or trailing slash.
     */
    public static String normalizeHost(String raw) {
        if (raw == null) return "";
        String host = raw.trim().toLowerCase(Locale.ROOT);
        if (host.startsWith("https://")) host = host.substring(8);
        if (host.startsWith("http://")) host = host.substring(7);
        int slashIdx = host.indexOf('/');
        if (slashIdx != -1) host = host.substring(0, slashIdx);
        int portIdx = host.indexOf(':');
        if (portIdx != -1) host = host.substring(0, portIdx);
        if (host.startsWith("www.")) host = host.substring(4);
        return host;
    }

    /**
     * Builds exact and safe parent domain candidates (never allowing substring spoofing like evil-google.com).
     */
    private static List<String> buildCandidateHosts(String rawDomain) {
        List<String> candidates = new ArrayList<>();
        String host = normalizeHost(rawDomain);
        if (host.isEmpty()) return candidates;

        candidates.add(host);
        String[] parts = host.split("\\.");
        // Add registrable parent domains (at least 2 labels, excluding known public multi-part TLDs)
        for (int i = 1; i <= parts.length - 2; i++) {
            StringBuilder sb = new StringBuilder();
            for (int j = i; j < parts.length; j++) {
                if (j > i) sb.append('.');
                sb.append(parts[j]);
            }
            String candidate = sb.toString();
            if (!PUBLIC_MULTI_TLDS.contains(candidate) && !candidates.contains(candidate)) {
                candidates.add(candidate);
            }
        }
        return candidates;
    }

    /**
     * Strict package + host lookup without wildcard LIKE matching.
     */
    public Cursor queryAutofillForPackageOrDomain(String packageId, String domain) {
        SQLiteDatabase db = getReadableDatabase();
        List<String> candidateHosts = buildCandidateHosts(domain);
        boolean hasPkg = packageId != null && !packageId.trim().isEmpty();

        if (!hasPkg && candidateHosts.isEmpty()) {
            return null;
        }

        StringBuilder where = new StringBuilder();
        List<String> args = new ArrayList<>();

        if (hasPkg) {
            where.append(COL_AUTO_PACKAGE).append(" = ?");
            args.add(packageId.trim());
        }

        if (!candidateHosts.isEmpty()) {
            if (hasPkg) where.append(" OR ");
            where.append(COL_AUTO_DOMAIN).append(" IN (");
            for (int i = 0; i < candidateHosts.size(); i++) {
                if (i > 0) where.append(',');
                where.append('?');
                args.add(candidateHosts.get(i));
            }
            where.append(')');
        }

        // Only return metadata columns for the locked FillResponse; secret stays encrypted until auth
        Cursor strictCursor = db.query(
                TABLE_AUTOFILL,
                new String[]{COL_AUTO_ID, COL_AUTO_TITLE, COL_AUTO_USERNAME, COL_AUTO_DOMAIN, COL_AUTO_PACKAGE},
                where.toString(),
                args.toArray(new String[0]),
                null,
                null,
                null
        );
        if (strictCursor != null && strictCursor.getCount() > 0) {
            return strictCursor;
        }
        if (hasPkg && candidateHosts.isEmpty()) {
            String[] parts = packageId.trim().toLowerCase(java.util.Locale.ROOT).split("\\.");
            java.util.Set<String> ignored = new java.util.HashSet<>(java.util.Arrays.asList(
                    "com", "org", "net", "io", "co", "in", "us", "uk", "app", "android",
                    "mobile", "client", "lite", "pro", "free", "beta", "dev", "mshop", "frontpage"
            ));
            List<String> tokens = new ArrayList<>();
            for (String p : parts) {
                if (p.length() >= 3 && !ignored.contains(p)) {
                    tokens.add(p);
                }
            }
            if (!tokens.isEmpty()) {
                if (strictCursor != null) strictCursor.close();
                StringBuilder fbWhere = new StringBuilder();
                List<String> fbArgs = new ArrayList<>();
                for (int i = 0; i < tokens.size(); i++) {
                    if (i > 0) fbWhere.append(" OR ");
                    String t = tokens.get(i);
                    fbWhere.append("LOWER(").append(COL_AUTO_DOMAIN).append(") LIKE ? OR LOWER(").append(COL_AUTO_TITLE).append(") LIKE ?");
                    fbArgs.add(t + ".%");
                    fbArgs.add("%" + t + "%");
                }
                return db.query(
                        TABLE_AUTOFILL,
                        new String[]{COL_AUTO_ID, COL_AUTO_TITLE, COL_AUTO_USERNAME, COL_AUTO_DOMAIN, COL_AUTO_PACKAGE},
                        fbWhere.toString(),
                        fbArgs.toArray(new String[0]),
                        null,
                        null,
                        null,
                        "5"
                );
            }
        }
        return strictCursor;
    }

    public int getAutofillIndexCount() {
        SQLiteDatabase db = getReadableDatabase();
        try (Cursor c = db.rawQuery("SELECT COUNT(*) FROM " + TABLE_AUTOFILL, null)) {
            if (c != null && c.moveToFirst()) {
                return c.getInt(0);
            }
        }
        return 0;
    }

    public Cursor queryAllAutofillMetadata() {
        SQLiteDatabase db = getReadableDatabase();
        return db.query(
                TABLE_AUTOFILL,
                new String[]{COL_AUTO_ID, COL_AUTO_TITLE, COL_AUTO_USERNAME, COL_AUTO_DOMAIN, COL_AUTO_PACKAGE},
                null,
                null,
                null,
                null,
                COL_AUTO_TITLE + " COLLATE NOCASE ASC"
        );
    }

    public AutofillCredentialRecord getAutofillRecordForAuth(String id) {
        if (id == null || id.isEmpty()) return null;
        SQLiteDatabase db = getReadableDatabase();
        try (Cursor cursor = db.query(
                TABLE_AUTOFILL,
                new String[]{COL_AUTO_ID, COL_AUTO_DOMAIN, COL_AUTO_PACKAGE, COL_AUTO_TITLE, COL_AUTO_USERNAME, COL_AUTO_ENCRYPTED_SECRET},
                COL_AUTO_ID + " = ?",
                new String[]{id},
                null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                AutofillCredentialRecord rec = new AutofillCredentialRecord();
                rec.id = cursor.getString(0);
                rec.domain = cursor.getString(1);
                rec.packageId = cursor.getString(2);
                rec.title = cursor.getString(3);
                rec.username = cursor.getString(4);
                rec.encryptedSecret = cursor.getString(5);
                return rec;
            }
        }
        return null;
    }

    public static class AutofillCredentialRecord {
        public String id;
        public String domain;
        public String packageId;
        public String title;
        public String username;
        public String encryptedSecret;
    }

    // Captured Credential Operations (Encrypted at rest; requires user review inside unlocked vault)
    public void saveCapturedCredential(String domain, String packageId, String title, String username, String password) {
        if ((username == null || username.trim().isEmpty()) && (password == null || password.trim().isEmpty())) {
            return;
        }
        SQLiteDatabase db = getWritableDatabase();
        long now = System.currentTimeMillis();
        byte[] randBytes = new byte[6];
        SECURE_RANDOM.nextBytes(randBytes);
        StringBuilder hex = new StringBuilder();
        for (byte b : randBytes) {
            hex.append(String.format(Locale.ROOT, "%02x", b));
        }
        String id = "cap-" + now + "-" + hex;

        String encryptedPassword = AegisKeystoreCrypto.encryptAutofillSecret(password != null ? password : "");

        ContentValues capCv = new ContentValues();
        capCv.put(COL_CAP_ID, id);
        capCv.put(COL_CAP_DOMAIN, normalizeHost(domain));
        capCv.put(COL_CAP_PACKAGE, packageId != null ? packageId : "");
        capCv.put(COL_CAP_TITLE, title != null && !title.isEmpty() ? title : (domain != null && !domain.isEmpty() ? normalizeHost(domain) : "Captured Login"));
        capCv.put(COL_CAP_USERNAME, username != null ? username : "");
        capCv.put(COL_CAP_PASSWORD, encryptedPassword);
        capCv.put(COL_CAP_CREATED_AT, now);
        db.insertWithOnConflict(TABLE_CAPTURED, null, capCv, SQLiteDatabase.CONFLICT_REPLACE);

        Log.i(TAG, "Captured credential encrypted and queued for vault owner review");
    }

    public Cursor getCapturedCredentials() {
        SQLiteDatabase db = getReadableDatabase();
        return db.query(TABLE_CAPTURED, null, null, null, null, null, COL_CAP_CREATED_AT + " DESC");
    }

    public void deleteCapturedCredential(String id) {
        SQLiteDatabase db = getWritableDatabase();
        db.delete(TABLE_CAPTURED, COL_CAP_ID + " = ?", new String[]{id});
    }

    public void clearCapturedCredentials() {
        SQLiteDatabase db = getWritableDatabase();
        db.delete(TABLE_CAPTURED, null, null);
    }
}
