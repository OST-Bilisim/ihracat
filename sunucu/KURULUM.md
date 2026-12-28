# İhracat Ofisim sunucu kurulumu

Giriş sayfası ve portal tek bir Node uygulamasıdır; Docker ile çalışır. İlk kurulum aşağıdadır. Katalog okuyucu ayrı bir konteynerdir ve güncelleme betiğiyle kurulur.

```sh
cp ornek.env .env && chmod 600 .env     # yalnızca ilk kurulumda
docker compose up -d --build
docker compose exec uygulama node sunucu.mjs kullanici ost    # şifreyi bir kez gösterir
```

Uygulama yalnızca `127.0.0.1:8090` adresini dinler (`.env` içinde `DIS_PORT` ile değişir). Caddy'de site bloğu:

```
ihracatofisim.com {
	reverse_proxy 127.0.0.1:8090
}
www.ihracatofisim.com, ihracatcim.ostbilisim.com {
	redir https://ihracatofisim.com{uri}
}
```

Eski `basic_auth` satırları kaldırılır. Caddy bir konteynerde çalışıyorsa `127.0.0.1` yerine iki konteynerin ortak ağı kullanılır.

- **Firma araştırması:** Anahtarsız ve ücretsiz çalışır; konteynerin internete çıkabilmesi yeterlidir. Adaylar `firma-verisi/` içindeki Overture Maps listesinden seçilir, siteleri o anda açılır. Liste `firma-verisi/hazirla.py` ile yenilenir.
- **API anahtarı (isteğe bağlı):** Ücretsiz araştırmanın yerine Claude ile webde aramayı koyar, ücretlidir. `.env` içindeki `ANTHROPIC_API_KEY` satırına yazılır, sonra `docker compose up -d` çalıştırılır.
- **Kullanıcı silme:** `docker compose exec uygulama node sunucu.mjs kullanici-sil ost`. `kullanici` komutu var olan adda şifreyi yeniler.
- **Yedek:** `docker compose cp uygulama:/veri ./yedek`

## Yönetim paneli, e-posta ve ödeme

Hepsi isteğe bağlıdır; ayar yapılmadan da site açılır, o özellik kapalı kalır. Sunucuda yalnızca ilk yönetici açılır, gerisi panelden girilir.

**1. İlk yönetici.** `docker compose exec uygulama node sunucu.mjs yonetici ADI` şifreyi bir kez gösterir. Panel: `https://ihracatofisim.com/yonetim`. Ekibin geri kalanı panelde Ayarlar sayfasından eklenir. Aynı komut var olan yöneticinin şifresini yeniler.

**2. E-posta.** Panelde Ayarlar, E-posta gönderimi. Kaydedince ekip adresine bir deneme e-postası gider. Bu ayar olmadan da yeni üyeler hemen girer; yalnızca doğrulama, şifre yenileme ve hatırlatma e-postaları gitmez.

**3. PayTR.** Panelde Ayarlar, PayTR. Mağaza no, parola ve gizli anahtar PayTR mağaza panelindeki Bilgi sayfasındadır; kaydedince PayTR'ye sorulup denenir. Aynı yerde yazan bildirim adresi PayTR paneline girilir. Bir mağazanın tek bildirim adresi vardır: mağaza başka bir sitede de kullanılıyorsa adresi değiştirmeyin, o sitenin ödemeleri bozulur, PayTR'den ikinci mağaza isteyin. Yeni bilgiler deneme kipinde başlar: yalnızca panelde "Bizim deneme hesabımız" diye işaretlenen müşteri ödeme sayfasını görür ve karttan para çekilmez. Deneme ödemesi "Ödendi (deneme)" görününce "Canlı satışı aç" düğmesine basılır.

**4. Google reklam ölçümü.** Panelde Ayarlar, Google reklam ölçümü. Google Ads'te açılan iki dönüşümün (ücretsiz deneme kaydı, satın alma) kodları yapıştırılır. "Ölçümü aç" düğmesi, hukukçunun onayladığı metin yeni sürümle eklenince (`metinler.ts`, `OLCUM_ONAYI`) görünür. O ana kadar ziyaretçi bant görmez ve Google etiketi yüklenmez.

