# Esnaf İşi V1

Küçük market ve bakkallar için tasarlanmış, tamamen çevrimdışı (offline) çalışan Windows masaüstü kasa ve stok yönetim uygulaması.

---

## Gereksinimler

- **İşletim Sistemi:** Windows 10 / Windows 11 (64-bit)
- **Node.js:** v20.x veya v22.x LTS
- **Donanım:** Standart USB Barkod Okuyucu (klavye emülasyonlu), isteğe bağlı USB bellek

---

## Kurulum ve Komutlar

```bash
# Bağımlılıkları yükle
npm.cmd install

# Geliştirme modunda çalıştır (Hot-reload Electron + Fastify + React)
npm.cmd run dev

# Testleri çalıştır (Node/Electron + Web JSDOM)
npm.cmd test

# Sadece Node & API entegrasyon testlerini çalıştır
npm.cmd run test:node

# Sadece Web React bileşen testlerini çalıştır
npm.cmd run test:web

# Playwright uçtan uca (E2E) testini çalıştır
npm.cmd run test:e2e

# Windows Kurulum Dosyası (NSIS Installer) üret
npm.cmd run dist
```

Üretilen kurulum dosyası `dist/EsnafIsi-Kurulum-1.0.0.exe` konumunda yer alır.

---

## Mimari ve Tasarım İlkeleri

- **İç İçe Katmanlı Masaüstü Mimarisi:**
  - **Ana Süreç (Electron Main):** Pencere yaşam döngüsü, DPAPI tabanlı donanım şifre anahtarı (`safeStorage`), donanım seviyesi USB sürücü tespiti (`Win32_LogicalDisk`), ve 15 saniye zaman aşımlı güvenli kapanış yedekleme zamanlayıcısı.
  - **Gömülü Yerel Sunucu (Fastify):** Rastgele portta yalnızca loopback (`127.0.0.1`) dinleyen, her açılışta 192-bit kriptografik oturum anahtarı ile korunan gömülü REST API.
  - **Veri Katmanı (SQLCipher & Drizzle ORM):** `better-sqlite3-multiple-ciphers` ile 256-bit AES şifreli yerel SQLite veritabanı. Drizzle ORM ile tip güvenli şema ve migrasyonlar.
  - **Arayüz (React 19 & Segoe UI):** Dükkan ortamı için yüksek kontrastlı esnaf tasarım sistemi, 48px para üstü ekranı, USB barkod okuyucu küresel tuş yakalayıcısı (focus guard), dokunmatik ekranlar için sanal nümerik klavye.

- **Veri ve Para Güvenliği:**
  - **Tam Sayı Matematiği:** Bütün para değerleri kuruş (`integer kuruş`), bütün miktarlar mili-birim (`integer milli`: 1 adet = 1000 milli, 0.450 kg = 450 milli) olarak saklanır; float yuvarlama hataları matematiksel olarak engellenmiştir.
  - **Stok Takibi:** FEFO (İlk Biten İlk Çıkar) kuralı ile parti maliyet takibi ve son kullanma tarihi kontrolü. Negatif stok durumu açık parti maliyetleri ile dengelenir.
  - **Veri Yedekleme Formatı (`.esnafyedek`):** AAD kimlik doğrulamalı `AES-256-GCM` ve `Scrypt` anahtar türetimi. 24 karakterli Crockford Base32 kurtarma kodu ile şifre unutulma senaryolarında dahi veri kurtarma garantisi.

---

## Dokümantasyon

- [Kullanım Kılavuzu (Esnaf İçin)](file:///C:/Users/enisc/OneDrive/Desktop/EsnafIsi/KULLANIM-KILAVUZU.md)
- [Gereksinimler Şartnamesi](file:///C:/Users/enisc/OneDrive/Desktop/EsnafIsi/docs/requirements-spec.md)
- [Mimari Tasarım Şartnamesi](file:///C:/Users/enisc/OneDrive/Desktop/EsnafIsi/docs/superpowers/specs/2026-11-12-esnafisi-v1-design.md)
- [Uygulama Planı](file:///C:/Users/enisc/OneDrive/Desktop/EsnafIsi/docs/superpowers/plans/2026-11-12-esnafisi-v1.md)
