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

## Kurallar

- **Doğrulama (`dogrula.ts`):** E-posta ve telefon, araştırmada açılan sayfanın metninde yoksa silinir. Kaynağı açılmamış ya da arama sonucunda görülmemiş firma listeye girmez. `ad.soyad@` biçimindeki adresler saklanmaz.
- **Ücret (`butce.ts`):** Her iş başlamadan önce pay ayırır (katalog 1,5 $, araştırma 3 $). Aylık sınır aşılacaksa iş başlamaz. Bu sınır tahmine dayanır; kesin sınır için Claude Console'da harcama limiti de koyun.
- **Mod:** API anahtarı yoksa site girişten sonra örnek veriyi gösterir.
- **Veri:** `VERI` klasöründe kullanıcı başına ayrı JSON dosyaları. Yüklenen PDF saklanmaz.
