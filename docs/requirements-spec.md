# Esnafİşi - Small Supermarket & Neighborhood Shop Management System
## Version 1 (MVP) Requirements & Concept Specification

---

## 1. Vision & Core Philosophy

Small supermarket, neighborhood grocery (*bakkal*), and convenience store owners operate in a high-stress, fast-paced environment. During rush hours, a queue forms at the counter, and the owner must scan, bag, calculate change, and converse with neighbors all at once.

### Key Target User Persona:
* **The Traditional Shop Owner:** Often older, practical, non-tech-savvy. Dislikes complex ERPs, multi-level dropdown menus, and modern "tech jargon".
* **Core Design Rule:** If a feature takes more than **2 clicks or 3 seconds** at the checkout counter, it has failed.

---

## 2. Point of Sale (POS) & Checkout

### 2.1 Fast Product Entry
* **Barcode Scanner Integration:**
  * Handheld USB/Bluetooth barcode scanner acts as a keyboard emulator.
  * Search field stays **permanently auto-focused** so scanning works instantly without clicking with a mouse first.
* **Quick-Keys for Non-Barcode Items:**
  * One-tap visual buttons for daily staples that have no barcode (e.g., Bread, Loose Eggs, Parsley, Simit).
  * Big, clear buttons with large text and optional item images.
* **Quantity & Search:**
  * Repeated scanning increments item quantity (+1 with each beep).
  * Manual typing search for items if barcode is damaged or unscannable.

### 2.2 Payment Methods
1. **Cash (Nakit):** Quick cash buttons (e.g., exact amount, 50, 100, 200) with instant change calculation display.
2. **Card (Kredi Kartı / POS):** Simple 1-tap confirmation.
3. **Sell on Credit (Veresiye):**
   * Instant customer search (by name or phone).
   * Displays previous balance and new total before confirming.
4. **Split Payment (Parçalı Ödeme):**
   * Customer pays part in cash (e.g., $10) and charges the rest to credit/card (e.g., $15 on credit).

### 2.3 Order Handling & Corrections
* 1-click line item removal (if customer changes their mind).
* Quick basket cancellation.
* **No Receipt Printer Required:** Clean on-screen sale completion confirmation.

---

## 3. Supply Intake & The Barcode Question

### Addressing the Barcode Question:
> *"If the barcode is stored in DB, is just scanning enough to add supply goods to inventory?"*

Scanning the barcode identifies **which** product it is instantly, but to complete real-world stock intake, three quick inputs are required:
1. **Quantity Arrived:** How many units arrived? (e.g., 1 box of 24 units).
2. **Purchase Price (Maliyet):** Wholesale prices fluctuate frequently due to inflation. System autofills the last purchase price, but allows quick adjustment.
3. **Expiry Date (SKT):** Essential for perishable goods (dairy, meats, canned food).

### The "Lightning Supply Intake" Flow:
1. Scan barcode $\rightarrow$ Product recognized immediately (*"Tam Yağlı Süt 1L"*).
2. Focus lands directly on **[ Quantity: ___ ]**.
3. Optional quick date field: **[ Expiry Date: MM/YY ]**.
4. Press `Enter` $\rightarrow$ Stock updated. Total time: **3 to 5 seconds per product**.

*Note on Database Keys:* Barcode should be a **unique index** rather than a strict Primary Key, allowing internal unique IDs for items without barcodes (like fresh bread or loose produce).

---

## 4. Customer Ledger ("Veresiye Defteri" / Credit Tracking)

Veresiye is what keeps local customers loyal, but tracking it in paper notebooks leads to lost money and disputes.

### 4.1 Customer Profile
* Full Name, Phone Number, and Optional Address Note (e.g., *"Apt 4, 2nd floor"*).
* Current Outstanding Balance (live balance).
* Optional Credit Limit (e.g., alert if balance exceeds $100).

### 4.2 Debt Collection (Tahsilat)
* Quick search customer $\rightarrow$ Click **"Receive Payment"**.
* Enter amount paid (supports full payment or partial payment like *"Here is $30 towards my tab"*).
* Balance updates immediately and displays: *"Remaining debt: $25"*.
* Transaction history log: Date, amount paid, remaining balance.

---

## 5. Inventory & Expiry Date Tracking ("Last Food" / SKT)

