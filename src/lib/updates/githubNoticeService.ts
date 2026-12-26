import pkg from '../../../package.json';
export const CURRENT_APP_VERSION: string = pkg.version;
const VERSION_PATTERN = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.]+)?$/;

export const NOTICE_SYNC_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours
export const UPDATE_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours

const DEV_NOTICE_URL =
  'https://raw.githubusercontent.com/Krrish1411/AegisVault/main/public/dev-notice.json';
const LATEST_RELEASE_URL =
  'https://api.github.com/repos/Krrish1411/AegisVault/releases/latest';

const KEYS = {
  noticeSeenId: 'aegis_notice_seen_id',
  noticeLastShownDate: 'aegis_notice_last_shown_date',
  noticeLastChecked: 'aegis_notice_last_checked_at',
  noticeCachedJson: 'aegis_notice_cached_json',
  updateLastChecked: 'aegis_update_last_checked_at',
  updateDismissedVersion: 'aegis_update_dismissed_version',
  syncEnabled: 'aegis_github_sync_enabled',
} as const;

export interface DeveloperNoticePayload {
  readonly id: string;
  readonly title: string;
  readonly highlight: string;
  readonly bullets: readonly string[];
  readonly latestVersion?: string;
  readonly publishedAt?: string;
}

export interface ReleaseUpdateInfo {
  readonly version: string;
  readonly title: string;
  readonly highlight: string;
  readonly bullets: readonly string[];
  readonly releaseUrl: string;
}

export const FALLBACK_DEVELOPER_NOTICE: DeveloperNoticePayload = {
  id: 'notice-v1.2.0-extension',
  title: 'Hey! Actually Using AegisVault?',
  highlight:
    "If you're actually using AegisVault (and not just peeking at it 👀), drop a quick hi and tell me how it's going — it genuinely makes my day!",
  bullets: [
    'v1.2.0 brings the full second-app Browser Extension (29 item types, 3D card viewer, Security Health Center, Luma Cyan & Proton Violet palettes), plus ongoing theme, security, and offline purity improvements.',
    'Found a bug or have a feature idea? Message me on GitHub Issues or Instagram (@krrish_1411) — or reopen this notice anytime from Settings → Developer Notice.',
  ],
  latestVersion: CURRENT_APP_VERSION,
  publishedAt: '2026-12-26',
};

export function isBackgroundGithubSyncEnabled(): boolean {
  if (typeof localStorage === 'undefined') return true;
  return localStorage.getItem(KEYS.syncEnabled) !== 'false';
}

export function setBackgroundGithubSyncEnabled(enabled: boolean): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(KEYS.syncEnabled, String(enabled));
  } catch {
    // ignore storage errors
  }
}

export function isNewerVersion(remote: string, current: string = CURRENT_APP_VERSION): boolean {
  const parse = (v: string) =>
    v
      .trim()
      .replace(/^v/i, '')
      .split('-')[0]!
      .split('.')
      .map((n) => parseInt(n, 10) || 0);
  const r = parse(remote);
  const c = parse(current);
  const maxLen = Math.max(r.length, c.length);
  for (let i = 0; i < maxLen; i++) {
    const rv = r[i] ?? 0;
    const cv = c[i] ?? 0;
    if (rv > cv) return true;
    if (rv < cv) return false;
  }
  return false;
}

export function shouldCheckNotice(now = Date.now()): boolean {
  if (typeof localStorage === 'undefined') return false;
  const last = Number(localStorage.getItem(KEYS.noticeLastChecked) ?? '0');
  return !Number.isFinite(last) || now - last >= NOTICE_SYNC_INTERVAL_MS;
}

export function shouldCheckUpdate(now = Date.now()): boolean {
  if (typeof localStorage === 'undefined') return false;
  const last = Number(localStorage.getItem(KEYS.updateLastChecked) ?? '0');
  return !Number.isFinite(last) || now - last >= UPDATE_CHECK_INTERVAL_MS;
}

export function getCachedDeveloperNotice(): DeveloperNoticePayload {
  if (typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(KEYS.noticeCachedJson);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DeveloperNoticePayload>;
        if (parsed.id && parsed.title && parsed.highlight && Array.isArray(parsed.bullets)) {
          return parsed as DeveloperNoticePayload;
        }
      }
    } catch {
      // fall back to built-in notice
    }
  }
  return FALLBACK_DEVELOPER_NOTICE;
}

export function isNoticeUnseen(noticeId: string): boolean {
  if (typeof localStorage === 'undefined') return false;
  return localStorage.getItem(KEYS.noticeSeenId) !== noticeId;
}

