# İhracatçım prototipi

V0.2 brifindeki ana akışı gösteren tıklanabilir prototip: ürün ekle, ülke seç, firma bul, karneyi incele, takibe al.

**Tüm firmalar, ticaret rakamları ve kaynaklar örnektir.** Prototip dosya okumaz, internette arama yapmaz ve kimseye mesaj göndermez. Girilen bilgiler yalnızca kullanıcının tarayıcısında durur.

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
- Hesap açma, ekip, ayarlar ve yönetim paneli bu prototipte yoktur.

Puanlama `src/puan.ts`, örnek veriler `src/veri.ts` dosyasındadır.

## Üretici görüşmesi için görevler

Her görüşmeden önce "Baştan başla" düğmesine basın. Yardım etmeden izleyin; süreyi ve takıldığı yeri not edin.

1. Fan kataloğunu ekleyin ve bilgileri kontrol edin.
2. Ürününüzü satmak istediğiniz bir ülke seçin.
3. Alıcı olabilecek firmaları bulun. İlk hangisini ararsınız, neden?
4. Bu firma neden önerilmiş? Hangi bilgi eksik?
5. Firmayı takibe alın ve iki hafta sonrasına hatırlatma koyun.

Sonunda sorun: Bu listeye güvenir miydiniz? Bugün bu işi nasıl yapıyorsunuz? Örnek bir aylık ücret söyleyip ödeyip ödemeyeceğini sorun.

## Test adresinde yayınlama

Hedef adres: `ihracatcim.ostbilisim.com`. Prototip tek bir statik dosyadır; veritabanı, sunucu kodu veya gizli anahtar gerekmez.

### Bir kerelik kurulum

1. cPanel > **Domains** bölümünde `ihracatcim.ostbilisim.com` alt alan adını oluşturun. Klasörü `public_html` dışında, örneğin `ihracatcim.ostbilisim.com` olsun.
2. cPanel > **FTP Accounts** bölümünde yeni bir hesap açın. **Directory** alanına yalnızca bu klasörü yazın. Ana cPanel hesabını kullanmayın.
3. GitHub'da deponun **Settings > Secrets and variables > Actions** sayfasına üç gizli değer ekleyin:
   - `FTP_SUNUCU`: cPanel'in FTP istemci ayarlarında yazan sunucu adı
   - `FTP_KULLANICI`: FTP hesabının tam adı (`ad@ostbilisim.com` biçiminde)
   - `FTP_SIFRE`: FTP hesabının şifresi
4. cPanel > **SSL/TLS Status** bölümünde alt alan adı için AutoSSL'i çalıştırın.

### Yayınlama

`prototip/` klasöründeki bir değişiklik ana dala birleşince site kendiliğinden güncellenir. Elle başlatmak için GitHub'da **Actions > Test yayını > Run workflow** düğmesini kullanın.

Yükleme şifreli bağlantıyla yapılır. Klasörde ana siteye veya başka bir siteye ait dosya görülürse işlem durur ve hiçbir şey yazılmaz.

Sayfa arama motorlarına kapalıdır (`noindex`), ancak adresi bilen herkes açabilir. Yazı tipleri dosyanın içindedir, dış kaynağa istek gitmez.
