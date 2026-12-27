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
- **Güncelleme:** `.env` dışındaki dosyaları değiştirip `docker compose up -d --build` çalıştırın. Veriler `veri` biriminde kalır; `docker compose down -v` bu birimi siler, kullanmayın.
- **Yedek:** `docker compose cp uygulama:/veri ./yedek`
