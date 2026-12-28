# İhracat Ofisim tanıtımı

- `index.html`: tanıtım sayfası. Derleme gerekmez; `fontlar/`, `fontlar.css`, `logo-yalin.svg`, `simge.svg` ve `onizleme.png` ile birlikte kopyalanır.
- `gorseller/`: LinkedIn kapağı ve paylaşım görselleri. `kaynak.html` değişince `node tanitim/gorseller/uret.cjs` ile yeniden üretilir.
- `logo.svg` (sloganlı), `logo-yalin.svg`, `simge.svg`: kullanıcının verdiği logonun vektör çizimi.
- `onizleme.png`: bağlantı paylaşılınca görünen resim. Aynı komut `gorseller/onizleme.png` dosyasını üretir, buraya taşıyın.

Yayından önce:

1. `og:image` adresini sayfanın yayınlanacağı alan adına göre düzeltin. Resim şifresiz açılmalıdır.
2. Sayfadaki sözlerin çalışan sürümle aynı olduğunu kontrol edin.

Pilot başvuruları info@ostbilisim.com ve ayca@ostbilisim.com adreslerine gelir (`index.html`, `#iletisim`).
