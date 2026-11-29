# Esnafİşi — QA Audit & Bug Fix Report (2026-11-29)

Short engineering reference documenting the defects caught during systematic browser QA (`1366×768`, `http://localhost:5173` ↔ `http://127.0.0.1:45678`) and how each was fixed.

---

## 1. Backend & API Fixes

| ID | Issue | How It Was Fixed | Files |
| :--- | :--- | :--- | :--- |
| **BUG-001** | All 5 modular preference toggles (`askMorningFloat`, `askEveningCashCount`, `enableExpiryTracking`, `showQuickKeys`, `enableVeresiyeLimitWarning`) were silently dropped by `PUT /api/settings` and omitted from `GET /api/settings`. | Added all 5 preference keys to `WHITELISTED_KEYS`. | `src/server/routes/settings.ts` |
| **BUG-004** | `/api/sales/recent` omitted product `unit`, causing KG items to display and refund as integer `ADET`. | Added `unit: products.unit` to `SaleSummaryItem` and `listRecentSales`. | `src/server/services/sales.ts` |
| **BUG-007** | Owner cash withdrawals (`KASADAN_CIKIS`) were summed into P&L operating expenses (`profit.expenses`), understating net profit. | Excluded `category === 'KASADAN_CIKIS'` from `profit.expenses` in Z-Report and Range Report while keeping it in `cash.cashExpenses` for drawer reconciliation. | `src/server/services/cash.ts`, `src/server/services/reports.ts` |
| **BUG-008** | `En Çok Satan 10 Ürün` in Range Reports showed gross sales (ignoring refunds) and omitted `unit`. | Subtracted `refundItems` (`qtyMilli`, `amountKurus`) per product in `getRangeReport`, filtered `qtyMilli > 0`, and added `unit`. | `src/server/services/reports.ts` |
| **BUG-013** | Unbatched products with negative stock (`stockMilli < 0`) were omitted from `outOfStock` alerts; `expiryWarnDays` lacked a guard against `null`/invalid values. | Updated `getAlerts` to include `stockMilli < 0` regardless of batch history and fall back to `7` if `expiryWarnDays` is invalid. | `src/server/services/alerts.ts` |

---

## 2. Frontend & UX Fixes

