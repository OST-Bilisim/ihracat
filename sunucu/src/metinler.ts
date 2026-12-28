// Üyelik, satış ve kişisel veri metinleri. Taslaktır: kullanıcı ve hukukçu onaylamadan satış açılmamalı.
// Metin değişince SURUM da değişmeli, çünkü müşterinin onayladığı sürüm kaydedilir.
// html yalnızca h2, p, ul, li ve a içerir.

export type MetinAdi = 'kvkk' | 'kullanim' | 'satis' | 'iade'
export type Metin = { baslik: string; surum: string; html: string }

const SURUM = '2026-12-28'

const UNVAN = 'OST Bilişim Danışmanlık Sanayi ve Ticaret Ltd. Şti.'
const ADRES = 'Ostim OSB Mah. 100. Yıl Bulvarı No:20, Ankara'
const EPOSTA = '<a href="mailto:info@ostbilisim.com">info@ostbilisim.com</a>'

// Ön bilgilendirmede bulunması gereken iki bilgi. Kullanıcıdan gelince doldurulacak.
const TELEFON = ''
const VERGI_NO = '' // Vergi kimlik numarası ya da MERSİS numarası

/** Satış açılmadan önce doldurulması gereken bilgiler. Boş liste, eksik yok demektir. */
export const EKSIK_BILGILER: string[] = [
  ...(TELEFON ? [] : ['Şirket telefonu']),
  ...(VERGI_NO ? [] : ['Vergi kimlik numarası veya MERSİS numarası'])
]

const liste = (...maddeler: string[]) => `<ul>${maddeler.map((m) => `<li>${m}</li>`).join('')}</ul>`

const SIRKET = liste(
  `Unvan: ${UNVAN}`,
  `Adres: ${ADRES}`,
  `E-posta: ${EPOSTA}`,
  ...(TELEFON ? [`Telefon: ${TELEFON}`] : []),
  ...(VERGI_NO ? [`Vergi kimlik / MERSİS numarası: ${VERGI_NO}`] : [])
)

