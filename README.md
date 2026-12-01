# Pani Puri Shop POS

A fast, mobile-first billing and cash-drawer app for a small pani puri shop. It runs entirely in the browser using HTML, Tailwind CSS, vanilla JavaScript, Dexie.js and IndexedDB. There is no backend, no account, no monthly service and no demo data.

The layout is built for a phone (480 px app shell) with large touch targets, a fixed bill bar and a four-tab bottom navigation. The interface is available in **English, Tamil, Kannada, Telugu, Hindi and Malayalam**.

## Screenshots

| Billing | Today |
| --- | --- |
| ![Billing screen with product cards, cart and Cash/UPI buttons](docs/screenshots/billing.png) | ![Today summary with sales, bills and items sold](docs/screenshots/today.png) |

| Bills | Cash drawer |
| --- | --- |
| ![Bills history with search and date filter](docs/screenshots/bills.png) | ![Cash drawer with opening cash, expenses and expected cash](docs/screenshots/cash.png) |

| Settings and language | Tamil interface |
| --- | --- |
| ![Shop settings with language selector and backup controls](docs/screenshots/settings.png) | ![Billing screen in Tamil](docs/screenshots/billing-tamil.png) |

> Screenshots use sample bills and a ₹500 opening cash amount for illustration. A fresh install starts with **no bills, no expenses, no sales history and ₹0 opening cash**.

## A fresh shop on every phone

On first open, a new phone or browser starts with:

- **No bills, no expenses, no sales history**
- **Three ready-to-use menu items** — Pani Puri ₹30, Rasapuri ₹40 and Kaalan ₹50
- **An open cash day with ₹0 opening cash**
- **An empty cart, ready for the first bill**

Set the opening cash from **Cash**, edit or add products from **Settings → Manage products**, and start billing immediately. There is no demo day to clear.

If you already opened an older pre-1.1 build on the same browser origin, its old bills and cash days stay in place after upgrading. Use **Settings → Erase all bills & cash data** to start clean; this keeps your products and settings.

Each browser profile on each phone keeps its own separate shop data. Opening the same hosted link on another phone does **not** copy or share this shop's data. See [One phone = one shop](#one-phone--one-shop) below.

## Features

- **Billing** — product cards with large `−` / quantity / `+` controls. Cash is selected by default, UPI is one tap away, and **Complete Bill** saves the bill and resets the cart.
- **Today** — date selector, total sales, cash sales, UPI sales, bill count, expenses, quantity sold per product and net amount after expenses.
- **Bills** — date filter, search by bill number, product or amount, completed-bill cards and a detailed bill sheet with item prices, quantities and totals.
- **Cash drawer** — shop status, editable opening cash, cash sales, expenses, withdrawals and expected cash. UPI is never included in physical cash.
- **Expenses and withdrawals** — add an expense with a category and note, or take money from the kalla (cash drawer).
- **End-of-day closing** — count the drawer, confirm closing, then see expected vs actual cash, a red shortage / green exact / amber excess result, and the day summary. The cash balance is never adjusted automatically.
- **Start New Day** — opens a fresh cash drawer while keeping earlier bills in history. Multiple closed cash sessions on the same calendar date are supported.
- **Product management** — add products, edit names and prices, upload a square photo from the phone, or remove a product from the menu. Past bills keep their original item names and prices.
- **Local backup and restore** — automatic on-device snapshots (on by default, with an off switch), a downloadable JSON backup file, and restore from file or the latest local snapshot.
- **Six-language interface** — English, Tamil, Kannada, Telugu, Hindi and Malayalam, selectable per phone in Settings.
- **Settings** — language, opening cash, product manager, backup controls, erase-data option and photo credits.

## Languages

The app ships with six interface languages:

| Language | Native name | Locale |
| --- | --- | --- |
| English | English | `en-IN` |
| Tamil | தமிழ் | `ta-IN` |
| Kannada | ಕನ್ನಡ | `kn-IN` |
| Telugu | తెలుగు | `te-IN` |
| Hindi | हिन्दी | `hi-IN` |
| Malayalam | മലയാളം | `ml-IN` |

Open **Settings → Language** and choose a language. The change applies immediately and is saved in the `settings` table in this phone's local database, so it survives reloads and restarts.

- Dates, times and numbers are formatted with the selected Indian locale.
- Product names, notes and other text typed by the shop owner are shown exactly as entered; they are not translated.
- Each phone/browser profile keeps its own language choice.
- English strings are the translation keys. Dictionary files live in `js/lang/` and are registered with `POS.i18n.register(...)`.

