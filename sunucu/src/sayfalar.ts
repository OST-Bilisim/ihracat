// Portala girmeden görülen sayfaların içeriği. Çerçeve prototip/giris.html dosyasındadır.
import { kacis } from './http.ts'
import { OLCUM_ONAYI, cerezMetni, METINLER } from './metinler.ts'
import { tercihFormu, type Donusum, type Izin } from './olcum.ts'
import { PAKETLER, type PaketId } from './paketler.ts'
import { tl, urunAdi, type Odeme } from './odeme.ts'

export interface Sayfa { baslik: string; icerik: string; genis?: boolean; yenile?: number; yonlen?: string; donusum?: Donusum }
type Degerler = Record<string, string>
const uyari = (h: string) => `<p class="hata" id="hata" role="alert">${kacis(h)}</p>`
const alan = (ad: string, etiket: string, d: Degerler, ek: string, not = '') => `<label for="${ad}">${etiket}${not && ` <small>${not}</small>`}</label><input id="${ad}" name="${ad}" value="${kacis(d[ad] ?? '')}" aria-describedby="hata" ${ek}>`
const sifre = (etiket: string, yeni: boolean, not = '') => `<label for="sifre">${etiket}${not && ` <small>${not}</small>`}</label>
<div class="sifre"><input id="sifre" name="sifre" type="password" required ${yeni ? 'minlength="10" maxlength="200" autocomplete="new-password"' : 'autocomplete="current-password"'} aria-describedby="hata"><button type="button" aria-pressed="false" hidden>Göster</button></div>`
const YENI_SIFRE = 'en az 10 karakter'
const eposta = (d: Degerler) => alan('eposta', 'E-posta', d, 'type="email" required maxlength="100" autocomplete="email" autocapitalize="none" spellcheck="false"')
const KOSUL = '<a href="/sozlesme/kullanim" target="_blank">Kullanım koşullarını</a>', KVKK = '<p class="not">Bilgilerinizi nasıl kullandığımızı <a href="/sozlesme/kvkk" target="_blank">aydınlatma metninde</a> okuyabilirsiniz.</p>'
const gizli = (ad: string, deger: string) => `<input type="hidden" name="${ad}" value="${kacis(deger)}">`

export const giris = (hata = '', d: Degerler = {}, bilgi = ''): Sayfa => ({ baslik: 'Giriş', icerik: `<form method="post" action="/giris">
<h1>Giriş yapın</h1>${bilgi && `<p class="tamam" role="status">${kacis(bilgi)}</p>`}${uyari(hata)}
${alan('kullanici', 'E-posta', d, 'required autocomplete="username" autocapitalize="none" spellcheck="false"', 'veya kullanıcı adı')}
${sifre('Şifre', false)}${gizli('sonra', d.sonra ?? '')}
<button type="submit">Giriş yap</button>
<p class="not"><a href="/sifremi-unuttum">Şifremi unuttum</a></p>
<p class="not">Hesabınız yok mu? <a href="/kayit">Ücretsiz deneyin</a></p></form>` })

export const kayit = (hata = '', d: Degerler = {}): Sayfa => ({ baslik: 'Kayıt', icerik: `<form method="post" action="/kayit">
<h1>${d.paket && d.paket !== 'deneme' ? `${PAKETLER[d.paket as PaketId].ad} için hesap açın` : 'Ücretsiz deneyin'}</h1>
<p>${d.paket && d.paket !== 'deneme' ? 'Hesabınız hemen açılır, sonraki adımda kartla ödersiniz. Paketiniz ödeme onaylanınca başlar.' : '1 katalog okutun, 1 ürününüz için 1 ülkede alıcı araştırın. Kart istemiyoruz; deneme bitince üyelik kendiliğinden başlamaz.'}</p>${uyari(hata)}
${alan('ad', 'Adınız soyadınız', d, 'required maxlength="60" autocomplete="name"')}
${alan('firma', 'Firmanız', d, 'required maxlength="120" autocomplete="organization"')}
${eposta(d)}
${alan('telefon', 'Telefon', d, 'type="tel" required maxlength="20" autocomplete="tel" placeholder="05xx xxx xx xx"')}
${sifre('Şifre belirleyin', true, YENI_SIFRE)}${gizli('paket', d.paket ?? '')}
<label class="secim"><input type="checkbox" name="kosul" value="1" required${d.kosul ? ' checked' : ''}><span>${KOSUL} okudum, kabul ediyorum.</span></label>
<label class="secim"><input type="checkbox" name="ticari" value="1"${d.ticari ? ' checked' : ''}><span>Yenilik ve kampanyaların e-posta ve telefonla bildirilmesine izin veriyorum. <small>İsteğe bağlı</small></span></label>
<button type="submit">${d.paket && d.paket !== 'deneme' ? 'Devam et, ödemeye geç' : 'Hesap aç ve başla'}</button>
${KVKK}<p class="not">Hesabınız var mı? <a href="/giris">Giriş yapın</a></p></form>` })