const kvkk = `
<h2>Veri sorumlusu</h2>
<p>Kişisel verileriniz, 6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) kapsamında veri sorumlusu olarak ${UNVAN} tarafından işlenir. İhracat Ofisim, OST Bilişim’in markasıdır.</p>
<p>Adres: ${ADRES}. E-posta: ${EPOSTA}</p>
<h2>Hangi verilerinizi işliyoruz?</h2>
${liste(
  'Üyelik: ad soyad, firma, e-posta, telefon. Şifrenizi okuyamayız, yalnızca şifrelenmiş özetini saklarız.',
  'Fatura: unvan veya ad soyad, vergi dairesi, vergi kimlik numarası ya da T.C. kimlik numarası, adres.',
  'Ödeme: seçtiğiniz paket, tutar, tarih ve ödemenin sonucu. Kart bilgilerinizi PayTR’nin formuna girersiniz, bize ulaşmaz.',
  'Portal hareketleri: kayıt, e-posta doğrulama, giriş, yüklediğiniz kataloğun dosya adı, onayladığınız ürünler, yaptığınız firma araştırmaları, açtığınız ve takibe aldığınız firmalar, paket sayfası ve ödeme adımları.',
  'Görüşmeler: bize yazdıklarınız ve ekibimizin sizinle görüşürken aldığı notlar.',
  'Onaylar: kabul ettiğiniz metinlerin sürümü, tarihi ve varsa tanıtım iletisi izniniz.'
)}
<p>Yüklediğiniz PDF kendi sunucumuzda okunur ve okunduktan sonra saklanmaz. Onayladığınız ürün bilgileri hesabınızda kalır.</p>
<h2>Hangi amaçla ve hangi hukuki sebeple işliyoruz?</h2>
${liste(
  'Üyeliğinizi açmak, portalı çalıştırmak, paketinizi ve ödemenizi yürütmek için: sözleşmenin kurulması ve ifası (KVKK madde 5/2-c).',
  'Fatura kesmek ve kanunen tutulması gereken kayıtları saklamak için: hukuki yükümlülük (madde 5/2-ç).',
  'Doğabilecek bir uyuşmazlıkta haklarımızı korumak için: hakkın tesisi, kullanılması veya korunması (madde 5/2-e).',
  'Nerede takıldığınızı görüp yardımcı olmak, paketinizle ilgili sizinle görüşmek, portalı geliştirmek ve kötüye kullanımı önlemek için: meşru menfaatimiz (madde 5/2-f).',
  'Kampanya ve tanıtım iletisi göndermek için: yalnızca ayrıca izin verdiyseniz. İzninizi istediğiniz zaman geri alabilirsiniz, üyeliğiniz bundan etkilenmez.'
)}
<h2>Nasıl topluyoruz?</h2>
<p>Verilerinizi kayıt ve fatura formlarından, portalı kullanırken oluşan kayıtlardan, PayTR’nin ödeme sonucu bildiriminden ve bizimle yazışmalarınızdan elektronik ortamda topluyoruz.</p>
<h2>Kimlerle paylaşıyoruz?</h2>
<p>Verilerinizi satmayız ve reklam amacıyla başkasına vermeyiz. Yalnızca şu durumlarda paylaşırız:</p>
${liste(
  'Ödemeyi alabilmek için ad soyad, e-posta, telefon, adres, sipariş bilgisi ve ödeme sırasındaki IP adresiniz ödeme kuruluşu PayTR’ye iletilir.',
  'Fatura ve muhasebe işlemleri için mali müşavirimiz ve yetkili vergi kurumları gerekli bilgilere erişir.',
  'Yetkili kurumlar kanuna dayanarak isterse bilgi veririz.',
  'Aynı firma hesabına davet edilen ekip üyeleri, o hesaptaki ürün, araştırma ve takip bilgilerini görür.'
)}
<p>Portal ve e-posta kutularımız kendi sunucumuzda çalışır.</p>
<h2>Ne kadar saklıyoruz?</h2>
${liste(
  'Üyelik ve ürün bilgileri: üyeliğiniz sürdükçe. Üyeliğinizi sildiğinizde silinir.',
  'Portal hareketleri ve görüşme notları: en çok 2 yıl. Üyeliğinizi sildiğinizde daha önce silinir.',
  'Ödeme, fatura ve satın alırken onayladığınız sözleşme kayıtları: üyeliğiniz silinse de kanuni saklama süreleri nedeniyle 10 yıl.'
)}
<h2>Haklarınız</h2>
<p>KVKK’nın 11. maddesine göre bize başvurarak şunları isteyebilirsiniz:</p>
${liste(
  'Verinizin işlenip işlenmediğini öğrenmek ve bilgi istemek',
  'İşlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenmek',
  'Yurt içinde veya yurt dışında aktarıldığı üçüncü kişileri bilmek',
  'Eksik veya yanlış verinin düzeltilmesini istemek',
  'Kanundaki şartlarla silinmesini veya yok edilmesini istemek',
  'Düzeltme ve silme işlemlerinin, verinin aktarıldığı kişilere bildirilmesini istemek',
  'Yalnızca otomatik sistemlerle yapılan analiz sonucunda aleyhinize çıkan sonuca itiraz etmek',
  'Kanuna aykırı işleme nedeniyle zarara uğrarsanız zararın giderilmesini istemek'
)}
<p>Başvurunuzu ${EPOSTA} adresine veya yukarıdaki posta adresine gönderebilirsiniz. En geç 30 gün içinde yanıtlarız.</p>
`