export function markNoticeSeen(noticeId: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(KEYS.noticeSeenId, noticeId);
  } catch {
    // ignore
  }
}

export function isUpdateDismissed(version: string): boolean {
  if (typeof localStorage === 'undefined') return false;
  return localStorage.getItem(KEYS.updateDismissedVersion) === version;
}

export function markUpdateDismissed(version: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(KEYS.updateDismissedVersion, version);
  } catch {
    // ignore
  }
}

export async function fetchDeveloperNotice(force = false): Promise<DeveloperNoticePayload | null> {
  if (!isBackgroundGithubSyncEnabled() && !force) return null;
  if (!force && !shouldCheckNotice()) return null;

  try {
    const res = await fetch(DEV_NOTICE_URL, { cache: 'no-store' });
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(KEYS.noticeLastChecked, String(Date.now()));
    }
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<DeveloperNoticePayload>;
    if (!data.id || !data.title || !data.highlight || !Array.isArray(data.bullets)) {
      return null;
    }
    const clean: DeveloperNoticePayload = {
      id: data.id,
      title: data.title,
      highlight: data.highlight,
      bullets: data.bullets.filter((b): b is string => typeof b === 'string').slice(0, 5),
      ...(data.latestVersion ? { latestVersion: data.latestVersion } : {}),
      ...(data.publishedAt ? { publishedAt: data.publishedAt } : {}),
    };
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(KEYS.noticeCachedJson, JSON.stringify(clean));
    }
    return clean;
  } catch {
    return null;
  }
}

export type UpdateCheckOutcome =
  | { readonly status: 'update_available'; readonly update: ReleaseUpdateInfo }
  | { readonly status: 'up_to_date'; readonly latestVersion: string }
  | { readonly status: 'error'; readonly reason: string };

export async function checkLatestReleaseUpdateWithStatus(force = false): Promise<UpdateCheckOutcome> {
  if (!isBackgroundGithubSyncEnabled() && !force) {
    return { status: 'error', reason: 'Background update checks are disabled.' };
  }
  if (!force && !shouldCheckUpdate()) {
    return { status: 'up_to_date', latestVersion: CURRENT_APP_VERSION };
  }

  // 1. Primary: GitHub Releases API
  try {
    const res = await fetch(LATEST_RELEASE_URL, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(KEYS.updateLastChecked, String(Date.now()));
    }
    if (res.ok) {
      const data = (await res.json()) as {
        tag_name?: string;
        name?: string;
        body?: string;
        html_url?: string;
      };
      const tag = data.tag_name ?? '';
      const cleanTag = tag.replace(/^v/i, '');
      if (VERSION_PATTERN.test(cleanTag)) {
        if (isNewerVersion(tag, CURRENT_APP_VERSION)) {
          const bodyLines = (data.body ?? '')
            .split('\n')
            .map((l) => l.replace(/^[-*•]\s*/, '').trim())
            .filter((l) => l.length > 0 && !l.startsWith('#'))
            .slice(0, 3);
          return {
            status: 'update_available',
            update: {
              version: cleanTag,
              title: data.name || `AegisVault ${tag} is Available!`,
              highlight: `A new release (${tag}) is ready on GitHub Releases with the latest fixes and improvements.`,
              bullets:
                bodyLines.length > 0
                  ? bodyLines
                  : [
                      'Download the latest verified build from GitHub Releases.',
                      'Your encrypted .aegisvault backups and local database remain 100% compatible.',
                    ],
              releaseUrl: data.html_url || 'https://github.com/Krrish1411/AegisVault/releases/latest',
            },
          };
        }
        return { status: 'up_to_date', latestVersion: cleanTag };
      }
    }
  } catch {
    // Fall through to raw.githubusercontent.com fallback
  }

  // 2. Fallback: raw dev-notice.json (no API rate limit)
  try {
    const res = await fetch(DEV_NOTICE_URL, { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as Partial<DeveloperNoticePayload>;
      const latest = (data.latestVersion ?? '').replace(/^v/i, '');
      if (VERSION_PATTERN.test(latest)) {
        if (isNewerVersion(latest, CURRENT_APP_VERSION)) {
          return {
            status: 'update_available',
            update: {
              version: latest,
              title: `AegisVault v${latest} is Available!`,
              highlight: data.highlight || 'A new release is ready on GitHub Releases.',
              bullets: Array.isArray(data.bullets)
                ? data.bullets.filter((b): b is string => typeof b === 'string').slice(0, 3)
                : [],
              releaseUrl: `https://github.com/Krrish1411/AegisVault/releases/tag/v${latest}`,
            },
          };
        }
        return { status: 'up_to_date', latestVersion: latest };
      }
    }
  } catch {
    // Both endpoints unreachable
  }

  return {
    status: 'error',
    reason: 'Could not reach GitHub (offline or rate-limited). Try again later.',
  };
}

export async function fetchLatestReleaseUpdate(force = false): Promise<ReleaseUpdateInfo | null> {
  const outcome = await checkLatestReleaseUpdateWithStatus(force);
  return outcome.status === 'update_available' ? outcome.update : null;
}

export function getLocalDateStamp(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns true if the developer notice has NOT been shown yet today
 * AND the notice ID has not been permanently acknowledged.
 */
export function canShowNoticeToday(noticeId: string, now = new Date()): boolean {
  if (typeof localStorage === 'undefined') return false;
  if (!isNoticeUnseen(noticeId)) return false;
  const lastShownDate = localStorage.getItem(KEYS.noticeLastShownDate);
  return lastShownDate !== getLocalDateStamp(now);
}

export function markNoticeShownToday(now = new Date()): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(KEYS.noticeLastShownDate, getLocalDateStamp(now));
  } catch {
    // ignore
  }
}

