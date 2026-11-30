/* Pani Puri Shop POS — billing screen */
(function () {
  'use strict';

  const POS = (window.POS = window.POS || {});
  let savingBill = false;

  function cartSummary() {
    const products = POS.products.all();
    const lines = [];
    let itemCount = 0;
    let total = 0;

    for (const product of products) {
      const quantity = POS.state.cart[product.id] || 0;
      if (quantity > 0) {
        lines.push({
          productId: product.id,
          productName: product.name,
          price: product.price,
          quantity,
          subtotal: product.price * quantity,
        });
        itemCount += quantity;
        total += product.price * quantity;
      }
    }

    return { lines, itemCount, total };
  }

  function headerTemplate(day) {
    const isOpen = day && day.status === 'open';
    const date = POS.utils.todayISO();

    return `
      <header class="brand-header brand-header--rounded">
        <div class="relative z-10 flex items-center gap-3">
          <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/12 text-white shadow-sm backdrop-blur-sm">
            ${POS.icon('shopping-basket', 'h-6 w-6')}
          </span>
          <div class="min-w-0 flex-1">
            <h1 class="truncate text-[21px] font-extrabold leading-tight tracking-[-0.025em]">Pani Puri Shop</h1>
            <div class="mt-1 flex items-center gap-1.5 text-[12px] font-semibold text-white/75">
              <span class="h-1.5 w-1.5 rounded-full ${isOpen ? 'bg-green-300' : 'bg-amber-300'}"></span>
              <span>${POS.utils.escapeHTML(POS.utils.formatDate(date, 'short'))}</span>
              <span class="text-white/40">·</span>
              <span>${isOpen ? 'Shop open' : 'Day closed'}</span>
            </div>
          </div>
          <button
            type="button"
            class="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white active:bg-white/20"
            data-action="open-settings"
            aria-label="Open shop settings"
          >
            ${POS.icon('settings', 'h-[21px] w-[21px]')}
          </button>
        </div>
      </header>
    `;
  }

  function productCardTemplate(product) {
    const quantity = POS.state.cart[product.id] || 0;
    const selected = quantity > 0;

    return `
      <article class="product-card card overflow-hidden ${selected ? 'is-selected' : ''}" data-product-card="${product.id}" aria-label="${POS.utils.escapeHTML(product.name)}">
        <div class="grid min-h-[140px] grid-cols-[40%_1fr]">
          <div class="relative overflow-hidden bg-brand-100">
            ${POS.products.imageTag(
              product,
              'absolute inset-0 h-full w-full object-cover',
              product.name,
            )}
            <div class="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#2a1440]/25 to-transparent"></div>
          </div>
          <div class="flex min-w-0 flex-col justify-between p-3.5 pl-4">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <h2 class="text-[19px] font-extrabold leading-tight tracking-[-0.02em] text-ink-900">${POS.utils.escapeHTML(product.name)}</h2>
                <p class="mt-1.5 text-[17px] font-extrabold leading-none text-brand-700">${POS.utils.formatINR(product.price)}</p>
              </div>
            </div>
            <div class="mt-2.5 flex items-center justify-between gap-1.5">
              <button
                type="button"
                class="qty-btn qty-btn--minus"
                data-action="qty-minus"
                data-product-id="${product.id}"
                aria-label="Remove one ${POS.utils.escapeHTML(product.name)}"
                ${quantity <= 0 ? 'disabled' : ''}
              >
                ${POS.icon('minus', 'h-6 w-6')}
              </button>
              <span
                class="min-w-[38px] text-center text-[26px] font-extrabold tabular-nums leading-none ${selected ? 'text-brand-800' : 'text-ink-300'}"
                data-qty-for="${product.id}"
                aria-live="polite"
                aria-label="Quantity of ${POS.utils.escapeHTML(product.name)}"
              >${quantity}</span>
              <button
                type="button"
                class="qty-btn qty-btn--plus"
                data-action="qty-plus"
                data-product-id="${product.id}"
                aria-label="Add one ${POS.utils.escapeHTML(product.name)}"
              >
                ${POS.icon('plus', 'h-6 w-6')}
              </button>
            </div>
          </div>
        </div>
      </article>
    `;
  }

  async function render() {
    const products = await POS.products.load();
    let day = await POS.database.getLatestCashDayForDate(POS.utils.todayISO());
    if (!day) day = await POS.database.ensureTodayCashDay();
    POS.state.cashDay = day;

    const view = document.getElementById('view-billing');
    const productCards = products.map(productCardTemplate).join('');

    view.innerHTML = `
      ${headerTemplate(day)}
      <div class="px-4 pb-2 pt-5">
        ${
          products.length
            ? `<div class="mb-3 flex items-end justify-between px-0.5">
                <div>
                  <p class="text-[11px] font-extrabold uppercase tracking-[0.16em] text-brand-500">Fresh from the counter</p>
                  <h2 class="mt-1 text-[18px] font-extrabold tracking-[-0.02em] text-ink-900">Choose your items</h2>
                </div>
                <span class="whitespace-nowrap rounded-full border border-brand-100 bg-white px-2.5 py-1 text-[11px] font-bold text-ink-500">${products.length} ${
                  products.length === 1 ? 'item' : 'items'
                }</span>
              </div>
              <div class="space-y-3" id="product-list">
                ${productCards}
              </div>
              <p class="mt-4 text-center text-[11px] font-semibold text-ink-400">Tap + or − to change the quantity. No extra steps.</p>`
            : POS.ui.emptyState({
                iconName: 'utensils',
                title: 'Add your menu',
                message: 'Add your first product to start taking bills on this phone.',
                action: `<button type="button" class="btn-primary mt-4 max-w-[240px]" data-action="manage-products">${POS.icon(
                  'plus',
                  'h-4 w-4',
                )} Add product</button>`,
              })
        }
      </div>
    `;

    renderCartBar();
    POS.refreshIcons();
  }

  function renderCartBar() {
    const bar = document.getElementById('bill-bar');
    if (!bar) return;

    const { itemCount, total } = cartSummary();
    const payment = POS.state.payment;
    const day = POS.state.cashDay;
    const closed = day && day.status !== 'open';
    const canComplete = itemCount > 0 && !savingBill && !closed;

    const cashSelected = payment === 'cash';
    const upiSelected = payment === 'upi';

    bar.innerHTML = `
      <div class="mx-3 rounded-t-[1.5rem] border border-b-0 border-brand-100/90 bg-white px-4 pb-3.5 pt-3.5 shadow-float">
        ${
          closed
            ? `<div class="mb-2.5 flex items-center gap-2 rounded-xl bg-danger-50 px-3 py-2 text-[11.5px] font-bold leading-snug text-danger-700">
                ${POS.icon('lock-keyhole', 'h-3.5 w-3.5 shrink-0')}
                <span class="flex-1">Day closed. Start a new day to bill.</span>
                <button type="button" class="rounded-lg bg-white px-2 py-1 text-[10.5px] font-extrabold text-danger-700 underline decoration-danger-200 underline-offset-2" data-action="open-cash">Open Cash</button>
              </div>`
            : ''
        }

        <div class="flex items-center justify-between gap-3" aria-live="polite">
          <div class="flex items-center gap-2 text-[13px] font-bold text-ink-500">
            <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              ${POS.icon('shopping-bag', 'h-4 w-4')}
            </span>
            <span id="cart-count">${itemCount} ${itemCount === 1 ? 'item' : 'items'}</span>
          </div>
          <div class="text-right">
            <span class="mr-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-ink-400">Total</span>
            <span id="cart-total" class="amount text-[24px] leading-none text-brand-800">${POS.utils.formatINR(total)}</span>
          </div>
        </div>

        <div class="mt-3 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            class="payment-btn payment-btn--cash ${cashSelected ? 'is-selected' : ''}"
            data-action="select-payment"
            data-method="cash"
            aria-pressed="${cashSelected}"
          >
            ${POS.icon('banknote', 'h-5 w-5')}
            Cash
            ${cashSelected ? POS.icon('check', 'h-4 w-4') : ''}
          </button>
          <button
            type="button"
            class="payment-btn payment-btn--upi ${upiSelected ? 'is-selected' : ''}"
            data-action="select-payment"
            data-method="upi"
            aria-pressed="${upiSelected}"
          >
            ${POS.icon('qr-code', 'h-5 w-5')}
            UPI
            ${upiSelected ? POS.icon('check', 'h-4 w-4') : ''}
          </button>
        </div>

        <button
          type="button"
          class="btn-primary mt-2.5 !h-[54px] !rounded-2xl text-[16px]"
          data-action="complete-bill"
          ${canComplete ? '' : 'disabled'}
        >
          ${POS.icon(savingBill ? 'loader-circle' : 'check', 'h-5 w-5')}
          ${savingBill ? 'Saving bill…' : 'Complete Bill'}
        </button>
      </div>
    `;
    POS.refreshIcons(bar);
  }

  function changeQuantity(productId, delta) {
    const product = POS.products.byId(productId);
    if (!product) return;

    const current = Number(POS.state.cart[product.id] || 0);
    const next = Math.max(0, Math.min(99, current + delta));
    if (next === current) return;

    if (next > 0) POS.state.cart[product.id] = next;
    else delete POS.state.cart[product.id];

    const card = document.querySelector(`[data-product-card="${product.id}"]`);
    if (card) {
      const quantityElement = card.querySelector(`[data-qty-for="${product.id}"]`);
      const minusButton = card.querySelector('[data-action="qty-minus"]');
      if (quantityElement) {
        quantityElement.textContent = String(next);
        quantityElement.classList.toggle('text-brand-800', next > 0);
        quantityElement.classList.toggle('text-ink-300', next === 0);
      }
      if (minusButton) minusButton.disabled = next <= 0;
      card.classList.toggle('is-selected', next > 0);
    }

    renderCartBar();
  }

  function selectPayment(method) {
    if (!['cash', 'upi'].includes(method)) return;
    POS.state.payment = method;
    renderCartBar();
  }

  async function completeBill() {
    if (savingBill) return;
    const { lines, itemCount } = cartSummary();
    if (!lines.length) {
      POS.toast('Add at least one item to complete the bill.', 'info');
      return;
    }

    const day = await POS.database.getLatestCashDayForDate(POS.utils.todayISO());
    POS.state.cashDay = day;
    if (!day || day.status !== 'open') {
      renderCartBar();
      POS.toast('The shop is closed. Start a new day from the Cash screen.', 'error');
      return;
    }

    savingBill = true;
    renderCartBar();
    try {
      const bill = await POS.database.createBill({
        items: lines,
        paymentMethod: POS.state.payment,
      });

      // Clear the counter immediately, keeping the chosen payment method for the next bill.
      POS.state.cart = {};
      document.querySelectorAll('[data-product-card]').forEach((card) => {
        const productId = Number(card.dataset.productCard);
        const quantityElement = card.querySelector(`[data-qty-for="${productId}"]`);
        const minusButton = card.querySelector('[data-action="qty-minus"]');
        if (quantityElement) {
          quantityElement.textContent = '0';
          quantityElement.classList.remove('text-brand-800');
          quantityElement.classList.add('text-ink-300');
        }
        if (minusButton) minusButton.disabled = true;
        card.classList.remove('is-selected');
      });

      POS.toast(
        `Bill ${POS.utils.formatBillNo(bill.billNo)} saved · ${POS.utils.formatINR(bill.total)} ${
          bill.paymentMethod === 'cash' ? 'Cash' : 'UPI'
        } · ${itemCount} ${itemCount === 1 ? 'item' : 'items'}`,
        'success',
      );
    } catch (error) {
      console.error(error);
      POS.toast(
        error.message === 'DAY_CLOSED'
          ? 'The shop is closed. Start a new day from the Cash screen.'
          : 'Could not save the bill. Please try again.',
        'error',
      );
    } finally {
      savingBill = false;
      renderCartBar();
    }
  }

  POS.registerAction('qty-plus', (element) => {
    changeQuantity(element.dataset.productId, 1);
  });

  POS.registerAction('qty-minus', (element) => {
    changeQuantity(element.dataset.productId, -1);
  });

  POS.registerAction('select-payment', (element) => {
    selectPayment(element.dataset.method);
  });

  POS.registerAction('complete-bill', completeBill);

  POS.registerAction('open-cash', async () => {
    await POS.showTab('cash');
  });

  POS.billing = {
    render,
    renderCartBar,
    cartSummary,
  };
})();
