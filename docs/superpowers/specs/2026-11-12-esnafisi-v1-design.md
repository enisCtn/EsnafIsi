# EsnafİşI V1: Implementation Plan

Build the V1 shop app described in [requirements-spec.md](../../requirements-spec.md) as a **Windows desktop app**. The owner installs it with `Setup.exe`, opens it from a desktop icon, and works fully offline. The design leaves a clean path to tablets, phones, several employees and cloud sync in later versions.

**Decisions so far:** Architecture A (Electron + built-in local server), TypeScript everywhere, Windows PC with a USB barcode scanner, owner-only (no login), Turkish UI, ₺ with no VAT, no receipts, encrypted backups including USB.

---

## Why Node.js and why SQLite (and not PostgreSQL)

**Node.js for the backend**
- Electron already contains Node.js, so the server runs *inside* the app. The owner installs nothing extra.
- One language (TypeScript) for screens, server and database code. Shared types mean a price field can't be a number on one side and text on the other.
- Later, the same server code can run on its own machine or in the cloud for the multi-device version.

**SQLite for the database (for V1)**

| | SQLite | PostgreSQL |
|---|---|---|
| What's installed on the shop PC | Nothing, it's a single file inside the app | A separate Windows service, with ports, a password and updates |
| If something goes wrong | The app keeps working; the file is the data | The service can stop or fail to start after a Windows update, and a non-programmer can't fix that |
| Backup | Copy one file safely while the app runs | Needs `pg_dump` tooling |
| Speed for one shop | More than enough (thousands of sales per day) | Same, but the extra power is wasted |
| Many devices at once | ❌ Not designed for it | ✅ Built for it |

PostgreSQL wins **only** once several devices write at the same time, and that's the V2 multi-device/cloud stage. To keep that move cheap, all database access goes through **Drizzle ORM**, which supports both SQLite and PostgreSQL. Moving later means changing the driver and migrating the data, **not** rewriting the app.

---

## User Review Required

> [!IMPORTANT]
> **Backup password and recovery code.** Backups are encrypted, so a lost password means a backup nobody can read, including us. At first start the app shows a **recovery code** (24 characters) that the owner writes down or prints and keeps in a drawer. Either the password or the recovery code can unlock a backup.

> [!WARNING]
> **The live database is also encrypted**, with a key protected by Windows for the current Windows user. If the PC is reinstalled or the Windows user is deleted, the live database can't be opened, but **the backups still can** (with the password or recovery code). This is the reason backups are mandatory and automatic.

> [!NOTE]
> Your Desktop and Documents are synced to **OneDrive**. The local backup folder will probably sync to the cloud too. Because the backups are encrypted, that's a free off-site copy rather than a leak risk.

## Decisions Confirmed

- **Refunds (Müşteri İadesi): in V1.** Choose a sale from "Son Satışlar" and the items/quantities to return. Stock goes back to the shelf, and the money goes back the way it was paid: cash out of the drawer, card noted as a card refund, or veresiye taken off the customer's balance. It appears in the Z-report.
- **Weighed goods: in V1, without a scale.** Products have a unit of `adet` or `kg`. For kg products (cheese, olives…) the price and cost are **per kg**. At checkout the owner types the weight (e.g. `0,450`) and the line shows `0,450 kg × ₺480,00 = ₺216,00`. Stock, intake and ikram all work in kg with 3 decimals (stored as grams, so there are no rounding errors). Scale integration is V2.

## Open Questions

None. The plan is ready for approval.

---

## Architecture

```mermaid
flowchart LR
  subgraph PC["Shop PC (Windows)"]
    subgraph App["EsnafIsi.exe (Electron)"]
      UI["Screens: React + TypeScript"]
      Main["Main process: window, backups, USB detection, key storage"]
      API["Local server: Fastify on 127.0.0.1 only"]
      DB[("Encrypted SQLite file")]
      UI -- "HTTP + secret token" --> API
      API --> DB
      Main --> API
    end
    Scanner["USB barcode scanner (acts as keyboard)"] --> UI
    Main --> Local["Documents/EsnafIsi Yedekler (encrypted)"]
    Main --> USB["USB stick (encrypted)"]
  end
```

**Future path (not V1):** the Fastify server and screens stay the same. Tablets on the shop Wi-Fi open the screens in a browser, or the server moves to the cloud with PostgreSQL, and employee logins are added.

### Technology choices (made by me for reliability)

