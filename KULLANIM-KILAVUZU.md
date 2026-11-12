# Esnaf İşi V1 — Kullanım Kılavuzu

> [!CAUTION]
> **YASAL UYARI VE SORUMLULUK REDDİ:**
> Bu yazılım yalnızca portföy gösterimi ve teknik inceleme amacıyla geliştirilmiş bir prototiptir; ticari kullanım için lisanslanmamıştır ve T.C. Hazine ve Maliye Bakanlığı / GİB onaylı resmi bir Ödeme Kaydedici Cihaz (ÖKC / Yazar Kasa) veya resmi muhasebe programı **değildir**. Yazılım **"OLDUĞU GİBİ" (AS-IS)** sunulmakta olup, geliştirici kasa/veresiye/stok hesaplamaları veya veri kaybı dahil hiçbir maddi ya da ticari zarardan sorumlu tutulamaz. Ayrıntılı bilgi için [DISCLAIMER.md](./DISCLAIMER.md) ve [LICENSE](./LICENSE) dosyalarına bakınız.

Esnaf İşi, küçük ve orta ölçekli bakkal, market ve şarküteri esnafı için tasarlanmış; tamamen internetsiz (çevrimdışı) çalışan, USB barkod okuyucu uyumlu, veresiye defterli, stok ve SKT (Son Kullanma Tarihi) takipli ve şifreli otomatik yedekleme özellikli masaüstü yönetim sistemi prototipidir.

---

## 1. Kurulum ve Başlangıç

### Kurulum Adımları
1. Size iletilen `EsnafIsi-Kurulum-1.0.0.exe` kurulum dosyasını çift tıklayarak çalıştırın.
2. Kurulum tek tıkla otomatik olarak tamamlanır ve masaüstünüze **"Esnaf İşi"** kısayolu eklenir.
3. Kurulum tamamlandığında program kendiliğinden açılacaktır.

> [!NOTE]
> **Windows Koruması Uyarısı:**
> Kurulum dosyası yeni oluşturulduğu için Windows SmartScreen *"Windows bilgisayarınızı korudu"* uyarısı gösterebilir. Bu ekranda **"Ek bilgi"** bağlantısına tıklayın ve ardından açılan **"Yine de çalıştır"** butonuna basın.

---

## 2. İlk Açılış ve Kurulum Sihirbazı

Programı ilk açtığınızda 3 adımlı kolay kurulum sihirbazı sizi karşılar:

1. **Dükkan Adı:** Fişlerde ve gün sonu raporlarında görüntülenecek dükkan veya market adınızı yazın (Örn: *Bereket Market*).
2. **Yedek Şifresi ve Kurtarma Kodu:**
   - Otomatik veri yedeklerinizi şifrelemek için en az 6 karakterli bir şifre belirleyin.
   - Sistem size özel 24 karakterli bir **Kurtarma Kodu** (`XXXX-XXXX-XXXX-...`) üretecektir.
   - **"Bu Sayfayı Yazdır"** butonuna basarak bu kodu yazdırın veya güvenli bir yere not edin. Şifrenizi unutursanız verilerinizi kurtarmanın tek yolu bu koddur.
   - *"Kurtarma kodunu yazdım ve güvenli bir yere sakladım"* kutucuğunu işaretleyerek ilerleyin.
3. **USB Seçimi ve Örnek Veriler:**
   - Bilgisayarınıza takılı bir USB bellek varsa listeden seçebilirsiniz. İstemiyorsanız *"Şimdilik Geç"* seçeneğini kullanabilirsiniz.
   - *"Örnek ürün ve müşterilerle başla"* seçeneğini işaretleyerek en çok satılan 15 temel market ürünü ve 3 örnek veresiye müşterisiyle sistemi hemen denemeye başlayabilirsiniz.

---

## 3. Günlük Çalışma Düzeni

### Sabah: Güne Başlama
- Sabah programı açtığınızda ekrana **"Güne Başla"** penceresi gelir.
- Çekmecede dünden kalan veya sabah koyduğunuz bozuk para / açılış kasasını (float) girin (Örn: `₺150,00`).
- **"Güne Başla"** butonuna bastığınızda kasa oturumu başlar ve satışa hazır hale gelirsiniz.

