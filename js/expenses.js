/* Pani Puri Shop POS — cash expenses */
(function () {
  'use strict';

  const POS = (window.POS = window.POS || {});

  const CATEGORIES = ['Ingredients', 'Transport', 'Shop supplies', 'Gas', 'Other'];
  let saving = false;

  async function openForm() {
    const day = await POS.database.getLatestCashDayForDate(POS.utils.todayISO());
    if (!day || day.status !== 'open') {
      POS.toast('The shop is closed. Start a new day before adding an expense.', 'error');
      return;
    }

    POS.openSheet(`
      ${POS.ui.sheetHeader({
        title: 'Add expense',
        subtitle: 'Money paid out of the cash drawer',
        iconName: 'receipt',
      })}

      <div class="space-y-4">
        <div>
          <label for="expense-amount" class="mb-1.5 block text-[12px] font-extrabold text-ink-700">Amount</label>
          <div class="relative">
            <span class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[24px] font-extrabold text-ink-400">₹</span>
            <input
              id="expense-amount"
              type="text"
              inputmode="numeric"
              pattern="[0-9]*"
              autocomplete="off"
              placeholder="0"
              data-autofocus
              data-input="expense-amount"
              class="h-[62px] w-full rounded-2xl border-[1.5px] border-brand-200 bg-white pl-10 pr-4 text-[28px] font-extrabold tabular-nums text-ink-900 placeholder:text-ink-300 focus:border-brand-500 focus:outline-none"
            />
          </div>
          <div class="mt-2 grid grid-cols-4 gap-2">
            ${[50, 100, 200, 500]
              .map(
                (amount) => `
              <button type="button" class="touch-btn !min-h-[40px] !rounded-xl bg-brand-50 px-2 text-[12px] text-brand-700" data-action="expense-quick" data-amount="${amount}">
                ₹${amount}
              </button>
            `,
              )
              .join('')}
          </div>
        </div>

        <div>
          <label for="expense-category" class="mb-1.5 block text-[12px] font-extrabold text-ink-700">Category</label>
          <select id="expense-category" class="input-field appearance-none">
            ${CATEGORIES.map((category) => `<option value="${category}">${category}</option>`).join('')}
          </select>
        </div>

        <div>
          <label for="expense-note" class="mb-1.5 block text-[12px] font-extrabold text-ink-700">Note <span class="font-medium text-ink-400">(optional)</span></label>
          <input
            id="expense-note"
            type="text"
            maxlength="80"
            autocomplete="off"
            placeholder="e.g. vegetables, gas, water"
            class="input-field !text-[14px]"
          />
        </div>

        <p id="expense-error" class="hidden rounded-xl bg-danger-50 px-3 py-2 text-[11.5px] font-bold text-danger-700"></p>

        <div class="rounded-xl bg-brand-50 px-3 py-2.5 text-[11px] font-semibold leading-relaxed text-brand-700">
          ${POS.icon('info', 'mr-1 inline h-3.5 w-3.5')}
          The expense is deducted from expected cash immediately.
        </div>

        <button type="button" class="btn-primary" data-action="save-expense">Save expense</button>
      </div>
    `);
  }

  async function save() {
    if (saving) return;
    const amountInput = document.getElementById('expense-amount');
    const categoryInput = document.getElementById('expense-category');
    const noteInput = document.getElementById('expense-note');
    const errorBox = document.getElementById('expense-error');
    const amount = Math.round(Number(amountInput && amountInput.value));

    if (!Number.isFinite(amount) || amount <= 0) {
      if (errorBox) {
        errorBox.textContent = 'Enter an expense amount greater than ₹0.';
        errorBox.classList.remove('hidden');
      }
      if (amountInput) amountInput.focus();
      return;
    }

    saving = true;
    const button = document.querySelector('[data-action="save-expense"]');
    if (button) {
      button.disabled = true;
      button.textContent = 'Saving…';
    }

    try {
      await POS.database.addExpense({
        amount,
        category: categoryInput ? categoryInput.value : 'Other',
        note: noteInput ? noteInput.value.trim() : '',
      });
      POS.closeSheet(true);
      POS.toast(`Expense of ${POS.utils.formatINR(amount)} saved`);
      await POS.refreshCurrent();
    } catch (error) {
      console.error(error);
      if (errorBox) {
        errorBox.textContent =
          error.message === 'DAY_CLOSED'
            ? 'The shop is closed. Start a new day first.'
            : error.message || 'Could not save this expense.';
        errorBox.classList.remove('hidden');
      }
      if (button) {
        button.disabled = false;
        button.textContent = 'Save expense';
      }
    } finally {
      saving = false;
    }
  }

  POS.registerAction('open-expense', openForm);
  POS.registerAction('save-expense', save);
  POS.registerAction('expense-quick', (element) => {
    const input = document.getElementById('expense-amount');
    if (!input) return;
    input.value = element.dataset.amount || '';
    input.focus();
    const errorBox = document.getElementById('expense-error');
    if (errorBox) errorBox.classList.add('hidden');
  });

  POS.registerInput('expense-amount', (input) => {
    input.value = input.value.replace(/[^\d]/g, '').slice(0, 6);
  });

  POS.expenses = {
    openForm,
  };
})();
