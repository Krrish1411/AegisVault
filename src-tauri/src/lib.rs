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

fn resolve_aegis_base_dir() -> Result<std::path::PathBuf, String> {
    let docs = std::env::var_os("XDG_DOCUMENTS_DIR")
        .map(std::path::PathBuf::from)
        .or_else(|| {
            std::env::var_os("HOME")
                .or_else(|| std::env::var_os("USERPROFILE"))
                .map(|h| std::path::PathBuf::from(h).join("Documents"))
        })
        .ok_or_else(|| "Could not resolve Documents or Home directory".to_string())?;
    Ok(docs.join("AegisVault"))
}

fn write_private_file(path: &std::path::Path, bytes: &[u8]) -> Result<(), String> {
    std::fs::write(path, bytes).map_err(|e| format!("Failed to write file: {e}"))?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let perms = std::fs::Permissions::from_mode(0o600);
        std::fs::set_permissions(path, perms)
            .map_err(|e| format!("Failed to set private file permissions: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
fn save_vault_file(subdir: String, filename: String, content: String) -> Result<String, String> {
    let safe_subdir: String = subdir
        .chars()
        .filter(|c| c.is_alphanumeric() || *c == '-' || *c == '_')
        .collect();
    let safe_name = std::path::Path::new(&filename)
        .file_name()
        .and_then(|n| n.to_str())
        .ok_or_else(|| "Invalid filename".to_string())?;
    let dir = resolve_aegis_base_dir()?.join(if safe_subdir.is_empty() { "Backups" } else { &safe_subdir });
    std::fs::create_dir_all(&dir).map_err(|e| format!("Failed to create directory: {e}"))?;
    let full_path = dir.join(safe_name);
    write_private_file(&full_path, content.as_bytes())?;
    Ok(full_path.to_string_lossy().to_string())
}

#[tauri::command]
fn save_rolling_backup(filename: String, content: String, max_keep: usize) -> Result<String, String> {
    let safe_name = std::path::Path::new(&filename)
        .file_name()
        .and_then(|n| n.to_str())
        .ok_or_else(|| "Invalid filename".to_string())?;
    let dir = resolve_aegis_base_dir()?.join("Auto-Backups");
    std::fs::create_dir_all(&dir).map_err(|e| format!("Failed to create Auto-Backups directory: {e}"))?;
    let full_path = dir.join(safe_name);
    write_private_file(&full_path, content.as_bytes())?;

    let keep = max_keep.max(1);
    if let Ok(entries) = std::fs::read_dir(&dir) {
        let mut backups: Vec<(std::time::SystemTime, std::path::PathBuf)> = entries
            .flatten()
            .filter_map(|entry| {
                let path = entry.path();
                let name = path.file_name().and_then(|n| n.to_str()).unwrap_or("");
                if (name.starts_with("AegisVault_AutoBackup_") || name.starts_with("AegisVault-AutoBackup-")) && name.ends_with(".aegisvault") {
                    let modified = entry.metadata().ok().and_then(|m| m.modified().ok()).unwrap_or(std::time::UNIX_EPOCH);
                    Some((modified, path))
                } else {
                    None
                }
            })
            .collect();
        backups.sort_by(|a, b| b.0.cmp(&a.0));
        for (_, old_path) in backups.into_iter().skip(keep) {
            let _ = std::fs::remove_file(old_path);
        }
    }
    Ok(dir.to_string_lossy().to_string())
}

#[tauri::command]
fn open_backup_folder(path: Option<String>) -> Result<(), String> {
    let base_dir = resolve_aegis_base_dir()?;
    std::fs::create_dir_all(&base_dir)
        .map_err(|e| format!("Failed to prepare AegisVault directory: {e}"))?;
    let canonical_base = std::fs::canonicalize(&base_dir)
        .map_err(|e| format!("Failed to resolve AegisVault directory: {e}"))?;

    let resolved: std::path::PathBuf = match path.as_deref().map(str::trim) {
        Some(p) if !p.is_empty() => {
            let raw = std::path::PathBuf::from(p);
            if raw.components().any(|c| matches!(c, std::path::Component::ParentDir)) {
                return Err("Access denied: path outside AegisVault directory".to_string());
            }
            let candidate = if raw.is_file() {
                raw.parent().unwrap_or(&raw).to_path_buf()
            } else {
                raw
            };
            let check_target = if candidate.exists() {
                std::fs::canonicalize(&candidate)
                    .map_err(|e| format!("Failed to resolve path: {e}"))?
            } else {
                let parent = candidate.parent().unwrap_or(&candidate);
                if !parent.exists() {
                    return Err("Access denied: path outside AegisVault directory".to_string());
                }
                let canonical_parent = std::fs::canonicalize(parent)
                    .map_err(|e| format!("Failed to resolve path: {e}"))?;
                let leaf = candidate
                    .file_name()
                    .ok_or_else(|| "Access denied: path outside AegisVault directory".to_string())?;
                canonical_parent.join(leaf)
            };
            if !check_target.starts_with(&canonical_base) {
                return Err("Access denied: path outside AegisVault directory".to_string());
            }
            check_target
        }
        _ => canonical_base.join("Auto-Backups"),
    };

    std::fs::create_dir_all(&resolved)
        .map_err(|e| format!("Failed to prepare backup folder: {e}"))?;

    // Clean up any legacy 0-byte .keep placeholder from v1.0.6
    let legacy_keep = resolved.join(".keep");
    if legacy_keep.is_file() {
        let _ = std::fs::remove_file(legacy_keep);
    }

    #[cfg(target_os = "linux")]
    let status = {
        let mut cmd = std::process::Command::new("xdg-open");
        cmd.arg(&resolved)
            .env_remove("LD_LIBRARY_PATH")
            .env_remove("QT_PLUGIN_PATH")
            .env_remove("QT_QPA_PLATFORM_PLUGIN_PATH")
            .env_remove("GTK_PATH")
            .env_remove("GIO_EXTRA_MODULES")
            .env_remove("APPDIR")
            .env_remove("APPIMAGE")
            .stdin(std::process::Stdio::null())
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null());
        cmd.spawn()
    };
    #[cfg(target_os = "windows")]
    let status = std::process::Command::new("explorer").arg(&resolved).spawn();
    #[cfg(target_os = "macos")]
    let status = std::process::Command::new("open").arg(&resolved).spawn();

    status
        .map(|_| ())
        .map_err(|e| format!("Failed to open folder: {e}"))
}

/// Detects the host OS / Linux distro package family so the in-app Update Modal
/// can show the exact 1-line terminal upgrade command (pacman / dnf / apt / appimage).
#[tauri::command]
fn get_host_platform_info() -> String {
    #[cfg(target_os = "windows")]
    {
        return "windows".to_string();
    }
    #[cfg(target_os = "macos")]
    {
        return "macos".to_string();
    }
    #[cfg(target_os = "linux")]
    {
        if std::env::var_os("APPIMAGE").is_some() {
            return "linux-appimage".to_string();
        }
        if let Ok(content) = std::fs::read_to_string("/etc/os-release") {
            let lower = content.to_lowercase();
            let has_any = |keys: &[&str]| keys.iter().any(|k| lower.contains(k));
            if has_any(&["arch", "cachyos", "manjaro", "endeavouros", "garuda", "artix"]) {
                return "linux-arch".to_string();
            }
            if has_any(&["fedora", "rhel", "centos", "rocky", "almalinux", "opensuse", "suse"]) {
                return "linux-fedora".to_string();
            }
            if has_any(&["debian", "ubuntu", "linuxmint", "pop", "elementary", "zorin", "kali"]) {
                return "linux-debian".to_string();
            }
        }
        return "linux-other".to_string();
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos", target_os = "linux")))]
    {
        "other".to_string()
    }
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
            generate_native_messaging_manifest,
            save_vault_file,
            save_rolling_backup,
            open_backup_folder,
            get_host_platform_info
        ])
        .run(tauri::generate_context!())
        .expect("error while running AegisVault desktop application");
}