To add another language:

1. Add its code, native label and locale to the `LANGUAGES` list in `js/i18n.js`.
2. Create `js/lang/<code>.js` with a `strings` map and optional regex `patterns` for dynamic text.
3. Load the new file in `index.html` after `js/i18n.js`.

## Quick start

The compiled CSS is committed, so no build step is required to run the app.

```bash
npm install
npm start
```

Open <http://localhost:8080>.

Do not open `index.html` directly with `file://` — browsers restrict IndexedDB and local font loading on file URLs. Use any local HTTP server.

### Rebuild the CSS after changing styles or class names

```bash
npm run css:build
# or, while developing:
npm run css:watch
```

Tailwind scans `index.html` and `js/**/*.js`. Every class used in JavaScript templates must be a complete class string so it can be detected at build time.

## Daily flow

1. Open **Cash** and set the opening cash if it is not already correct.
2. On **Billing**, tap `+` for each item and choose **Cash** or **UPI**.
3. Tap **Complete Bill**. The bill is saved and the cart clears for the next customer.
4. Add expenses or take money from the kalla on the **Cash** screen when needed.
5. At closing, tap **Close Shop (End Day)**, count the physical cash, and confirm.
6. The closing report shows the expected amount, actual amount and difference. Review it, then **Start New Day** when you reopen.

## Backup and restore

The app has two separate backup layers:

### 1. Automatic local snapshots

After data changes (a completed bill, expense, withdrawal, opening-cash edit, product change or closing), the app saves a local snapshot on the same phone.

- **On by default.**
- The latest five snapshots are kept.
- Turn it off in **Settings → Automatic local backup** if you are confident you will never clear browser data and do not want extra copies.
- Settings shows the last saved time and offers **Restore latest local snapshot**.
- Snapshots live in the same browser storage as the main database. They protect against accidental edits, **but they disappear if browser/site data is cleared**.

### 2. Downloadable backup file

Use **Settings → Download** to save a `panipuri-shop-backup-YYYY-MM-DD-HHMM.json` file. This is the backup that survives clearing browser data, reinstalling the browser, or moving to a new phone.

- **Restore** accepts a backup file and replaces every bill, expense, cash day, product and setting on the current phone.
- A successful restore saves the restored state as the newest local snapshot, so **Restore latest local snapshot** does not point at the pre-restore data.
- The file includes locally uploaded product photos and the saved language.
- Keep the file somewhere safe — Google Drive, email to yourself, a computer, or another phone.
- Restoring the same file on two phones creates two independent copies. Changes made afterwards do not sync.
- The app accepts backup files up to 25 MB.

> **Important:** clearing site data or using private browsing removes the main database **and** the local snapshots. Only a downloaded file can be restored after that.

## One phone = one shop

This is a local-first app, not a cloud service. It does not need server-side multi-tenancy because there is no shared server database.

| Scenario | What happens |
| --- | --- |
| Same link opened on two different phones | Two independent shops. Neither phone can see the other's bills. |
| Two browser profiles on the same phone | Two independent shops. |
| Two tabs of the same browser/profile | They share one shop database. |
| Different port or host (`localhost:8080` vs `localhost:4173`) | Different browser origin, so a separate database. |
| Private/incognito window | Temporary data that disappears when the window closes. |
| New phone | Starts fresh. Use a downloaded backup file to copy the old shop across. |

This gives every client phone its own isolated "tenant" without a server, login or tenant ID. If you later need one shop's data to appear live on several phones, that requires a backend, authentication and a real multi-tenant data model — the current app deliberately does not pretend to do that.

## Products

Default menu items are seeded only when the products table is empty:

| Product | Price |
| --- | ---: |
| Pani Puri | ₹30 |
| Rasapuri | ₹40 |
| Kaalan | ₹50 |

From **Settings → Manage products** you can:

- Add a product with a name, price and optional square photo.
- Edit the name, price or photo of an existing product.
- Remove a product from the billing menu.

Removing a product only hides it from new bills. Historical bills keep the product name and price that were charged. Uploaded photos are resized to a 640 × 640 JPEG and stored inside IndexedDB, so they travel with backup files.

## Calculations

```text
Expected cash =
  opening cash
  + cash sales
  − cash expenses
  − cash withdrawals
  + adjustments

Difference = actual closing cash − expected closing cash
```

