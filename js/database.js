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

  db.version(2).stores({
    products: '++id, &slug, name, price, sortOrder, active',
    bills: '++id, billNo, date, createdAt, paymentMethod, total, cashDayId',
    billItems: '++id, billId, productId, productName, quantity, price, subtotal',
    expenses: '++id, date, category, amount, createdAt, cashDayId',
    cashDays: '++id, date, status, openedAt, closedAt',
    cashTransactions: '++id, cashDayId, date, type, amount, createdAt, billId, expenseId',
    settings: 'key',
  });

  POS.db = db;

  const TABLES = [
    'products',
    'bills',
    'billItems',
    'expenses',
    'cashDays',
    'cashTransactions',
    'settings',
  ];

  async function getSetting(key, fallback = null) {
    const row = await db.settings.get(key);
    return row ? row.value : fallback;
  }

  async function setSetting(key, value) {
    await db.settings.put({ key, value });
  }

  async function getAllSettings() {
    return db.settings.toArray();
  }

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

  function sum(values) {
    return values.reduce((total, value) => total + Number(value || 0), 0);
  }

  function scheduleBackup() {
    if (POS.backup && typeof POS.backup.schedule === 'function') {
      POS.backup.schedule();
    }
  }

  async function seedProducts() {
    const seeded = await getSetting('productsSeeded', false);
    const existing = await db.products.count();
    if (existing > 0) {
      if (!seeded) await setSetting('productsSeeded', true);
      return;
    }
    if (seeded) return;
    await db.products.bulkAdd(PRODUCT_SEED);
    await setSetting('productsSeeded', true);
  }

  async function init() {
    await db.open();
    await seedProducts();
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
    const day = await db.cashDays.get(id);
    scheduleBackup();
    return day;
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
    const day = await getCashDay(dayId);
    scheduleBackup();
    return day;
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

  async function getDaySummary(date, options = {}) {
    const [allBills, allExpenses, products, cashDay] = await Promise.all([
      getBillsByDate(date),
      db.expenses.where('date').equals(date).toArray(),
      getProducts(),
      getLatestCashDayForDate(date),
    ]);

    // A date can contain more than one cash session (for example, after
    // closing and starting a new day). When a cashDayId is supplied, the
    // summary is scoped to that session for the closing report.
    const bills = options.cashDayId
      ? allBills.filter((bill) => bill.cashDayId === options.cashDayId)
      : allBills;
    const expenses = options.cashDayId
      ? allExpenses.filter((expense) => expense.cashDayId === options.cashDayId)
      : allExpenses;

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
        imageData: product.imageData,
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

    const expense = await db.transaction('rw', [db.expenses, db.cashTransactions], async () => {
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
    scheduleBackup();
    return expense;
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
    const id = await db.cashTransactions.add({
      cashDayId: day.id,
      date: POS.utils.todayISO(),
      type: 'withdrawal',
      amount: value,
      createdAt: now,
      note: note || 'Money taken from kalla',
    });
    scheduleBackup();
    return id;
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

    const result = await db.transaction(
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
    scheduleBackup();
    return result;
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

    scheduleBackup();

    return {
      ...drawer,
      expectedCash: expected,
      actualCash: actual,
      difference,
      day: await getCashDay(dayId),
    };
  }

  async function startNewDay(openingCash = 1000) {
    const today = POS.utils.todayISO();
    const days = await getCashDaysByDate(today);
    if (days.some((day) => day.status === 'open')) {
      throw new Error('A day is already open. Close it before starting another.');
    }
    return createCashDay(today, openingCash);
  }

  async function eraseBusinessData() {
    await db.transaction(
      'rw',
      [db.bills, db.billItems, db.expenses, db.cashDays, db.cashTransactions],
      async () => {
        await db.bills.clear();
        await db.billItems.clear();
        await db.expenses.clear();
        await db.cashDays.clear();
        await db.cashTransactions.clear();
      },
    );
    await setSetting('lastBackupAt', null);
    const day = await createCashDay(POS.utils.todayISO(), 0);
    scheduleBackup();
    return day;
  }

  async function replaceAllData(data) {
    await db.transaction(
      'rw',
      TABLES.map((table) => db[table]),
      async () => {
        for (const table of TABLES) {
          await db[table].clear();
        }
        for (const table of TABLES) {
          const rows = data[table];
          if (Array.isArray(rows) && rows.length) {
            await db[table].bulkAdd(rows);
          }
        }
      },
    );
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
    eraseBusinessData,
    replaceAllData,
    getSetting,
    setSetting,
    getAllSettings,
    seedProducts,
  };
})();
