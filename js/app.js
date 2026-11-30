/* Pani Puri Shop POS — app shell, helpers and navigation */
(function () {
  'use strict';

  const POS = (window.POS = window.POS || {});

  const TABS = ['billing', 'today', 'bills', 'cash'];
  const VIEW_TITLES = {
    billing: 'Billing',
    today: "Today's Summary",
    bills: 'Bills',
    cash: 'Cash',
    close: 'Close Shop',
    closed: 'Day Closed',
  };

  const state = {
    activeView: 'billing',
    dashboardDate: '',
    billsDate: '',
    billsSearch: '',
    payment: 'cash',
    cart: {},
    cashDay: null,
    closedDayId: null,
    closeDraft: 0,
  };

  POS.state = state;

  /* ------------------------------------------------------------------ */
  /* Formatting and small utilities                                      */
  /* ------------------------------------------------------------------ */

  const formatterCache = new Map();

  function getFormatters() {
    const locale = POS.i18n && POS.i18n.getLocale ? POS.i18n.getLocale() : 'en-IN';
    if (!formatterCache.has(locale)) {
      formatterCache.set(locale, {
        number: new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }),
        longDate: new Intl.DateTimeFormat(locale, {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
        shortDate: new Intl.DateTimeFormat(locale, {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
        weekday: new Intl.DateTimeFormat(locale, { weekday: 'short' }),
        time: new Intl.DateTimeFormat(locale, {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        }),
      });
    }
    return formatterCache.get(locale);
  }

  function pad(value) {
    return String(value).padStart(2, '0');
  }

  function todayISO() {
    const now = new Date();
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  }

  function parseLocalDate(dateString) {
    if (!dateString) return new Date();
    const [year, month, day] = String(dateString).split('-').map(Number);
    return new Date(year, (month || 1) - 1, day || 1, 12, 0, 0, 0);
  }

  function dateToISO(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function shiftDate(dateString, amount) {
    const date = parseLocalDate(dateString);
    date.setDate(date.getDate() + amount);
    return dateToISO(date);
  }

  function formatDate(dateString, style = 'long') {
    const date = parseLocalDate(dateString);
    const formatters = getFormatters();
    if (style === 'short') return formatters.shortDate.format(date);
    if (style === 'weekday') return formatters.weekday.format(date);
    return formatters.longDate.format(date);
  }

  function formatDateWithToday(dateString) {
    if (dateString === todayISO()) return `Today · ${formatDate(dateString, 'short')}`;
    return formatDate(dateString, 'long');
  }

  function formatTime(isoString) {
    if (!isoString) return '';
    return getFormatters()
      .time.format(new Date(isoString))
      .replace(/\b(am|pm)\b/i, (match) => match.toUpperCase());
  }

  function formatINR(value) {
    const amount = Math.round(Number(value) || 0);
    const formatted = getFormatters().number.format(Math.abs(amount));
    return amount < 0 ? `-₹${formatted}` : `₹${formatted}`;
  }

  function formatSignedINR(value) {
    const amount = Math.round(Number(value) || 0);
    if (amount === 0) return '₹0';
    const formatted = getFormatters().number.format(Math.abs(amount));
    return amount > 0 ? `+₹${formatted}` : `-₹${formatted}`;
  }

  function formatBillNo(number) {
    return `#${String(number || 0).padStart(4, '0')}`;
  }

  function localISOAt(dateString, hour, minute) {
    const date = parseLocalDate(dateString);
    date.setHours(hour, minute, 0, 0);
    return date.toISOString();
  }

  function sum(list) {
    return list.reduce((total, value) => total + (Number(value) || 0), 0);
  }

  function escapeHTML(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (character) => {
      switch (character) {
        case '&':
          return '&amp;';
        case '<':
          return '&lt;';
        case '>':
          return '&gt;';
        case '"':
          return '&quot;';
        case "'":
          return '&#39;';
        default:
          return character;
      }
    });
  }

  function debounce(fn, delay) {
    let timer = null;
    return function debounced(...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delay);
    };
  }

  function pluralize(count, singular, plural) {
    return `${count} ${count === 1 ? singular : plural || `${singular}s`}`;
  }

  function icon(name, classes = 'h-5 w-5', label = '') {
    const aria = label
      ? `aria-label="${escapeHTML(label)}" role="img"`
      : 'aria-hidden="true"';
    return `<i data-lucide="${name}" class="${classes}" ${aria}></i>`;
  }

  function refreshIcons(root) {
    if (!window.lucide || typeof window.lucide.createIcons !== 'function') return;
    window.lucide.createIcons({ root: root || document });
  }

  const utils = {
    todayISO,
    parseLocalDate,
    dateToISO,
    shiftDate,
    formatDate,
    formatDateWithToday,
    formatTime,
    formatINR,
    formatSignedINR,
    formatBillNo,
    localISOAt,
    sum,
    escapeHTML,
    debounce,
    pluralize,
  };
  POS.utils = utils;
  POS.icon = icon;
  POS.refreshIcons = refreshIcons;

  state.dashboardDate = todayISO();
  state.billsDate = todayISO();

  /* ------------------------------------------------------------------ */
  /* Toast                                                               */
  /* ------------------------------------------------------------------ */

  const toastRoot = document.getElementById('toast-root');
  let toastTimer = null;

  function toast(message, type = 'success') {
    if (!toastRoot) return;
    clearTimeout(toastTimer);

    const palette = {
      success: { icon: 'check-circle-2', bg: 'bg-success-100', text: 'text-success-700' },
      error: { icon: 'alert-circle', bg: 'bg-danger-100', text: 'text-danger-700' },
      info: { icon: 'info', bg: 'bg-brand-100', text: 'text-brand-700' },
    }[type] || { icon: 'info', bg: 'bg-brand-100', text: 'text-brand-700' };

    toastRoot.innerHTML = `
      <div class="toast-card pointer-events-auto flex items-start gap-3 rounded-2xl border border-brand-100 bg-white p-3.5 shadow-card" role="status">
        <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${palette.bg} ${palette.text}">
          ${icon(palette.icon, 'h-[18px] w-[18px]')}
        </span>
        <p class="pt-1 text-[13.5px] font-bold leading-snug text-ink-800">${escapeHTML(message)}</p>
      </div>
    `;

    refreshIcons(toastRoot);
    toastTimer = setTimeout(() => {
      toastRoot.innerHTML = '';
    }, 2700);
  }
  POS.toast = toast;

  /* ------------------------------------------------------------------ */
  /* Sheets / overlays                                                   */
  /* ------------------------------------------------------------------ */

  let lastFocusedElement = null;
  let sheetKeydownHandler = null;

  function sheetHeader({ title, subtitle = '', iconName = '', light = 'bg-brand-100 text-brand-700' }) {
    return `
      <div class="flex items-start gap-3 pb-4">
        ${
          iconName
            ? `<span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${light}">${icon(iconName, 'h-[22px] w-[22px]')}</span>`
            : ''
        }
        <div class="min-w-0 flex-1 pt-0.5">
          <h2 id="sheet-title" class="text-[19px] font-extrabold leading-tight tracking-[-0.02em] text-ink-900">${escapeHTML(title)}</h2>
          ${subtitle ? `<p class="mt-1 text-[12.5px] font-medium leading-snug text-ink-500">${escapeHTML(subtitle)}</p>` : ''}
        </div>
        <button type="button" class="icon-btn -mr-1 -mt-1" data-action="close-sheet" aria-label="Close">
          ${icon('x', 'h-5 w-5')}
        </button>
      </div>
    `;
  }

  function openSheet(content, options = {}) {
    closeSheet(true);
    lastFocusedElement = document.activeElement;

    const overlay = document.createElement('div');
    overlay.id = 'overlay';
    overlay.className = 'fixed inset-0 z-[70]';
    overlay.innerHTML = `
      <div class="sheet-backdrop" data-action="close-sheet" aria-hidden="true"></div>
      <div class="sheet-panel ${options.panelClass || ''}" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        <div class="sheet-grabber" aria-hidden="true"></div>
        ${content}
      </div>
    `;
    document.getElementById('overlay-root').appendChild(overlay);
    document.body.classList.add('modal-open');
    refreshIcons(overlay);

    const focusTarget = overlay.querySelector('[data-autofocus]') || overlay.querySelector('button, input, select, textarea');
    if (focusTarget) {
      window.setTimeout(() => focusTarget.focus({ preventScroll: true }), 80);
    }

    sheetKeydownHandler = function onKeydown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeSheet();
        return;
      }
      if (event.key !== 'Tab') return;

      const focusables = Array.from(
        overlay.querySelectorAll(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null);

      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', sheetKeydownHandler);
  }

  function closeSheet(keepFocus) {
    const overlay = document.getElementById('overlay');
    if (!overlay) return;
    if (sheetKeydownHandler) {
      document.removeEventListener('keydown', sheetKeydownHandler);
      sheetKeydownHandler = null;
    }
    overlay.remove();
    document.body.classList.remove('modal-open');
    if (!keepFocus && lastFocusedElement && document.contains(lastFocusedElement)) {
      lastFocusedElement.focus({ preventScroll: true });
    }
    lastFocusedElement = null;
  }

  POS.openSheet = openSheet;
  POS.closeSheet = closeSheet;

  POS.ui = {
    sheetHeader,
    paymentBadge(method) {
      return method === 'cash'
        ? `<span class="badge badge-cash">${icon('banknote', 'h-3.5 w-3.5')} Cash</span>`
        : `<span class="badge badge-upi">${icon('qr-code', 'h-3.5 w-3.5')} UPI</span>`;
    },
    statusBadge(status) {
      return status === 'open'
        ? `<span class="badge bg-success-100 text-success-700"><span class="h-1.5 w-1.5 rounded-full bg-success-500"></span>Shop open</span>`
        : `<span class="badge bg-ink-900/5 text-ink-600"><span class="h-1.5 w-1.5 rounded-full bg-ink-400"></span>Day closed</span>`;
    },
    emptyState({ iconName = 'receipt-text', title, message, action = '' }) {
      return `
        <div class="card flex flex-col items-center px-6 py-10 text-center">
          <span class="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-100 text-brand-700">${icon(iconName, 'h-7 w-7')}</span>
          <h3 class="mt-4 text-[16px] font-extrabold text-ink-900">${escapeHTML(title)}</h3>
          <p class="mt-1.5 max-w-[280px] text-[13px] font-medium leading-relaxed text-ink-500">${escapeHTML(message)}</p>
          ${action}
        </div>
      `;
    },
  };

  /* ------------------------------------------------------------------ */
  /* Navigation                                                          */
  /* ------------------------------------------------------------------ */

  const screens = {};
  document.querySelectorAll('[data-screen]').forEach((screen) => {
    screens[screen.dataset.screen] = screen;
  });

  const nav = document.getElementById('bottom-nav');
  const billBar = document.getElementById('bill-bar');

  function setActiveNav(view) {
    if (!nav) return;
    nav.querySelectorAll('[data-nav]').forEach((button) => {
      const isActive = button.dataset.nav === view;
      button.classList.toggle('is-active', isActive);
      if (isActive) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
  }

  function updateChrome({ showNavigation, showBillBar }) {
    document.body.dataset.chrome = showNavigation ? 'on' : 'off';
    if (nav) nav.classList.toggle('hidden', !showNavigation);
    if (billBar) billBar.classList.toggle('hidden', !showBillBar);
  }

  function showScreen(view) {
    Object.entries(screens).forEach(([name, element]) => {
      element.classList.toggle('hidden', name !== view);
    });
  }

  async function renderView(view) {
    switch (view) {
      case 'billing':
        await POS.billing.render();
        break;
      case 'today':
        await POS.reports.renderToday();
        break;
      case 'bills':
        await POS.reports.renderBills();
        break;
      case 'cash':
        await POS.cash.render();
        break;
      case 'close':
        await POS.closing.renderEntry();
        break;
      case 'closed':
        await POS.closing.renderSuccess();
        break;
      default:
        break;
    }
  }

  let lastNavToken = 0;

  async function showTab(view, options = {}) {
    if (!TABS.includes(view)) view = 'billing';
    const token = ++lastNavToken;
    state.activeView = view;
    state.closedDayId = null;
    document.body.dataset.view = view;
    showScreen(view);
    setActiveNav(view);
    updateChrome({
      showNavigation: true,
      showBillBar: view === 'billing',
    });
    if (view === 'billing') POS.billing.renderCartBar();
    if (billBar) billBar.classList.toggle('hidden', view !== 'billing');
    document.title = `${POS.i18n ? POS.i18n.t(VIEW_TITLES[view]) : VIEW_TITLES[view]} · Pani Puri Shop`;

    if (options.push !== false && window.location.hash !== `#${view}`) {
      history.pushState({ view }, '', `#${view}`);
    } else if (!window.location.hash) {
      history.replaceState({ view }, '', `#${view}`);
    }

    if (options.scroll !== false) window.scrollTo({ top: 0, behavior: 'instant' });
    try {
      await renderView(view);
      if (token !== lastNavToken) return;
      refreshIcons();
    } catch (error) {
      console.error(error);
      toast('Could not load this screen. Please try again.', 'error');
    }
  }
  POS.showTab = showTab;

  async function showWorkflow(view) {
    if (!['close', 'closed'].includes(view)) return;
    state.activeView = view;
    document.body.dataset.view = view;
    document.body.dataset.chrome = 'off';
    showScreen(view);
    if (nav) nav.classList.add('hidden');
    if (billBar) billBar.classList.add('hidden');
    document.title = `${POS.i18n ? POS.i18n.t(VIEW_TITLES[view]) : VIEW_TITLES[view]} · Pani Puri Shop`;
    window.scrollTo({ top: 0, behavior: 'instant' });
    try {
      await renderView(view);
      refreshIcons();
    } catch (error) {
      console.error(error);
      toast('Could not open the closing screen.', 'error');
    }
  }
  POS.showWorkflow = showWorkflow;

  async function refreshCurrent() {
    if (!['billing', 'today', 'bills', 'cash', 'close', 'closed'].includes(state.activeView)) {
      return;
    }
    try {
      await renderView(state.activeView);
      refreshIcons();
    } catch (error) {
      console.error(error);
    }
  }
  POS.refreshCurrent = refreshCurrent;

  function parseHash() {
    const view = (window.location.hash || '').replace(/^#/, '');
    return TABS.includes(view) ? view : null;
  }

  window.addEventListener('popstate', () => {
    const view = parseHash();
    if (view) showTab(view, { push: false });
  });

  window.addEventListener('hashchange', () => {
    const view = parseHash();
    if (view && state.activeView !== view) showTab(view, { push: false });
  });

  document.querySelectorAll('[data-nav]').forEach((button) => {
    button.addEventListener('click', () => {
      showTab(button.dataset.nav);
    });
  });

  /* ------------------------------------------------------------------ */
  /* Delegated actions and inputs                                        */
  /* ------------------------------------------------------------------ */

  const actionHandlers = new Map();
  POS.registerAction = function registerAction(name, handler) {
    actionHandlers.set(name, handler);
  };

  document.addEventListener('click', async (event) => {
    const actionElement = event.target.closest('[data-action]');
    if (!actionElement) return;
    const action = actionElement.dataset.action;
    if (!action) return;

    if (action === 'close-sheet') {
      event.preventDefault();
      closeSheet();
      return;
    }

    const handler = actionHandlers.get(action);
    if (!handler) return;

    event.preventDefault();
    if (actionElement.disabled) return;
    try {
      await handler(actionElement, event);
    } catch (error) {
      console.error(error);
      const message =
        error && error.message === 'DAY_CLOSED'
          ? 'The shop is closed. Start a new day from the Cash screen.'
          : error.message || 'Something went wrong. Please try again.';
      toast(message, 'error');
    }
  });

  const inputHandlers = new Map();
  POS.registerInput = function registerInput(name, handler) {
    inputHandlers.set(name, handler);
  };

  document.addEventListener('input', (event) => {
    const target = event.target.closest('[data-input]');
    if (!target) return;
    const handler = inputHandlers.get(target.dataset.input);
    if (handler) handler(target, event);
  });

  const changeHandlers = new Map();
  POS.registerChange = function registerChange(name, handler) {
    changeHandlers.set(name, handler);
  };

  document.addEventListener('change', (event) => {
    const target = event.target.closest('[data-change]');
    if (!target) return;
    const handler = changeHandlers.get(target.dataset.change);
    if (handler) handler(target, event);
  });

  /* ------------------------------------------------------------------ */
  /* Settings, backup and data                                           */
  /* ------------------------------------------------------------------ */

  function formatBackupTime(isoString) {
    if (!isoString) return '';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '';
    const dateISO = dateToISO(date);
    return dateISO === todayISO()
      ? formatTime(isoString)
      : `${formatDate(dateISO, 'short')} · ${formatTime(isoString)}`;
  }

  async function getBackupStatusSafe() {
    if (!POS.backup || typeof POS.backup.getStatus !== 'function') {
      return {
        autoBackup: false,
        lastBackupAt: null,
        latestCreatedAt: null,
        snapshotCount: 0,
        unavailable: true,
      };
    }
    try {
      return await POS.backup.getStatus();
    } catch (error) {
      console.warn('Could not read local backup status', error);
      return {
        autoBackup: false,
        lastBackupAt: null,
        latestCreatedAt: null,
        snapshotCount: 0,
        unavailable: true,
      };
    }
  }

  let pendingRestore = null;

  async function openSettings() {
    const day = state.cashDay || (await POS.database.ensureTodayCashDay());
    state.cashDay = day;
    const isOpen = day.status === 'open';

    const [backupStatus, products] = await Promise.all([
      getBackupStatusSafe(),
      POS.database.getProducts(),
    ]);
    const backupUnavailable = Boolean(backupStatus.unavailable);
    const autoBackup = backupStatus.autoBackup;
    const lastSaved = backupStatus.lastBackupAt
      ? `Last saved ${formatBackupTime(backupStatus.lastBackupAt)}`
      : 'No local backup yet';
    const statusText = backupUnavailable
      ? 'Unavailable in this browser'
      : autoBackup
        ? `On · ${lastSaved}`
        : 'Off · Manual backup only';
    const latestSnapshot = backupStatus.latestCreatedAt
      ? formatBackupTime(backupStatus.latestCreatedAt)
      : null;
    const languages = POS.i18n ? POS.i18n.languages : [{ code: 'en', native: 'English' }];
    const activeLanguage = POS.i18n ? POS.i18n.getLanguage() : 'en';

    openSheet(
      `
        ${sheetHeader({
          title: 'Shop settings',
          subtitle: 'Pani Puri Shop · local POS',
          iconName: 'settings-2',
        })}
        <div class="space-y-3">
          <div class="rounded-2xl border border-brand-100 bg-brand-50/60 p-4">
            <div class="flex items-center justify-between gap-3">
              <div>
                <p class="text-[11px] font-extrabold uppercase tracking-[0.13em] text-brand-700/70">Current business day</p>
                <p class="mt-1 text-[15px] font-extrabold text-ink-900">${escapeHTML(formatDate(day.date))}</p>
              </div>
              ${POS.ui.statusBadge(day.status)}
            </div>
            <div class="mt-3 flex items-center justify-between border-t border-brand-100 pt-3 text-[13px] font-semibold text-ink-500">
              <span>Opening cash</span>
              <span class="font-extrabold text-ink-900">${formatINR(day.openingCash)}</span>
            </div>
          </div>

          ${
            isOpen
              ? `<button type="button" class="btn-secondary !justify-start px-4" data-action="settings-edit-opening">
                  ${icon('pencil', 'h-4 w-4')} Edit opening cash
                </button>`
              : ''
          }

          <div class="rounded-2xl border border-brand-100 bg-white p-4">
            <div class="flex items-center gap-3">
              <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                ${icon('languages', 'h-[18px] w-[18px]')}
              </span>
              <div class="min-w-0 flex-1">
                <label for="language-select" class="block text-[13px] font-extrabold text-ink-900">Language</label>
                <p class="mt-0.5 text-[11px] font-semibold text-ink-400">Choose the language for this phone</p>
              </div>
            </div>
            <select id="language-select" class="input-field mt-3 !text-[14px]" data-change="language">
              ${languages
                .map(
                  (language) =>
                    `<option value="${language.code}" ${language.code === activeLanguage ? 'selected' : ''}>${escapeHTML(
                      language.native,
                    )}</option>`,
                )
                .join('')}
            </select>
          </div>

          <button type="button" class="btn-secondary !justify-start px-4" data-action="manage-products">
            ${icon('utensils', 'h-4 w-4')}
            Manage products
            <span class="ml-auto rounded-full bg-brand-50 px-2.5 py-1 text-[10.5px] font-extrabold text-brand-700">${products.length} ${
              products.length === 1 ? 'item' : 'items'
            }</span>
          </button>

          <div class="rounded-2xl border border-brand-100 bg-white p-4">
            <div class="flex items-start gap-3">
              <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                ${icon('hard-drive', 'h-[18px] w-[18px]')}
              </span>
              <div class="min-w-0 flex-1">
                <p class="text-[13px] font-extrabold text-ink-900">Automatic local backup</p>
                <p id="backup-status" class="mt-0.5 text-[11px] font-semibold ${
                  autoBackup ? 'text-success-700' : 'text-ink-400'
                }">${statusText}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked="${autoBackup}"
                aria-label="Toggle automatic local backup"
                data-action="toggle-auto-backup"
                ${backupUnavailable ? 'disabled aria-disabled="true"' : ''}
                class="relative mt-0.5 inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-none ${
                  backupUnavailable ? 'cursor-not-allowed opacity-40' : ''
                } ${autoBackup ? 'bg-brand-700' : 'bg-brand-100'}"
              >
                <span class="inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                  autoBackup ? 'translate-x-6' : 'translate-x-1'
                }"></span>
              </button>
            </div>
            <p class="mt-2.5 text-[10.5px] font-semibold leading-relaxed text-ink-400">
              Saves a copy on this phone after changes. Clearing browser data removes it, so download a file backup for real protection.
            </p>
            <div class="mt-3 grid grid-cols-2 gap-2.5">
              <button type="button" class="btn-secondary !min-h-[44px] !px-2 !text-[12px]" data-action="backup-download">
                ${icon('download', 'h-4 w-4')}
                Download
              </button>
              <button type="button" class="btn-secondary !min-h-[44px] !px-2 !text-[12px]" data-action="backup-restore-file">
                ${icon('upload', 'h-4 w-4')}
                Restore
              </button>
            </div>
            ${
              latestSnapshot
                ? `<button type="button" class="mt-2 w-full rounded-xl bg-brand-50 px-3 py-2 text-[11px] font-bold text-brand-700" data-action="backup-restore-snapshot">
                    Restore latest local snapshot · ${latestSnapshot}
                  </button>`
                : ''
            }
            <input
              type="file"
              id="backup-file"
              accept=".json,application/json"
              class="hidden"
              data-change="backup-file"
            />
          </div>

          <button type="button" class="btn-secondary !justify-start !border-danger-100 px-4 !text-danger-600" data-action="open-erase-data">
            ${icon('trash-2', 'h-4 w-4')}
            Erase all bills &amp; cash data
          </button>

          <details class="rounded-2xl border border-brand-100 bg-white px-4 py-3">
            <summary class="cursor-pointer text-[12px] font-extrabold text-brand-700">Photo credits &amp; licenses</summary>
            <div class="mt-2.5 space-y-1.5 text-[11px] font-medium leading-relaxed text-ink-500">
              <p>Pani Puri: Apoorva Jinka · CC BY 2.0</p>
              <p>Rasapuri: Rupamdas75 · CC BY-SA 4.0</p>
              <p>Kaalan: Jayashree Govindarajan · CC BY 2.0</p>
              <p class="pt-1 text-[10.5px] text-ink-400">Food photos were cropped to square menu tiles. Full source links and license terms are in the project README.</p>
            </div>
          </details>

          <div class="rounded-2xl bg-canvas p-4 text-[12px] font-medium leading-relaxed text-ink-500">
            <p class="font-extrabold text-ink-700">This phone is one independent shop</p>
            <p class="mt-1">Bills, expenses, products and cash entries stay in this browser on this phone.
            Another phone opening the same link starts with its own fresh shop and cannot see this data.</p>
            <p class="mt-1.5">Moving to a new phone? Download a backup here and restore that file on the new phone.</p>
          </div>

          <div class="flex items-center justify-between px-1 pt-1 text-[11px] font-semibold text-ink-400">
            <span>Pani Puri Shop POS · open source</span>
            <span>v1.2.0</span>
          </div>

          <button type="button" class="btn-primary" data-action="close-sheet">Done</button>
        </div>
      `,
      { panelClass: '' },
    );
  }

  function openRestoreConfirm(payload) {
    pendingRestore = payload;
    const created = payload.createdAt ? formatBackupTime(payload.createdAt) : 'unknown date';
    openSheet(`
      ${sheetHeader({
        title: 'Restore backup?',
        subtitle: 'This replaces the data on this phone',
        iconName: 'upload',
        light: 'bg-amber-100 text-amber-600',
      })}
      <div class="rounded-2xl border border-amber-100 bg-amber-50 p-4 text-[13px] font-medium leading-relaxed text-amber-800">
        Backup from <strong>${escapeHTML(created)}</strong>. This replaces every bill, expense,
        cash day, product and setting currently stored on this phone.
      </div>
      <div class="mt-5 grid grid-cols-2 gap-2.5">
        <button type="button" class="btn-secondary" data-action="close-sheet">Cancel</button>
        <button type="button" class="btn-primary" data-action="confirm-restore">Restore</button>
      </div>
    `);
  }

  function openEraseConfirm() {
    openSheet(`
      ${sheetHeader({
        title: 'Erase all data?',
        subtitle: 'This cannot be undone',
        iconName: 'triangle-alert',
        light: 'bg-danger-100 text-danger-600',
      })}
      <div class="rounded-2xl border border-danger-100 bg-danger-50 p-4 text-[13px] font-medium leading-relaxed text-danger-700">
        This deletes every bill, expense, cash day and closing report stored on this phone.
        Your products and settings stay. Download a backup first if you may need the records.
      </div>
      <div class="mt-5 grid grid-cols-2 gap-2.5">
        <button type="button" class="btn-secondary" data-action="close-sheet">Cancel</button>
        <button type="button" class="btn-danger" data-action="confirm-erase-data">Erase data</button>
      </div>
    `);
  }

  async function downloadBackup() {
    if (!POS.backup) {
      POS.toast('Local backup is unavailable in this browser.', 'error');
      return;
    }
    try {
      const payload = await POS.backup.snapshotNow();
      await POS.backup.download(payload);
      POS.toast('Backup file downloaded');
      await openSettings();
    } catch (error) {
      console.error(error);
      POS.toast(error.message || 'Could not create a backup.', 'error');
    }
  }

  async function restoreLatestSnapshot() {
    if (!POS.backup) {
      POS.toast('Local backup is unavailable in this browser.', 'error');
      return;
    }
    const latest = await POS.backup.getLatestSnapshot();
    if (!latest) {
      POS.toast('No local snapshot is available yet.', 'error');
      return;
    }
    openRestoreConfirm(latest.payload);
  }

  async function confirmRestore() {
    if (!pendingRestore) return;
    if (!POS.backup) {
      POS.toast('Local restore is unavailable in this browser.', 'error');
      return;
    }
    const button = document.querySelector('[data-action="confirm-restore"]');
    if (button) {
      button.disabled = true;
      button.textContent = 'Restoring…';
    }
    try {
      await POS.backup.restore(pendingRestore);
      pendingRestore = null;
      POS.toast('Backup restored. Reloading…');
      window.setTimeout(() => window.location.reload(), 700);
    } catch (error) {
      console.error(error);
      POS.toast(error.message || 'Could not restore this backup.', 'error');
      if (button) {
        button.disabled = false;
        button.textContent = 'Restore';
      }
    }
  }

  async function confirmEraseData() {
    const button = document.querySelector('[data-action="confirm-erase-data"]');
    if (button) {
      button.disabled = true;
      button.textContent = 'Erasing…';
    }
    try {
      await POS.database.eraseBusinessData();
      if (POS.backup) {
        try {
          await POS.backup.clearSnapshots();
        } catch (backupError) {
          console.warn('Could not clear local backup snapshots', backupError);
        }
      }
      state.cart = {};
      state.payment = 'cash';
      state.dashboardDate = todayISO();
      state.billsDate = todayISO();
      state.billsSearch = '';
      state.closedDayId = null;
      state.cashDay = await POS.database.ensureTodayCashDay();
      POS.products.invalidate();
      await POS.products.load(true);
      closeSheet(true);
      await showTab('billing');
      POS.toast('All bills and cash data erased');
    } catch (error) {
      console.error(error);
      POS.toast(error.message || 'Could not erase the data.', 'error');
      if (button) {
        button.disabled = false;
        button.textContent = 'Erase data';
      }
    }
  }

  async function handleBackupFile(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    if (!POS.backup) {
      input.value = '';
      POS.toast('Local restore is unavailable in this browser.', 'error');
      return;
    }
    try {
      const payload = await POS.backup.parseFile(file);
      input.value = '';
      openRestoreConfirm(payload);
    } catch (error) {
      input.value = '';
      POS.toast(error.message || 'Could not read that backup file.', 'error');
    }
  }

  POS.registerAction('open-settings', openSettings);
  POS.registerAction('settings-edit-opening', async () => {
    closeSheet(true);
    POS.cash.openOpeningCash();
  });
  POS.registerAction('toggle-auto-backup', async () => {
    if (!POS.backup) {
      POS.toast('Local backup is unavailable in this browser.', 'error');
      return;
    }
    const status = await POS.backup.getStatus();
    await POS.backup.setAutoBackup(!status.autoBackup);
    POS.toast(status.autoBackup ? 'Automatic backup turned off' : 'Automatic backup turned on');
    await openSettings();
  });
  POS.registerAction('backup-download', downloadBackup);
  POS.registerAction('backup-restore-file', () => {
    const input = document.getElementById('backup-file');
    if (input) input.click();
  });
  POS.registerAction('backup-restore-snapshot', restoreLatestSnapshot);
  POS.registerAction('confirm-restore', confirmRestore);
  POS.registerAction('open-erase-data', openEraseConfirm);
  POS.registerAction('confirm-erase-data', confirmEraseData);
  POS.registerChange('backup-file', handleBackupFile);
  POS.registerChange('language', async (select) => {
    if (!POS.i18n) return;
    const code = select.value;
    if (!POS.i18n.isSupported(code) || code === POS.i18n.getLanguage()) return;

    await POS.i18n.setLanguage(code);
    POS.closeSheet(true);

    if (POS.state.activeView === 'close' || POS.state.activeView === 'closed') {
      await POS.showWorkflow(POS.state.activeView);
    } else {
      await POS.showTab(POS.state.activeView, { push: false, scroll: false });
    }

    await openSettings();
    POS.toast('Language changed');
  });

  /* ------------------------------------------------------------------ */
  /* Boot                                                                */
  /* ------------------------------------------------------------------ */

  function renderBootError(error) {
    console.error(error);
    const view = screens.billing;
    view.classList.remove('hidden');
    view.innerHTML = `
      <div class="brand-header brand-header--rounded">
        <div class="flex items-center gap-3">
          <img src="assets/icons/favicon.svg" alt="" class="h-11 w-11 rounded-xl" />
          <div>
            <h1 class="text-[20px] font-extrabold leading-tight">Pani Puri Shop</h1>
            <p class="text-[12px] font-medium text-white/70">Billing & cash drawer</p>
          </div>
        </div>
      </div>
      <div class="p-5">
        <div class="card p-5">
          <span class="flex h-12 w-12 items-center justify-center rounded-2xl bg-danger-100 text-danger-600">
            ${icon('database-zap', 'h-6 w-6')}
          </span>
          <h2 class="mt-4 text-[18px] font-extrabold">Could not open local storage</h2>
          <p class="mt-2 text-[13px] font-medium leading-relaxed text-ink-500">
            Please open this app through a local web server (not directly as a file) and make sure
            IndexedDB is enabled in your browser.
          </p>
          <button type="button" class="btn-primary mt-5" onclick="window.location.reload()">
            Try again
          </button>
        </div>
      </div>
    `;
    refreshIcons();
  }

  async function boot() {
    try {
      if (POS.i18n) {
        try {
          await POS.i18n.init();
        } catch (languageError) {
          // Language support is optional; billing must still open in English.
          console.warn('Language support could not start', languageError);
        }
      }
      await POS.database.init();
      await POS.products.load(true);
      state.cashDay = await POS.database.ensureTodayCashDay();
      state.dashboardDate = todayISO();
      state.billsDate = todayISO();

      if (POS.backup) {
        try {
          await POS.backup.init();
        } catch (backupError) {
          // The shop must still open even if the optional backup store is blocked.
          console.warn('Local backup could not start', backupError);
        }
      }

      refreshIcons();
      const initialView = parseHash() || 'billing';
      await showTab(initialView, { push: false });
      refreshIcons();
    } catch (error) {
      renderBootError(error);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