export const bilgi = (baslik: string, metin: string, dugme?: [string, string]): Sayfa => ({ baslik, icerik: `<h1>${kacis(baslik)}</h1><p>${kacis(metin)}</p>${dugme ? `<a class="dugme" href="${kacis(dugme[1])}">${kacis(dugme[0])}</a>` : ''}` })
export const dogrulaOnay = (k: string): Sayfa => ({ baslik: 'E-posta doğrulama', icerik: `<form method="post" action="/dogrula"><h1>E-postanızı doğrulayın</h1><p>Adresin size ait olduğunu onaylamak için düğmeye basın.</p>${gizli('k', k)}<button type="submit">E-postamı doğrula</button></form>` })
export const unuttum = (hata = '', d: Degerler = {}): Sayfa => ({ baslik: 'Şifre yenileme', icerik: `<form method="post" action="/sifremi-unuttum"><h1>Şifrenizi yenileyin</h1><p>E-posta adresinizi yazın, yeni şifre belirleyeceğiniz bağlantıyı gönderelim.</p>${uyari(hata)}${eposta(d)}<button type="submit">Bağlantı gönder</button><p class="not"><a href="/giris">Girişe dön</a></p></form>` })
export const yeniSifre = (k: string, hata = ''): Sayfa => ({ baslik: 'Yeni şifre', icerik: `<form method="post" action="/sifre-yenile"><h1>Yeni şifre belirleyin</h1>${uyari(hata)}${gizli('k', k)}${sifre('Yeni şifre', true, YENI_SIFRE)}<button type="submit">Şifreyi kaydet</button></form>` })
export const davet = (k: string, firma: string, e: string, hata = '', d: Degerler = {}): Sayfa => ({ baslik: 'Davet', icerik: `<form method="post" action="/davet"><h1>${kacis(firma)} ekibine katılın</h1><p>Hesabınız ${kacis(e)} adresiyle açılacak.</p>${uyari(hata)}${gizli('k', k)}
${alan('ad', 'Adınız soyadınız', d, 'required maxlength="60" autocomplete="name"')}${sifre('Şifre belirleyin', true, YENI_SIFRE)}
<label class="secim"><input type="checkbox" name="kosul" value="1" required><span>${KOSUL} okudum, kabul ediyorum.</span></label><button type="submit">Hesap aç</button>${KVKK}</form>` })
export const sozlesme = (ad: keyof typeof METINLER): Sayfa => ({ baslik: METINLER[ad].baslik, genis: true, icerik: `<h1>${kacis(METINLER[ad].baslik)}</h1>${METINLER[ad].html}<p class="not">Yürürlük tarihi: ${kacis(METINLER[ad].surum.slice(0, 10))}</p>` })

export const cerez = (secim: Izin): Sayfa => ({ baslik: 'Çerez tercihi', genis: true, icerik: `<h1>Çerez tercihi</h1>${!OLCUM_ONAYI.aktarim ? '' : `<p class="tamam">${secim === 'kabul' ? 'Reklam ölçümüne izin verdiniz.' : secim === 'red' ? 'Reklam ölçümüne izin vermediniz.' : 'Henüz tercih yapmadınız; reklam ölçümü kapalı.'}</p>`}${cerezMetni()}${OLCUM_ONAYI.aktarim ? `<div class="tercih">${tercihFormu('/cerez')}</div>` : ''}<p class="not"><a href="/">Ana sayfaya dön</a></p>` })
// Bu iki sayfada Google etiketi çalışabilir; bu yüzden ad, e-posta gibi kişisel bilgi yazmaz.
export const hosgeldiniz = (donusum: Donusum | undefined, postaGitti: boolean): Sayfa => ({ ...bilgi('Hesabınız açıldı', `Hoş geldiniz. Kataloğunuzu yükleyip ilk alıcı araştırmanızı başlatın.${postaGitti ? ' E-postanıza bir doğrulama bağlantısı gönderdik, vaktiniz olunca bakın.' : ''}`, ['Portala gir', '/']), yonlen: '/', donusum })
export const tesekkurler = (o: Odeme, donusum?: Donusum): Sayfa => ({ ...bilgi('Ödemeniz alındı', `${urunAdi(o)} paketiniz açıldı. Faturanız e-postayla gönderilecek.`, ['Portala git', '/']), donusum })

export const odemeFormu = (o: Odeme): Sayfa => ({ baslik: 'Ödeme', genis: true, icerik: `<h1>${kacis(urunAdi(o))}</h1><p>KDV dahil ${tl(o.toplam)}. Kart bilgilerinizi PayTR’nin güvenli formuna yazarsınız, bize ulaşmaz.</p>${o.test ? '<p class="tamam">Deneme ödemesi: karttan para çekilmez.</p>' : ''}
<iframe class="odeme" title="PayTR ödeme formu" src="https://www.paytr.com/odeme/guvenli/${kacis(o.form!)}"></iframe><p class="not"><a href="/#paket">Vazgeç, paketlere dön</a></p>` })
export function odemeSonucu(o: Odeme): Sayfa {
  if (o.durum === 'odendi') return bilgi('Ödemeniz alındı', `${urunAdi(o)} paketiniz açıldı. Faturanız ${o.eposta} adresine gönderilecek.`, ['Portala git', '/'])
  if (o.durum === 'basarisiz') return bilgi('Ödeme tamamlanmadı', `${o.sonuc ? `${o.sonuc.replace(/\.$/, '')}. ` : ''}Paketiniz değişmedi.`, ['Yeniden dene', '/#paket'])
  if (o.durum === 'incele') return bilgi('Ödemenizi kontrol ediyoruz', 'Ekibimiz ödemeyi inceleyip paketinizi açacak. Yeniden ödeme yapmayın. Sorularınız için info@ostbilisim.com adresine yazın.', ['Portala git', '/'])
  if (o.durum === 'iade') return bilgi('Ödeme geri verildi', 'Bu ödeme karta geri gönderildi.', ['Portala git', '/'])
  if (Date.now() - o.t > 40 * 60_000) return bilgi('Ödeme sonucu gelmedi', 'Kartınızdan para çekildiyse yeniden ödemeyin, info@ostbilisim.com adresine yazın. Çekilmediyse paketlere dönüp yeniden deneyebilirsiniz.', ['Paketlere dön', '/#paket'])
  return { ...bilgi('Ödeme sonucu bekleniyor', 'Bankadan yanıt gelince bu sayfa kendiliğinden yenilenir. Sayfayı kapatırsanız da paketiniz açılır.'), yenile: 4 }
}
