/* Pani Puri Shop POS — cash drawer */
(function () {
  'use strict';

  const POS = (window.POS = window.POS || {});
  let saving = false;

  function headerTemplate(day) {
    const isOpen = day && day.status === 'open';
    return `
      <header class="brand-header brand-header--rounded !pb-8">
        <div class="relative z-10 flex items-start justify-between gap-3">
          <div class="min-w-0">
            <p class="text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-white/60">Cash drawer</p>
            <h1 class="mt-1 text-[22px] font-extrabold leading-tight tracking-[-0.03em]">Cash (Kalla)</h1>
            <p class="mt-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-white/70">
              <span class="h-1.5 w-1.5 rounded-full ${isOpen ? 'bg-green-300' : 'bg-amber-300'}"></span>
              ${POS.utils.escapeHTML(POS.utils.formatDate(POS.utils.todayISO()))}
              <span class="text-white/40">·</span>
              ${isOpen ? 'Shop open' : 'Day closed'}
            </p>
          </div>
          <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-white">
            ${POS.icon('wallet', 'h-6 w-6')}
          </span>
        </div>
      </header>
    `;
  }

  function drawerRow({ iconName, iconClass, label, value, valueClass = 'text-ink-900', caption = '' }) {
    return `
      <div class="flex items-center gap-3 py-2.5">
        <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconClass}">
          ${POS.icon(iconName, 'h-[18px] w-[18px]')}
        </span>
        <div class="min-w-0 flex-1">
          <p class="text-[13px] font-bold text-ink-700">${label}</p>
          ${caption ? `<p class="mt-0.5 text-[10.5px] font-semibold text-ink-400">${caption}</p>` : ''}
        </div>
        <span class="amount shrink-0 text-[16px] ${valueClass}">${value}</span>
      </div>
    `;
  }

  function differenceInfo(difference) {
    if (difference === 0) {
      return {
        tone: 'success',
        label: 'Exact match',
        value: '₹0',
        note: 'Actual cash matches expected cash.',
        classes: 'border-success-100 bg-success-50 text-success-700',
      };
    }
    if (difference < 0) {
      return {
        tone: 'danger',
        label: 'Shortage',
        value: POS.utils.formatINR(difference),
        note: `${POS.utils.formatINR(Math.abs(difference))} less than expected cash.`,
        classes: 'border-danger-100 bg-danger-50 text-danger-700',
      };
    }
    return {
      tone: 'warning',
      label: 'Excess cash',
      value: POS.utils.formatSignedINR(difference),
      note: `${POS.utils.formatINR(difference)} more than expected cash.`,
      classes: 'border-amber-100 bg-amber-50 text-warning-700',
    };
  }

  async function getCashData() {
    let day = await POS.database.getLatestCashDayForDate(POS.utils.todayISO());
    if (!day) day = await POS.database.ensureTodayCashDay();
    POS.state.cashDay = day;
    const drawer = await POS.database.getCashDrawer(day.id);
    return { day, drawer };
  }

  async function render() {
    const { day, drawer } = await getCashData();
    const view = document.getElementById('view-cash');
    const isOpen = day.status === 'open';
    const expected = isOpen ? Math.round(drawer.expectedCash) : Math.round(day.expectedClosing ?? drawer.expectedCash);
    const diff = day.status === 'closed' ? Number(day.difference || 0) : 0;
    const diffInfo = differenceInfo(diff);

    const expectedFormula = `${POS.utils.formatINR(drawer.openingCash)} opening + ${POS.utils.formatINR(
      drawer.cashSales,
    )} cash sales − ${POS.utils.formatINR(drawer.expenses)} expenses${
      drawer.withdrawals ? ` − ${POS.utils.formatINR(drawer.withdrawals)} withdrawals` : ''
    }`;

    view.innerHTML = `
      ${headerTemplate(day)}
      <div class="relative z-10 -mt-5 space-y-3 px-4">

        <section class="card overflow-hidden">
          <div class="flex items-center justify-between gap-3 border-b border-brand-50 px-4 py-3">
            ${
              isOpen
                ? `<span class="badge bg-success-100 text-success-700"><span class="h-1.5 w-1.5 rounded-full bg-success-500"></span>Shop open</span>`
                : `<span class="badge bg-ink-900/5 text-ink-600"><span class="h-1.5 w-1.5 rounded-full bg-ink-400"></span>Day closed</span>`
            }
            <span class="text-[10.5px] font-bold text-ink-400">
              ${isOpen ? `Since ${POS.utils.formatTime(day.openedAt)}` : `Closed ${POS.utils.formatTime(day.closedAt)}`}
            </span>
          </div>

          <div class="px-4 py-2">
            <div class="flex items-center gap-3 py-2.5">
              <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                ${POS.icon('landmark', 'h-[18px] w-[18px]')}
              </span>
              <div class="min-w-0 flex-1">
                <p class="text-[13px] font-bold text-ink-700">Opening cash</p>
                <p class="mt-0.5 text-[10.5px] font-semibold text-ink-400">Started the day with</p>
              </div>
              <span class="amount shrink-0 text-[16px] text-ink-900">${POS.utils.formatINR(day.openingCash)}</span>
              ${
                isOpen
                  ? `<button type="button" class="ml-0.5 inline-flex h-9 w-9 items-center justify-center rounded-xl border border-brand-100 bg-white text-brand-700 active:bg-brand-50" data-action="edit-opening-cash" aria-label="Edit opening cash">
                      ${POS.icon('pencil', 'h-3.5 w-3.5')}
                    </button>`
                  : ''
              }
            </div>

            <div class="border-t border-brand-50"></div>

            ${drawerRow({
              iconName: 'plus',
              iconClass: 'bg-success-50 text-success-600',
              label: 'Cash sales',
              value: POS.utils.formatINR(drawer.cashSales),
              valueClass: 'text-success-700',
            })}
            ${drawerRow({
              iconName: 'minus',
              iconClass: 'bg-danger-50 text-danger-600',
              label: 'Expenses',
              value: POS.utils.formatINR(drawer.expenses),
              valueClass: 'text-danger-600',
            })}
            ${drawerRow({
              iconName: 'arrow-up-right',
              iconClass: 'bg-amber-50 text-amber-600',
              label: 'Cash withdrawals',
              value: POS.utils.formatINR(drawer.withdrawals),
              valueClass: 'text-ink-900',
            })}

            <div class="mt-2 rounded-2xl border border-brand-100 bg-brand-50 px-4 pb-3.5 pt-3">
              <div class="flex items-center justify-between gap-3">
                <div class="flex items-center gap-2">
                  <span class="text-brand-700">${POS.icon('wallet-minimal', 'h-[18px] w-[18px]')}</span>
                  <p class="text-[12px] font-extrabold text-brand-700">${isOpen ? 'Expected cash in drawer' : 'Expected closing cash'}</p>
                </div>
                <p class="amount text-[27px] leading-none text-brand-800">${POS.utils.formatINR(expected)}</p>
              </div>
              <p class="mt-2 text-[10.5px] font-semibold leading-relaxed text-brand-700/60">${expectedFormula}</p>
            </div>

            ${
              !isOpen
                ? `<div class="mt-2 grid grid-cols-2 gap-2">
                    <div class="rounded-xl bg-canvas p-3">
                      <p class="text-[10px] font-extrabold uppercase tracking-[0.09em] text-ink-400">Actual cash</p>
                      <p class="amount mt-1 text-[17px] text-ink-900">${POS.utils.formatINR(day.actualClosing)}</p>
                    </div>
                    <div class="rounded-xl border p-3 ${diffInfo.classes}">
                      <p class="text-[10px] font-extrabold uppercase tracking-[0.09em] opacity-70">${diffInfo.label}</p>
                      <p class="amount mt-1 text-[17px]">${diffInfo.value}</p>
                    </div>
                  </div>`
                : ''
            }
          </div>
        </section>

        ${
          isOpen
            ? `<div class="grid gap-2.5">
                <button type="button" class="flex min-h-[62px] w-full items-center gap-3 rounded-2xl border-[1.5px] border-brand-200 bg-white px-3.5 text-left active:bg-brand-50" data-action="open-expense">
                  <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">${POS.icon('plus', 'h-5 w-5')}</span>
                  <span class="min-w-0 flex-1">
                    <span class="block text-[14px] font-extrabold text-ink-900">Add Expense</span>
                    <span class="mt-0.5 block text-[10.5px] font-semibold text-ink-400">Record money paid from the drawer</span>
                  </span>
                  ${POS.icon('chevron-right', 'h-4 w-4 text-ink-300')}
                </button>

                <button type="button" class="flex min-h-[62px] w-full items-center gap-3 rounded-2xl border-[1.5px] border-brand-200 bg-white px-3.5 text-left active:bg-brand-50" data-action="open-withdrawal">
                  <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">${POS.icon('arrow-up-right', 'h-5 w-5')}</span>
                  <span class="min-w-0 flex-1">
                    <span class="block text-[14px] font-extrabold text-ink-900">Take Money from Kalla</span>
                    <span class="mt-0.5 block text-[10.5px] font-semibold text-ink-400">Cash withdrawal from the drawer</span>
                  </span>
                  ${POS.icon('chevron-right', 'h-4 w-4 text-ink-300')}
                </button>
              </div>

              <div class="flex items-start gap-2 rounded-xl border border-success-100 bg-success-50 px-3 py-2.5 text-[11px] font-semibold leading-relaxed text-success-700">
                ${POS.icon('info', 'mt-0.5 h-3.5 w-3.5 shrink-0')}
                <span>Closing will calculate the final cash in the drawer and any difference.</span>
              </div>

              <div class="flex items-start gap-2 rounded-xl bg-brand-50 px-3 py-2.5 text-[11px] font-semibold leading-relaxed text-brand-700">
                ${POS.icon('qr-code', 'mt-0.5 h-3.5 w-3.5 shrink-0')}
                <span>UPI sales are kept separate and are never included in physical cash.</span>
              </div>

              <button type="button" class="btn-primary !h-[58px] !rounded-2xl text-[15px]" data-action="close-shop">
                ${POS.icon('power', 'h-5 w-5')}
                Close Shop (End Day)
              </button>`
            : `<div class="rounded-2xl border px-4 ${diffInfo.classes}">
                <p class="pt-3.5 text-[12px] font-extrabold">${diffInfo.label} · ${diffInfo.value}</p>
                <p class="pb-3.5 pt-1 text-[11px] font-semibold opacity-80">${diffInfo.note} The cash balance has not been adjusted.</p>
              </div>
              <button type="button" class="btn-secondary" data-action="view-closing-report" data-day-id="${day.id}">
                ${POS.icon('receipt-text', 'h-4 w-4')}
                View closing report
              </button>
              <button type="button" class="btn-primary" data-action="start-new-day">
                ${POS.icon('sun', 'h-4 w-4')}
                Start New Day
              </button>`
        }

        <p class="pb-1 pt-1 text-center text-[10.5px] font-semibold text-ink-400">
          ${POS.utils.formatINR(drawer.openingCash)} opening + cash sales − expenses − withdrawals = expected cash
        </p>
      </div>
    `;

    POS.refreshIcons(view);
  }

  /* ------------------------------------------------------------------ */
  /* Opening cash                                                        */
  /* ------------------------------------------------------------------ */

  async function openOpeningCash() {
    const day = POS.state.cashDay || (await POS.database.getLatestCashDayForDate(POS.utils.todayISO()));
    if (!day) return;
    if (day.status !== 'open') {
      POS.toast('Opening cash cannot be changed after closing.', 'error');
      return;
    }

    POS.openSheet(`
      ${POS.ui.sheetHeader({
        title: 'Edit opening cash',
        subtitle: 'Cash already in the drawer when the day started',
        iconName: 'pencil',
      })}
      <div class="space-y-4">
        <div>
          <label for="opening-amount" class="mb-1.5 block text-[12px] font-extrabold text-ink-700">Opening cash</label>
          <div class="relative">
            <span class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[24px] font-extrabold text-ink-400">₹</span>
            <input
              id="opening-amount"
              type="text"
              inputmode="numeric"
              pattern="[0-9]*"
              autocomplete="off"
              value="${Math.round(Number(day.openingCash) || 0)}"
              data-autofocus
              data-input="opening-amount"
              class="h-[62px] w-full rounded-2xl border-[1.5px] border-brand-200 bg-white pl-10 pr-4 text-[28px] font-extrabold tabular-nums text-ink-900 focus:border-brand-500 focus:outline-none"
            />
          </div>
          <div class="mt-2 grid grid-cols-4 gap-2">
            ${[500, 1000, 2000, 3000]
              .map(
                (amount) => `
              <button type="button" class="touch-btn !min-h-[40px] !rounded-xl bg-brand-50 px-2 text-[12px] text-brand-700" data-action="opening-quick" data-amount="${amount}">₹${POS.utils.formatINR(amount).slice(1)}</button>
            `,
              )
              .join('')}
          </div>
        </div>
        <p id="opening-error" class="hidden rounded-xl bg-danger-50 px-3 py-2 text-[11.5px] font-bold text-danger-700"></p>
        <p class="rounded-xl bg-brand-50 px-3 py-2.5 text-[11px] font-semibold leading-relaxed text-brand-700">
          ${POS.icon('info', 'mr-1 inline h-3.5 w-3.5')}
          Updating opening cash changes the expected cash in the drawer. Completed bills are not changed.
        </p>
        <button type="button" class="btn-primary" data-action="save-opening-cash">Save opening cash</button>
      </div>
    `);
  }

  async function saveOpeningCash() {
    if (saving) return;
    const amountInput = document.getElementById('opening-amount');
    const errorBox = document.getElementById('opening-error');
    const amount = Math.round(Number(amountInput && amountInput.value));
    if (!Number.isFinite(amount) || amount < 0 || (amountInput && amountInput.value.trim() === '')) {
      if (errorBox) {
        errorBox.textContent = 'Enter a valid opening cash amount.';
        errorBox.classList.remove('hidden');
      }
      if (amountInput) amountInput.focus();
      return;
    }

    saving = true;
    const button = document.querySelector('[data-action="save-opening-cash"]');
    if (button) {
      button.disabled = true;
      button.textContent = 'Saving…';
    }

    try {
      await POS.database.updateOpeningCash(POS.state.cashDay.id, amount);
      POS.closeSheet(true);
      POS.toast('Opening cash updated');
      await POS.refreshCurrent();
    } catch (error) {
      console.error(error);
      if (errorBox) {
        errorBox.textContent = error.message || 'Could not update opening cash.';
        errorBox.classList.remove('hidden');
      }
      if (button) {
        button.disabled = false;
        button.textContent = 'Save opening cash';
      }
    } finally {
      saving = false;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Withdrawal                                                          */
  /* ------------------------------------------------------------------ */

  async function openWithdrawal() {
    const day = await POS.database.getLatestCashDayForDate(POS.utils.todayISO());
    if (!day || day.status !== 'open') {
      POS.toast('The shop is closed. Start a new day first.', 'error');
      return;
    }

    POS.openSheet(`
      ${POS.ui.sheetHeader({
        title: 'Take money from kalla',
        subtitle: 'Cash taken out of the drawer',
        iconName: 'arrow-up-right',
        light: 'bg-amber-50 text-amber-600',
      })}
      <div class="space-y-4">
        <div>
          <label for="withdrawal-amount" class="mb-1.5 block text-[12px] font-extrabold text-ink-700">Withdrawal amount</label>
          <div class="relative">
            <span class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[24px] font-extrabold text-ink-400">₹</span>
            <input
              id="withdrawal-amount"
              type="text"
              inputmode="numeric"
              pattern="[0-9]*"
              autocomplete="off"
              placeholder="0"
              data-autofocus
              data-input="withdrawal-amount"
              class="h-[62px] w-full rounded-2xl border-[1.5px] border-brand-200 bg-white pl-10 pr-4 text-[28px] font-extrabold tabular-nums text-ink-900 placeholder:text-ink-300 focus:border-brand-500 focus:outline-none"
            />
          </div>
          <div class="mt-2 grid grid-cols-4 gap-2">
            ${[100, 200, 500, 1000]
              .map(
                (amount) => `
              <button type="button" class="touch-btn !min-h-[40px] !rounded-xl bg-brand-50 px-2 text-[12px] text-brand-700" data-action="withdrawal-quick" data-amount="${amount}">₹${amount}</button>
            `,
              )
              .join('')}
          </div>
        </div>
        <div>
          <label for="withdrawal-note" class="mb-1.5 block text-[12px] font-extrabold text-ink-700">Reason <span class="font-medium text-ink-400">(optional)</span></label>
          <input
            id="withdrawal-note"
            type="text"
            maxlength="80"
            autocomplete="off"
            placeholder="e.g. personal use, owner draw"
            class="input-field !text-[14px]"
          />
        </div>
        <p id="withdrawal-error" class="hidden rounded-xl bg-danger-50 px-3 py-2 text-[11.5px] font-bold text-danger-700"></p>
        <p class="rounded-xl bg-amber-50 px-3 py-2.5 text-[11px] font-semibold leading-relaxed text-warning-700">
          ${POS.icon('info', 'mr-1 inline h-3.5 w-3.5')}
          Withdrawals are subtracted from expected cash but do not change sales.
        </p>
        <button type="button" class="btn-primary" data-action="save-withdrawal">Take money</button>
      </div>
    `);
  }

  async function saveWithdrawal() {
    if (saving) return;
    const amountInput = document.getElementById('withdrawal-amount');
    const noteInput = document.getElementById('withdrawal-note');
    const errorBox = document.getElementById('withdrawal-error');
    const amount = Math.round(Number(amountInput && amountInput.value));
    if (!Number.isFinite(amount) || amount <= 0) {
      if (errorBox) {
        errorBox.textContent = 'Enter a withdrawal amount greater than ₹0.';
        errorBox.classList.remove('hidden');
      }
      if (amountInput) amountInput.focus();
      return;
    }

    saving = true;
    const button = document.querySelector('[data-action="save-withdrawal"]');
    if (button) {
      button.disabled = true;
      button.textContent = 'Saving…';
    }

    try {
      await POS.database.addWithdrawal({
        amount,
        note: noteInput ? noteInput.value.trim() : '',
      });
      POS.closeSheet(true);
      POS.toast(`${POS.utils.formatINR(amount)} taken from kalla`);
      await POS.refreshCurrent();
    } catch (error) {
      console.error(error);
      if (errorBox) {
        errorBox.textContent =
          error.message === 'DAY_CLOSED'
            ? 'The shop is closed. Start a new day first.'
            : error.message || 'Could not save this withdrawal.';
        errorBox.classList.remove('hidden');
      }
      if (button) {
        button.disabled = false;
        button.textContent = 'Take money';
      }
    } finally {
      saving = false;
    }
  }

  POS.registerAction('edit-opening-cash', openOpeningCash);
  POS.registerAction('save-opening-cash', saveOpeningCash);
  POS.registerAction('opening-quick', (element) => {
    const input = document.getElementById('opening-amount');
    if (!input) return;
    input.value = element.dataset.amount;
    input.focus();
  });
  POS.registerAction('open-withdrawal', openWithdrawal);
  POS.registerAction('save-withdrawal', saveWithdrawal);
  POS.registerAction('withdrawal-quick', (element) => {
    const input = document.getElementById('withdrawal-amount');
    if (!input) return;
    input.value = element.dataset.amount;
    input.focus();
  });
  POS.registerAction('close-shop', async () => {
    await POS.closing.openCloseEntry();
  });
  POS.registerAction('start-new-day', async () => {
    await POS.closing.openStartNewDay();
  });
  POS.registerAction('view-closing-report', async (element) => {
    await POS.closing.showClosedDay(element.dataset.dayId);
  });

  POS.registerInput('opening-amount', (input) => {
    input.value = input.value.replace(/[^\d]/g, '').slice(0, 7);
  });
  POS.registerInput('withdrawal-amount', (input) => {
    input.value = input.value.replace(/[^\d]/g, '').slice(0, 6);
  });

  POS.cash = {
    render,
    openOpeningCash,
  };
})();
