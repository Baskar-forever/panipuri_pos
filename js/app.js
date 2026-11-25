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

  const inrFormatter = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
  const dateLongFormatter = new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const dateShortFormatter = new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const weekdayFormatter = new Intl.DateTimeFormat('en-IN', { weekday: 'short' });
  const timeFormatter = new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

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
    if (style === 'short') return dateShortFormatter.format(date);
    if (style === 'weekday') return weekdayFormatter.format(date);
    return dateLongFormatter.format(date);
  }

  function formatDateWithToday(dateString) {
    if (dateString === todayISO()) return `Today · ${formatDate(dateString, 'short')}`;
    return formatDate(dateString, 'long');
  }

  function formatTime(isoString) {
    if (!isoString) return '';
    return timeFormatter.format(new Date(isoString)).replace(/\b(am|pm)\b/i, (match) => match.toUpperCase());
  }

  function formatINR(value) {
    const amount = Math.round(Number(value) || 0);
    const formatted = inrFormatter.format(Math.abs(amount));
    return amount < 0 ? `-₹${formatted}` : `₹${formatted}`;
  }

  function formatSignedINR(value) {
    const amount = Math.round(Number(value) || 0);
    if (amount === 0) return '₹0';
    return amount > 0 ? `+₹${inrFormatter.format(amount)}` : `-₹${inrFormatter.format(Math.abs(amount))}`;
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
    document.title = `${VIEW_TITLES[view]} · Pani Puri Shop`;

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
    document.title = `${VIEW_TITLES[view]} · Pani Puri Shop`;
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
  /* Settings and demo reset                                             */
  /* ------------------------------------------------------------------ */

  async function openSettings() {
    const day = state.cashDay || (await POS.database.ensureTodayCashDay());
    state.cashDay = day;
    const isOpen = day.status === 'open';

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

          <button type="button" class="btn-secondary !justify-start px-4" data-action="settings-reset-demo">
            ${icon('rotate-ccw', 'h-4 w-4')} Reset demo data
          </button>

          <div class="rounded-2xl bg-canvas p-4 text-[12px] font-medium leading-relaxed text-ink-500">
            Bills, expenses and cash entries are saved privately in this browser with IndexedDB.
            The sample data can be restored at any time.
          </div>

          <div class="flex items-center justify-between px-1 pt-1 text-[11px] font-semibold text-ink-400">
            <span>Pani Puri Shop POS</span>
            <span>v1.0</span>
          </div>

          <button type="button" class="btn-primary" data-action="close-sheet">Done</button>
        </div>
      `,
      { panelClass: '' },
    );
  }

  async function openResetPrompt() {
    openSheet(`
      ${sheetHeader({
        title: 'Reset all data?',
        subtitle: 'This cannot be undone.',
        iconName: 'triangle-alert',
        light: 'bg-danger-100 text-danger-600',
      })}
      <div class="rounded-2xl border border-danger-100 bg-danger-50 p-4 text-[13px] font-medium leading-relaxed text-danger-700">
        This removes every bill, expense and cash day stored on this device, then restores the
        sample day with 87 bills and ₹4,320 in sales.
      </div>
      <div class="mt-5 grid grid-cols-2 gap-2.5">
        <button type="button" class="btn-secondary" data-action="close-sheet">Cancel</button>
        <button type="button" class="btn-danger" data-action="confirm-reset">Reset data</button>
      </div>
    `);
  }

  async function resetDemo() {
    const button = document.querySelector('[data-action="confirm-reset"]');
    if (button) {
      button.disabled = true;
      button.textContent = 'Resetting…';
    }
    await POS.database.resetDemoData();
    POS.products.invalidate();
    await POS.products.load(true);

    state.cart = {};
    state.payment = 'cash';
    state.dashboardDate = todayISO();
    state.billsDate = todayISO();
    state.billsSearch = '';
    state.closedDayId = null;
    state.cashDay = await POS.database.ensureTodayCashDay();

    closeSheet(true);
    await showTab('billing');
    toast('Sample day restored');
  }

  POS.registerAction('open-settings', openSettings);
  POS.registerAction('open-reset-demo', openResetPrompt);
  POS.registerAction('settings-reset-demo', async () => {
    await openResetPrompt();
  });
  POS.registerAction('confirm-reset', resetDemo);
  POS.registerAction('settings-edit-opening', async () => {
    closeSheet(true);
    POS.cash.openOpeningCash();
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
      await POS.database.init();
      await POS.products.load(true);
      state.cashDay = await POS.database.ensureTodayCashDay();
      state.dashboardDate = todayISO();
      state.billsDate = todayISO();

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
