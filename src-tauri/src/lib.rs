use keyring::Entry;
use serde::Serialize;
use tauri_plugin_sql::{Migration, MigrationKind};

const KEYRING_SERVICE: &str = "io.aegisvault.app";
const NATIVE_HOST_NAME: &str = "io.aegisvault.native_host";

#[derive(Serialize)]
struct ChromiumNativeManifest {
    name: &'static str,
    description: &'static str,
    path: String,
    #[serde(rename = "type")]
    host_type: &'static str,
    allowed_origins: Vec<String>,
}

#[derive(Serialize)]
struct FirefoxNativeManifest {
    name: &'static str,
    description: &'static str,
    path: String,
    #[serde(rename = "type")]
    host_type: &'static str,
    allowed_extensions: Vec<String>,
}

#[tauri::command]
fn keyring_set_secret(account: String, secret: String) -> Result<(), String> {
    let entry = Entry::new(KEYRING_SERVICE, &account).map_err(|e| e.to_string())?;
    entry.set_password(&secret).map_err(|e| e.to_string())
}

#[tauri::command]
fn keyring_get_secret(account: String) -> Result<Option<String>, String> {
    let entry = Entry::new(KEYRING_SERVICE, &account).map_err(|e| e.to_string())?;
    match entry.get_password() {
        Ok(pw) => Ok(Some(pw)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
fn keyring_delete_secret(account: String) -> Result<(), String> {
    let entry = Entry::new(KEYRING_SERVICE, &account).map_err(|e| e.to_string())?;
    match entry.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}

/// Generates a Native Messaging host manifest for Chrome/Brave/Edge or Firefox
/// so the Track A browser extension can communicate with the desktop app over stdio.
#[tauri::command]
fn generate_native_messaging_manifest(
    browser: String,
    extension_id: String,
) -> Result<String, String> {
    let exe_path = std::env::current_exe()
        .map(|p| p.to_string_lossy().to_string())
        .unwrap_or_else(|_| "aegisvault".to_string());

    if browser.eq_ignore_ascii_case("firefox") {
        let manifest = FirefoxNativeManifest {
            name: NATIVE_HOST_NAME,
            description: "AegisVault Zero-Knowledge Desktop Native Messaging Host",
            path: exe_path,
            host_type: "stdio",
            allowed_extensions: vec![extension_id],
        };
        serde_json::to_string_pretty(&manifest).map_err(|e| e.to_string())
    } else {
        let origin = if extension_id.starts_with("chrome-extension://") {
            extension_id
        } else {
            format!("chrome-extension://{}/", extension_id.trim_matches('/'))
        };
        let manifest = ChromiumNativeManifest {
            name: NATIVE_HOST_NAME,
            description: "AegisVault Zero-Knowledge Desktop Native Messaging Host",
            path: exe_path,
            host_type: "stdio",
            allowed_origins: vec![origin],
        };
        serde_json::to_string_pretty(&manifest).map_err(|e| e.to_string())
    }
}

fn sqlite_migrations() -> Vec<Migration> {
    vec![Migration {
        version: 1,
        description: "create_vault_and_attachment_tables",
        sql: "
            CREATE TABLE IF NOT EXISTS vault_metadata (
                id TEXT PRIMARY KEY,
                format_version INTEGER NOT NULL,
                container_json TEXT NOT NULL,
                updated_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS encrypted_attachments (
                id TEXT PRIMARY KEY,
                nonce TEXT NOT NULL,
                ciphertext TEXT NOT NULL,
                size_bytes INTEGER NOT NULL,
                checksum_sha256 TEXT NOT NULL,
                updated_at INTEGER NOT NULL
            );
        ",
        kind: MigrationKind::Up,
    }]
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:aegisvault.db", sqlite_migrations())
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            keyring_set_secret,
            keyring_get_secret,
            keyring_delete_secret,
            generate_native_messaging_manifest
        ])
        .run(tauri::generate_context!())
        .expect("error while running AegisVault desktop application");
}