- UPI sales are excluded from all physical cash calculations.
- A negative difference is a shortage, zero is an exact match, and a positive difference is excess cash.
- Closing records the difference for reconciliation only. It does not add or remove cash.
- Opening cash can be edited while the day is open; changing it immediately updates expected cash.
- A date can contain more than one closed cash session. The closing report is scoped to that session, while the Today dashboard aggregates every bill recorded on that date.

## Tech stack

| Layer | Choice |
| --- | --- |
| UI | HTML5, Tailwind CSS 3.4, vanilla JavaScript |
| Icons | Lucide (local UMD build) |
| Local database | Dexie.js 4 / IndexedDB |
| Backup database | A second Dexie database for local snapshots |
| Languages | Lightweight DOM-based i18n layer with per-language dictionaries |
| Font | Plus Jakarta Sans variable font (local WOFF2) |
| Dev server | http-server |

Vendor files are committed under `js/lib/`, and the font and food photos are local, so the app does not need a CDN or internet connection at runtime.

## Project structure

```text
.
├── index.html
├── LICENSE
├── README.md
├── assets/
│   ├── fonts/plus-jakarta-sans-latin.woff2
│   ├── icons/favicon.svg
│   └── images/
│       ├── pani-puri.jpg
│       ├── rasapuri.jpg
│       ├── kaalan.jpg
│       └── fallback-food.svg
├── css/
│   ├── src.css          # Tailwind source and component styles
│   └── style.css        # compiled stylesheet
├── docs/
│   └── screenshots/     # README screenshots
├── js/
│   ├── lib/
│   │   ├── dexie.min.js
│   │   └── lucide.min.js
│   ├── lang/
│   │   ├── ta.js        # Tamil
│   │   ├── kn.js        # Kannada
│   │   ├── te.js        # Telugu
│   │   ├── hi.js        # Hindi
│   │   └── ml.js        # Malayalam
│   ├── app.js           # boot, routing, formatting, sheets, settings, backup UI
│   ├── i18n.js          # language registry, DOM translation and persistence
│   ├── database.js      # Dexie schema, queries and mutations
│   ├── products.js      # product catalogue and menu management
│   ├── backup.js        # snapshots, JSON export/import and restore
│   ├── billing.js       # product selection, cart and bill creation
│   ├── reports.js       # today dashboard, bill history and bill detail
│   ├── expenses.js      # expense form
│   ├── cash.js          # cash drawer, opening cash and withdrawals
│   └── closing.js       # end-of-day closing and success report
├── tailwind.config.js
├── package.json
└── package-lock.json
```

## Database

Main database name: `panipuri_shop_pos_v1` (IndexedDB, managed by Dexie). Backup database name: `panipuri_shop_pos_backup_v1`.

| Table | Purpose | Main fields / indexes |
| --- | --- | --- |
| `products` | Menu items | `++id, &slug, name, price, sortOrder, active` |
| `bills` | Completed bills | `++id, billNo, date, createdAt, paymentMethod, total, cashDayId` |
| `billItems` | Line items for each bill | `++id, billId, productId, productName, quantity, price, subtotal` |
| `expenses` | Cash expenses | `++id, date, category, amount, createdAt, cashDayId` |
| `cashDays` | One cash drawer per business day/session | `++id, date, status, openedAt, closedAt` |
| `cashTransactions` | Cash ledger | `++id, cashDayId, date, type, amount, createdAt, billId, expenseId` |
| `settings` | App settings, language and backup metadata | `key` |

`cashTransactions.type` is one of `sale`, `expense`, `withdrawal` or `adjustment`. Only cash bills create a `sale` entry; UPI bills do not.

The schema is version 2. A future schema change should add a new `db.version(3).stores(...)` migration instead of editing an old version.

## Browser support and data safety

- A modern browser with IndexedDB is required (current Chrome, Edge, Safari or Firefox).
- Data belongs to the browser profile and origin. A different browser, port, private window, or clearing site data means a separate or empty shop.
- **Download a backup file regularly.** It is the only protection against cleared browser storage or a lost phone.
- The app stores data locally; it does not sync between phones, computers or staff accounts.
- There is no login/PIN. Anyone with access to the unlocked phone and browser can open the app.
- There is no receipt printer, tax/GST invoice, refund, discount or inventory module.
- There is no automated test suite; verify the closing workflow against real cash for a few days before relying on it.

For real shop use, a downloaded backup is the most important habit. A printed receipt and a PIN lock are sensible next additions.

## Upgrading