export type LinuxDistroFamily = 'arch' | 'debian' | 'fedora' | 'appimage';
export type DetectedHostPlatform =
  | 'linux-arch'
  | 'linux-debian'
  | 'linux-fedora'
  | 'linux-appimage'
  | 'linux-other'
  | 'windows'
  | 'macos'
  | 'android'
  | 'web';

export async function detectHostPlatform(): Promise<DetectedHostPlatform> {
  if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const host = await invoke<string>('get_host_platform_info');
      if (
        host === 'linux-arch' ||
        host === 'linux-debian' ||
        host === 'linux-fedora' ||
        host === 'linux-appimage' ||
        host === 'linux-other' ||
        host === 'windows' ||
        host === 'macos'
      ) {
        return host;
      }
    } catch {
      // fall through
    }
  }
  try {
    const { Capacitor } = await import('@capacitor/core');
    if (Capacitor.isNativePlatform()) return 'android';
  } catch {
    // ignore
  }
  return 'web';
}

/** Downloads into a new private folder, checks the file against SHA256SUMS.txt, and only then installs. */
function checkedInstall(base: string, file: string, install: string): string {
  // bash -c, because fish (the default on CachyOS) can't run the group by itself
  return (
    `bash -c 'set -e; d=$(mktemp -d); trap "rm -rf $d" EXIT; chmod 755 "$d"; cd "$d"; ` +
    `curl -fLO ${base}/${file}; curl -fLO ${base}/SHA256SUMS.txt; ` +
    `grep -F "  ${file}" SHA256SUMS.txt | sha256sum -c -; ${install} "$d/${file}"'`
  );
}

export function buildLinuxUpdateCommand(version: string, distro: LinuxDistroFamily): string {
  const ver = version.trim().replace(/^v/i, '');
  // The version comes from the network and ends up in a shell command
  if (!VERSION_PATTERN.test(ver)) {
    throw new Error('Unexpected version number');
  }
  const base = `https://github.com/krrish1411/AegisVault/releases/download/v${ver}`;
  switch (distro) {
    case 'arch':
      return checkedInstall(base, `AegisVault_${ver}_Arch_Linux_x86_64.pkg.tar.zst`, 'sudo pacman -U');
    case 'fedora':
      return checkedInstall(base, `AegisVault_${ver}_Linux_x86_64.rpm`, 'sudo dnf install -y');
    case 'debian':
      return checkedInstall(base, `AegisVault_${ver}_Linux_amd64.deb`, 'sudo apt install -y');
    case 'appimage':
      return `${base}/AegisVault_${ver}_Linux_amd64_FALLBACK_ONLY.AppImage`;
  }
}

export function buildDirectAssetUrl(version: string, platform: DetectedHostPlatform): string {
  const ver = version.trim().replace(/^v/i, '');
  const tag = `v${ver}`;
  const base = `https://github.com/krrish1411/AegisVault/releases/download/${tag}`;
  if (platform === 'android') return `${base}/AegisVault_${ver}_Android.apk`;
  if (platform === 'windows') return `${base}/AegisVault_${ver}_Windows_x64-setup.exe`;
  if (platform === 'macos') return `${base}/AegisVault_${ver}_macOS_AppleSilicon.dmg`;
  if (platform === 'linux-appimage' || platform === 'linux-other') {
    return `${base}/AegisVault_${ver}_Linux_amd64_FALLBACK_ONLY.AppImage`;
  }
  return `https://github.com/krrish1411/AegisVault/releases/tag/${tag}`;
}
