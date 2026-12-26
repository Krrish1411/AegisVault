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
    const meta = [el.name || '', el.id || '', el.placeholder || '', el.getAttribute('aria-label') || '']
      .join(' ')
      .toLowerCase();
    return /email|user|login|signin|account|identifier|phone|mobile/.test(meta);
  }
  return false;
}

function findPasswordInput(fromInput: HTMLInputElement): HTMLInputElement | null {
  const scope: ParentNode = fromInput.form ?? document;
  const candidates = Array.from(scope.querySelectorAll<HTMLInputElement>('input[type="password"]')).filter(
    (el) => el.offsetParent !== null && !el.disabled && !el.readOnly
  );
  return candidates[0] ?? null;
}

function findUsernameInput(passwordInput: HTMLInputElement): HTMLInputElement | null {
  const scope: ParentNode = passwordInput.form ?? document;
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

function showToast(message: string): void {
  const existing = document.querySelector('[data-aegisvault-toast="true"]');
  if (existing) existing.remove();
  const host = document.createElement('div');
  host.setAttribute('data-aegisvault-toast', 'true');
  host.style.position = 'fixed';
  host.style.bottom = '18px';
  host.style.right = '18px';
  host.style.zIndex = '2147483647';
  const shadow = host.attachShadow({ mode: 'closed' });
  shadow.innerHTML = `
    <style>
      .t {
        font-family: system-ui, -apple-system, sans-serif;
        font-size: 12px; font-weight: 600; color: #f8fafc;
        background: #111827; border: 1px solid #0ea5e9;
        padding: 9px 14px; border-radius: 9px;
        box-shadow: 0 10px 28px rgba(0,0,0,0.45);
      }
    </style>
    <div class="t"></div>
  `;
  (shadow.querySelector('.t') as HTMLElement).textContent = message;
  document.body.appendChild(host);
  window.setTimeout(() => host.remove(), 3200);
}

function showSaveBanner(payload: {
  action: 'save' | 'update';
  existingId?: string;
  username: string;
  password: string;
  title: string;
}): void {
  const prev = document.querySelector('[data-aegisvault-save-banner="true"]');
  if (prev) prev.remove();

  const host = document.createElement('div');
  host.setAttribute('data-aegisvault-save-banner', 'true');
  host.style.position = 'fixed';
  host.style.top = '16px';
  host.style.right = '16px';
  host.style.zIndex = '2147483647';

  const shadow = host.attachShadow({ mode: 'closed' });
  shadow.innerHTML = `
    <style>
      .banner {
        width: 312px; font-family: system-ui, -apple-system, sans-serif;
        background: #111827; color: #f8fafc; border: 1px solid #1e293b;
        border-radius: 12px; padding: 12px 14px;
        box-shadow: inset 0 1px 0 rgba(255,255,255,0.06), 0 16px 38px rgba(0,0,0,0.55);
      }
      .top { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 6px; }
      .brand { display: flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 700; color: #38bdf8; }
      .close { background: none; border: none; color: #94a3b8; cursor: pointer; font-size: 16px; line-height: 1; padding: 2px; }
      .sub { font-size: 12px; color: #94a3b8; margin-bottom: 10px; word-break: break-all; }
      .user { color: #f8fafc; font-weight: 600; }
      .actions { display: flex; gap: 8px; }
      button.act {
        flex: 1; min-height: 32px; border-radius: 8px; font-size: 12px; font-weight: 600; cursor: pointer; border: 1px solid #1e293b;
      }
      .primary { background: #0ea5e9; border-color: #0ea5e9; color: #fff; }
      .primary:hover { background: #38bdf8; }
      .ghost { background: #172033; color: #cbd5e1; }
      .ghost:hover { background: #1e293b; }
    </style>
    <div class="banner" role="dialog" aria-label="Save login to AegisVault">
      <div class="top">
        <div class="brand">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 3l7 3v5c0 4.97-3.05 9.13-7 10-3.95-.87-7-5.03-7-10V6l7-3z"/>
          </svg>
          <span class="heading"></span>
        </div>
        <button type="button" class="close" aria-label="Dismiss">&times;</button>
      </div>
      <div class="sub">
        <div class="host"></div>
        <div class="user"></div>
      </div>
      <div class="actions">
        <button type="button" class="act ghost dismiss-btn">Not Now</button>
        <button type="button" class="act primary save-btn"></button>
      </div>
    </div>
  `;

  (shadow.querySelector('.heading') as HTMLElement).textContent =
    payload.action === 'update' ? 'Update password in AegisVault?' : 'Save login in AegisVault?';
  (shadow.querySelector('.host') as HTMLElement).textContent = window.location.hostname;
  (shadow.querySelector('.user') as HTMLElement).textContent = `${payload.username} · ••••••••`;
  const saveBtn = shadow.querySelector('.save-btn') as HTMLButtonElement;
  saveBtn.textContent = payload.action === 'update' ? 'Update Password' : 'Save Login';

  const timer = window.setTimeout(() => host.remove(), 20_000);
  const dismiss = () => {
    window.clearTimeout(timer);
    host.remove();
  };

  shadow.querySelector('.close')?.addEventListener('click', dismiss);
  shadow.querySelector('.dismiss-btn')?.addEventListener('click', dismiss);
  saveBtn.addEventListener('click', async () => {
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving…';
    const res = (await browser.runtime.sendMessage({
      type: 'SAVE_CAPTURED_LOGIN',
      origin: window.location.origin,
      title: payload.title,
      username: payload.username,
      password: payload.password,
      existingId: payload.existingId,
    })) as { ok: boolean };
    dismiss();
    if (res?.ok) {
      showToast(payload.action === 'update' ? 'Password updated in AegisVault' : 'Login saved to AegisVault');
    }
  });

  document.body.appendChild(host);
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

    const fillPair = (targetInput: HTMLInputElement, username: string, password: string) => {
      const pwdInput = targetInput.type === 'password' ? targetInput : findPasswordInput(targetInput);
      const userInput =
        targetInput.type !== 'password' && isLoginUsernameInput(targetInput)
          ? targetInput
          : pwdInput
            ? findUsernameInput(pwdInput)
            : null;
      if (userInput && username) setNativeInputValue(userInput, username);
      if (pwdInput && password) {
        setNativeInputValue(pwdInput, password);
      } else if (userInput && password && navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(password).then(() => {
          void browser.runtime.sendMessage({ type: 'CLIPBOARD_COPIED', value: password });
          showToast('Email filled · Password copied (30s)');
        });
      }
      removeBadge();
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
            position: absolute; top: 30px; right: 0; min-width: 256px; max-width: 316px;
            background: #111827; color: #F8FAFC; border: 1px solid #1E293B;
            border-radius: 11px; padding: 6px;
            box-shadow: inset 0 1px 0 rgba(255,255,255,0.06), 0 16px 36px rgba(0,0,0,.58);
            transform-origin: top right;
            opacity: 0; transform: translate3d(0, -4px, 0) scale(0.97);
            pointer-events: none;
            transition: opacity 160ms cubic-bezier(0.23, 1, 0.32, 1), transform 160ms cubic-bezier(0.23, 1, 0.32, 1);
          }
          .menu.open { opacity: 1; transform: translate3d(0, 0, 0) scale(1); pointer-events: auto; }
          @media (prefers-reduced-motion: reduce) {
            .menu { transition-duration: 0.01ms !important; }
          }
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
          .action {
            display: flex; align-items: center; gap: 7px; width: 100%;
            padding: 7px 8px; border-radius: 6px; border: none; background: transparent;
            color: #38BDF8; font-size: 12px; font-weight: 600; cursor: pointer; text-align: left;
          }
          .action:hover { background: #172033; }
          .sep { height: 1px; background: #1E293B; margin: 4px 0; }
          .empty { font-size: 11.5px; color: #94A3B8; padding: 6px 8px; }
        </style>
        <div class="wrap">
          <button type="button" class="btn" title="AegisVault Autofill" aria-label="AegisVault Autofill">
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

        if (menu.classList.contains('open')) {
          menu.classList.remove('open');
          return;
        }

        menu.innerHTML = `<div class="hdr">AegisVault · ${window.location.hostname}</div>`;

        if (isUnlocked) {
          const res = (await browser.runtime.sendMessage({
            type: 'GET_MATCHES',
            origin: window.location.origin,
          })) as { ok: boolean; locked?: boolean; matches?: ExtensionLoginSummary[] };

          if (!res.locked && res.matches && res.matches.length > 0) {
            for (const m of res.matches) {
              const row = document.createElement('div');
              row.className = 'item';
              row.innerHTML = `<div class="meta"><div class="title"></div><div class="sub"></div></div>`;
              (row.querySelector('.title') as HTMLElement).textContent = m.title;
              (row.querySelector('.sub') as HTMLElement).textContent = m.username || 'No username';

              row.addEventListener('click', async () => {
                const creds = (await browser.runtime.sendMessage({
                  type: 'GET_CREDENTIALS',
                  id: m.id,
                  origin: window.location.origin,
                })) as { ok: boolean; username?: string; password?: string };
                if (creds.ok) {
                  fillPair(targetInput, creds.username ?? '', creds.password ?? '');
                }
              });

              if (m.hasTotp) {
                const totpBtn = document.createElement('button');
                totpBtn.type = 'button';
                totpBtn.className = 'totp';
                totpBtn.textContent = 'Copy 2FA';
                totpBtn.addEventListener('click', async (ev) => {
                  ev.stopPropagation();
                  const totpRes = (await browser.runtime.sendMessage({ type: 'GET_TOTP', id: m.id })) as {
                    ok: boolean;
                    code?: string;
                  };
                  if (totpRes.ok && totpRes.code && navigator.clipboard?.writeText) {
                    await navigator.clipboard.writeText(totpRes.code);
                    void browser.runtime.sendMessage({ type: 'CLIPBOARD_COPIED', value: totpRes.code });
                    totpBtn.textContent = 'Copied!';
                    window.setTimeout(() => {
                      totpBtn.textContent = 'Copy 2FA';
                    }, 1500);
                  }
                });
                row.appendChild(totpBtn);
              }
              menu.appendChild(row);
            }
          } else {
            const empty = document.createElement('div');
            empty.className = 'empty';
            empty.textContent = 'No matching logins for this site.';
            menu.appendChild(empty);
          }
        } else {
          const unlockBtn = document.createElement('button');
          unlockBtn.type = 'button';
          unlockBtn.className = 'action';
          unlockBtn.textContent = 'Unlock AegisVault…';
          unlockBtn.addEventListener('click', async () => {
            await browser.runtime.sendMessage({ type: 'OPEN_UNLOCK_POPUP' });
            removeBadge();
          });
          menu.appendChild(unlockBtn);
        }

        // Inline Password Generator option on password fields
        const pwdTarget = targetInput.type === 'password' ? targetInput : findPasswordInput(targetInput);
        if (pwdTarget) {
          const sep = document.createElement('div');
          sep.className = 'sep';
          menu.appendChild(sep);

          const genBtn = document.createElement('button');
          genBtn.type = 'button';
          genBtn.className = 'action';
          genBtn.textContent = 'Generate & Fill Strong Password';
          genBtn.addEventListener('click', async () => {
            const gen = (await browser.runtime.sendMessage({ type: 'GENERATE_PASSWORD', length: 20 })) as {
              ok: boolean;
              password?: string;
            };
            if (gen?.ok && gen.password) {
              setNativeInputValue(pwdTarget, gen.password);
              if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(gen.password).catch(() => undefined);
                void browser.runtime.sendMessage({ type: 'CLIPBOARD_COPIED', value: gen.password });
              }
              showToast('Strong password filled & copied (30s)');
              removeBadge();
            }
          });
          menu.appendChild(genBtn);
        }

        menu.classList.add('open');
      });

      document.body.appendChild(host);
      activeHost = host;
    };

    browser.runtime.onMessage.addListener((msg: { type?: string; username?: string; password?: string }) => {
      if (msg.type !== 'APPLY_FILL') return;
      const target =
        lastFocusedLoginInput ??
        (document.activeElement instanceof HTMLInputElement ? document.activeElement : null);
      if (target) {
        fillPair(target, msg.username ?? '', msg.password ?? '');
        return;
      }
      const pwdInput = document.querySelector<HTMLInputElement>('input[type="password"]');
      const userInput = pwdInput ? findUsernameInput(pwdInput) : null;
      if (userInput && msg.username) setNativeInputValue(userInput, msg.username);
      if (pwdInput && msg.password) setNativeInputValue(pwdInput, msg.password);
      removeBadge();
    });

    const handleFieldFocus = (target: HTMLInputElement) => {
      if (target.type !== 'password' && !isLoginUsernameInput(target)) return;
      lastFocusedLoginInput = target;
      void (async () => {
        try {
          const res = (await browser.runtime.sendMessage({ type: 'HAS_MATCH_FOR_ORIGIN' })) as {
            ok?: boolean;
            hasMatch?: boolean;
            isUnlocked?: boolean;
          };
          const hasPasswordOnPage = target.type === 'password' || findPasswordInput(target) !== null;
          if (!res?.hasMatch && !hasPasswordOnPage) {
            removeBadge();
            return;
          }
          attachBadge(target, Boolean(res?.isUnlocked));
        } catch {
          removeBadge();
        }
      })();
    };

    document.addEventListener('focusin', (e) => {
      if (e.target instanceof HTMLInputElement) {
        handleFieldFocus(e.target);
      }
    });

    // Smart Form-Submit Capture -> Save / Update Login Banner
    document.addEventListener(
      'submit',
      (e) => {
        const form = e.target;
        if (!(form instanceof HTMLFormElement)) return;
        const pwdInput = form.querySelector<HTMLInputElement>('input[type="password"]');
        if (!pwdInput || !pwdInput.value) return;
        const userInput = findUsernameInput(pwdInput);
        const username = userInput?.value?.trim() ?? '';
        const password = pwdInput.value;
        if (!username || !password) return;

        void (async () => {
          try {
            const check = (await browser.runtime.sendMessage({
              type: 'CHECK_CAPTURE_LOGIN',
              origin: window.location.origin,
              title: document.title || window.location.hostname,
              username,
              password,
            })) as { ok?: boolean; shouldPrompt?: boolean; action?: 'save' | 'update'; existingId?: string };
            if (check?.ok && check.shouldPrompt && check.action) {
              showSaveBanner({
                action: check.action,
                existingId: check.existingId,
                username,
                password,
                title: document.title || window.location.hostname,
              });
            }
          } catch {
            // Silent fail if extension context invalidated
          }
        })();
      },
      true
    );

    document.addEventListener('click', (e) => {
      if (activeHost && e.target !== activeHost) {
        const isLoginField =
          e.target instanceof HTMLInputElement && (e.target.type === 'password' || isLoginUsernameInput(e.target));
        if (!isLoginField) {
          const path = e.composedPath();
          if (!path.includes(activeHost)) {
            removeBadge();
          }
        }
      }
    });

    const activeEl = document.activeElement;
    if (activeEl instanceof HTMLInputElement && (activeEl.type === 'password' || isLoginUsernameInput(activeEl))) {
      handleFieldFocus(activeEl);
    }

    void (async () => {
      try {
        const res = (await browser.runtime.sendMessage({ type: 'CONSUME_PENDING_CAPTURE' })) as {
          ok?: boolean;
          pending?: {
            action: 'save' | 'update';
            existingId?: string;
            username: string;
            password: string;
            title: string;
          } | null;
        };
        if (res?.ok && res.pending) {
          showSaveBanner(res.pending);
        }
      } catch {
        // Silent fail if extension context invalidated
      }
    })();
  },
});
