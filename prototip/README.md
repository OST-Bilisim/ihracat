# İhracatçım prototipi

V0.2 brifindeki ana akışı gösteren tıklanabilir prototip: ürün ekle, ülke seç, firma bul, karneyi incele, takibe al.

**Örnek ürünlerin firmaları, ticaret rakamları ve kaynakları kurgudur.** Örnek katalogların PDF'leri `ornek/` içindedir ve sayfadan açılır; `ornek/uret.mjs` ile üretilir, değerleri `src/veri.ts` ile karşılaştırır.

Arayüz `../sunucu` tarafından sunulduğunda kullanıcı kendi PDF kataloğunu okutabilir. Kendi ürünü için firma araştırması yalnızca sunucuda API anahtarı varsa açıktır.

## Çalıştırma

```sh
cd prototip
npm install
npm run dev     # yerelde açar
npm test        # puanlama kurallarını sınar
npm run build   # dist/index.html: çift tıklayınca açılan tek dosya
```

## Brife göre farklar

- **Alt sınır kuralı (öneri):** Ürün veya alıcı türü uyumu 50'nin altındaysa firma listelenmez. V0.2 formülünde rakip üretici 65 puanla "orta uyum" alıyordu.
- **"Kanıt yetersiz" ayrı bir etikettir**, "incelenmeli" ile karışmaz.
- Kullanıcının kendi hesabını açması, ekip, ayarlar ve yönetim paneli bu prototipte yoktur.

Puanlama `src/puan.ts`, örnek veriler `src/veri.ts` dosyasındadır.

## Üretici görüşmesi için görevler

Her görüşmeden önce "Baştan başla" düğmesine basın. Yardım etmeden izleyin; süreyi ve takıldığı yeri not edin.

1. Fan kataloğunu ekleyin ve bilgileri kontrol edin.
2. Ürününüzü satmak istediğiniz bir ülke seçin.
3. Alıcı olabilecek firmaları bulun. İlk hangisini ararsınız, neden?
4. Bu firma neden önerilmiş? Hangi bilgi eksik?
5. Firmayı takibe alın ve iki hafta sonrasına hatırlatma koyun.

Sonunda sorun: Bu listeye güvenir miydiniz? Bugün bu işi nasıl yapıyorsunuz? Örnek bir aylık ücret söyleyip ödeyip ödemeyeceğini sorun.

## Yayınlama

`ihracatcim.ostbilisim.com` adresi `../sunucu` ile yayınlanır. Adımlar: [KURULUM.md](../sunucu/KURULUM.md). `npm run build` ayrıca giriş sayfasını (`giris.html`) üretir.