Bu ayarları yalnızca yönetici yetkisi olan görür. Gizli değerler kaydedildikten sonra ekranda ve günlükte görünmez; veri birimindeki `ayarlar.json` dosyasında, yalnızca uygulamanın okuyabileceği biçimde ama şifrelenmeden durur. `/veri` yedeğini buna göre saklayın. İstenirse aynı bilgiler `.env` dosyasından da verilebilir (`ornek.env`); panelde kayıt varsa o geçerlidir.

## ihracatcim.ostbilisim.com'dan ihracatofisim.com'a geçiş (bir kez)

Uygulamanın adı değişti; klasör, Docker projesi, konteyner ve birim adları `ihracatcim` olarak kalır. Değiştirilirse kayıtlar ve şifreler boş bir birimde açılır.

1. `getent ahostsv4 ihracatofisim.com` ve `getent ahostsv4 www.ihracatofisim.com` bu sunucunun adresini göstermeli. Göstermiyorsa durun; Caddy sertifika alamaz. Alan adında AAAA kaydı varsa o da bu sunucuyu göstermeli.
2. Caddyfile'ı yedekleyin. `ihracatcim.ostbilisim.com` bloğundaki ayarı (hangi adrese yönlendiriyorsa) aynen `ihracatofisim.com` bloğuna kopyalayın. Eski blok şimdilik kalsın. Diğer sitelerin bloklarına dokunmayın.
3. `caddy validate` geçerse `caddy reload` çalıştırın (yeniden başlatmayın, diğer siteler kesilir).
4. `https://ihracatofisim.com/saglik` "tamam" döndürünce `www` ve eski adresi yukarıdaki gibi yeni adrese yönlendirin, yine doğrulayıp yeniden yükleyin.

Kullanıcı adı ve şifre aynı kalır; yeni adreste bir kez daha giriş yapılır.

## GitHub'dan güncelleme ("yeni sürümü yükle")

Yayınlanan sürüm her zaman `main` dalıdır; numarası `sunucu/package.json` içindedir. Depoda derlenmiş dosya yoktur. `main` dalının temiz bir kopyasında:

```sh
bash sunucu/yukle.sh
```

Betik kurulu siteyi kendisi bulur, bir Node konteynerinde derler, çalışan imajı `ihracatcim-yedek:…` adıyla saklar, aynı adla yeni imaj hazırlayıp siteyi yeniden açar ve katalog okuyucuyu kurar. Dosyaların klasörde ya da yalnızca imajın içinde olması fark etmez. Site açılmazsa önceki sürüme döner. `.env`, compose dosyası ve Caddy ayarı değişmez.

**Şifreler ve kayıtlar korunmalı:** Güncellemede `kullanici` komutunu çalıştırmayın, var olan şifreyi yeniler. `docker compose down -v` çalıştırmayın, verileri siler. Kurulu klasörü ve Docker proje adını değiştirmeyin; değişirse Docker boş bir veri birimi açar.

## Katalog okuyucu

`ihracatcim-okuyucu` konteyneri, açık kaynak Qwen3.5 0.8B modelini bu sunucuda çalıştırır. Teknik değerleri site tablolardan kendisi okur (`src/tablo.ts`); model ürünün adını ve kullanımını yazar, tablosu okunamayan katalogda özellikleri de çıkarır. API anahtarı ve ücret gerektirmez. İlk açılışta 0,5 GB model indirir (`ihracatcim-model` birimi).

- 1,2 GB boş bellek ve kurulum sırasında 2,5 GB boş disk ister. En çok 1 GB bellek kullanır, 10 dakika boş kalınca modeli bellekten çıkarır.
- İşlemci önceliği düşüktür, dışarıya port açmaz.
- Durdurma: `docker stop ihracatcim-okuyucu`. Site çalışmaya devam eder, katalogların yalnızca tablolarını okur.
- Başka bir makinede çalışacaksa sitenin `.env` dosyasına `OKUYUCU_ADRES` yazılır.
