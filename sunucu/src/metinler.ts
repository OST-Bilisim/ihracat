// Üyelik, satış ve kişisel veri metinleri. Hukukçu 2026-12-28'de onayladı; hükümler onaysız değiştirilmemeli.
// Metin değişince SURUM da değişmeli, çünkü müşterinin onayladığı sürüm kaydedilir.
// html yalnızca h2, p, ul, li ve a içerir.

export type MetinAdi = 'kvkk' | 'kullanim' | 'satis' | 'iade'
export type Metin = { baslik: string; surum: string; html: string }

const SURUM = '2026-12-28.2'

const UNVAN = 'OST Bilişim Danışmanlık Sanayi ve Ticaret Ltd. Şti.'
const ADRES = 'Ostim OSB Mah. 100. Yıl Bulvarı No:55 A, Daire No:20, Yenimahalle, Ankara'
const EPOSTA = '<a href="mailto:info@ostbilisim.com">info@ostbilisim.com</a>'

// Ön bilgilendirmede bulunması gereken iki bilgi.
const TELEFON = '0312 870 15 06'
const VERGI_NO = '6481771667'

/** Satış açılmadan önce doldurulması gereken bilgiler. Boş liste, eksik yok demektir. */
export const EKSIK_BILGILER: string[] = [
  ...(TELEFON ? [] : ['Şirket telefonu']),
  ...(VERGI_NO ? [] : ['Vergi kimlik numarası'])
]

const liste = (...maddeler: string[]) => `<ul>${maddeler.map((m) => `<li>${m}</li>`).join('')}</ul>`

