# Esnafİşi V1 — Offline Desktop POS & Inventory Showcase

> [!CAUTION]
> **PORTFOLIO & ARCHITECTURAL SHOWCASE ONLY — NO COMMERCIAL LICENSE & NO LIABILITY**
> This repository is published strictly for **personal portfolio, code review, and software architecture demonstration** purposes.
> - **Not for Commercial or Production Use:** All rights are reserved ([LICENSE](./LICENSE)). You may not deploy, sell, or use this software in real retail/business operations without explicit written permission.
> - **Provided "AS IS" Without Warranty:** The author assumes **zero responsibility or liability** for financial calculations, cash drawer records, credit ledger (*veresiye*) balances, data integrity, or any damages arising from running this code.
> - **Not a Fiscal Device:** This software is **not** a GİB-certified fiscal cash register (*Mali Onaylı ÖKC / Yazar Kasa*) and does not replace official tax documents.
> - Read the full bilingual notice in [**DISCLAIMER.md**](./DISCLAIMER.md) and [**LICENSE**](./LICENSE).

> [!IMPORTANT]
> **YASAL UYARI VE SORUMLULUK REDDİ (TÜRKÇE):**
> Bu proje yalnızca **yazılım mimarisi gösterimi ve portföy sunumu** amacıyla paylaşılmıştır. Ticari veya gerçek işletme kullanımı için lisanslanmamıştır. Yazılım **"OLDUĞU GİBİ" (AS-IS)** sunulmakta olup; geliştirici kasa, veresiye, stok hesaplamaları veya veri kaybı dahil hiçbir maddi/ticari zarardan sorumlu tutulamaz. GİB onaylı resmi yazar kasa (ÖKC) veya resmi muhasebe sistemi değildir. Detaylar için [**DISCLAIMER.md**](./DISCLAIMER.md) ve [**LICENSE**](./LICENSE) dosyalarını inceleyiniz.

---

**Esnafİşi V1** is an offline-first Windows desktop application prototype designed for small neighborhood grocers (*bakkal / market / şarküteri*). It runs 100% locally without an internet connection, supports USB barcode scanners (`HID`), manages customer credit ledgers (*veresiye*), tracks batch inventory and expiry dates (*FEFO & SKT*), and performs encrypted dual backups (`.esnafyedek`).

## Key Architectural Highlights

- **100% Offline & Encrypted Storage:** SQLite database encrypted at rest using **SQLCipher** (`better-sqlite3-multiple-ciphers`), with the database key protected via Windows DPAPI (`electron.safeStorage`).
- **Append-Only Financial & Stock Ledger:** All monetary values are stored in integer *kuruş* and quantities in integer *milli-units* (`1000 = 1 adet/kg`) to eliminate floating-point rounding errors. Stock is deducted via **FEFO** (*First-Expired, First-Out*).
- **Frictionless UX & Custom SVG Iconography:**
  - High-contrast warm-paper daylight palette (`≥56 px` touch/click targets, `20 px` base typography).
  - 100% original inline SVG vector icons (`src/renderer/ui/icons.tsx`) with zero external icon-font or copyright dependencies.
  - Configurable **Module & Workflow Preferences** (`src/shared/preferences.ts`) allowing non-technical users to skip morning cash counting (`₺0 Devir` 1-click skip or automatic background session start) and toggle optional UI modules.
- **Dual-Key Authenticated Backups (`.esnafyedek`):** Backups are encrypted with **AES-256-GCM** using a random Backup Master Key (`BMK`) wrapped independently by both the user's password and a printable 24-character recovery code (`scrypt` KDF + `CRC-8` checksum).

## Technology Stack

- **Desktop Runtime:** Electron 33 (`electron-vite` + `electron-builder` NSIS installer)
- **Local Backend API:** Fastify 5 + Zod validation bound to `127.0.0.1`
- **Database & ORM:** Drizzle ORM + `better-sqlite3-multiple-ciphers` (SQLCipher)
- **Frontend UI:** React 19 + TypeScript 5
- **Automated Testing:** Vitest (Node unit/API + `happy-dom` React component tests) + Playwright Electron E2E (`94` automated tests)

## Development Commands

### Install Dependencies
```bash
npm.cmd install
```

### Start Development Environment
```bash
npm.cmd run dev
```
Starts the Electron desktop shell, the local Fastify backend (`127.0.0.1:45678` in local dev mode), and the Vite HMR renderer (`http://localhost:5173`).

### Run Automated Tests
```bash
# Run all Node unit/API tests (75 tests) + React UI component tests (18 tests)
npm.cmd test

# Run Node unit/API tests only
npm.cmd run test:node

# Run React UI component tests only
npm.cmd run test:web

# Run Playwright End-to-End Electron checkout & Z-report test
npm.cmd run test:e2e
```

### Build & Package Windows Installer (`Setup.exe`)
```bash
# Compile main, preload, and renderer bundles into out/
npm.cmd run build

# Package Windows NSIS installer into dist/EsnafIsi-Kurulum-1.0.0.exe
npm.cmd run dist
```

## Documentation & Legal Links

- [Legal Disclaimer & No-Liability Notice (`DISCLAIMER.md`)](./DISCLAIMER.md)
- [Copyright & Showcase License (`LICENSE`)](./LICENSE)
- [End-User Guide (Turkish) (`KULLANIM-KILAVUZU.md`)](./KULLANIM-KILAVUZU.md)
- [Product Requirements Specification (`docs/requirements-spec.md`)](./docs/requirements-spec.md)
- [System Architecture & Design Spec (`docs/superpowers/specs/2026-11-12-esnafisi-v1-design.md`)](./docs/superpowers/specs/2026-11-12-esnafisi-v1-design.md)
- [Implementation Plan (`docs/superpowers/plans/2026-11-12-esnafisi-v1.md`)](./docs/superpowers/plans/2026-11-12-esnafisi-v1.md)