### Gün İçi: Satış Yapma
- **Barkod Okutma:** Barkod okuyucu ile ürün barkodunu okutmanız yeterlidir. Ürün anında sepete eklenir. Aynı ürünü tekrar okutursanız adedi 1 artar.
- **Elle Arama:** Barkodsuz ürünler için yukarıdaki arama kutusuna ürün adının birkaç harfini yazıp Enter'a basabilirsiniz.
- **Tartılı Ürünler (KG):** Tartılı bir ürün (peynir, zeytin, manav vb.) okutulduğunda ekrana tartı penceresi gelir; gramajı yazıp (Örn: `0,450`) sepete ekleyebilirsiniz.
- **Hızlı Tuşlar:** Ekmeğin, simidin veya suyun barkoduyla uğraşmamak için sağ taraftaki renkli hızlı tuşlara tıklayabilir veya klavyeden kısayol tuşlarını kullanabilirsiniz.

#### Ödeme Alma Seçenekleri
- **F1 - Nakit:** Müşterinin verdiği parayı (Örn: `₺100`) yazın veya banknot tuşlarına basın. Sistem **Para Üstünü** 48 piksel dev yeşil rakamlarla ekranda gösterir.
- **F2 - Kredi Kartı:** POS cihazından çekim yaptıktan sonra Kart butonuna basarak satışı tamamlayın.
- **F3 - Veresiye:** Müşteri arama penceresinden müşterinizi seçin. Sistem eski borcunu ve yeni borcunu anlık olarak gösterir.
- **F4 - Parçalı Ödeme:** Bir kısmı nakit, bir kısmı kart veya veresiye olan ödemeler için tutarları paylaştırın. Kalan 0 olduğunda satışı tamamlayın.

### Akşam: Gün Sonu ve Kasa Kapatma
- Gün bittiğinde yukarıdaki **"GÜN SONU"** sekmesine geçin.
- Ekranda günün 4 temel bloğu listelenir:
  1. **Kasa Durumu:** `Sabah Kasa + Nakit Satışlar + Veresiye Tahsilat - Nakit Giderler = Beklenen Nakit`.
  2. **Satışlar ve Cirolar:** Nakit, Kart, Veresiye toplamları ve Net Ciro.
  3. **Kâr ve Maliyet:** Satılan malların alım maliyeti ve tahmini net kârınız.
  4. **Risk Göstergeleri:** Toplam açık veresiye ve kritik stok sayıları.
- **"Kasayı Say"** kutusuna çekmecedeki nakit parayı sayıp yazın. Sistem anında **"Kasa tamam"**, **"₺X eksik"** veya **"₺X fazla"** olarak farkı gösterir.
- **"Günü Kapat"** butonuna basıp onaylayın.
- Günün Z raporu arşivlenir, kasa kilitlenir ve bilgisayarınıza (ve takılıysa USB belleğinize) şifreli otomatik yedek alınır.

---

## 4. Veresiye Defteri

- **Müşteri Listesi:** En çok borcu olan müşteriler en üstte listelenir. Borcu olanlar kırmızı, hesabı sıfır veya alacaklı olanlar yeşil görünür.
- **Yeni Müşteri:** "+ Yeni Müşteri" butonuna basarak müşteri adı, telefonu ve isteğe bağlı veresiye borç limiti belirleyebilirsiniz.
- **Ödeme Al:** Müşteri detayındaki büyük yeşil **"Ödeme Al"** butonuna basın:
  - Alınan tutarı yazın.
  - Ödemenin Nakit mi yoksa Kartla mı alındığını seçin.
  - Sistem ödeme sonrasında müşterinin kalan borcunu anlık gösterir.
  - Onayladığınızda müşterinin borcu anında düşer ve kasa nakit akışına eklenir.
- **Hesap Özeti:** Müşterinin geçmiş tüm satışları, borçlanmaları ve ödemeleri tarih ve saat detaylarıyla listelenir.

---

## 5. Mal Girişi (Ürün Kabulü)

Toptancıdan veya halden mal geldiğinde:
1. İsteğe bağlı olarak üst kısımdan **Tedarikçi** seçin.
2. Barkod kutusuna ürünün barkodunu okutun.
3. Sistem klavye odağını otomatik olarak şu sırayla yönlendirir:
   - **Miktar** yazın → Enter
   - **Alış Fiyatı** yazın → Enter (Son alış fiyatı otomatik gelir)
   - **SKT (Son Kullanma Tarihi)** yazın (GG.AA.YY formatında, örn: `15.06.26`) → Enter
