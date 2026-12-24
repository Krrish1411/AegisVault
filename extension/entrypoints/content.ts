import type { ExtensionLoginSummary } from './background';
import { isSearchField } from '../lib/fieldMatch';

function looksLikeSearch(el: HTMLInputElement): boolean {
  return isSearchField({
    type: (el.type || '').toLowerCase(),
    role: el.getAttribute('role'),
    autocomplete: el.autocomplete || '',
    texts: [el.name || '', el.id || '', el.placeholder || '', el.getAttribute('aria-label') || ''],
  });
}

function setNativeInputValue(input: HTMLInputElement, value: string): void {
  const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  if (nativeSetter) {
    nativeSetter.call(input, value);
  } else {
    input.value = value;
  }
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

function isLoginUsernameInput(el: HTMLInputElement): boolean {
  if (el.disabled || el.readOnly) return false;
  const type = (el.type || '').toLowerCase();
  if (type === 'search' || type === 'hidden' || type === 'checkbox' || type === 'radio' || type === 'password') {
    return false;
  }
  if (looksLikeSearch(el)) return false;
  if (type === 'email') return true;
  const ac = (el.autocomplete || '').toLowerCase();
  if (ac.includes('username') || ac.includes('email')) return true;
  if (type === 'text' || type === 'tel' || type === '') {
    const meta = [
      el.name || '',
      el.id || '',
      el.placeholder || '',
      el.getAttribute('aria-label') || '',
    ]
      .join(' ')
      .toLowerCase();
    return /email|user|login|signin|account|identifier|phone|mobile/.test(meta);
  }
  return false;
}

function findPasswordInput(fromInput: HTMLInputElement): HTMLInputElement | null {
  const scope: ParentNode = fromInput.form ?? document;
  const candidates = Array.from(
    scope.querySelectorAll<HTMLInputElement>('input[type="password"]')
  ).filter((el) => el.offsetParent !== null && !el.disabled && !el.readOnly);
  return candidates[0] ?? null;
}

function findUsernameInput(passwordInput: HTMLInputElement): HTMLInputElement | null {
  const form = passwordInput.form;
  const scope: ParentNode = form ?? document;
  const candidates = Array.from(
    scope.querySelectorAll<HTMLInputElement>(
      'input[type="email"], input[type="tel"], input[type="text"], input:not([type]), input[autocomplete="username"]'
    )
  ).filter((el) => {
    if (el === passwordInput || el.offsetParent === null || el.disabled || el.readOnly) return false;
    return !looksLikeSearch(el);
  });

  if (candidates.length === 0) return null;
  const marked = candidates.find((el) => (el.autocomplete || '').toLowerCase().includes('username'));
  if (marked) return marked;
  let best: HTMLInputElement | null = null;
  for (const el of candidates) {
    if (el.compareDocumentPosition(passwordInput) & Node.DOCUMENT_POSITION_FOLLOWING) {
      best = el;
    }
  }
  return best ?? candidates[0] ?? null;
}

export default defineContentScript({
  matches: ['https://*/*', 'http://localhost/*', 'http://127.0.0.1/*'],
  runAt: 'document_idle',
  main() {
    let activeHost: HTMLElement | null = null;
    let lastFocusedLoginInput: HTMLInputElement | null = null;
    let cleanupPositionListeners: (() => void) | null = null;

    const removeBadge = () => {
      if (cleanupPositionListeners) {
        cleanupPositionListeners();
        cleanupPositionListeners = null;
      }
      if (activeHost) {
        activeHost.remove();
        activeHost = null;
      }
    };

    const attachBadge = (targetInput: HTMLInputElement, isUnlocked: boolean) => {
      removeBadge();

      const rect = targetInput.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const host = document.createElement('div');
      host.setAttribute('data-aegisvault-host', 'true');
      host.style.position = 'fixed';
      host.style.zIndex = '2147483647';
      host.style.top = `${Math.max(4, rect.top + (rect.height - 26) / 2)}px`;
      host.style.left = `${Math.max(4, rect.right - 32)}px`;

      const reposition = () => {
        if (!targetInput.isConnected) {
          removeBadge();
          return;
        }
        const r = targetInput.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) {
          removeBadge();
          return;
        }
        host.style.top = `${Math.max(4, r.top + (r.height - 26) / 2)}px`;
        host.style.left = `${Math.max(4, r.right - 32)}px`;
      };
      window.addEventListener('scroll', reposition, true);
      window.addEventListener('resize', reposition);
      cleanupPositionListeners = () => {
        window.removeEventListener('scroll', reposition, true);
        window.removeEventListener('resize', reposition);
      };

      const shadow = host.attachShadow({ mode: 'closed' });
      shadow.innerHTML = `
        <style>
          .wrap { position: relative; font-family: system-ui, -apple-system, sans-serif; }
          .btn {
            width: 24px; height: 24px; border-radius: 6px; border: 1px solid #1E293B;
            background: #090D16; color: #38BDF8; display: flex; align-items: center;
            justify-content: center; cursor: pointer; padding: 0;
            box-shadow: inset 0 1px 0 rgba(255,255,255,0.06), 0 2px 8px rgba(0,0,0,.4);
          }
          .btn:hover, .btn:focus-visible { border-color: #38BDF8; outline: none; }
          .menu {
            position: absolute; top: 30px; right: 0; min-width: 248px; max-width: 308px;
            background: #111827; color: #F8FAFC; border: 1px solid #1E293B;
            border-radius: 10px; padding: 6px;
            box-shadow: inset 0 1px 0 rgba(255,255,255,0.06), 0 14px 32px rgba(0,0,0,.55);
            display: none;
          }
          .menu.open { display: block; }
          .hdr { font-size: 11px; color: #94A3B8; padding: 4px 8px; border-bottom: 1px solid #1E293B; margin-bottom: 4px; }
          .item {
            display: flex; align-items: center; justify-content: space-between; gap: 6px;
            padding: 7px 8px; border-radius: 6px; cursor: pointer; font-size: 12px;
          }
          .item:hover { background: #172033; }
          .meta { min-width: 0; flex: 1; }
          .title { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
          .sub { font-size: 11px; color: #94A3B8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
          .totp {
            font-size: 11px; font-variant-numeric: tabular-nums; padding: 3px 6px; border-radius: 5px; border: 1px solid #1E293B;
            background: #090D16; color: #38BDF8; cursor: pointer; flex-shrink: 0;
          }
          .empty { font-size: 12px; color: #94A3B8; padding: 8px; text-align: center; }
        </style>
        <div class="wrap">
          <button type="button" class="btn" title="Autofill with AegisVault" aria-label="Autofill with AegisVault">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 3l7 3v5c0 4.97-3.05 9.13-7 10-3.95-.87-7-5.03-7-10V6l7-3z"/>
            </svg>
          </button>
          <div class="menu" role="menu"></div>
        </div>
      `;

      const btn = shadow.querySelector('.btn') as HTMLButtonElement;
      const menu = shadow.querySelector('.menu') as HTMLDivElement;

      btn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();

        if (!isUnlocked) {
          await browser.runtime.sendMessage({ type: 'OPEN_UNLOCK_POPUP' });
          removeBadge();
          return;
        }

        if (menu.classList.contains('open')) {
          menu.classList.remove('open');
          return;
        }

        const res = (await browser.runtime.sendMessage({
          type: 'GET_MATCHES',
          origin: window.location.origin,
        })) as { ok: boolean; locked?: boolean; matches?: ExtensionLoginSummary[] };

        if (res.locked) {
          await browser.runtime.sendMessage({ type: 'OPEN_UNLOCK_POPUP' });
          removeBadge();
          return;
        }

        menu.innerHTML = `<div class="hdr">AegisVault · ${window.location.hostname}</div>`;

        const matches = res.matches ?? [];
        if (matches.length === 0) {
          menu.innerHTML += `<div class="empty">No matching logins for this origin.</div>`;
          menu.classList.add('open');
          return;
        }

        for (const m of matches) {
          const row = document.createElement('div');
          row.className = 'item';
          row.innerHTML = `
            <div class="meta">
              <div class="title"></div>
              <div class="sub"></div>
            </div>
          `;
          (row.querySelector('.title') as HTMLElement).textContent = m.title;
          (row.querySelector('.sub') as HTMLElement).textContent = m.username || 'No username';

          row.addEventListener('click', async () => {
            const creds = (await browser.runtime.sendMessage({
              type: 'GET_CREDENTIALS',
              id: m.id,
              origin: window.location.origin,
            })) as { ok: boolean; username?: string; password?: string };
            if (creds.ok) {
              const pwdInput = targetInput.type === 'password' ? targetInput : findPasswordInput(targetInput);
              const userInput =
                targetInput.type !== 'password' && isLoginUsernameInput(targetInput)
                  ? targetInput
                  : pwdInput
                    ? findUsernameInput(pwdInput)
                    : null;
              if (userInput && creds.username) {
                setNativeInputValue(userInput, creds.username);
              }
              if (pwdInput && creds.password) {
                setNativeInputValue(pwdInput, creds.password);
              }
              menu.classList.remove('open');
              removeBadge();
            }
          });

          if (m.hasTotp) {
            const totpBtn = document.createElement('button');
            totpBtn.type = 'button';
            totpBtn.className = 'totp';
            totpBtn.textContent = 'Copy 2FA';
            totpBtn.addEventListener('click', async (ev) => {
              ev.stopPropagation();
              const totpRes = (await browser.runtime.sendMessage({
                type: 'GET_TOTP',
                id: m.id,
              })) as { ok: boolean; code?: string };
              if (totpRes.ok && totpRes.code && navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(totpRes.code);
                totpBtn.textContent = 'Copied!';
                setTimeout(() => {
                  totpBtn.textContent = 'Copy 2FA';
                }, 1500);
              }
            });
            row.appendChild(totpBtn);
          }

          menu.appendChild(row);
        }

        menu.classList.add('open');
      });

      document.body.appendChild(host);
      activeHost = host;
    };

    browser.runtime.onMessage.addListener(
      (msg: { type?: string; username?: string; password?: string }) => {
        if (msg.type !== 'APPLY_FILL') return;
        const target =
          lastFocusedLoginInput ??
          (document.activeElement instanceof HTMLInputElement ? document.activeElement : null);
        const pwdInput =
          target?.type === 'password'
            ? target
            : target
              ? findPasswordInput(target)
              : document.querySelector<HTMLInputElement>('input[type="password"]');
        const userInput =
          target && target.type !== 'password' && isLoginUsernameInput(target)
            ? target
            : pwdInput
              ? findUsernameInput(pwdInput)
              : null;
        if (userInput && msg.username) setNativeInputValue(userInput, msg.username);
        if (pwdInput && msg.password) setNativeInputValue(pwdInput, msg.password);
        removeBadge();
      }
    );

    document.addEventListener('focusin', (e) => {
      const target = e.target;
      if (!(target instanceof HTMLInputElement)) return;
      if (target.type !== 'password' && !isLoginUsernameInput(target)) return;

      lastFocusedLoginInput = target;
      void (async () => {
        try {
          const res = (await browser.runtime.sendMessage({
            type: 'HAS_MATCH_FOR_ORIGIN',
          })) as { ok?: boolean; hasMatch?: boolean; isUnlocked?: boolean };
          if (!res?.ok || !res.hasMatch) {
            removeBadge();
            return;
          }
          attachBadge(target, Boolean(res.isUnlocked));
        } catch {
          removeBadge();
        }
      })();
    });

    document.addEventListener('click', (e) => {
      if (activeHost && e.target !== activeHost) {
        const isLoginField =
          e.target instanceof HTMLInputElement &&
          (e.target.type === 'password' || isLoginUsernameInput(e.target));
        if (!isLoginField) {
          const path = e.composedPath();
          if (!path.includes(activeHost)) {
            removeBadge();
          }
        }
      }
    });

    // Check pre-focused input on page load (e.g. autofocus login forms)
    const activeEl = document.activeElement;
    if (activeEl instanceof HTMLInputElement && (activeEl.type === 'password' || isLoginUsernameInput(activeEl))) {
      lastFocusedLoginInput = activeEl;
      void (async () => {
        try {
          const res = (await browser.runtime.sendMessage({
            type: 'HAS_MATCH_FOR_ORIGIN',
          })) as { ok?: boolean; hasMatch?: boolean; isUnlocked?: boolean };
          if (res?.ok && res.hasMatch) {
            attachBadge(activeEl, Boolean(res.isUnlocked));
          }
        } catch {
          removeBadge();
        }
      })();
    }
  },
});