const kullanim = `
<h2>Taraflar ve konu</h2>
<p>Bu koşullar, ${UNVAN} (“İhracat Ofisim”) ile portala üye olan firma veya kişi (“üye”) arasındadır. Üye olurken bu koşulları kabul edersiniz. Paket satın alırsanız <a href="/sozlesme/satis">satış sözleşmesi</a> de geçerli olur.</p>
<h2>Portal kimler için?</h2>
<p>İhracat Ofisim, ticari veya mesleki amaçla kullanılan bir iş aracıdır. Firma adına üye oluyorsanız, o firma adına işlem yapmaya yetkili olduğunuzu kabul edersiniz.</p>
<h2>Hesabınız</h2>
${liste(
  'Kayıt bilgilerinizi doğru ve güncel tutmak sizin sorumluluğunuzdadır.',
  'Şifrenizi kimseyle paylaşmayın. Hesabınızın izinsiz kullanıldığını düşünüyorsanız bize hemen yazın.',
  'Paketinizde birden çok kullanıcı varsa, davet ettiğiniz kişiler firmanızın bilgilerini görür. Kimi davet edeceğinize siz karar verirsiniz.'
)}
<h2>Ücretsiz deneme</h2>
<p>Deneme bir katalog okuma ile bir ürün ve bir ülke için bir firma araştırmasını kapsar. Kredi kartı istenmez. Deneme bitince üyelik kendiliğinden ücretli pakete dönmez.</p>
<h2>Paketler ve sınırlar</h2>
<p>Her paketin kapsamı ve aylık sınırları satın alma sayfasında yazar. Kullanılmayan aylık haklar sonraki aya devretmez. Teknik bir hata nedeniyle tamamlanamayan okuma veya araştırma hakkınızdan düşülmez. Premium hizmetin kapsamı ayrı bir sözleşmeyle belirlenir.</p>
<h2>Yüklediğiniz bilgiler</h2>
<p>Kataloğunuz ve ürün bilgileriniz size aittir. Bunları yalnızca size hizmet vermek için kullanırız. Yüklediğiniz içeriği kullanma hakkınız olduğunu kabul edersiniz.</p>
<h2>Sonuçları nasıl kullanmalısınız?</h2>
${liste(
  'Katalog okuma, HS kodu önerisi ve firma araştırması otomatik hazırlanır, hata içerebilir. Kullanmadan önce kontrol edin.',
  'HS kodu bir öneridir. Beyanname vermeden önce gümrük müşavirinize danışın.',
  'Uyum puanı bir firmanın alım yapacağı anlamına gelmez. Satış veya müşteri bulma garantisi vermeyiz.',
  'Firmalarla iletişime geçerken o ülkenin ticari ileti ve kişisel veri kurallarına uymak sizin sorumluluğunuzdadır.'
)}
<h2>Yapılmaması gerekenler</h2>
${liste(
  'Portalı hukuka aykırı amaçla veya izinsiz toplu ileti göndermek için kullanmak',
  'Hesabı başkasına satmak veya kiralamak',
  'Portaldaki bilgileri otomatik araçlarla topluca çekmek, güvenliği aşmaya çalışmak veya sistemi çalışmaz hale getirmek'
)}
<p>Bu kurallara aykırı kullanımda sizi uyarır, düzelmezse hesabı durdurabiliriz. Güvenliği tehlikeye atan durumlarda hesabı hemen durdurabiliriz.</p>
<h2>Kesinti ve değişiklikler</h2>
<p>Bakım veya arıza nedeniyle kısa kesintiler olabilir. Satın aldığınız dönem içinde paketinizin kapsamını aleyhinize daraltmayız ve fiyatını artırmayız. Yeni fiyatlar bir sonraki satın almada geçerli olur.</p>
<h2>Sorumluluk</h2>
<p>Portaldaki bilgilere dayanarak aldığınız ticari kararlar size aittir. Kastımız veya ağır kusurumuz dışında, sorumluluğumuz son 12 ayda bize ödediğiniz ücretle sınırlıdır.</p>
<h2>Üyeliğin sona ermesi</h2>
<p>Üyeliğinizi istediğiniz zaman silebilirsiniz. Kalan paket süresi için <a href="/sozlesme/iade">iade koşulları</a> geçerlidir. Verilerinizin ne olacağı <a href="/sozlesme/kvkk">kişisel veriler metninde</a> yazar.</p>
<h2>Koşulların değişmesi</h2>
<p>Bu koşulları değiştirirsek yürürlüğe girmeden en az 15 gün önce e-postayla haber veririz. Kabul etmezseniz üyeliğinizi sonlandırabilirsiniz. Bu durumda kullanmadığınız günlerin ücretini iade ederiz.</p>
<h2>Uyuşmazlık ve iletişim</h2>
<p>Türk hukuku uygulanır. Ticari uyuşmazlıklarda Ankara mahkemeleri ve icra daireleri yetkilidir. Sorularınız için: ${EPOSTA}</p>
`