const SIRKET = liste(
  `Unvan: ${UNVAN}`,
  `Adres: ${ADRES}`,
  `E-posta: ${EPOSTA}`,
  ...(TELEFON ? [`Telefon: ${TELEFON}`] : []),
  ...(VERGI_NO ? [`Vergi kimlik numarası: ${VERGI_NO}`] : [])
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
<p>İhracat Ofisim yalnızca firmalara ve mesleki faaliyeti için kullanan kişilere sunulur, bireysel tüketicilere satılmaz. Firma adına üye oluyorsanız, o firma adına işlem yapmaya yetkili olduğunuzu kabul edersiniz.</p>
<h2>Hesabınız</h2>
${liste(
  'Kayıt bilgilerinizi doğru ve güncel tutmak sizin sorumluluğunuzdadır.',
  'Şifrenizi kimseyle paylaşmayın. Hesabınızın izinsiz kullanıldığını düşünüyorsanız bize hemen yazın.',
  'Paketinizde birden çok kullanıcı varsa, davet ettiğiniz kişiler firmanızın bilgilerini görür. Kimi davet edeceğinize siz karar verirsiniz.'
)}
<h2>Ücretsiz deneme</h2>
<p>Deneme bir katalog okuma ile bir ürün ve bir ülke için bir firma araştırmasını kapsar. Kredi kartı istenmez. Deneme bitince üyelik kendiliğinden ücretli pakete dönmez.</p>
<h2>Paketler ve sınırlar</h2>
<p>Her paketin kapsamı ve aylık sınırları satın alma sayfasında yazar. Kullanılmayan aylık haklar sonraki aya devretmez. Teknik bir hata nedeniyle tamamlanamayan okuma veya araştırma hakkınızdan düşülmez.</p>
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
<p>Üyeliğinizi istediğiniz zaman silebilirsiniz. Kalan paket süresi için ücret <a href="/sozlesme/iade">iade edilmez</a>. Verilerinizin ne olacağı <a href="/sozlesme/kvkk">kişisel veriler metninde</a> yazar.</p>
<h2>Koşulların değişmesi</h2>
<p>Bu koşulları değiştirirsek yürürlüğe girmeden en az 15 gün önce e-postayla haber veririz. Satın aldığınız dönem bitene kadar, aleyhinize olan değişiklikler size uygulanmaz.</p>
<h2>Uyuşmazlık ve iletişim</h2>
<p>Türk hukuku uygulanır. Ticari uyuşmazlıklarda Ankara mahkemeleri ve icra daireleri yetkilidir. Sorularınız için: ${EPOSTA}</p>
`

const satis = `
<h2>Satıcı</h2>
${SIRKET}
<h2>Alıcı</h2>
<p>Alıcı, satın alma sırasında fatura bilgilerini yazan firma veya şahıs işletmesidir. İhracat Ofisim yalnızca ticari veya mesleki amaçla kullanım için satılır, bireysel tüketicilere satılmaz. Alıcı, hizmeti ticari veya mesleki faaliyeti için satın aldığını beyan eder.</p>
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
<h2>İade yoktur</h2>
<p>Satın alınan paketin ücreti iade edilmez. Satış ticari amaçla yapıldığı için tüketicilere tanınan 14 günlük cayma hakkı uygulanmaz. Karar vermeden önce portalı ücretsiz deneyebilirsiniz. Kanun gereği saklı kalan durumlar <a href="/sozlesme/iade">iade koşullarında</a> yazar.</p>
<h2>Hizmette sorun olursa</h2>
<p>Hizmet anlatıldığı gibi çalışmazsa ${EPOSTA} adresine yazın. Sorunu gideririz, kullanamadığınız günleri paketinizin süresine ekleriz.</p>
<h2>Uyuşmazlık</h2>
<p>Türk hukuku uygulanır. Ticari alımlarda Ankara mahkemeleri ve icra daireleri yetkilidir. Kanunun değiştirilmesine izin vermediği haklar saklıdır.</p>
<h2>Onay</h2>
<p>Ödeme adımında bu metni onayladığınızda, yukarıdaki bilgileri ödemeden önce okuduğunuzu ve sözleşmeyi kabul ettiğinizi bildirirsiniz. Onayladığınız sürüm ve tarih kaydedilir. <a href="/sozlesme/kullanim">Üyelik koşulları</a> bu sözleşmeyi tamamlar.</p>
`

const iade = `
<h2>İade yoktur</h2>
<p>İhracat Ofisim paketleri yalnızca ticari veya mesleki amaçla satılır. Satın alınan aylık ve yıllık paketlerin ücreti, paket kullanılmasa veya üyelik erken sonlandırılsa da iade edilmez. Paketiniz sürenin sonuna kadar açık kalır.</p>
<h2>Önce ücretsiz deneyin</h2>
<p>Satın almadan önce portalı kendi kataloğunuzla, kredi kartı vermeden deneyebilirsiniz.</p>
<h2>Kendiliğinden yenileme yok</h2>
<p>Paketler süre bitince kapanır, kartınızdan yeniden para çekilmez. Bu yüzden ayrıca iptal etmeniz gerekmez.</p>
<h2>Saklı kalan durumlar</h2>
${liste(
  'Aynı paket için yanlışlıkla birden fazla ödeme alındıysa fazla tutar, ödemenin yapıldığı karta geri verilir.',
  'Hizmet bizden kaynaklanan bir nedenle çalışmazsa kullanamadığınız günler paketinizin süresine eklenir.',
  'Hizmeti hiç veremez hale gelirsek ve diğer durumlarda, kanunun değiştirilmesine izin vermediği haklarınız saklıdır.'
)}
<h2>Bize yazın</h2>
<p>Ödemenizle ilgili bir sorun varsa üyelikte kullandığınız e-posta adresinden ${EPOSTA} adresine yazın. Firma adınızı ve ödeme tarihini eklemeniz yeterli.</p>
`

/**
 * Yurt dışına aktarımın hukuki dayanağı; cümleyi hukukçu yazacak. Boşken ölçüm panelden açılamaz.
 * Doldurulurken kvkk metnindeki "reklam amacıyla başkasına vermeyiz" cümlesi ve ön sitedeki eşi de değişmeli, SURUM yükselmeli.
 */
export const OLCUM_ONAYI = { aktarim: '' }

const satir = (...h: string[]) => `<tr>${h.map((x) => `<td>${x}</td>`).join('')}</tr>`
/** Çerez sayfasının metni. Ölçüm metni onaylanana kadar yalnızca bugün geçerli olan kısa hali görünür. */
export const cerezMetni = () => !OLCUM_ONAYI.aktarim ? '<p>Bu sitede yalnızca zorunlu çerezler kullanılır. Oturumunuzu açık tutar ve çerez tercihinizi hatırlar, izin gerektirmez.</p>' : `
<p><b>Veri sorumlusu:</b> OST Bilişim Danışmanlık Sanayi ve Ticaret Ltd. Şti. Adres ve iletişim bilgilerimiz <a href="/sozlesme/kvkk">üyelik aydınlatma metnindedir</a>.</p>
<p><b>Zorunlu çerezler.</b> Oturumunuzu açık tutmak ve çerez tercihinizi hatırlamak için kullanılır. Bunlar için izniniz istenmez. Hukuki sebep, sözleşmenin ifası ve meşru menfaatimizdir (KVKK madde 5/2-c ve 5/2-f).</p>
<p><b>Ölçüm çerezleri.</b> Google reklamlarımızdan gelen kaç kişinin üye olduğunu ya da paket aldığını ölçer. Yalnızca “Kabul et” derseniz, açık rızanıza dayanarak çalışır (KVKK madde 5/1). Kişiye özel reklam göstermek için kullanmayız.</p>
<div style="overflow-x:auto"><table><thead><tr><th>Çerez</th><th>Kimin</th><th>Ne için</th><th>Süre</th></tr></thead><tbody>
${satir('Oturum çerezi', 'İhracat Ofisim', 'Girişinizi açık tutar', '30 gün')}
${satir('cerez', 'İhracat Ofisim', 'Tercihinizi hatırlar', '180 gün')}
${satir('_gcl_au, _gcl_aw ve _gcl_ ile başlayan diğerleri', 'Google', 'Reklam tıklamasını üyelik ve satışla eşleştirir', '90 gün')}
${satir('IDE', 'Google (doubleclick.net)', 'Reklam ölçümü ve güvenlik', '24 ay')}
${satir('test_cookie', 'Google (doubleclick.net)', 'Tarayıcının çerez kabul edip etmediğine bakar', '15 dakika')}
</tbody></table></div>
<p><b>Google’a ne gider?</b> Ana sayfanın, deneme başlangıcı ve ödeme teşekkür sayfalarının adresi, reklam tıklama kimliği, tarayıcı ve IP bilgisi, işlemin türü ve numarası. Satın almada KDV hariç tutar ve para birimi de gider. Adınız, e-postanız, telefonunuz, firmanız ve ürününüz gitmez.</p>
<p><b>Yurt dışına aktarım.</b> Google bu bilgileri yurt dışındaki sunucularında işleyebilir. ${OLCUM_ONAYI.aktarim}</p>
<p><b>Tercihinizi değiştirmek.</b> Ana sayfadaki “Çerez tercihi” bağlantısından ya da bu sayfadan izninizi istediğiniz zaman geri alabilirsiniz. Reddettiğinizde sitemizdeki _gcl_ çerezleri silinir. Reddetmeniz siteyi, kaydı ve satın almayı etkilemez.</p>
<p><b>Haklarınız.</b> KVKK madde 11’deki haklarınız için info@ostbilisim.com adresine yazabilirsiniz.</p>`

export const METINLER: Record<MetinAdi, Metin> = {
  kvkk: { baslik: 'Üyelik için kişisel verilerin korunması aydınlatma metni', surum: SURUM, html: kvkk.trim() },
  kullanim: { baslik: 'Üyelik koşulları', surum: SURUM, html: kullanim.trim() },
  satis: { baslik: 'Ön bilgilendirme ve satış sözleşmesi', surum: SURUM, html: satis.trim() },
  iade: { baslik: 'İade koşulları', surum: SURUM, html: iade.trim() }
}
