/* Pani Puri Shop POS — database layer (Dexie / IndexedDB) */
(function () {
  'use strict';

  const POS = (window.POS = window.POS || {});

  const db = new Dexie('panipuri_shop_pos_v1');

  db.version(1).stores({
    products: '++id, &slug, name, price, sortOrder, active',
    bills: '++id, billNo, date, createdAt, paymentMethod, total, cashDayId',
    billItems: '++id, billId, productId, productName, quantity, price, subtotal',
    expenses: '++id, date, category, amount, createdAt, cashDayId',
    cashDays: '++id, date, status, openedAt, closedAt',
    cashTransactions: '++id, cashDayId, date, type, amount, createdAt, billId, expenseId',
  });

  POS.db = db;

  const PRODUCT_SEED = [
    {
      slug: 'pani-puri',
      name: 'Pani Puri',
      price: 30,
      imagePath: 'assets/images/pani-puri.jpg',
      sortOrder: 1,
      active: 1,
    },
    {
      slug: 'rasapuri',
      name: 'Rasapuri',
      price: 40,
      imagePath: 'assets/images/rasapuri.jpg',
      sortOrder: 2,
      active: 1,
    },
    {
      slug: 'kaalan',
      name: 'Kaalan',
      price: 50,
      imagePath: 'assets/images/kaalan.jpg',
      sortOrder: 3,
      active: 1,
    },
  ];

  const DEMO_EXPENSES = [
    { amount: 300, category: 'Ingredients', note: 'Vegetables, puri & fillings', position: 0.16 },
    { amount: 120, category: 'Transport', note: 'Auto fare to the market', position: 0.5 },
    { amount: 80, category: 'Shop supplies', note: 'Water cans & ice', position: 0.84 },
  ];

  function sum(values) {
    return values.reduce((total, value) => total + Number(value || 0), 0);
  }

  function hashLikeRandom(seed) {
    let state = seed >>> 0;
    return function random() {
      state += 0x6d2b79f5;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffled(list, random) {
    const output = list.slice();
    for (let i = output.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      const temp = output[i];
      output[i] = output[j];
      output[j] = temp;
    }
    return output;
  }

  function makeDemoItems(total, productsBySlug, random) {
    const pani = productsBySlug.get('pani-puri');
    const rasa = productsBySlug.get('rasapuri');
    const kaalan = productsBySlug.get('kaalan');

    const line = (product, quantity) => ({
      productId: product.id,
      productName: product.name,
      price: product.price,
      quantity,
      subtotal: product.price * quantity,
    });

    switch (total) {
      case 30:
        return [line(pani, 1)];
      case 40:
        return [line(rasa, 1)];
      case 50:
        return [line(kaalan, 1)];
      case 60:
        return [line(pani, 2)];
      case 70:
        return [line(pani, 1), line(rasa, 1)];
      case 80:
        return random() < 0.5
          ? [line(pani, 1), line(kaalan, 1)]
          : [line(rasa, 2)];
      default:
        return [line(pani, 1)];
    }
  }

  async function seedProducts() {
    const existing = await db.products.count();
    if (existing > 0) return;
    await db.products.bulkAdd(PRODUCT_SEED);
  }

  async function seedDemoDay() {
    const billCount = await db.bills.count();
    const dayCount = await db.cashDays.count();
    if (billCount > 0 || dayCount > 0) return;

    const utils = POS.utils;
    const today = utils.todayISO();
    const random = hashLikeRandom(25012025);

    const products = await db.products.toArray();
    const productsBySlug = new Map(products.map((product) => [product.slug, product]));

    const cashTotals = shuffled(
      [
        ...Array(19).fill(50),
        ...Array(5).fill(60),
        ...Array(3).fill(80),
        ...Array(2).fill(70),
        ...Array(3).fill(40),
        ...Array(1).fill(30),
      ],
      random,
    );

    const upiTotals = shuffled(
      [
        ...Array(19).fill(40),
        ...Array(12).fill(50),
        ...Array(5).fill(60),
        ...Array(6).fill(70),
        ...Array(10).fill(30),
        ...Array(2).fill(80),
      ],
      random,
    );

    const paymentSequence = shuffled(
      [...Array(cashTotals.length).fill('cash'), ...Array(upiTotals.length).fill('upi')],
      random,
    );

    // Anchor the demo day so every bill and expense is safely in the past,
    // even when the app is opened in the morning. New bills therefore always
    // appear at the top of the history.
    const now = new Date();
    const cutoff = new Date(now.getTime() - 2 * 60000);
    const dayStart = utils.parseLocalDate(today);
    const naturalOpening = new Date(dayStart.getTime());
    naturalOpening.setHours(8, 0, 0, 0);

    let openedDate = new Date(naturalOpening.getTime());
    let firstBillDate = new Date(openedDate.getTime() + 15 * 60000);
    if (firstBillDate.getTime() >= cutoff.getTime() - 5 * 60000) {
      openedDate = new Date(Math.max(dayStart.getTime(), cutoff.getTime() - 45 * 60000));
      firstBillDate = new Date(openedDate.getTime() + 5 * 60000);
    }

    const timeOffsets = [0];
    for (let index = 1; index < paymentSequence.length; index += 1) {
      const gap = 3 + Math.floor(random() * 9);
      timeOffsets.push(timeOffsets[index - 1] + gap);
    }

    const naturalSpan = timeOffsets[timeOffsets.length - 1] * 60000;
    const availableSpan = Math.max(60000, cutoff.getTime() - firstBillDate.getTime());
    const timeScale = naturalSpan > availableSpan ? availableSpan / naturalSpan : 1;
    const billTimes = timeOffsets.map(
      (minutes) => new Date(firstBillDate.getTime() + minutes * 60000 * timeScale),
    );

    const openedAt = openedDate.toISOString();
    const dayId = await db.cashDays.add({
      date: today,
      status: 'open',
      openingCash: 1000,
      openedAt,
      closedAt: null,
      expectedClosing: null,
      actualClosing: null,
      difference: null,
      isDemo: 1,
    });

    await db.transaction(
      'rw',
      [db.bills, db.billItems, db.expenses, db.cashTransactions],
      async () => {
        const cashQueue = cashTotals.slice();
        const upiQueue = upiTotals.slice();
        let cashCounter = 0;
        let upiCounter = 0;

        for (let index = 0; index < paymentSequence.length; index += 1) {
          const method = paymentSequence[index];
          const total = method === 'cash' ? cashQueue.pop() : upiQueue.pop();
          const items = makeDemoItems(total, productsBySlug, random);

          if (method === 'cash') cashCounter += total;
          else upiCounter += total;

          const createdAt = billTimes[index].toISOString();
          const itemCount = items.reduce((count, item) => count + item.quantity, 0);

          const billId = await db.bills.add({
            billNo: index + 1,
            date: today,
            createdAt,
            total,
            paymentMethod: method,
            itemCount,
            cashDayId: dayId,
          });

          await db.billItems.bulkAdd(items.map((item) => ({ ...item, billId })));

          if (method === 'cash') {
            await db.cashTransactions.add({
              cashDayId: dayId,
              date: today,
              type: 'sale',
              amount: total,
              billId,
              createdAt,
              note: 'Cash bill #' + String(index + 1).padStart(4, '0'),
            });
          }
        }

        const demoStart = openedDate.getTime();
        const demoEnd = billTimes[billTimes.length - 1].getTime();

        for (const expense of DEMO_EXPENSES) {
          const createdAt = new Date(
            demoStart + (demoEnd - demoStart) * expense.position,
          ).toISOString();
          const expenseId = await db.expenses.add({
            date: today,
            category: expense.category,
            amount: expense.amount,
            note: expense.note,
            createdAt,
            cashDayId: dayId,
          });
          await db.cashTransactions.add({
            cashDayId: dayId,
            date: today,
            type: 'expense',
            amount: expense.amount,
            expenseId,
            createdAt,
            note: expense.note,
          });
        }

        if (cashCounter !== 1780 || upiCounter !== 2540) {
          console.warn('Demo totals did not match expected values', { cashCounter, upiCounter });
        }
      },
    );
  }

  async function init() {
    await db.open();
    await seedProducts();
    await seedDemoDay();
  }

  async function getProducts() {
    const all = await db.products.toArray();
    return all
      .filter((product) => product.active)
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  }

  async function getProductById(id) {
    return db.products.get(Number(id));
  }

  async function getCashDaysByDate(date) {
    const days = await db.cashDays.where('date').equals(date).toArray();
    return days.sort((a, b) => b.id - a.id);
  }

  async function getLatestCashDayForDate(date) {
    const days = await getCashDaysByDate(date);
    return days[0] || null;
  }

  async function createCashDay(date, openingCash = 0) {
    const id = await db.cashDays.add({
      date,
      status: 'open',
      openingCash: Math.max(0, Math.round(Number(openingCash) || 0)),
      openedAt: new Date().toISOString(),
      closedAt: null,
      expectedClosing: null,
      actualClosing: null,
      difference: null,
    });
    return db.cashDays.get(id);
  }

  async function ensureTodayCashDay() {
    const today = POS.utils.todayISO();
    const existing = await getLatestCashDayForDate(today);
    if (existing) return existing;
    return createCashDay(today, 0);
  }

  async function getCashDay(dayId) {
    return db.cashDays.get(Number(dayId));
  }

  async function updateOpeningCash(dayId, amount) {
    await db.cashDays.update(Number(dayId), {
      openingCash: Math.max(0, Math.round(Number(amount) || 0)),
    });
    return getCashDay(dayId);
  }

  async function getBillsByDate(date) {
    const bills = await db.bills.where('date').equals(date).toArray();
    return bills.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  async function getItemsForBills(billIds) {
    if (!billIds.length) return [];
    return db.billItems.where('billId').anyOf(billIds).toArray();
  }

  async function getBillDetail(billId) {
    const bill = await db.bills.get(Number(billId));
    if (!bill) return null;
    const items = await db.billItems.where('billId').equals(bill.id).toArray();
    return { bill, items };
  }

  async function getDaySummary(date) {
    const [bills, expenses, products, cashDay] = await Promise.all([
      getBillsByDate(date),
      db.expenses.where('date').equals(date).toArray(),
      getProducts(),
      getLatestCashDayForDate(date),
    ]);

    const items = await getItemsForBills(bills.map((bill) => bill.id));
    const totalSales = sum(bills.map((bill) => bill.total));
    const cashSales = sum(
      bills.filter((bill) => bill.paymentMethod === 'cash').map((bill) => bill.total),
    );
    const upiSales = sum(
      bills.filter((bill) => bill.paymentMethod === 'upi').map((bill) => bill.total),
    );
    const totalExpenses = sum(expenses.map((expense) => expense.amount));
    const totalItems = sum(items.map((item) => item.quantity));

    const breakdown = new Map();
    for (const product of products) {
      breakdown.set(product.id, {
        productId: product.id,
        name: product.name,
        price: product.price,
        imagePath: product.imagePath,
        quantity: 0,
        revenue: 0,
      });
    }

    for (const item of items) {
      if (!breakdown.has(item.productId)) {
        breakdown.set(item.productId, {
          productId: item.productId,
          name: item.productName,
          price: item.price,
          imagePath: '',
          quantity: 0,
          revenue: 0,
        });
      }
      const entry = breakdown.get(item.productId);
      entry.quantity += item.quantity;
      entry.revenue += item.subtotal;
    }

    return {
      date,
      bills,
      items,
      expenses,
      cashDay,
      totalSales,
      cashSales,
      upiSales,
      totalBills: bills.length,
      totalExpenses,
      netSales: totalSales - totalExpenses,
      totalItems,
      breakdown: Array.from(breakdown.values()),
    };
  }

  async function getCashDrawer(dayId) {
    const day = await getCashDay(dayId);
    if (!day) return null;

    const transactions = await db.cashTransactions
      .where('cashDayId')
      .equals(day.id)
      .toArray();

    const cashSales = sum(
      transactions.filter((tx) => tx.type === 'sale').map((tx) => tx.amount),
    );
    const expenses = sum(
      transactions.filter((tx) => tx.type === 'expense').map((tx) => tx.amount),
    );
    const withdrawals = sum(
      transactions.filter((tx) => tx.type === 'withdrawal').map((tx) => tx.amount),
    );
    const adjustments = sum(
      transactions.filter((tx) => tx.type === 'adjustment').map((tx) => tx.amount),
    );
    const expectedCash =
      Number(day.openingCash || 0) + cashSales - expenses - withdrawals + adjustments;

    return {
      day,
      transactions,
      openingCash: Number(day.openingCash || 0),
      cashSales,
      expenses,
      withdrawals,
      adjustments,
      expectedCash,
    };
  }

  async function addExpense({ amount, category, note }) {
    const value = Math.round(Number(amount));
    if (!Number.isFinite(value) || value <= 0) {
      throw new Error('Enter a valid expense amount.');
    }

    const day = await getLatestCashDayForDate(POS.utils.todayISO());
    if (!day || day.status !== 'open') {
      throw new Error('DAY_CLOSED');
    }

    const now = new Date().toISOString();
    const date = POS.utils.todayISO();

    return db.transaction('rw', [db.expenses, db.cashTransactions], async () => {
      const expenseId = await db.expenses.add({
        date,
        category: category || 'Other',
        amount: value,
        note: note || '',
        createdAt: now,
        cashDayId: day.id,
      });
      await db.cashTransactions.add({
        cashDayId: day.id,
        date,
        type: 'expense',
        amount: value,
        expenseId,
        createdAt: now,
        note: note || category || 'Expense',
      });
      return db.expenses.get(expenseId);
    });
  }

  async function addWithdrawal({ amount, note }) {
    const value = Math.round(Number(amount));
    if (!Number.isFinite(value) || value <= 0) {
      throw new Error('Enter a valid withdrawal amount.');
    }

    const day = await getLatestCashDayForDate(POS.utils.todayISO());
    if (!day || day.status !== 'open') {
      throw new Error('DAY_CLOSED');
    }

    const now = new Date().toISOString();
    return db.cashTransactions.add({
      cashDayId: day.id,
      date: POS.utils.todayISO(),
      type: 'withdrawal',
      amount: value,
      createdAt: now,
      note: note || 'Money taken from kalla',
    });
  }

  async function getNextBillNo() {
    const latest = await db.bills.orderBy('billNo').last();
    return latest ? latest.billNo + 1 : 1;
  }

  async function createBill({ items, paymentMethod }) {
    if (!items || !items.length) throw new Error('The bill is empty.');
    if (!['cash', 'upi'].includes(paymentMethod)) throw new Error('Choose Cash or UPI.');

    const today = POS.utils.todayISO();
    const day = await getLatestCashDayForDate(today);
    if (!day || day.status !== 'open') throw new Error('DAY_CLOSED');

    const total = sum(items.map((item) => item.price * item.quantity));
    const itemCount = sum(items.map((item) => item.quantity));

    return db.transaction(
      'rw',
      [db.bills, db.billItems, db.cashTransactions],
      async () => {
        const billNo = await getNextBillNo();
        const createdAt = new Date().toISOString();
        const billId = await db.bills.add({
          billNo,
          date: today,
          createdAt,
          total,
          paymentMethod,
          itemCount,
          cashDayId: day.id,
        });

        await db.billItems.bulkAdd(
          items.map((item) => ({
            billId,
            productId: item.productId,
            productName: item.productName,
            quantity: item.quantity,
            price: item.price,
            subtotal: item.price * item.quantity,
          })),
        );

        if (paymentMethod === 'cash') {
          await db.cashTransactions.add({
            cashDayId: day.id,
            date: today,
            type: 'sale',
            amount: total,
            billId,
            createdAt,
            note: 'Cash bill #' + String(billNo).padStart(4, '0'),
          });
        }

        return { id: billId, billNo, total, paymentMethod, itemCount, createdAt };
      },
    );
  }

  async function closeDay(dayId, actualCash) {
    const drawer = await getCashDrawer(dayId);
    if (!drawer) throw new Error('Cash day not found.');
    if (drawer.day.status !== 'open') throw new Error('This day is already closed.');

    const actual = Math.round(Number(actualCash));
    if (!Number.isFinite(actual) || actual < 0) throw new Error('Enter the actual closing cash.');

    const expected = Math.round(drawer.expectedCash);
    const difference = actual - expected;

    await db.cashDays.update(drawer.day.id, {
      status: 'closed',
      closedAt: new Date().toISOString(),
      expectedClosing: expected,
      actualClosing: actual,
      difference,
    });

    return {
      ...drawer,
      expectedCash: expected,
      actualCash: actual,
      difference,
      day: await getCashDay(dayId),
    };
  }

  async function startNewDay(openingCash = 1000) {
    const day = await createCashDay(POS.utils.todayISO(), openingCash);
    return day;
  }

  async function resetDemoData() {
    await db.transaction(
      'rw',
      [db.bills, db.billItems, db.expenses, db.cashDays, db.cashTransactions, db.products],
      async () => {
        await db.bills.clear();
        await db.billItems.clear();
        await db.expenses.clear();
        await db.cashDays.clear();
        await db.cashTransactions.clear();
        await db.products.clear();
      },
    );
    await seedProducts();
    await seedDemoDay();
  }

  POS.database = {
    db,
    init,
    getProducts,
    getProductById,
    getCashDay,
    getLatestCashDayForDate,
    getCashDaysByDate,
    createCashDay,
    ensureTodayCashDay,
    updateOpeningCash,
    getBillsByDate,
    getItemsForBills,
    getBillDetail,
    getDaySummary,
    getCashDrawer,
    addExpense,
    addWithdrawal,
    getNextBillNo,
    createBill,
    closeDay,
    startNewDay,
    resetDemoData,
    seedProducts,
  };
})();
