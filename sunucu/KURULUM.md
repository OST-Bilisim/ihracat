# İhracatçım sunucu kurulumu

Giriş sayfası ve portal tek bir Node uygulamasıdır; Docker ile çalışır. İlk kurulum aşağıdadır. Katalog okuyucu ayrı bir konteynerdir ve güncelleme betiğiyle kurulur.

```sh
cp ornek.env .env && chmod 600 .env     # yalnızca ilk kurulumda
docker compose up -d --build
docker compose exec uygulama node sunucu.mjs kullanici ost    # şifreyi bir kez gösterir
```

Uygulama yalnızca `127.0.0.1:8090` adresini dinler (`.env` içinde `DIS_PORT` ile değişir). Caddy'de site bloğu:

```
ihracatcim.ostbilisim.com {
	reverse_proxy 127.0.0.1:8090
}
```

Eski `basic_auth` satırları kaldırılır. Caddy bir konteynerde çalışıyorsa `127.0.0.1` yerine iki konteynerin ortak ağı kullanılır.

- **API anahtarı (isteğe bağlı):** Yalnızca kendi ürünleri için webde firma araştırmasını açar, ücretlidir. `.env` içindeki `ANTHROPIC_API_KEY` satırına yazılır, sonra `docker compose up -d` çalıştırılır.
- **Kullanıcı silme:** `docker compose exec uygulama node sunucu.mjs kullanici-sil ost`. `kullanici` komutu var olan adda şifreyi yeniler.
- **Yedek:** `docker compose cp uygulama:/veri ./yedek`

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