### 5.1 Batch & Expiry Management
* Products can have multiple stock batches (e.g., Batch 1: 10 units expiring in 3 days; Batch 2: 24 units expiring in 2 months).
* **Automated Expiry Alerts:**
  * 🔴 **Red Alert (Expired):** Products past their date. Must be pulled from shelves immediately.
  * 🟡 **Yellow Warning (Expiring Soon - 3 to 7 Days):** Products nearing expiry. Alert shopkeeper to discount them or return to supplier.

### 5.2 Stock Depletion & Supplier Returns
* **Sale:** Deducts stock automatically.
* **Supplier Return (İade):** Many suppliers (bread, dairy, chips) accept returns of unsold/expired stock. Ability to write off stock as "Returned to Supplier for Credit" instead of direct financial loss.
* **Low-Stock Notification:** Flags critical items (e.g., milk, sugar) when inventory drops below a minimum threshold.

---

## 6. Expenses & Hospitality ("İkram" / On the House)

Small shop expenses fall into three categories:

### 6.1 Fixed & Utility Bills
* Electricity, Water, Rent, Internet, Accountant fees.
* Logged by Date, Category, Amount, and Payment Source (Cash drawer or Bank).

### 6.2 Hospitality / "On the House" (İkram)
* Treating a loyal customer to coffee or a courier to cold water.
* **How the system handles it:**
  * Selected item is removed from inventory (count stays 100% accurate).
  * Revenue collected is $0.00.
  * Item cost is automatically categorized as an operational expense: **"Hospitality / İkram"**.

### 6.3 Cash Drawer Withdrawals (Kasa Çıkışı / Cep Harçlığı)
* Owner takes $20 from the cash drawer for lunch, taxi, or window cleaning.
* Recorded with 1 click so cash drawer reconciliation matches at night.

---

## 7. Daily Statistics (What the Shop Owner Needs)

Eliminate complex, overwhelming multi-variable charts. An esnaf needs four clear numbers at closing:

```
+-------------------------------------------------------------------+
|                     TODAY'S CLOSING (Z-RAPORU)                    |
+-------------------------------------------------------------------+
|  1. CASH IN DRAWER (KASA KONTROL)                                 |
|     Morning Float:              $100.00                           |
|     + Cash Sales Today:         $450.00                           |
|     + Credit Debt Collected:    $120.00                           |
|     - Cash Expenses Paid:       -$35.00                           |
|     = Expected Cash in Drawer:  $635.00                           |
+-------------------------------------------------------------------+
|  2. TOTAL SALES REVENUE                                           |
|     Cash: $450  |  Card: $320  |  Credit Given (Veresiye): $85    |
|     Gross Sales: $855.00                                          |
+-------------------------------------------------------------------+
|  3. ESTIMATED NET PROFIT                                          |
|     Gross Revenue - Cost of Goods - Today's Expenses = Net Profit |
+-------------------------------------------------------------------+
|  4. RISK & STOCK HEALTH                                           |
|     - Total Uncollected Debt ("Money on Street"): $1,420.00       |
|     - Expiring within 5 days: 3 items (Action needed)             |
|     - Out of stock: 2 items                                       |
+-------------------------------------------------------------------+
```

---

## 8. UI/UX Principles for Older / Practical Shop Owners

1. **High Contrast & Large Font Typography:** Easy to read from 1 meter away without straining eyes.
2. **Tactile Color Coding:**
   * 🟢 Green: Money in, paid, healthy stock.
   * 🔴 Red: Money out, debt, expired stock.
   * 🟡 Yellow: Warning, expiring soon, low stock.
3. **Zero Nested Menus:** No hamburger menus inside sub-drawers. POS, Customers, Inventory, Expenses, and Daily Summary are directly visible.
4. **Keyboard & Touch First:** Every major action has an assigned single key (e.g., `Space` to finish sale, `F1` Cash, `F2` Card, `F3` Veresiye, `Esc` Cancel).
5. **Human Terminology:** Use clear everyday terms (e.g., "Veresiye Defteri", "Kasa Kapatma", "İkram", "Mal Girişi") rather than corporate jargon like "Accounts Receivable" or "Inventory SKU Ingestion".

---

## 9. V1 Scope Boundaries (What to Keep Out of V1)

To deliver a working, rock-solid first version, the following should be saved for V2:
* ❌ Complex thermal receipt printer drivers (optional later).
* ❌ Multi-branch or multi-warehouse synchronization.
* ❌ Online customer delivery apps / e-commerce integration.
* ❌ Barcode label printing.
