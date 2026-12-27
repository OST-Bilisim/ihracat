import type { ReactNode } from 'react'
import type { Bant } from './puan'

export const BANT: Record<Bant, string> = {
  yuksek: 'Yüksek uyum', orta: 'Orta uyum', incelenmeli: 'İncelenmeli', yetersiz: 'Kanıt yetersiz', 'liste-disi': 'Listelenmedi',
}
export const Rozet = ({ bant }: { bant: Bant }) => <span className={`rozet ${bant}`}>{BANT[bant]}</span>

export function Baslik({ children, alt, yan }: { children: ReactNode; alt?: ReactNode; yan?: ReactNode }) {
  return <header className="baslik"><div><h1 tabIndex={-1}>{children}</h1>{alt && <p>{alt}</p>}</div>{yan}</header>
}
export function Bos({ baslik, metin, git, dugme }: { baslik: string; metin: string; git: string; dugme: string }) {
  return <section className="bos"><h2>{baslik}</h2><p>{metin}</p><a className="dugme" href={`#${git}`}>{dugme}</a></section>
}
export const Bilgi = ({ ad, children }: { ad: string; children: ReactNode }) => <div><dt>{ad}</dt><dd>{children}</dd></div>
export const Bilinmiyor = ({ children = 'Bilinmiyor' }: { children?: ReactNode }) => <span className="yok">{children}</span>
