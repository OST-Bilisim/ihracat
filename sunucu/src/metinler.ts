// Üyelik ve satış metinleri. Metin değişince surum da değişmeli: müşterinin onayladığı sürüm kaydedilir.
export const METINLER: Record<'kvkk' | 'kullanim' | 'satis' | 'iade', { baslik: string; surum: string; html: string }> = {
  kvkk: { baslik: 'Üyelik için aydınlatma metni', surum: 'taslak', html: '' },
  kullanim: { baslik: 'Kullanım koşulları', surum: 'taslak', html: '' },
  satis: { baslik: 'Ön bilgilendirme ve mesafeli satış sözleşmesi', surum: 'taslak', html: '' },
  iade: { baslik: 'İptal ve iade koşulları', surum: 'taslak', html: '' },
}
