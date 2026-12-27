# İhracatçım sunucu kurulumu

Giriş sayfası, katalog okuma ve firma araştırması tek bir Node uygulamasıdır. Docker ile çalışır, dış bağımlılık indirmez.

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

- **API anahtarı:** `.env` içindeki `ANTHROPIC_API_KEY` satırına yazılır, sonra `docker compose up -d` çalıştırılır.
- **Kullanıcı silme:** `docker compose exec uygulama node sunucu.mjs kullanici-sil ost`. `kullanici` komutu var olan adda şifreyi yeniler.
- **Yedek:** `docker compose cp uygulama:/veri ./yedek`

## GitHub'dan güncelleme ("yeni sürümü yükle")

Yayınlanan sürüm her zaman `main` dalıdır; numarası `sunucu/package.json` içindedir. Depoda derlenmiş dosya yoktur.

1. `main` dalını çekin.
2. Depo kökünde derleyin (Node 22; yoksa `node:22-alpine` konteynerinde):
   `npm ci --prefix prototip && npm ci --prefix sunucu && npm run paket --prefix sunucu`
3. Kurulu klasördeki `sunucu.mjs`, `index.html` ve `giris.html` dosyalarını yedekleyip `sunucu/dist/` içindekilerle değiştirin. `.env`, `compose.yaml` ve Caddy ayarı aynı kalır.
4. Kurulu klasörde `docker compose up -d --build` çalıştırın.
5. `/saglik` adresinin "tamam" döndürdüğünü ve giriş sayfasının açıldığını kontrol edin. Sorun varsa yedekteki dosyaları geri koyun.

**Şifreler ve kayıtlar korunmalı:** Güncellemede `kullanici` komutunu çalıştırmayın, var olan şifreyi yeniler. `docker compose down -v` çalıştırmayın, verileri siler. Kurulu klasörü ve Docker proje adını değiştirmeyin; değişirse Docker boş bir veri birimi açar.