const satis = `
<h2>Satıcı</h2>
${SIRKET}
<h2>Alıcı</h2>
<p>Alıcı, satın alma sırasında fatura bilgilerini yazan firma veya kişidir. İhracat Ofisim ticari veya mesleki amaçla kullanılan bir hizmettir ve alıcı, hizmeti bu amaçla satın aldığını kabul eder.</p>
<h2>Ne satın alıyorsunuz?</h2>
<p>İhracat Ofisim portalını, seçtiğiniz paketin kapsamı ve sınırlarıyla, seçtiğiniz süre boyunca kullanma hakkını satın alırsınız. Paket adı, süresi, içeriği ve sınırları ödeme sayfasında gösterilir ve bu sözleşmenin parçasıdır.</p>
<p>Portal internet bağlantısı ve güncel bir tarayıcıyla çalışır. Yazısı seçilemeyen, taranmış PDF’ler okunamaz.</p>
<h2>Fiyat ve ödeme</h2>
${liste(
  'Sitede fiyatlar KDV hariç yazılır. Ödemeden hemen önce KDV’yi ve ödeyeceğiniz toplam tutarı görürsünüz.',
  'Ödeme, PayTR’nin güvenli ödeme formunda kartla yapılır. Kart bilgileriniz bize ulaşmaz ve saklanmaz.',
  'Fatura, yazdığınız fatura bilgilerine göre düzenlenir ve elektronik ortamda iletilir.'
)}
<h2>Hizmet ne zaman başlar ve biter?</h2>
<p>Paketiniz ödeme onaylanınca açılır ve satın aldığınız sürenin sonunda biter. Kendiliğinden yenilenmez, kartınızdan yeniden para çekilmez. Devam etmek isterseniz paketi yeniden satın alırsınız.</p>
<h2>İade ve cayma</h2>
<p>Satın aldıktan sonra 14 gün içinde, paketin katalog okuma ve firma araştırması haklarını hiç kullanmadıysanız gerekçe göstermeden vazgeçebilir, ödediğiniz tutarın tamamını geri alabilirsiniz. Bu hakları kullandığınızda hizmet sizin onayınızla başlamış olur ve bu nedenle vazgeçme hakkı sona erer. Ayrıntılar <a href="/sozlesme/iade">iade koşullarında</a> yazar.</p>
<h2>Hizmette sorun olursa</h2>
<p>Hizmet anlatıldığı gibi çalışmazsa ${EPOSTA} adresine yazın. Sorunu makul sürede gideremezsek kullanamadığınız günlerin ücretini iade ederiz.</p>
<h2>Uyuşmazlık</h2>
<p>Türk hukuku uygulanır. Ticari alımlarda Ankara mahkemeleri ve icra daireleri yetkilidir. Kanunen tüketici sayılan alıcıların 6502 sayılı Kanun’dan doğan hakları saklıdır; parasal sınırlara göre tüketici hakem heyetine, arabuluculuk şartını yerine getirerek tüketici mahkemesine başvurabilirler.</p>
<h2>Onay</h2>
<p>Ödeme adımında bu metni onayladığınızda, yukarıdaki bilgileri ödemeden önce okuduğunuzu ve sözleşmeyi kabul ettiğinizi bildirirsiniz. Onayladığınız sürüm ve tarih kaydedilir. <a href="/sozlesme/kullanim">Üyelik koşulları</a> bu sözleşmeyi tamamlar.</p>
`

const iade = `
<h2>İlk 14 gün</h2>
<p>Satın aldığınız günden itibaren 14 gün içinde, paketin katalog okuma ve firma araştırması haklarını hiç kullanmadıysanız ödediğiniz tutarın tamamını iade ederiz. Gerekçe istemeyiz.</p>
<h2>Paketi kullandıysanız veya 14 gün geçtiyse</h2>
<p>Aylık ve yıllık paketlerde kural olarak iade yapılmaz, paketiniz sürenin sonuna kadar açık kalır. Şu durumlarda kullanamadığınız günlerin ücretini iade ederiz:</p>
${liste(
  'Hizmet bizden kaynaklanan bir nedenle çalışmadıysa ve makul sürede gideremediysek',
  'Üyelik koşullarını değiştirdiysek ve yeni koşulları kabul etmediyseniz',
  'Hizmeti biz sonlandırdıysak'
)}
<p>Yanlışlıkla iki kez ödeme alındıysa fazla tutarın tamamı iade edilir.</p>
<h2>Kendiliğinden yenileme yok</h2>
<p>Paketler süre bitince kapanır, kartınızdan yeniden para çekilmez. Bu yüzden ayrıca iptal etmeniz gerekmez.</p>
<h2>Nasıl istenir?</h2>
<p>Üyelikte kullandığınız e-posta adresinden ${EPOSTA} adresine yazın. Firma adınızı ve ödeme tarihini eklemeniz yeterli.</p>
<h2>Ne zaman ve nasıl ödenir?</h2>
<p>İadeyi, talebiniz bize ulaştıktan sonra en geç 14 gün içinde, ödemeyi yaptığınız karta PayTR üzerinden tek seferde yaparız. Tutarın kartınıza yansıması bankanıza göre birkaç gün sürebilir. Fatura kesildiyse iade için muhasebenizin düzenlemesi gereken bir belge olabilir, size yazarız.</p>
<h2>Premium</h2>
<p>Premium hizmetin süresi, sona ermesi ve iadesi müşteriyle yapılan ayrı sözleşmede yazar.</p>
`

export const METINLER: Record<MetinAdi, Metin> = {
  kvkk: { baslik: 'Üyelik için kişisel verilerin korunması aydınlatma metni', surum: SURUM, html: kvkk.trim() },
  kullanim: { baslik: 'Üyelik koşulları', surum: SURUM, html: kullanim.trim() },
  satis: { baslik: 'Ön bilgilendirme ve satış sözleşmesi', surum: SURUM, html: satis.trim() },
  iade: { baslik: 'İade koşulları', surum: SURUM, html: iade.trim() }
}
