export const ERRORS_TR: Record<string, string> = {
  UNAUTHORIZED: 'Yetkisiz erişim.',
  GECERSIZ_VERI: 'Geçersiz veri gönderildi.',
  GUN_ACILMADI: 'Açık bir gün oturumu bulunamadı. Önce güne başlayın.',
  GUN_ACIK: 'Zaten açık bir gün var.',
  GUN_KAPALI: 'Gün zaten kapatılmış.',
  BARKOD_VAR: 'Bu barkod zaten kayıtlı.',
  URUN_BULUNAMADI: 'Ürün bulunamadı.',
  PARTI_BULUNAMADI: 'Stok partisi bulunamadı.',
  YETERSIZ_STOK: 'Yetersiz stok.',
  BOS_SEPET: 'Sepet boş.',
  ODEME_TUTMUYOR: 'Ödeme toplamı sepet tutarıyla aynı değil.',
  MUSTERI_GEREKLI: 'Veresiye satışı için müşteri seçilmelidir.',
  GECERSIZ_MIKTAR: 'Geçersiz miktar.',
  IADE_FAZLA: 'İade miktarı kalan satılan miktardan fazla olamaz.',
  IADE_YONTEMI: 'İade yöntemi satışta kullanılan ödeme yöntemlerinden biri olmalıdır.',
  GECERSIZ_TUTAR: 'Geçersiz tutar.',
  MUSTERI_BULUNAMADI: 'Müşteri bulunamadı.',
  SATIS_BULUNAMADI: 'Satış bulunamadı.',
  OTURUM_BULUNAMADI: 'Kasa oturumu bulunamadı.',
  GECERSIZ_KATEGORI: 'Geçersiz gider kategorisi.'
}

export function getErrorMessageTR(code: string, fallback?: string): string {
  return ERRORS_TR[code] || fallback || code
}