| Part | Choice | Why |
|---|---|---|
| Desktop shell + installer | Electron + `electron-vite` + `electron-builder` (NSIS `Setup.exe`) | Most widely used TypeScript desktop stack; one-click installer with desktop shortcut |
| Screens | React 19 + TypeScript + Vite | Large ecosystem; the same UI later runs in a tablet browser |
| Styling | Hand-written CSS with design tokens (no ready-made UI kit) | Gives a deliberate, calm, non-generic look (see UI section) |
| Server | Fastify | Fast, typed, well tested |
| Database | SQLite via `better-sqlite3-multiple-ciphers` (SQLCipher encryption) + Drizzle ORM | Single encrypted file; ORM allows a later move to PostgreSQL |
| Validation | Zod schemas shared by screens and server | One definition of every form/field |
| Tests | Vitest (logic + API with a temporary DB), Playwright for Electron (end-to-end checkout) | |

### Core rules in the data
- **Money is stored as whole kuruş** (integers), never as decimals, so totals never come out as `12.299999`.
- **Stock is kept in batches (parti)**, each with its own cost and expiry date. A sale takes stock from the **batch that expires first** (FEFO), so the old yogurt leaves the shelf first.
- **Nothing is deleted.** Every stock change and every money movement is a row in a history table (sale, intake, ikram, supplier return, waste, correction). Balances are always the sum of history, so the numbers can always be explained.

---

## Proposed Changes

The project root is `C:\Users\enisc\OneDrive\Desktop\EsnafIsi`. Everything below is new.

### 1. Project foundation
#### [NEW] `package.json`, `electron.vite.config.ts`, `tsconfig*.json`, `electron-builder.yml`, `.gitignore`
- Scripts: `dev`, `test`, `test:e2e`, `build`, `dist` (creates `Setup.exe`).
- Git repository with a first commit.

#### Folder layout
```
src/
  main/        Electron: window, starts server, backups, USB, key storage
  server/      Fastify routes + services (business rules) + db
    db/        Drizzle schema + migrations
    services/  products, stock, sales, customers, expenses, cash, alerts
    routes/
  renderer/    React screens
    screens/   Satis, Veresiye, MalGirisi, Stok, Giderler, GunSonu, Ayarlar
    ui/        Buttons, number pad, dialogs, design tokens
  shared/      Zod schemas, types, money helpers (kuruş ↔ "₺12,50")
tests/         unit + api + e2e
```

---

### 2. Database schema (`src/server/db/schema.ts`)

```mermaid
erDiagram
  products ||--o{ stock_batches : has
  products ||--o{ stock_movements : logs
  suppliers ||--o{ stock_batches : delivers
  sales ||--|{ sale_items : contains
  sales ||--|{ sale_payments : "paid by"
  customers ||--o{ ledger_entries : owes
  sales ||--o{ ledger_entries : "creates debt"
  cash_sessions ||--o{ sales : during
  products ||--o{ expenses : "ikram item"
```

| Table | Key fields |
|---|---|
| `products` | name, barcode (unique, can be empty for bread/eggs), unit (`adet`/`kg`), sale_price, last_cost, min_stock, quick_key (yes/no + order + colour) |
| `stock_batches` | product, supplier, qty_received, qty_left, unit_cost, expiry_date (optional), received_at |
| `stock_movements` | product, batch, type (`SATIS`, `MAL_GIRISI`, `IKRAM`, `TEDARIKCI_IADE`, `FIRE`, `DUZELTME`, `MUSTERI_IADE`), qty, cost, reference |
| `suppliers` | name, phone |
| `sales` / `sale_items` / `sale_payments` | time, total; items with price **and cost at that moment**; payments split by `NAKIT` / `KART` / `VERESIYE` |
| `customers` | name, phone, note, credit_limit (optional) |
| `ledger_entries` | customer, type (`BORC` / `ODEME`), amount, sale link, note |
| `expenses` | category (Elektrik, Su, Kira, İnternet, Muhasebe, İkram, Kasadan Çıkış, Diğer), amount, source (`KASA` / `BANKA`), note, product+qty for ikram |
| `cash_sessions` | opened_at, morning float, closed_at, counted cash, expected cash, difference |
| `settings` | shop name, expiry warning days (default 7), backup settings |

---

### 3. Business services (`src/server/services/`), built test-first

