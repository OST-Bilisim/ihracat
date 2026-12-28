# İhracat Ofisim ön tanıtım sayfası

ihracatofisim.com'a giriş yapmadan gelen kişinin göreceği sayfa.

- `index.html`: sayfanın kaynağı. `fontlar/`, `ekran/` ve logolarla birlikte doğrudan tarayıcıda açılır.
- `node tanitim/paketle.mjs`: sunucu için her şeyi içinde tek dosya üretir (`dist/tanitim.html`).
- `node tanitim/ekranlar.cjs`: portalın ekran görüntülerini yeniler. Önce prototip derlenir.
- `gorseller/`: LinkedIn görselleri. `node tanitim/gorseller/uret.cjs` ile üretilir; çıkan `onizleme.png` bir üst klasöre taşınır.
- `logo.svg`, `logo-yalin.svg`, `simge.svg`: `marka/` içindeki `logo.svg`, `logo-arayuz.svg` ve `simge-kutulu.svg` dosyalarının kopyası.

**Paketler:** İçerik ve fiyatlar `index.html` sonundaki `PAKETLER` listesindedir. Üyelik ve ödeme açılınca oradaki `dugme` ve `adres` değerleri satın alma adımına, "Ön kayıt açık, satış henüz başlamadı" etiketi ve altındaki metin de güncel duruma çevrilir.

**Firma araştırması:** Uygulamada kendi ürünü için araştırma açılınca `index.html` ilk satırlarındaki `data-arastirma="yakinda"` değerini `"acik"` yapın. Araştırma, karne ve takip bölümlerindeki etiketler ve cümleler birlikte değişir.

**Bağlantılar:** "Giriş yap" `/giris` adresine gider. "Kayıt ol" sayfanın altındaki ön kayda iner; başvurular info@ostbilisim.com ve ayca@ostbilisim.com adreslerine e-postayla gelir. Portalda kayıt açılınca `href="#kayit"` bağlantıları kayıt adresiyle değiştirilir.

Yayından önce: `onizleme.png` şifresiz açılmalı ve ön kayıt için KVKK aydınlatma metni eklenmeli.