- **From 1.1.x to 1.2.0:** existing bills, products, cash days and settings are kept. The new `language` setting defaults to English until changed in **Settings → Language**.
- **From pre-1.1 builds:** old demo bills and cash days remain in the same origin. Use **Settings → Erase all bills & cash data** for a clean shop, or clear the site data.
- Moving to a different domain or port creates a new browser origin. Download a backup at the old address and restore it at the new one.

## Deploying

Upload the whole project (except `node_modules`) to any static host that serves HTTPS, such as GitHub Pages, Netlify, Cloudflare Pages or a small web server. Keep the file and folder names unchanged.

- Use HTTPS in production. Browser storage is more likely to be evicted on insecure origins.
- Every phone that opens the deployed URL gets its own local shop database.
- If you move the app to a different domain or port, the old data stays under the old origin. Download a backup from the old address and restore it at the new one.

### Vercel

This repository includes a `vercel.json` for a plain static deployment:

```json
{
  "framework": null,
  "buildCommand": "npm run build",
  "outputDirectory": "."
}
```

The important setting is **Output Directory = `.`** (the project root). Vercel otherwise defaults to `public` and fails with:

> No Output Directory named "public" found after the Build completed.

For an existing Vercel project, open **Settings → Build and Development Settings**, set:

| Setting | Value |
| --- | --- |
| Framework Preset | Other |
| Build Command | `npm run build` |
| Output Directory | `.` |
| Install Command | `npm install` |

Then redeploy. Alternatively, delete the existing project and re-import the repository; `vercel.json` applies the correct settings automatically. The build only regenerates `css/style.css`, and the compiled CSS is already committed, so the app also works with no build step.

#### Visitor analytics

`index.html` loads Vercel Web Analytics from `/_vercel/insights/script.js`. The loader skips localhost, so local development stays clean.

1. Open the project in the [Vercel dashboard](https://vercel.com/dashboard), select **Analytics** in the sidebar and click **Enable**.
2. Redeploy the project. Vercel adds the analytics routes on the next deployment.
3. Visit the deployed site, then open **Analytics** again to see visitors and page views.

Data usually appears within a minute. The Hobby plan includes 50,000 events per month with one month of history; each page load is one event. Analytics only works on Vercel deployments, not on localhost or other static hosts. If the dashboard shows a project-specific script path (`/<unique-path>/script.js`), use that path instead of `/_vercel/insights/script.js`.

## Contributing

Issues and pull requests are welcome. Keep the app local-first and dependency-light:

- Run `node --check` on changed JavaScript files.
- Rebuild the CSS with `npm run css:build` after adding Tailwind classes.
- Test the main flows on a phone-sized viewport: billing, Today, Bills, Cash, closing, products, backup/restore and language switching.
- Add new UI strings to all five language dictionaries, or leave a clear note that a translation is incomplete.

## Photo credits

Food photos are cropped to square menu tiles. The image files retain their original licenses.

1. **Pani Puri** — “Pani puri Gol Gappa, Foods of India” by **Apoorva Jinka**, licensed **CC BY 2.0**.
   - Source: <https://commons.wikimedia.org/wiki/File:Pani_puri_Gol_Gappa,_Foods_of_India.jpg>
   - Original: <https://www.flickr.com/photos/75845020@N07/7663100438>
   - License: <https://creativecommons.org/licenses/by/2.0/>

2. **Rasapuri (Dahi puri)** — “Dahi puri, Doi phuchka” by **Rupamdas75**, licensed **CC BY-SA 4.0**.
   - Source: <https://commons.wikimedia.org/w/index.php?curid=40983929>
   - License: <https://creativecommons.org/licenses/by-sa/4.0/>
   - The cropped menu tile is a derivative of this photo and remains available under CC BY-SA 4.0.

3. **Kaalan** — “kaaLan - mOr kuzhambu 1 (kerala)” by **Jayashree Govindarajan**, licensed **CC BY 2.0**.
   - Source: <https://www.flickr.com/photos/48117147@N00/1246677844>
   - License: <https://creativecommons.org/licenses/by/2.0/>

Photos uploaded by a shop owner are that owner's responsibility. They are stored locally and included in that shop's backup file.

## Third-party software

- **Dexie.js** — Apache License 2.0
- **Lucide** — ISC License
- **Tailwind CSS** — MIT License
- **Plus Jakarta Sans** — SIL Open Font License 1.1

## License

The application code is released under the **MIT License**. See [LICENSE](LICENSE). Food photographs remain under the Creative Commons licenses listed above. Third-party libraries and fonts keep their own licenses.