| ID | Issue | How It Was Fixed | Files |
| :--- | :--- | :--- | :--- |
| **BUG-002** | `KgQtyDialog` on-screen `NumPad` dropped the decimal comma (`,`), turning `1,25` into `125,000 kg`. | Replaced `parseFloat` round-tripping with raw string state (`rawText`) preserving trailing `,` and up to 3 decimal places, plus live line-total preview. | `src/renderer/screens/Satis/KgQtyDialog.tsx` |
| **BUG-003** | Batch `Maliyet` rendered `₺NaN,NaN` in `Stok -> Stoktaki Partiler`. | Fixed property name mismatch: `b.costPriceKurus` → `b.unitCostKurus` (matching DB schema). | `src/renderer/screens/Stok/index.tsx` |
| **BUG-004** | `RecentSalesDialog` hardcoded `ADET` and `±1000` steps, preventing partial KG refunds. | Rendered `QtyInput` (`unit="KG"`) + `"Tamamı"` button for KG items, formatted with `item.unit`, and guarded against over-refunding. | `src/renderer/screens/Satis/RecentSalesDialog.tsx` |
| **BUG-005** | POS keyboard shortcuts (`+`, `-`, `Delete`) mutated the wrong basket row after `ArrowUp`/`ArrowDown`. | Added `selectedIndex` to the `keydown` `useEffect` dependency array and extracted `changeItemQtyAt` / `removeItemAt`. | `src/renderer/screens/Satis/index.tsx` |
| **BUG-006** | `SATIŞ` bottom buttons (`Veresiye F3`, `Parçalı F4`, `Sepeti Boşalt`) clipped below `768px` when a global banner was visible. | Changed root container from `height: 'calc(100vh - 60px)'` to `height: '100%'` with `minHeight: 0`. | `src/renderer/screens/Satis/index.tsx` |
| **BUG-007** | `IKRAM` expenses displayed a `BANKADAN` badge and inflated `BANKADAN ÖDENEN`. | Tagged `IKRAM` rows with a `STOKTAN` badge, excluded `IKRAM` from `BANKADAN ÖDENEN`, and added a `STOKTAN İKRAM` summary readout. | `src/renderer/screens/Gider/index.tsx` |
| **BUG-008** | `En Çok Satan 10 Ürün` displayed raw `qtyMilli / 1000` with English dot decimals (`0.5`). | Formatted quantities via `formatQty(p.qtyMilli, p.unit || 'ADET')`. | `src/renderer/screens/GunSonu/index.tsx` |
| **BUG-009** | Global banners (`Dünkü gün kapatılmadı`, `SKT yaklaşıyor`) and `TabBar` badges stayed stale until tab switch. | Extracted `refreshGlobalState` in `App.tsx` and passed `onGlobalDataChange` to `Satış`, `Mal Girişi`, `Stok`, `Gün Sonu`, and `Ayarlar`. | `src/renderer/App.tsx`, screen components |
| **BUG-010** | `+ Yeni Ürün Ekle` on `Stok` opened the POS `"Bu barkod kayıtlı değil"` dialog with no barcode input. | Added `mode?: 'POS' \| 'STOCK'` to `NewProductDialog` (stock mode shows `"Yeni Ürün Ekle"`, editable barcode input, `"Ürünü Kaydet"`). | `src/renderer/screens/Satis/NewProductDialog.tsx`, `src/renderer/screens/Stok/index.tsx` |
| **BUG-011** | `Sayım Düzelt (Mevcut: ...)` inside `Ürün Detayı` went stale after stock mutations and used `.` instead of `,`. | Synced `selectedProduct` from refreshed products after `Sayım Düzelt`/`Fire`/`İade` and formatted via `formatQty`. | `src/renderer/screens/Stok/index.tsx` |
| **BUG-012** | Clicking `Göster` on the amber SKT banner did not activate the `SKT YAKLAŞAN` filter. | Passed `requestedFilter` (`{ filter: 'EXPIRING', nonce }`) from `App.tsx` to `StokScreen`. | `src/renderer/App.tsx`, `src/renderer/screens/Stok/index.tsx` |
| **BUG-013** | `BİTEN ÜRÜNLER` hardcoded `0 {p.unit}` instead of showing actual negative stock. | Replaced hardcoded `0` with `formatQty(p.stockMilli, p.unit)`. | `src/renderer/screens/Stok/index.tsx` |
| **BUG-014** | `Veresiye -> Hesap Hareketleri` duplicated sale notes (`"Satış #8 - Satış #8"`). | Skipped appending `row.note` when `row.note.trim() === description`. | `src/renderer/screens/Veresiye/index.tsx` |
| **BUG-015** | Electron-only backup controls (`Yedekten Geri Yükle`, `Yedek Şifresini Değiştir`) silently no-op'd or threw `TypeError` in browser mode. | Guarded `window.esnaf?.backup` calls with clear Turkish desktop-only messages. | `src/renderer/screens/Ayarlar/index.tsx` |
| **BUG-016** | `NewProductDialog` allowed `₺0,00` sale price; `Stok` allowed duplicate Quick Key `#1` slots. | Enforced `salePriceKurus > 0` in `NewProductDialog`; auto-suggested next free Quick Key slot and blocked duplicate slot assignment with an inline warning in `Stok`. | `src/renderer/screens/Satis/NewProductDialog.tsx`, `src/renderer/screens/Stok/index.tsx` |
| **BUG-017** | Narrow button text overflow in `Ayarlar`, `TabBar` horizontal clipping, missing mouse row controls in POS basket, and `act(...)` test warning. | Set `height: 'auto'` on `Ayarlar` backup buttons, added `overflowX: 'auto'` + `whiteSpace: 'nowrap'` on `TabBar`, added `-`/`+`/`✕` buttons on POS basket rows, and awaited initial effects in `satis.test.tsx`. | `src/renderer/screens/Ayarlar/index.tsx`, `src/renderer/ui/TabBar.tsx`, `src/renderer/screens/Satis/index.tsx`, `tests/web/satis.test.tsx` |
| **Feature** | **Veresiye Overpayment Confirmation:** Paying more than current debt created a negative credit balance without confirmation. | Added an inline amber warning and required confirmation checkbox (`"Fazla ödemeyi (alacak/avans) onaylıyorum"`) inside `Ödeme Al`. | `src/renderer/screens/Veresiye/index.tsx` |

*(Also wired `enableExpiryTracking` in `StokScreen` and `enableVeresiyeLimitWarning` in `VeresiyeScreen` as part of `BUG-001`.)*

---

## 3. Verification & Regression Tests

- **New Regression Tests Added:**
  - `tests/api/api.test.ts` — `PUT/GET /api/settings` persistence for all 5 preference flags + `/api/sales/recent` `unit` field (`BUG-001`, `BUG-004`).
  - `tests/unit/reports.test.ts` — Net `topProducts` after refund + `KASADAN_CIKIS` excluded from `profit.expenses` (`BUG-007`, `BUG-008`).
  - `tests/unit/alerts.test.ts` — Unbatched negative-stock product included in `outOfStock` (`BUG-013`).
  - `tests/web/satis.test.tsx` — `KgQtyDialog` NumPad decimal `1,25 -> 1250` + keyboard `ArrowUp` & `+` row mutation (`BUG-002`, `BUG-005`).
- **Validation Commands (All Passing):**
  - `npm.cmd test` → **96/96 passed** (`76` Node/API + `20` React Web, zero warnings)
  - `npm.cmd run build` → **Clean** (`main`, `preload`, `renderer`)
  - `npm.cmd run test:e2e` → **1/1 passed** (Playwright Electron E2E)

---

## 4. Notes for Future Devs & Coding Agents

- **Backend Dev Reload:** `electron-vite dev` hot-reloads `src/renderer/**` via Vite HMR, but changes under `src/server/**` or `src/main/**` require restarting `npm run dev` to take effect on `http://127.0.0.1:45678`.
- **Browser Preview Mode:** `src/renderer/api.ts` falls back to `http://127.0.0.1:45678` (`x-esnaf-token: esnaf-local-desktop-token`) when `window.esnaf` is absent, enabling full browser QA for HTTP flows while Electron-only IPC (`window.esnaf.backup.*`, `window.esnaf.setup.init`) degrades gracefully.
