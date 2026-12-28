# İhracatçım sunucusu

Girişi denetler, kataloğu Claude API ile okur ve webde alıcı firma araştırır. Arayüz `../prototip` klasöründedir. Yayınlama: [KURULUM.md](KURULUM.md).

```sh
npm install
npm test          # taklit Claude API ile, ücretsiz
npm run paket     # arayüzü ve sunucuyu derler, dist/ klasörünü hazırlar
```

Ücretsiz yerel deneme (firmalar kurgusaldır):

```sh
npm run taklit &
export VERI=/tmp/ihracat-veri
node dist/sunucu.mjs kullanici deneme
ANTHROPIC_BASE_URL=http://127.0.0.1:8099 ANTHROPIC_API_KEY=x node dist/sunucu.mjs   # http://localhost:8080
```

## Üyelik, ödeme ve yönetim paneli

- **Kayıtlar:** Müşteri verisi kişiye değil firma hesabına bağlıdır; `api()` yollarındaki `kim` hesabın kimliğidir (`uyelik.ts`). `uyeler.json` kişileri, `hesaplar.json` firmaları, `calisanlar.json` panele giren ekibi tutar. Sunucuda `kullanici` komutuyla açılan eski hesapların üyelik kaydı yoktur, sınırsız çalışırlar.
- **Paketler:** Fiyatlar `paketler.ts` içindedir ve ön sitede ayrıca yazar, ikisi birlikte değişmelidir. Sınırlar panelden değişir. Hak iş başlarken ayrılır; hata veren ya da sonuç bulamayan işte geri verilir.
- **Ödeme:** PayTR iFrame API (`paytr.ts`, `odeme.ts`). Paketi yalnızca imzası doğru bildirim açar, müşterinin döndüğü sayfa açmaz. Kart saklanmaz, otomatik yenileme yoktur: PayTR bunun için mağazaya ayrıca Non3D yetkisi vermek zorundadır.
- **Ayarlar:** PayTR ve e-posta bilgileri panelden girilir (`ayarlar.ts`), kayıt `.env` değerlerinin önüne geçer ve yeniden başlatma istemez.
- **Canlı satış şartı:** Panelde canlı kip (ya da `PAYTR_CANLI=1`) ve `metinler.ts` içindeki şirket bilgilerinin dolu olması. Aksi halde satın alma düğmesi görünmez, portal ve panel satışın kapalı olduğunu yazar.
- **Reklam ölçümü (`olcum.ts`):** Google etiketi yalnızca panelden açıldıysa, ziyaretçi izin verdiyse ve ana sayfa, `/hosgeldiniz`, `/tesekkurler` sayfalarında yüklenir. Adresinde gizli anahtar ya da içinde kişisel bilgi olan sayfaya eklenmemelidir.
- **Kayıt:** Hesap hemen açılır, e-posta doğrulaması girişe engel değildir. Kayıtta paket seçen (`Hesap.secim`), ödeyene ya da kendisi denemeyi başlatana kadar yalnızca paket sayfasını görür.
- **E-posta (`giden.ts`):** Gönderilemeyen e-posta `/veri/giden.json` içinde bekler, ayar düzelince gider. Şifre ve doğrulama bağlantısı diske yazılmaz, gönderilirken üretilir. Açılışta, hoş geldiniz e-postası hiç kutuya konmamış ve doğrulanmamış üyelere de gönderilir.
- **Panel:** `/yonetim`, arayüzü `../prototip/src/yonetim.tsx`. İlgilenilecekler listesinin kuralı `yonetim.ts` içindeki `neden` işlevidir.

## Plus analizleri

- **Ticaret verisi (`pazar/`):** CEPII BACI, Etalab Open Licence 2.0 (ticari kullanım serbest, kaynak gösterilir). UN Comtrade'in kendi verisi izinsiz ticari kullanıma kapalıdır, kullanılmaz. BACI yılda bir, ocak sonunda yenilenir: [indirme sayfasından](https://www.cepii.fr/CEPII/en/bdd_modele/bdd_modele_item.asp?id=37) HS17 dosyasını açıp `python3 pazar/hazirla.py <klasör> <sürüm>` çalıştırın (4 çekirdekte bir dakikadan kısa sürer), önce `python3 pazar/deneme.py` ile betiği sınayın.
- **Yollar:** `GET /api/pazar?hs=` ve `GET /api/segment?ulke=&ad=&hs=`. Paketi yetmeyen hesaba 402 ve `kod: 'paket'` döner; karar `plusVar` işlevindedir.
- **Hesaplar:** Puan, büyüme ve yorumlar `../prototip/src/analiz.ts` içindeki sabit kurallardır. Kaynakta olmayan değer boş kalır.

## Kurallar

- **Doğrulama (`dogrula.ts`):** E-posta ve telefon, araştırmada açılan sayfanın metninde yoksa silinir. Kaynağı açılmamış ya da arama sonucunda görülmemiş firma listeye girmez. `ad.soyad@` biçimindeki adresler saklanmaz.
- **Ücret (`butce.ts`):** Her iş başlamadan önce pay ayırır (katalog 1,5 $, araştırma 3 $). Aylık sınır aşılacaksa iş başlamaz. Bu sınır tahmine dayanır; kesin sınır için Claude Console'da harcama limiti de koyun.
- **Veri:** `VERI` klasöründe kullanıcı başına ayrı JSON dosyaları. Yüklenen PDF saklanmaz.