| Service | What it guarantees |
|---|---|
| `stock` | Intake creates a batch. Sales/ikram/returns take stock FEFO. Stock can go negative with a warning (the till must never block a customer because the count was wrong). |
| `sales` | Completing a sale is **one all-or-nothing database transaction**: items, cost snapshot, payments, stock, customer debt. Split payments must add up to the total. |
| `customers` | Live balance = debts − payments. Warns (doesn't block) above the credit limit. Payments can be partial. |
| `expenses` | Ikram removes the item from stock at cost and records an `İkram` expense with ₺0 revenue. Cash-drawer expenses reduce expected cash. |
| `cash` | Opens the day with a morning float. Z-report: expected cash = float + cash sales + cash debt collected − cash expenses − cash refunds. Records the counted amount and the difference. |
| `reports` | Today and chosen date range: sales by payment type, gross profit (sales − cost of goods), expenses, net profit, total open veresiye, top sellers. |
| `alerts` | Expired (red), expiring within N days (yellow), below minimum stock (yellow), out of stock (red). |

---

### 4. Local server (`src/server/routes/`)
- REST endpoints per service, validated with the shared Zod schemas.
- **Security:** listens only on `127.0.0.1` with a random port. Every request must carry a random secret token created at each launch and handed only to the app window, so no other program or website on the PC can read or change shop data.

---

### 5. Screens (`src/renderer/`)

A permanent big tab bar, with no nested menus:

```
┌──────────────────────────────────────────────────────────────────────────┐
│ [ SATIŞ ] [ VERESİYE ] [ MAL GİRİŞİ ] [ STOK & SKT ⚠3 ] [ GİDER ] [ GÜN SONU ] │
├──────────────────────────────────────────────────────────────────────────┤
│  Barkod okutun veya ürün adı yazın: [_______________________]            │
│ ┌──────────────────────────────────────┐ ┌───────────────────────────┐   │
│ │ Sütaş Süt 1L        2 x ₺32,50  65,00│ │ [EKMEK] [YUMURTA] [SİMİT] │   │
│ │ Ülker Çikolata      1 x ₺25,00  25,00│ │ [MAYDANOZ] [POĞAÇA] [ ... ]│   │
│ │                                      │ └───────────────────────────┘   │
│ │ TOPLAM                      ₺ 90,00  │  [F1 NAKİT] [F2 KART]           │
│ └──────────────────────────────────────┘  [F3 VERESİYE] [F4 PARÇALI]     │
└──────────────────────────────────────────────────────────────────────────┘
```

| Screen | Contents |
|---|---|
| **Satış** | The scan field always has focus (it takes focus back after every dialog). Repeat scan = +1. Quick keys. Cash dialog with banknote buttons and **large change display**. Veresiye: customer search showing old balance → new balance. Split payment. Remove a line, cancel the basket. Unknown barcode → "Yeni ürün kaydet?" with a short form. "Son Satışlar" list (+ refunds if approved). |
| **Veresiye Defteri** | Customer list sorted by debt, search, add/edit, **"Ödeme Al"** button, history per customer. |
| **Mal Girişi** | Scan → product found → cursor on quantity → cost (last cost filled in) → expiry date (`GG.AA.YY`) → Enter. A running list of what was entered in this delivery, plus a supplier choice. |
| **Stok & SKT** | Products with stock, warning lists (expired / expiring / low / out), actions per batch: *Tedarikçiye iade*, *Fire (zayi)*, *Sayım düzeltme*. Product add/edit, quick-key setup. |
| **Gider** | Big category buttons (Elektrik, Su, Kira, …), **İkram** (scan or choose an item), **Kasadan Çıkış**. |
| **Gün Sonu** | The four blocks from the spec (cash drawer, sales, profit, risk & stock), with a "Kasayı say" entry and a date picker for earlier days/weeks/months. Closing the day triggers a backup. |
| **Ayarlar** (small gear icon) | Shop name, warning days, backup settings and restore. |

**Keyboard:** `F1` Nakit, `F2` Kart, `F3` Veresiye, `F4` Parçalı, `Esc` cancel/close, `Enter` confirm, `+`/`-` change quantity of the selected line.

#### UI direction: clear and calm, not generic
- Base text **20 px**, totals **48 px+**, buttons **at least 56 px** high. Segoe UI (already on Windows, no download).
- Plain, warm off-white background, dark text, **colour only for meaning**: green = money in / healthy, red = money out / debt / expired, amber = warning. No gradients, glass effects, emoji decoration or purple accents.
- Every action button says what it does in words ("Ödeme Al", "Satışı Bitir"), not icons alone.
- Confirmations are big and stay on screen for a moment ("✓ Satış tamamlandı — Para üstü ₺10,00").
- Turkish number format everywhere: `₺1.250,50`. Dates as `12.11.2026`.

---

### 6. Backups (`src/main/backup/`), protected against leaks

```mermaid
flowchart LR
  A["Live DB"] -->|"safe online copy"| B["Temp copy"]
  B --> C["Compress"]
  C --> D["Encrypt AES-256-GCM"]
  D --> E["Documents/EsnafIsi Yedekler"]
  D --> F["USB stick /EsnafIsi Yedekler"]
```

- **Encryption:** each backup gets a random data key. The data key is locked twice, once with the owner's **backup password** and once with the **recovery code** (both stretched with `scrypt`). The file `EsnafIsi_2026-11-12_2130.esnafyedek` is unreadable without one of them, so a stolen USB stick or a leaked cloud copy exposes nothing. A tampered file is detected (GCM tag) and refused.
- **When backups happen automatically:** at Gün Sonu, when the app is closed, and at start-up if the last backup is more than 24 h old. The **"Şimdi Yedekle"** button runs one at any time.
- **USB:** the app detects removable drives (Windows drive type "removable"). The owner chooses a stick once in Ayarlar and it's marked. From then on, every automatic backup also goes to that stick whenever it's plugged in. A **yellow banner** appears if the last USB backup is more than 7 days old ("USB yedeği 9 gündür alınmadı"). A one-off "USB'ye yedekle" also works with any stick.
- **Retention:** the last 30 backups locally and the last 60 on USB; older ones are removed automatically.
- **Restore:** Ayarlar → *Yedekten Geri Yükle* → choose file → enter password or recovery code → preview ("12.11.2026 21:30, 1.245 satış, 87 müşteri") → confirm. The current database is saved first, so a restore can't make things worse.
- **Live database at rest:** SQLCipher-encrypted. The key is protected by Windows (Electron `safeStorage` / DPAPI), so copying the database file alone is useless.
- **No internet use:** the app sends nothing anywhere. The server is reachable only from the PC itself.

---

### 7. Installer and the non-programmer experience
#### [NEW] `electron-builder.yml`, `build/icon.ico`
- `npm run dist` creates **`EsnafIsi-Kurulum-1.0.0.exe`**: install → desktop icon **"Esnaf İşi"** → double-click → app opens full screen.
- **First-start wizard (3 steps):** shop name → backup password + show/print recovery code → "choose your USB stick (optional)". Then it lands on the Satış screen with a morning-float prompt.
- **Optional demo data** button in the wizard ("Örnek ürünlerle dene") so the owner can practise. It can be wiped with one click.
#### [NEW] `KULLANIM-KILAVUZU.md` (Turkish, for the owner): install, daily routine, backups, restore. Short, with screenshots.
#### [NEW] `README.md` (for developers): how to run, test and build.

> [!NOTE]
> The installer is **not code-signed** in V1, so Windows SmartScreen will show "Windows protected your PC" the first time (*More info → Run anyway*). Signing needs a paid certificate and can come later.

---

## How the work gets done: Opus plans and reviews, Gemini Flash codes

**Setup needed from you: none.** The app's built-in "swarm" feature lets me start a worker on a chosen model directly. Coding runs on **Gemini 3.8 Flash (High)** (its own quota pool, refills every few hours). Opus reviews at checkpoints (after tasks 1, 6, 11 and 13) to save the Claude pool. **Gemini 4 Argon** is the backup coder for hard tasks.

I (Opus) stay the lead: I write a detailed step-by-step task plan, hand **one task at a time** to the **Gemini Flash** worker, then review and test its work before the next task starts. Work runs **one task after another, not in parallel**, because parallel coders on a brand-new codebase step on each other's files. You don't have to manage anything; you'll see progress and get asked only real decisions.

| # | Task (each ends with passing tests and a git commit) |
|---|---|
| 1 | Scaffold Electron + React + Fastify + encrypted SQLite; the app opens a blank window |
| 2 | Database schema + migrations + money helpers |
| 3 | Stock & products services (FEFO, intake, ikram, returns, waste) |
| 4 | Sales service (transactions, split payments, veresiye) + customers ledger |
| 5 | Expenses, cash sessions, Z-report, reports, alerts |
| 6 | API routes + token security |
| 7 | UI shell, design tokens, tab bar, shared components |
| 8 | Satış screen (scanner focus, quick keys, payments) |
| 9 | Veresiye + Mal Girişi screens |
| 10 | Stok & SKT + Gider screens |
| 11 | Gün Sonu screen + date range reports |
| 12 | Backup/restore + USB + first-start wizard |
| 13 | Installer, Turkish guide, end-to-end test, final review |

---

## Verification Plan

### Automated tests
- `npm test`: Vitest unit and API tests on a temporary database. They cover FEFO stock deduction, split payments adding up, veresiye balances, ikram stock + expense, the Z-report formula, expiry alert boundaries (expires today / in 7 days / tomorrow), kuruş rounding, and backup encrypt → decrypt round trip (wrong password refused, tampered file refused).
- `npm run test:e2e`: Playwright drives the real Electron app: scan (simulated keyboard) → cash sale → change shown → stock reduced; veresiye sale → customer balance up → payment → balance down; day close → backup file created and restorable.
- `npm run build` and `npm run dist` must finish without errors.

### Manual verification (you)
1. Run `EsnafIsi-Kurulum-1.0.0.exe` and open from the desktop icon.
2. Complete the wizard and write down the recovery code.
3. With your real barcode scanner: enter a delivery of 3 products with expiry dates, then sell them by cash, card, veresiye and split.
4. Give an ikram, record an electricity bill, take money from the drawer.
5. Open Gün Sonu, count the drawer, close the day, and check that a backup appears in the folder and on the USB stick.
6. Try opening a backup with a wrong password (it must refuse), then restore with the right one.

