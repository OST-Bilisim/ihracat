"""Logo dosyalarını üretir. Adın yazımı değişirse yalnızca AD satırını değiştirin.

Kullanım: pip install fonttools && python3 uret.py BarlowSemiCondensed-Bold.ttf
Yazı tipi: Barlow Semi Condensed Bold (SIL Open Font License), fonts.google.com
"""
import sys
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

AD = "İhracatçım"
TURUNCU, SIYAH, BEYAZ = "#f0662a", "#191a18", "#ffffff"

# İ harfi: gövdesi eğik kesilmiş, noktası sağ üste çıkan bir ok ucu. 64 × 64 birim.
KARE, GOVDE, OK = "M0 0H64V64H0Z", "M14 44L32 26V56H14Z", "M26 8H50V32Z"
BOY = 64  # simgenin yüksekliği


def simge(zemin=TURUNCU, govde=BEYAZ, ok=SIYAH):
    return f'<path fill="{zemin}" d="{KARE}"/><path fill="{govde}" d="{GOVDE}"/><path fill="{ok}" d="{OK}"/>'


def tek_renk(renk):
    # Baskı, damga ve faks için: harf kareden oyulur.
    return f'<path fill="{renk}" fill-rule="evenodd" d="{KARE}{GOVDE}{OK}"/>'


def yazi(font, x, taban, punto):
    glifler, harita, metrik = font.getGlyphSet(), font.getBestCmap(), font["hmtx"]
    olcek, yollar = punto / font["head"].unitsPerEm, []
    for harf in AD:
        ad = harita[ord(harf)]
        kalem = SVGPathPen(glifler, ntos=lambda v: f"{v:.2f}".rstrip("0").rstrip("."))
        glifler[ad].draw(TransformPen(kalem, (olcek, 0, 0, -olcek, x, taban)))
        yollar.append(kalem.getCommands())
        x += metrik[ad][0] * olcek
    return "".join(yollar), x


def yaz(dosya, en, icerik):
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {en:g} {BOY}" role="img" aria-label="{AD}"><title>{AD}</title>{icerik}</svg>\n'
    (Path(__file__).parent / dosya).write_text(svg, encoding="utf-8")


yol, son = yazi(TTFont(sys.argv[1]), 78, 51, 52)
en = round(son + 1)
yaz("simge.svg", 64, simge())
yaz("simge-tek-renk.svg", 64, tek_renk(SIYAH))
yaz("logo.svg", en, simge() + f'<path fill="{SIYAH}" d="{yol}"/>')
yaz("logo-koyu-zemin.svg", en, simge() + f'<path fill="{BEYAZ}" d="{yol}"/>')
yaz("logo-tek-renk.svg", en, tek_renk(SIYAH) + f'<path fill="{SIYAH}" d="{yol}"/>')
