/* Pani Puri Shop POS — daily dashboard, bill history and bill details */
(function () {
  'use strict';

  const POS = (window.POS = window.POS || {});

  function dateBar(context, date) {
    const today = POS.utils.todayISO();
    const atToday = date >= today;
    return `
      <div class="flex items-center gap-1.5 rounded-2xl border border-brand-100 bg-white p-1.5 shadow-card">
        <button
          type="button"
          class="date-arrow !border-0 !bg-brand-50"
          data-action="date-shift"
          data-context="${context}"
          data-delta="-1"
          aria-label="Previous day"
        >
          ${POS.icon('chevron-left', 'h-5 w-5')}
        </button>
        <label class="date-chip relative h-10 cursor-pointer">
          <span class="text-brand-600">${POS.icon('calendar-days', 'h-[18px] w-[18px]')}</span>
          <span class="truncate text-[13px] font-extrabold text-ink-800">${POS.utils.escapeHTML(
            POS.utils.formatDateWithToday(date),
          )}</span>
          <input
            type="date"
            value="${date}"
            max="${today}"
            class="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            data-change="${context === 'today' ? 'dashboard-date' : 'bills-date'}"
            aria-label="Choose a date"
          />
        </label>
        <button
          type="button"
          class="date-arrow !border-0 !bg-brand-50 disabled:opacity-35"
          data-action="date-shift"
          data-context="${context}"
          data-delta="1"
          aria-label="Next day"
          ${atToday ? 'disabled' : ''}
        >
          ${POS.icon('chevron-right', 'h-5 w-5')}
        </button>
      </div>
    `;
  }

  function dashboardHeader(date, summary) {
    const isToday = date === POS.utils.todayISO();
    const day = summary.cashDay;
    const status = day ? (day.status === 'open' ? 'Shop open' : 'Day closed') : 'No day opened';

    return `
      <header class="brand-header brand-header--rounded !pb-8">
        <div class="relative z-10 flex items-start justify-between gap-3">
          <div class="min-w-0">
            <p class="text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-white/60">Daily overview</p>
            <h1 class="mt-1 text-[22px] font-extrabold leading-tight tracking-[-0.03em]">${isToday ? "Today's Summary" : 'Daily Summary'}</h1>
            <p class="mt-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-white/70">
              <span class="h-1.5 w-1.5 rounded-full ${day && day.status === 'open' ? 'bg-green-300' : 'bg-amber-300'}"></span>
              ${POS.utils.escapeHTML(POS.utils.formatDate(date))}
              <span class="text-white/40">·</span>
              ${POS.utils.escapeHTML(status)}
            </p>
          </div>
          <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-white">
            ${POS.icon('bar-chart-3', 'h-6 w-6')}
          </span>
        </div>
      </header>
    `;
  }

  function summaryCard({ label, value, iconName, tone, caption, suffix = '' }) {
    const tones = {
      cash: 'border-success-100 bg-success-50 text-success-700',
      upi: 'border-brand-100 bg-brand-50 text-brand-700',
      plain: 'border-brand-100 bg-white text-ink-900',
      expense: 'border-amber-100 bg-amber-50 text-ink-900',
    };
    const iconTones = {
      cash: 'bg-white text-success-600',
      upi: 'bg-white text-brand-700',
      plain: 'bg-brand-50 text-brand-700',
      expense: 'bg-white text-amber-600',
    };
    const valueTone = {
      cash: 'text-success-700',
      upi: 'text-brand-800',
      plain: 'text-ink-900',
      expense: 'text-ink-900',
    };

    return `
      <div class="rounded-[1.2rem] border p-3.5 ${tones[tone] || tones.plain}">
        <div class="flex items-center gap-2">
          <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${iconTones[tone] || iconTones.plain}">
            ${POS.icon(iconName, 'h-[18px] w-[18px]')}
          </span>
          <span class="text-[11.5px] font-extrabold leading-tight">${label}</span>
        </div>
        <p class="amount mt-2.5 text-[24px] leading-none ${valueTone[tone] || valueTone.plain}">
          ${value}${suffix ? `<span class="ml-1 text-[12px] font-bold tracking-normal">${suffix}</span>` : ''}
        </p>
        ${caption ? `<p class="mt-1.5 text-[10.5px] font-semibold text-ink-400">${caption}</p>` : '<div class="mt-3"></div>'}
      </div>
    `;
  }

  function itemRow(item) {
    return `
      <div class="flex items-center gap-3 py-3">
        ${POS.products.imageTag(item, 'h-11 w-11 shrink-0 rounded-xl object-cover', item.name)}
        <div class="min-w-0 flex-1">
          <p class="truncate text-[13.5px] font-extrabold text-ink-900">${POS.utils.escapeHTML(item.name)}</p>
          <p class="mt-0.5 text-[11px] font-semibold text-ink-400">${POS.utils.formatINR(item.price)} each</p>
        </div>
        <div class="shrink-0 text-right">
          <span class="amount text-[17px] text-brand-800">${item.quantity}</span>
          <span class="ml-0.5 text-[10px] font-bold uppercase tracking-wider text-ink-400">qty</span>
        </div>
      </div>
    `;
  }

  async function renderToday() {
    if (!POS.state.dashboardDate) POS.state.dashboardDate = POS.utils.todayISO();
    const date = POS.state.dashboardDate;
    const summary = await POS.database.getDaySummary(date);
    const view = document.getElementById('view-today');
    const netPositive = summary.netSales >= 0;

    const itemsCard = `
      <section class="card p-4">
        <div class="flex items-center justify-between gap-3">
          <div class="flex items-center gap-2">
            <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              ${POS.icon('soup', 'h-[18px] w-[18px]')}
            </span>
            <h2 class="text-[14.5px] font-extrabold tracking-[-0.01em] text-ink-900">Items sold</h2>
          </div>
          <span class="rounded-full bg-brand-50 px-2.5 py-1 text-[10.5px] font-extrabold text-brand-700">${summary.totalItems} qty</span>
        </div>
        <div class="mt-1 divide-y divide-brand-50">
          ${summary.breakdown.map(itemRow).join('')}
        </div>
        ${
          summary.totalBills === 0
            ? `<p class="rounded-xl bg-canvas px-3 py-2.5 text-center text-[11.5px] font-semibold text-ink-400">No bills recorded on this date.</p>`
            : ''
        }
      </section>
    `;

    view.innerHTML = `
      ${dashboardHeader(date, summary)}
      <div class="relative z-10 -mt-5 space-y-3 px-4">
        ${dateBar('today', date)}

        <section class="relative overflow-hidden rounded-[1.35rem] p-5 text-white shadow-card" style="background-image: linear-gradient(132deg, #45158b 0%, #5b21b6 46%, #7c3aed 100%);">
          <div class="pointer-events-none absolute -right-8 -top-12 h-40 w-40 rounded-full border-[22px] border-white/10"></div>
          <div class="pointer-events-none absolute -bottom-16 right-16 h-28 w-28 rounded-full bg-white/5"></div>
          <div class="relative">
            <div class="flex items-center justify-between gap-3">
              <span class="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.1em] text-white/70">
                ${POS.icon('trending-up', 'h-4 w-4')}
                Total sales
              </span>
              <span class="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[10.5px] font-extrabold text-white/90">
                ${POS.icon('receipt-text', 'h-3.5 w-3.5')}
                ${summary.totalBills} ${summary.totalBills === 1 ? 'bill' : 'bills'}
              </span>
            </div>
            <p class="amount mt-2.5 text-[38px] leading-none">${POS.utils.formatINR(summary.totalSales)}</p>
            <p class="mt-2.5 text-[11.5px] font-semibold text-white/60">Cash and UPI collected on this day</p>
          </div>
        </section>

        <div class="grid grid-cols-2 gap-2.5">
          ${summaryCard({
            label: 'Cash sales',
            value: POS.utils.formatINR(summary.cashSales),
            iconName: 'banknote',
            tone: 'cash',
            caption: 'Cash collected',
          })}
          ${summaryCard({
            label: 'UPI sales',
            value: POS.utils.formatINR(summary.upiSales),
            iconName: 'qr-code',
            tone: 'upi',
            caption: 'Digital payments',
          })}
        </div>

        <div class="grid grid-cols-2 gap-2.5">
          ${summaryCard({
            label: 'Total bills',
            value: summary.totalBills,
            iconName: 'receipt-text',
            tone: 'plain',
            caption: 'Bills completed',
            suffix: 'bills',
          })}
          ${summaryCard({
            label: 'Total expenses',
            value: POS.utils.formatINR(summary.totalExpenses),
            iconName: 'shopping-basket',
            tone: 'expense',
            caption: 'Paid from cash',
          })}
        </div>

        ${itemsCard}

        <section class="rounded-[1.25rem] border p-4 shadow-card ${
          netPositive ? 'border-success-100 bg-success-50' : 'border-danger-100 bg-danger-50'
        }">
          <div class="flex items-center gap-3">
            <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
              netPositive ? 'bg-white text-success-600' : 'bg-white text-danger-600'
            }">
              ${POS.icon(netPositive ? 'trending-up' : 'trending-down', 'h-[22px] w-[22px]')}
            </span>
            <div class="min-w-0 flex-1">
              <p class="text-[11.5px] font-extrabold ${netPositive ? 'text-success-700' : 'text-danger-700'}">Net amount after expenses</p>
              <p class="amount mt-1 text-[28px] leading-none ${netPositive ? 'text-success-700' : 'text-danger-700'}">${POS.utils.formatINR(summary.netSales)}</p>
              <p class="mt-1.5 text-[10.5px] font-semibold ${netPositive ? 'text-success-700/70' : 'text-danger-700/70'}">
                ${POS.utils.formatINR(summary.totalSales)} sales − ${POS.utils.formatINR(summary.totalExpenses)} expenses
              </p>
            </div>
          </div>
        </section>

        <p class="pb-1 pt-1 text-center text-[10.5px] font-semibold text-ink-400">Tap Today, Bills or Cash below to move around.</p>
      </div>
    `;

    POS.refreshIcons(view);
  }

  /* ------------------------------------------------------------------ */
  /* Bills history                                                       */
  /* ------------------------------------------------------------------ */

  async function getBillsData(date) {
    const [bills, cashDay] = await Promise.all([
      POS.database.getBillsByDate(date),
      POS.database.getLatestCashDayForDate(date),
    ]);
    const items = await POS.database.getItemsForBills(bills.map((bill) => bill.id));
    const itemsByBill = new Map();
    for (const item of items) {
      if (!itemsByBill.has(item.billId)) itemsByBill.set(item.billId, []);
      itemsByBill.get(item.billId).push(item);
    }
    return { bills, itemsByBill, cashDay };
  }

  function filterBills(data) {
    const query = (POS.state.billsSearch || '').trim().toLowerCase();
    if (!query) return data.bills;
    return data.bills.filter((bill) => {
      const items = data.itemsByBill.get(bill.id) || [];
      const haystack = [
        String(bill.billNo),
        POS.utils.formatBillNo(bill.billNo),
        bill.paymentMethod,
        String(bill.total),
        POS.utils.formatINR(bill.total),
        ...items.map((item) => `${item.productName} ${item.quantity}`),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }

  function billsTotal(bills) {
    return POS.utils.sum(bills.map((bill) => bill.total));
  }

  function billCardTemplate(bill, items) {
    const productLine = items
      .map((item) => `${item.productName} ×${item.quantity}`)
      .join(' · ');

    return `
      <button
        type="button"
        class="card w-full px-4 py-3.5 text-left active:bg-brand-50/40"
        data-action="open-bill"
        data-bill-id="${bill.id}"
        aria-label="Open bill ${POS.utils.formatBillNo(bill.billNo)}, ${POS.utils.formatINR(bill.total)}, ${bill.paymentMethod === 'cash' ? 'Cash' : 'UPI'}"
      >
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="text-[14px] font-extrabold tracking-[-0.01em] text-ink-900">${POS.utils.formatBillNo(bill.billNo)}</span>
              ${POS.ui.paymentBadge(bill.paymentMethod)}
            </div>
            <p class="mt-1 flex items-center gap-1 text-[11px] font-semibold text-ink-400">
              ${POS.icon('clock-3', 'h-3 w-3')}
              ${POS.utils.escapeHTML(POS.utils.formatTime(bill.createdAt))}
              <span class="text-ink-300">·</span>
              ${bill.itemCount} ${bill.itemCount === 1 ? 'item' : 'items'}
            </p>
          </div>
          <div class="flex shrink-0 items-center gap-1 pt-0.5">
            <span class="amount text-[17px] text-ink-900">${POS.utils.formatINR(bill.total)}</span>
            ${POS.icon('chevron-right', 'h-4 w-4 text-ink-300')}
          </div>
        </div>
        <p class="mt-2 line-clamp-2 text-[12px] font-semibold leading-relaxed text-ink-500">${POS.utils.escapeHTML(productLine)}</p>
      </button>
    `;
  }

  function billsResultsTemplate(data, filtered) {
    if (!data.bills.length) {
      return POS.ui.emptyState({
        iconName: 'receipt-text',
        title: 'No bills on this date',
        message: 'Completed bills will appear here as soon as you finish a sale.',
        action: `<button type="button" class="btn-primary mt-4 max-w-[220px]" data-action="go-billing">${POS.icon('shopping-bag', 'h-4 w-4')} Start billing</button>`,
      });
    }

    if (!filtered.length) {
      return POS.ui.emptyState({
        iconName: 'search-x',
        title: 'No matching bills',
        message: 'Try a bill number, product name or amount.',
        action: `<button type="button" class="btn-secondary mt-4 max-w-[220px]" data-action="clear-bill-search">${POS.icon('x', 'h-4 w-4')} Clear search</button>`,
      });
    }

    return `<div class="space-y-2.5">${filtered
      .map((bill) => billCardTemplate(bill, data.itemsByBill.get(bill.id) || []))
      .join('')}</div>`;
  }

  function billsHeaderTemplate(date) {
    const isToday = date === POS.utils.todayISO();
    return `
      <header class="brand-header brand-header--rounded !pb-8">
        <div class="relative z-10 flex items-start justify-between gap-3">
          <div class="min-w-0">
            <p class="text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-white/60">Billing history</p>
            <h1 class="mt-1 text-[22px] font-extrabold leading-tight tracking-[-0.03em]">${isToday ? 'Bills (Today)' : 'Bills'}</h1>
            <p class="mt-1.5 text-[12px] font-semibold text-white/70" id="bills-header-meta">${POS.utils.escapeHTML(
              POS.utils.formatDate(date),
            )}</p>
          </div>
          <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-white">
            ${POS.icon('receipt-text', 'h-6 w-6')}
          </span>
        </div>
      </header>
    `;
  }

  function billsFiltersTemplate() {
    return `
      <div class="card p-2">
        <div class="flex items-center gap-1.5">
          <button type="button" class="date-arrow !border-0 !bg-brand-50" data-action="date-shift" data-context="bills" data-delta="-1" aria-label="Previous day">
            ${POS.icon('chevron-left', 'h-5 w-5')}
          </button>
          <label class="date-chip relative h-10 cursor-pointer">
            <span class="text-brand-600">${POS.icon('calendar-days', 'h-[18px] w-[18px]')}</span>
            <span class="truncate text-[13px] font-extrabold text-ink-800">${POS.utils.escapeHTML(
              POS.utils.formatDateWithToday(POS.state.billsDate),
            )}</span>
            <input
              type="date"
              value="${POS.state.billsDate}"
              max="${POS.utils.todayISO()}"
              class="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              data-change="bills-date"
              aria-label="Filter bills by date"
            />
          </label>
          <button
            type="button"
            class="date-arrow !border-0 !bg-brand-50 disabled:opacity-35"
            data-action="date-shift"
            data-context="bills"
            data-delta="1"
            aria-label="Next day"
            ${POS.state.billsDate >= POS.utils.todayISO() ? 'disabled' : ''}
          >
            ${POS.icon('chevron-right', 'h-5 w-5')}
          </button>
        </div>

        <div class="relative mt-1 px-1">
          <span class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-400">${POS.icon('search', 'h-[18px] w-[18px]')}</span>
          <input
            type="search"
            inputmode="search"
            class="h-11 w-full rounded-xl bg-canvas pl-10 pr-10 text-[13px] font-semibold text-ink-800 placeholder:font-medium placeholder:text-ink-400 focus:outline-none"
            placeholder="Search bill no, item or amount"
            aria-label="Search bills"
            value="${POS.utils.escapeHTML(POS.state.billsSearch)}"
            data-input="bills-search"
          />
          <button
            type="button"
            id="bills-search-clear"
            class="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-ink-400 active:bg-brand-100 ${POS.state.billsSearch ? '' : 'hidden'}"
            data-action="clear-bill-search"
            aria-label="Clear search"
          >
            ${POS.icon('x', 'h-4 w-4')}
          </button>
        </div>

        <div class="flex items-center justify-between gap-2 px-2 pb-1.5 pt-2">
          <span id="bills-summary-count" class="text-[11px] font-bold text-ink-400"></span>
          <span id="bills-summary-total" class="text-[11.5px] font-extrabold text-brand-700"></span>
        </div>
      </div>
    `;
  }

  function updateBillsSummary(data, filtered) {
    const countLabel = document.getElementById('bills-summary-count');
    const totalLabel = document.getElementById('bills-summary-total');
    const headerMeta = document.getElementById('bills-header-meta');
    const clearButton = document.getElementById('bills-search-clear');

    if (countLabel) {
      countLabel.textContent = POS.state.billsSearch
        ? `${filtered.length} of ${data.bills.length} bills`
        : `${filtered.length} ${filtered.length === 1 ? 'bill' : 'bills'}`;
    }
    if (totalLabel) totalLabel.textContent = `Total ${POS.utils.formatINR(billsTotal(filtered))}`;
    if (headerMeta) {
      headerMeta.textContent = POS.state.billsSearch
        ? `${filtered.length} of ${data.bills.length} bills on ${POS.utils.formatDate(data.bills[0] ? POS.state.billsDate : POS.state.billsDate, 'short')}`
        : `${POS.utils.formatDate(POS.state.billsDate)}`;
    }
    if (clearButton) clearButton.classList.toggle('hidden', !POS.state.billsSearch);
  }

  async function renderBills() {
    if (!POS.state.billsDate) POS.state.billsDate = POS.utils.todayISO();
    const date = POS.state.billsDate;
    const data = await getBillsData(date);
    const filtered = filterBills(data);
    const view = document.getElementById('view-bills');

    view.innerHTML = `
      ${billsHeaderTemplate(date)}
      <div class="relative z-10 -mt-5 space-y-3 px-4">
        ${billsFiltersTemplate()}
        <div id="bills-results">${billsResultsTemplate(data, filtered)}</div>
      </div>
    `;

    updateBillsSummary(data, filtered);
    POS.refreshIcons(view);
  }

  async function refreshBillsResults() {
    const data = await getBillsData(POS.state.billsDate);
    const filtered = filterBills(data);
    const results = document.getElementById('bills-results');
    if (results) results.innerHTML = billsResultsTemplate(data, filtered);
    updateBillsSummary(data, filtered);
    POS.refreshIcons(document.getElementById('view-bills'));
  }

  async function openBill(billId) {
    const detail = await POS.database.getBillDetail(billId);
    if (!detail) {
      POS.toast('That bill could not be found.', 'error');
      return;
    }

    const { bill, items } = detail;
    const itemCount = items.reduce((count, item) => count + item.quantity, 0);

    POS.openSheet(`
      ${POS.ui.sheetHeader({
        title: 'Bill details',
        subtitle: `${POS.utils.formatBillNo(bill.billNo)} · ${POS.utils.formatDate(bill.date, 'short')} at ${POS.utils.formatTime(bill.createdAt)}`,
        iconName: 'receipt-text',
      })}

      <div class="rounded-2xl border border-brand-100 bg-brand-50/70 p-4">
        <div class="flex items-center justify-between gap-3">
          <div>
            <p class="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-brand-500">Total paid</p>
            <p class="amount mt-1 text-[34px] leading-none text-brand-800">${POS.utils.formatINR(bill.total)}</p>
          </div>
          ${POS.ui.paymentBadge(bill.paymentMethod)}
        </div>
        <div class="mt-3 flex items-center justify-between border-t border-brand-100 pt-2.5 text-[11.5px] font-bold text-ink-500">
          <span>${POS.utils.formatBillNo(bill.billNo)}</span>
          <span>${itemCount} ${itemCount === 1 ? 'item' : 'items'}</span>
        </div>
      </div>

      <div class="mt-3 divide-y divide-brand-50">
        ${items
          .map(
            (item) => `
          <div class="flex items-start justify-between gap-3 py-3.5">
            <div class="min-w-0">
              <p class="text-[14px] font-extrabold text-ink-900">${POS.utils.escapeHTML(item.productName)}</p>
              <p class="mt-0.5 text-[11.5px] font-semibold text-ink-400">${item.quantity} × ${POS.utils.formatINR(item.price)}</p>
            </div>
            <p class="amount shrink-0 text-[15px] text-ink-900">${POS.utils.formatINR(item.subtotal)}</p>
          </div>
        `,
          )
          .join('')}
      </div>

      <div class="divider-dashed mt-1"></div>

      <div class="flex items-center justify-between py-3">
        <span class="text-[14px] font-extrabold text-ink-900">Total amount</span>
        <span class="amount text-[24px] text-brand-800">${POS.utils.formatINR(bill.total)}</span>
      </div>

      <div class="flex items-center gap-2 rounded-xl bg-success-50 px-3 py-2.5 text-[11px] font-bold text-success-700">
        ${POS.icon('check-circle-2', 'h-4 w-4 shrink-0')}
        Payment received by ${bill.paymentMethod === 'cash' ? 'cash' : 'UPI'}
      </div>

      <button type="button" class="btn-primary mt-5" data-action="close-sheet">Done</button>
      <p class="mt-3 text-center text-[10.5px] font-semibold text-ink-400">Completed bills cannot be edited.</p>
    `);
  }

  /* ------------------------------------------------------------------ */
  /* Actions and inputs                                                  */
  /* ------------------------------------------------------------------ */

  POS.registerAction('date-shift', async (element) => {
    const context = element.dataset.context;
    const delta = Number(element.dataset.delta) || 0;
    if (context === 'today') {
      const next = POS.utils.shiftDate(POS.state.dashboardDate, delta);
      if (next > POS.utils.todayISO()) return;
      POS.state.dashboardDate = next;
      await renderToday();
    } else if (context === 'bills') {
      const next = POS.utils.shiftDate(POS.state.billsDate, delta);
      if (next > POS.utils.todayISO()) return;
      POS.state.billsDate = next;
      await renderBills();
    }
  });

  POS.registerChange('dashboard-date', async (input) => {
    POS.state.dashboardDate = input.value || POS.utils.todayISO();
    if (POS.state.dashboardDate > POS.utils.todayISO()) POS.state.dashboardDate = POS.utils.todayISO();
    await renderToday();
  });

  POS.registerChange('bills-date', async (input) => {
    POS.state.billsDate = input.value || POS.utils.todayISO();
    if (POS.state.billsDate > POS.utils.todayISO()) POS.state.billsDate = POS.utils.todayISO();
    await renderBills();
  });

  const handleSearch = POS.utils.debounce(async (input) => {
    POS.state.billsSearch = input.value;
    await refreshBillsResults();
  }, 120);

  POS.registerInput('bills-search', (input) => {
    handleSearch(input);
  });

  POS.registerAction('clear-bill-search', async () => {
    POS.state.billsSearch = '';
    const input = document.querySelector('[data-input="bills-search"]');
    if (input) input.value = '';
    await refreshBillsResults();
  });

  POS.registerAction('go-billing', async () => {
    await POS.showTab('billing');
  });

  POS.registerAction('open-bill', async (element) => {
    await openBill(element.dataset.billId);
  });

  POS.reports = {
    renderToday,
    renderBills,
    refreshBillsResults,
    openBill,
  };
})();