4. Ürün teslimat listesine eklenir. Tarih hatalı girilirse (Örn: `31.02.26`) alan kırmızı olur ve eklemeyi engeller.
5. Faturadaki tüm ürünler bittiğinde alttaki büyük **"Girişi Kaydet"** butonuna basın. Stoklar ve partiler güncellenir.

---

## 6. Stok ve SKT Takibi

Yukarıdaki 4 renkli filtre kutusu ile stoğunuzu kontrol edin:
- **Tarihi Geçmiş (Kırmızı):** Tarihi dolmuş ürünleri listeler. Yanındaki **"Fire / Zayi Yaz"** butonuna basarak ürünü zayi olarak stoktan düşebilirsiniz.
- **SKT Yaklaşan (Sarı):** Son kullanma tarihi yaklaşan ürünleri listeler; öne çıkarıp indirimle satabilirsiniz.
- **Biten Ürünler (Kırmızı):** Stoğu tükenmiş ürünler.
- **Azalanlar (Sarı):** Sizin belirlediğiniz kritik stok seviyesinin altına inmiş ürünler.

### Parti İşlemleri
Ürün listesinde herhangi bir ürüne tıkladığınızda:
- Ürün adını, satış fiyatını, kritik seviyesini ve hızlı tuş rengini değiştirebilirsiniz.
- Alt kısımdaki partilerden **"Tedarikçiye İade"**, **"Fire"** veya **"Sayım Düzelt"** (raftaki sayımı sisteme eşitleme) yapabilirsiniz.

---

## 7. Giderler ve İkram

- **Fatura ve Masraflar:** Üstteki Elektrik, Su, Doğalgaz, Kira, İnternet, Muhasebe butonlarına basarak tutarı girin. Masraflar varsayılan olarak **Bankadan** (hesaptan/karttan) ödenmiş sayılır; çekmeceden ödendiyse **Kasadan** seçebilirsiniz.
- **İkram Kaydet:** Müşteriye açılan bir bisküvi veya personele verilen bir çay için **"İkram Kaydet"** butonuna basın. Ürünü ve adedini seçin. Ürün stoktan otomatik düşülür, maliyeti gider olarak yazılır.
- **Kasadan Para Çıkışı:** Çekmeceden bozuk para yaptırmak veya şahsi harcama için para aldığınızda tutarı ve açıklamayı yazarak kaydedin.

---

## 8. Güvenlik, Otomatik Yedekleme ve Kurtarma

- **Çift Katmanlı Yedekleme:** Esnaf İşi, her gün sonu kapandığında ve programdan çıkıldığında otomatik yedek alır.
  - Belgeler klasöründe son 30 günün yedeği saklanır.
  - Seçtiğiniz USB bellek takılıysa USB içerisinde son 60 günün yedeği saklanır.
- **Askeri Düzeyde Şifreleme:** Yedek dosyalarınız (`.esnafyedek`) AES-256-GCM ve Scrypt algoritmalarıyla şifrelenir. Başka kimse dosyayı açamaz veya içeriğini göremez.
- **USB Uyarısı:** USB belleğe 7 gündür yedek alınmadıysa ana ekranda sarı uyarı şeridi belirir (*"USB yedeği 7 gündür alınmadı"*). USB belleğinizi bilgisayara takıp Ayarlar'dan *"Şimdi Yedekle"* butonuna basmanız yeterlidir.
- **Yedekten Geri Yükleme:** Bilgisayarınız bozulursa veya yeni bir bilgisayara geçerseniz:
  1. Esnaf İşi'ni yeni bilgisayara kurun.
  2. **Ayarlar → "Yedekten Geri Yükle"** butonuna basın.
  3. USB belleğinizdeki en son `.esnafyedek` dosyasını seçin.
  4. Şifrenizi veya Kurtarma Kodunuzu girin.
  5. Önizleme ekranında kayıtlı satış, ürün ve müşteri sayılarını kontrol edip **"Veritabanını Geri Yükle"** butonuna basın. Tüm verileriniz saniyeler içinde eksiksiz geri gelir.
