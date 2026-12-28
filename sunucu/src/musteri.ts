// Portaldaki "Paketim" sayfasının yolları: kullanım, satın alma, teklif isteme ve müşterinin ekip üyeleri.
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Postaci } from './eposta.ts'
import { Hiz, ip, json, jsonGovde, Red } from './http.ts'
import { METINLER } from './metinler.ts'
import type { Odemeler } from './odeme.ts'
import { PAKETLER, paketMi, tutar, type Donem, type PaketId } from './paketler.ts'
import { epostaDuzelt, epostaMi, type Uyelik } from './uyelik.ts'

export function musteriYollari({ uyelik, odemeler, posta, site, ekibe }: { uyelik: Uyelik; odemeler: Odemeler; posta: Postaci; site: string; ekibe(konu: string, metin: string): void }) {
  const hiz = new Hiz(15, 60)
  const yazi = (v: unknown, enCok: number, ad: string, sart = true) => { const m = typeof v === 'string' ? v.trim() : ''; if ((sart && !m) || m.length > enCok) throw new Red(400, `${ad} alanını kontrol edin.`); return m }

  /** Yol tanınırsa true döner. */
  return async function musteri(istek: IncomingMessage, y: ServerResponse, yol: string, kim: string): Promise<boolean> {
    const { hesap, yetki, uye } = uyelik.kimlik(kim), is = `${istek.method} ${yol}`
    if (is === 'GET /api/hesap') {
      const h = uyelik.hesap(hesap), yuzde = uyelik.fiyatIndirimi(hesap), sinirlar = uyelik.sinirlar(), sahip = yetki === 'sahip'
      json(y, 200, {
        uye: uye && { id: uye.id, ad: uye.ad, eposta: uye.eposta, telefon: uye.telefon }, firma: h?.firma ?? '', yetki, hak: uyelik.haklar(hesap),
        paketler: (Object.keys(PAKETLER) as PaketId[]).filter((p) => p !== 'deneme').map((p) => ({ id: p, ...PAKETLER[p], sinir: sinirlar[p], alinabilir: uyelik.alinabilir(hesap, p), tutar: p === 'premium' ? null : { ay: tutar(p, 'ay', yuzde), yil: tutar(p, 'yil') } })),
        indirim: h?.indirim && yuzde ? h.indirim : null, odemeAcik: Boolean(h) && odemeler.acik(hesap), fatura: sahip ? h?.fatura ?? null : null,
        ekip: uyelik.hesapUyeleri(hesap).map((u) => ({ id: u.id, ad: u.ad, eposta: u.eposta, yetki: u.yetki })),
        davetler: sahip ? (h?.davetler ?? []).filter((d) => d.bitis > Date.now()).map(({ id, eposta, yetki }) => ({ id, eposta, yetki })) : [],
        odemeler: sahip && h ? odemeler.hepsi().filter((o) => o.hesap === hesap && ['odendi', 'iade', 'incele'].includes(o.durum)).map((o) => ({ no: o.no, t: o.t, paket: o.paket, donem: o.donem, toplam: o.toplam, durum: o.durum, faturaNo: o.faturaNo ?? '' })) : [],
      })
      return true
    }
    if (is === 'POST /api/olay') {
      const { tur } = await jsonGovde(istek, 500)
      if (tur !== 'karne' && tur !== 'paket-inceledi') throw new Red(400, 'Geçersiz veri.')
      uyelik.olay(hesap, kim, tur, ''); json(y, 200, {}); return true
    }
    if (!['/api/satin-al', '/api/talep', '/api/ekip'].includes(yol) || istek.method !== 'POST') return false
    if (!uye) throw new Red(403, 'Bu hesap satın alma için açılmamış. Kendi e-postanızla kayıt olun.')
    if (yetki !== 'sahip') throw new Red(403, 'Bunu yalnızca hesabın sahibi yapabilir.')
    if (hiz.dolu(kim)) throw new Red(429, 'Çok fazla istek gönderildi. Biraz sonra yeniden deneyin.')
    hiz.say(kim)
    const g = await jsonGovde(istek), h = uyelik.hesap(hesap)!

    if (yol === '/api/talep') {
      if (!paketMi(g.paket) || g.paket === 'deneme') throw new Red(400, 'Paket seçin.')
      const mesaj = yazi(g.mesaj, 1000, 'Mesaj', false), telefon = yazi(g.telefon, 20, 'Telefon')
      uyelik.uyeYaz(kim, () => ({ telefon }))
      uyelik.olay(hesap, kim, 'talep', `${PAKETLER[g.paket].ad} için aranmak istiyor${mesaj && `: ${mesaj}`}`)
      ekibe(`${PAKETLER[g.paket].ad} talebi: ${h.firma}`, `${uye.ad}, ${telefon}, ${uye.eposta}\n${mesaj}\n\n${site}/yonetim#musteri-${hesap}`)
      json(y, 200, {}); return true
    }
    if (yol === '/api/satin-al') {
      if (!paketMi(g.paket) || !PAKETLER[g.paket].satista) throw new Red(400, 'Bu paket online satılmıyor.')
      if (!uyelik.alinabilir(hesap, g.paket)) throw new Red(409, 'Daha geniş bir paketiniz sürüyor. Süresi bitince bu pakete geçebilirsiniz.')
      if (g.ticari !== true || g.satis !== true) throw new Red(400, 'Devam etmek için iki kutuyu da işaretleyin.')
      const donem: Donem = g.donem === 'yil' ? 'yil' : 'ay', vergiNo = yazi(g.vergiNo, 11, 'Vergi veya TC kimlik numarası')
      if (!/^\d{10,11}$/.test(vergiNo)) throw new Red(400, 'Vergi numarası 10, TC kimlik numarası 11 haneli olmalı.')
      const telefon = yazi(g.telefon, 20, 'Telefon'); if (!/^\+?[\d ()-]{10,20}$/.test(telefon)) throw new Red(400, 'Telefon numarasını kontrol edin.')
      const fatura = { unvan: yazi(g.unvan, 200, 'Unvan'), vergiDairesi: yazi(g.vergiDairesi, 80, 'Vergi dairesi'), vergiNo, adres: yazi(g.adres, 400, 'Adres') }
      uyelik.hesapYaz(hesap, () => ({ fatura }))
      const o = await odemeler.baslat(uye, { paket: g.paket, donem, fatura, telefon, onay: METINLER.satis.surum }, ip(istek))
      json(y, 200, { adres: `/odeme/${o.no}` }); return true
    }
    if (g.islem === 'davet') {
      const e = epostaDuzelt(yazi(g.eposta, 100, 'E-posta')); if (!epostaMi(e)) throw new Red(400, 'E-posta adresini kontrol edin.')
      const baglanti = `${site}/davet?k=${uyelik.davetEt(hesap, kim, e, g.yetki === 'gorur' ? 'gorur' : 'duzenler')}`
      const gitti = await posta.gonder({ kime: e, konu: `${h.firma} sizi İhracat Ofisim’e davet ediyor`, metin: `Merhaba,\n\n${uye.ad}, ${h.firma} hesabını birlikte kullanmak için sizi davet etti. Hesabınızı açmak için:\n${baglanti}\n\nBağlantı 7 gün geçerlidir.` })
      json(y, 200, { baglanti, gitti }); return true
    }
    const id = yazi(g.id, 60, 'Üye')
    if (g.islem === 'davet-iptal') uyelik.hesapYaz(hesap, (e) => ({ davetler: e.davetler.filter((d) => d.id !== id) }))
    else if (g.islem === 'cikar') uyelik.uyeCikar(hesap, id)
    else if (g.islem === 'yetki') {
      const u = uyelik.uye(id); if (!u || u.hesap !== hesap || u.yetki === 'sahip') throw new Red(404, 'Üye bulunamadı.')
      uyelik.uyeYaz(id, () => ({ yetki: g.yetki === 'gorur' ? 'gorur' : 'duzenler' }))
    } else throw new Red(400, 'Geçersiz işlem.')
    json(y, 200, {}); return true
  }
}
