/* Pani Puri Shop POS — end-of-day cash closing */
(function () {
  'use strict';

  const POS = (window.POS = window.POS || {});
  let entryExpected = 0;
  let closing = false;
  let startingNewDay = false;

  function differenceMeta(difference) {
    const amount = Math.round(Number(difference) || 0);
    if (amount === 0) {
      return {
        key: 'exact',
        label: 'Exact match',
        heading: 'Cash matches exactly',
        note: 'Actual closing cash matches expected closing cash.',
        classes: 'border-success-100 bg-success-50 text-success-700',
        iconName: 'check-circle-2',
        value: '₹0',
      };
    }
    if (amount < 0) {
      return {
        key: 'shortage',
        label: 'Shortage',
        heading: 'Cash shortage',
        note: `The drawer is ${POS.utils.formatINR(Math.abs(amount))} short of the expected amount.`,
        classes: 'border-danger-100 bg-danger-50 text-danger-700',
        iconName: 'triangle-alert',
        value: POS.utils.formatINR(amount),
      };
    }
    return {
      key: 'excess',
      label: 'Excess cash',
      heading: 'Excess cash in drawer',
      note: `The drawer has ${POS.utils.formatINR(amount)} more than the expected amount.`,
      classes: 'border-amber-100 bg-amber-50 text-warning-700',
      iconName: 'arrow-up-circle',
      value: POS.utils.formatSignedINR(amount),
    };
  }

  function pageHeader({ title, subtitle, backAction = 'back-to-cash', iconName = 'power', iconClass = 'bg-brand-50 text-brand-700' }) {
    return `
      <header class="sticky top-0 z-30 border-b border-brand-50 bg-white/95 backdrop-blur">
        <div class="flex items-center gap-2 px-3 pb-2.5 pt-[calc(env(safe-area-inset-top)+0.7rem)]">
          <button type="button" class="icon-btn !border-brand-50" data-action="${backAction}" aria-label="Go back">
            ${POS.icon('arrow-left', 'h-5 w-5')}
          </button>
          <div class="min-w-0 flex-1 pl-0.5">
            <h1 class="text-[17px] font-extrabold leading-tight tracking-[-0.02em] text-ink-900">${title}</h1>
            <p class="mt-0.5 truncate text-[10.5px] font-semibold text-ink-400">${subtitle}</p>
          </div>
          <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconClass}">
            ${POS.icon(iconName, 'h-5 w-5')}
          </span>
        </div>
      </header>
    `;
  }

  function reconciliationRow(label, value, options = {}) {
    return `
      <div class="flex items-center justify-between gap-3 py-2.5">
        <span class="text-[13px] font-bold ${options.muted ? 'text-ink-500' : 'text-ink-700'}">${label}</span>
        <span class="amount text-[15px] ${options.valueClass || 'text-ink-900'}">${value}</span>
      </div>
    `;
  }

  function startNewDaySheetHtml(defaultOpening = 1000) {
    return `
      ${POS.ui.sheetHeader({
        title: 'Start new day',
        subtitle: 'Set the cash already in the kalla',
        iconName: 'sunrise',
      })}
      <div class="space-y-4">
        <div>
          <label for="newday-opening" class="mb-1.5 block text-[12px] font-extrabold text-ink-700">Opening cash</label>
          <div class="relative">
            <span class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[24px] font-extrabold text-ink-400">₹</span>
            <input
              id="newday-opening"
              type="text"
              inputmode="numeric"
              pattern="[0-9]*"
              autocomplete="off"
              value="${Math.round(defaultOpening)}"
              data-autofocus
              data-input="newday-opening"
              class="h-[62px] w-full rounded-2xl border-[1.5px] border-brand-200 bg-white pl-10 pr-4 text-[28px] font-extrabold tabular-nums text-ink-900 focus:border-brand-500 focus:outline-none"
            />
          </div>
          <div class="mt-2 grid grid-cols-4 gap-2">
            ${[500, 1000, 2000, 3000]
              .map(
                (amount) => `
              <button type="button" class="touch-btn !min-h-[40px] !rounded-xl bg-brand-50 px-2 text-[12px] text-brand-700" data-action="newday-quick" data-amount="${amount}">₹${POS.utils.formatINR(amount).slice(1)}</button>
            `,
              )
              .join('')}
          </div>
        </div>
        <p id="newday-error" class="hidden rounded-xl bg-danger-50 px-3 py-2 text-[11.5px] font-bold text-danger-700"></p>
        <p class="rounded-xl bg-brand-50 px-3 py-2.5 text-[11px] font-semibold leading-relaxed text-brand-700">
          ${POS.icon('info', 'mr-1 inline h-3.5 w-3.5')}
          This opens a fresh cash drawer. Earlier bills stay available in history.
        </p>
        <button type="button" class="btn-primary" data-action="confirm-start-new-day">Start new day</button>
      </div>
    `;
  }

  async function openStartNewDay() {
    const lastDay = POS.state.cashDay || (await POS.database.getLatestCashDayForDate(POS.utils.todayISO()));
    const suggested = lastDay && lastDay.status === 'closed' ? 1000 : Number(lastDay && lastDay.openingCash) || 1000;
    POS.openSheet(startNewDaySheetHtml(suggested));
  }

  async function confirmStartNewDay() {
    if (startingNewDay) return;
    const input = document.getElementById('newday-opening');
    const errorBox = document.getElementById('newday-error');
    const amount = Math.round(Number(input && input.value));

    if (!Number.isFinite(amount) || amount < 0 || (input && input.value.trim() === '')) {
      if (errorBox) {
        errorBox.textContent = 'Enter a valid opening cash amount.';
        errorBox.classList.remove('hidden');
      }
      if (input) input.focus();
      return;
    }

    startingNewDay = true;
    const button = document.querySelector('[data-action="confirm-start-new-day"]');
    if (button) {
      button.disabled = true;
      button.textContent = 'Starting…';
    }

    try {
      const newDay = await POS.database.startNewDay(amount);
      POS.state.cashDay = newDay;
      POS.state.closedDayId = null;
      POS.state.cart = {};
      POS.state.payment = 'cash';
      POS.state.dashboardDate = POS.utils.todayISO();
      POS.state.billsDate = POS.utils.todayISO();
      POS.state.billsSearch = '';
      POS.closeSheet(true);
      await POS.showTab('billing');
      POS.toast(`New day started with ${POS.utils.formatINR(amount)} opening cash`);
    } catch (error) {
      console.error(error);
      if (errorBox) {
        errorBox.textContent = error.message || 'Could not start a new day.';
        errorBox.classList.remove('hidden');
      }
      if (button) {
        button.disabled = false;
        button.textContent = 'Start new day';
      }
    } finally {
      startingNewDay = false;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Close shop entry                                                    */
  /* ------------------------------------------------------------------ */

  async function renderEntry() {
    const view = document.getElementById('view-close');
    let day = POS.state.cashDay || (await POS.database.getLatestCashDayForDate(POS.utils.todayISO()));

    if (!day) {
      day = await POS.database.ensureTodayCashDay();
    }

    if (day.status !== 'open') {
      view.innerHTML = `
        <div class="min-h-full bg-white">
          ${pageHeader({ title: 'Close Shop', subtitle: 'Cash count', backAction: 'back-to-cash' })}
          <div class="p-5">
            ${POS.ui.emptyState({
              iconName: 'lock-keyhole',
              title: 'This day is already closed',
              message: 'Open the cash screen to view the closing report or start a new day.',
              action: `<button type="button" class="btn-primary mt-4 max-w-[240px]" data-action="back-to-cash">Back to Cash</button>`,
            })}
          </div>
        </div>
      `;
      POS.refreshIcons(view);
      return;
    }

    POS.state.cashDay = day;
    const drawer = await POS.database.getCashDrawer(day.id);
    const expected = Math.round(drawer.expectedCash);
    entryExpected = expected;

    view.innerHTML = `
      <div class="min-h-full bg-white">
        ${pageHeader({
          title: 'Close Shop',
          subtitle: `${POS.utils.formatDate(POS.utils.todayISO())} · Count the drawer`,
          backAction: 'back-to-cash',
        })}

        <div class="space-y-3 px-4 pb-8 pt-4">
          <div class="flex items-start gap-2.5 rounded-2xl border border-brand-100 bg-brand-50 px-3.5 py-3">
            <span class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-brand-700">
              ${POS.icon('calculator', 'h-4 w-4')}
            </span>
            <div>
              <p class="text-[12.5px] font-extrabold text-brand-800">Count the cash in the kalla</p>
              <p class="mt-0.5 text-[11px] font-semibold leading-relaxed text-brand-700/70">Only physical notes and coins. UPI is not part of this number.</p>
            </div>
          </div>

          <section class="card overflow-hidden">
            <div class="flex items-center justify-between border-b border-brand-50 px-4 py-3">
              <div class="flex items-center gap-2">
                <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50 text-brand-700">${POS.icon('clipboard-list', 'h-4 w-4')}</span>
                <h2 class="text-[13.5px] font-extrabold text-ink-900">Cash reconciliation</h2>
              </div>
              <span class="text-[10px] font-extrabold uppercase tracking-[0.08em] text-ink-400">Today</span>
            </div>
            <div class="px-4 py-1.5">
              ${reconciliationRow('Opening Cash', POS.utils.formatINR(drawer.openingCash))}
              ${reconciliationRow('Cash Sales', POS.utils.formatINR(drawer.cashSales), { valueClass: 'text-success-700' })}
              ${reconciliationRow('Cash Expenses', POS.utils.formatINR(drawer.expenses), { valueClass: 'text-danger-600' })}
              ${reconciliationRow('Cash Withdrawals', POS.utils.formatINR(drawer.withdrawals))}

              <div class="my-1 border-t border-dashed border-brand-100"></div>

              <div class="my-1.5 flex items-center justify-between gap-3 rounded-xl bg-brand-50 px-3 py-3">
                <div>
                  <p class="text-[12px] font-extrabold text-brand-700">Expected Closing Cash</p>
                  <p class="mt-0.5 text-[9.5px] font-semibold text-brand-700/60">Opening + sales − expenses − withdrawals</p>
                </div>
                <p class="amount text-[24px] leading-none text-brand-800">${POS.utils.formatINR(expected)}</p>
              </div>
            </div>
          </section>

          <section class="card p-4">
            <label for="actual-cash" class="text-[15px] font-extrabold text-ink-900">Actual Closing Cash</label>
            <p class="mt-1 text-[11.5px] font-semibold text-ink-400">Enter the cash you physically counted.</p>

            <div class="relative mt-3">
              <span class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[28px] font-extrabold text-ink-400">₹</span>
              <input
                id="actual-cash"
                type="text"
                inputmode="numeric"
                pattern="[0-9]*"
                autocomplete="off"
                placeholder="0"
                data-input="actual-cash"
                class="h-[68px] w-full rounded-2xl border-2 border-brand-200 bg-canvas pl-12 pr-4 text-[32px] font-extrabold tabular-nums text-ink-900 placeholder:text-ink-300 focus:border-brand-500 focus:bg-white focus:outline-none"
                aria-describedby="difference-help"
              />
            </div>

            <div id="close-preview" class="mt-3 hidden" aria-live="polite"></div>

            <p id="difference-help" class="mt-3 text-[10.5px] font-semibold leading-relaxed text-ink-400">
              Difference = Actual Closing Cash − Expected Closing Cash. The cash balance is not adjusted automatically.
            </p>
          </section>

          <button type="button" class="btn-primary !h-[58px] !rounded-2xl text-[15px]" data-action="confirm-closing" disabled>
            ${POS.icon('lock', 'h-5 w-5')}
            Confirm Closing
          </button>

          <p class="text-center text-[10.5px] font-semibold leading-relaxed text-ink-400">
            After confirming, you will see the closing summary and cash difference.
          </p>
        </div>
      </div>
    `;

    POS.refreshIcons(view);
  }

  async function openCloseEntry() {
    const day = await POS.database.getLatestCashDayForDate(POS.utils.todayISO());
    if (!day) {
      POS.toast('Start a day before closing the shop.', 'error');
      return;
    }
    if (day.status !== 'open') {
      await showClosedDay(day.id);
      return;
    }
    POS.state.cashDay = day;
    await POS.showWorkflow('close');
  }

  async function confirmClosing() {
    if (closing) return;
    const input = document.getElementById('actual-cash');
    const raw = input ? input.value.trim() : '';
    if (raw === '') {
      POS.toast('Enter the actual closing cash.', 'error');
      if (input) input.focus();
      return;
    }

    const actual = Math.round(Number(raw));
    if (!Number.isFinite(actual) || actual < 0) {
      POS.toast('Enter a valid cash amount.', 'error');
      return;
    }

    closing = true;
    const button = document.querySelector('[data-action="confirm-closing"]');
    if (button) {
      button.disabled = true;
      button.innerHTML = `${POS.icon('loader-circle', 'h-5 w-5')} Closing day…`;
      POS.refreshIcons(button);
    }

    try {
      const result = await POS.database.closeDay(POS.state.cashDay.id, actual);
      POS.state.cashDay = result.day;
      POS.state.closedDayId = result.day.id;
      await POS.showWorkflow('closed');
    } catch (error) {
      console.error(error);
      POS.toast(error.message || 'Could not close the day. Please try again.', 'error');
      if (button) {
        button.disabled = false;
        button.innerHTML = `${POS.icon('lock', 'h-5 w-5')} Confirm Closing`;
        POS.refreshIcons(button);
      }
    } finally {
      closing = false;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Closed success report                                               */
  /* ------------------------------------------------------------------ */

  async function renderSuccess() {
    const view = document.getElementById('view-closed');
    let day = POS.state.closedDayId ? await POS.database.getCashDay(POS.state.closedDayId) : null;
    if (!day) {
      day = await POS.database.getLatestCashDayForDate(POS.utils.todayISO());
    }

    if (!day || day.status !== 'closed') {
      view.innerHTML = `
        <div class="min-h-full bg-white">
          ${pageHeader({ title: 'Day Closed', subtitle: 'Closing report', backAction: 'back-to-cash' })}
          <div class="p-5">
            ${POS.ui.emptyState({
              iconName: 'receipt-text',
              title: 'No closing report',
              message: 'Close the shop first to see the day-end cash report.',
              action: `<button type="button" class="btn-primary mt-4 max-w-[240px]" data-action="back-to-cash">Back to Cash</button>`,
            })}
          </div>
        </div>
      `;
      POS.refreshIcons(view);
      return;
    }

    POS.state.closedDayId = day.id;
    const [drawer, summary] = await Promise.all([
      POS.database.getCashDrawer(day.id),
      POS.database.getDaySummary(day.date, { cashDayId: day.id }),
    ]);

    const expected = Math.round(day.expectedClosing ?? drawer.expectedCash);
    const actual = Math.round(day.actualClosing ?? 0);
    const difference = Math.round(day.difference ?? actual - expected);
    const diff = differenceMeta(difference);
    const closedAt = POS.utils.formatTime(day.closedAt);

    view.innerHTML = `
      <div class="min-h-full bg-white">
        ${pageHeader({
          title: 'Day Closed',
          subtitle: `${POS.utils.formatDate(day.date, 'short')} · ${closedAt}`,
          backAction: 'back-to-cash',
          iconName: 'check',
          iconClass: 'bg-success-100 text-success-700',
        })}

        <div class="space-y-3 px-4 pb-8 pt-6">
          <div class="flex flex-col items-center text-center">
            <span class="flex h-16 w-16 items-center justify-center rounded-full bg-success-100 text-success-600">
              ${POS.icon('check-circle-2', 'h-8 w-8')}
            </span>
            <h2 class="mt-3 text-[22px] font-extrabold tracking-[-0.03em] text-ink-900">Day Closed Successfully</h2>
            <p class="mt-1 text-[12px] font-semibold text-ink-400">${POS.utils.formatDate(day.date)} · closed at ${closedAt}</p>
          </div>

          <section class="card overflow-hidden">
            <div class="flex items-center justify-between border-b border-brand-50 px-4 py-3">
              <div class="flex items-center gap-2">
                <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50 text-brand-700">${POS.icon('scale', 'h-4 w-4')}</span>
                <h3 class="text-[13.5px] font-extrabold text-ink-900">Cash Reconciliation</h3>
              </div>
              <span class="badge ${diff.key === 'exact' ? 'badge-cash' : diff.key === 'shortage' ? 'bg-danger-100 text-danger-700' : 'bg-amber-100 text-warning-700'}">${diff.label}</span>
            </div>
            <div class="px-4 py-2">
              ${reconciliationRow('Opening Cash', POS.utils.formatINR(drawer.openingCash), { muted: true })}
              ${reconciliationRow('Cash Sales', POS.utils.formatINR(drawer.cashSales), { muted: true })}
              ${reconciliationRow('Cash Expenses', drawer.expenses ? `-₹${POS.utils.formatINR(drawer.expenses).replace('₹', '')}` : '₹0', { muted: true, valueClass: drawer.expenses ? 'text-danger-600' : 'text-ink-900' })}
              ${reconciliationRow('Cash Withdrawals', POS.utils.formatINR(drawer.withdrawals), { muted: true })}

              <div class="my-1 border-t border-dashed border-brand-100"></div>

              ${reconciliationRow('Expected Closing Cash', POS.utils.formatINR(expected), {
                valueClass: 'text-brand-800',
              })}
              ${reconciliationRow('Actual Closing Cash', POS.utils.formatINR(actual), {
                valueClass: 'text-brand-800',
              })}
            </div>

            <div class="mx-4 mb-3.5 mt-1 rounded-2xl border p-3.5 ${diff.classes}">
              <div class="flex items-start gap-3">
                <span class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/70">
                  ${POS.icon(diff.iconName, 'h-4 w-4')}
                </span>
                <div class="min-w-0 flex-1">
                  <div class="flex items-center justify-between gap-3">
                    <p class="text-[12px] font-extrabold">${diff.heading}</p>
                    <p class="amount text-[20px] leading-none">${POS.utils.formatSignedINR(difference)}</p>
                  </div>
                  <p class="mt-1 text-[10.5px] font-semibold leading-relaxed opacity-80">${diff.note}</p>
                </div>
              </div>
            </div>
            <p class="px-4 pb-4 text-[10px] font-semibold leading-relaxed text-ink-400">
              Difference = Actual Closing Cash − Expected Closing Cash. No adjustment has been made to the cash balance.
            </p>
          </section>

          <section class="card overflow-hidden">
            <div class="flex items-center gap-2 border-b border-brand-50 px-4 py-3">
              <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50 text-brand-700">${POS.icon('bar-chart-3', 'h-4 w-4')}</span>
              <h3 class="text-[13.5px] font-extrabold text-ink-900">Day Summary</h3>
            </div>
            <div class="px-4 py-1.5">
              ${reconciliationRow('Total Sales', POS.utils.formatINR(summary.totalSales))}
              ${reconciliationRow('Cash Sales', POS.utils.formatINR(summary.cashSales))}
              ${reconciliationRow('UPI Sales', POS.utils.formatINR(summary.upiSales))}
              ${reconciliationRow('Total Bills', String(summary.totalBills), { valueClass: 'text-ink-900' })}
              ${reconciliationRow('Expenses', POS.utils.formatINR(summary.totalExpenses), { valueClass: 'text-danger-600' })}
            </div>
          </section>

          <div class="grid grid-cols-2 gap-2.5 pt-1">
            <button type="button" class="btn-secondary !px-2 text-[13px]" data-action="view-day-details">
              ${POS.icon('list', 'h-4 w-4')}
              View Details
            </button>
            <button type="button" class="btn-primary !px-2 text-[13px]" data-action="start-new-day">
              ${POS.icon('plus', 'h-4 w-4')}
              Start New Day
            </button>
          </div>

          <p class="pt-1 text-center text-[10px] font-semibold leading-relaxed text-ink-400">
            Cash is not changed automatically. The difference above is recorded for reconciliation only.
          </p>
        </div>
      </div>
    `;

    POS.refreshIcons(view);
  }

  async function showClosedDay(dayId) {
    const day = await POS.database.getCashDay(dayId);
    if (!day) {
      POS.toast('Closing report not found.', 'error');
      return;
    }
    POS.state.closedDayId = day.id;
    POS.state.cashDay = day;
    await POS.showWorkflow('closed');
  }

  /* ------------------------------------------------------------------ */
  /* Inputs and actions                                                  */
  /* ------------------------------------------------------------------ */

  POS.registerInput('actual-cash', (input) => {
    input.value = input.value.replace(/[^\d]/g, '').slice(0, 7);
    const raw = input.value.trim();
    const preview = document.getElementById('close-preview');
    const button = document.querySelector('[data-action="confirm-closing"]');

    if (button) button.disabled = raw === '' || closing;

    if (!preview) return;
    if (raw === '') {
      preview.classList.add('hidden');
      preview.innerHTML = '';
      return;
    }

    const actual = Number(raw);
    const diff = differenceMeta(actual - entryExpected);
    preview.classList.remove('hidden');
    preview.innerHTML = `
      <div class="flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 ${diff.classes}">
        <div class="min-w-0">
          <p class="text-[10px] font-extrabold uppercase tracking-[0.08em] opacity-70">${diff.key === 'exact' ? 'Exact match' : diff.label}</p>
          <p class="mt-0.5 text-[10.5px] font-semibold leading-relaxed opacity-80">Actual − Expected</p>
        </div>
        <p class="amount shrink-0 text-[19px]">${POS.utils.formatSignedINR(actual - entryExpected)}</p>
      </div>
    `;
  });

  POS.registerAction('confirm-closing', confirmClosing);
  POS.registerAction('back-to-cash', async () => {
    await POS.showTab('cash');
  });
  POS.registerAction('confirm-start-new-day', confirmStartNewDay);
  POS.registerAction('newday-quick', (element) => {
    const input = document.getElementById('newday-opening');
    if (!input) return;
    input.value = element.dataset.amount;
    input.focus();
  });
  POS.registerInput('newday-opening', (input) => {
    input.value = input.value.replace(/[^\d]/g, '').slice(0, 7);
  });
  POS.registerAction('view-day-details', async () => {
    const day = POS.state.cashDay;
    if (day) POS.state.dashboardDate = day.date;
    await POS.showTab('today');
  });

  POS.closing = {
    renderEntry,
    renderSuccess,
    openCloseEntry,
    showClosedDay,
    openStartNewDay,
  };
})();
