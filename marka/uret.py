"""kaynak.png içindeki logodan vektör dosyaları üretir. Simge köşeleriyle elle çizildi, yazı görselden izlenir.

Kullanım: pip install potracer pillow && python3 uret.py
"""
from pathlib import Path

import numpy as np
import potrace
from PIL import Image

AD = "İhracat Ofisim"
TURUNCU, SIYAH, BEYAZ = "#e65f20", "#171717", "#ffffff"
KLASOR = Path(__file__).parent
X0, Y0 = 122.75, 385.75  # simgenin sol üst köşesi, görselde

# 267 × 260 birim: köşesi kesik belge ve sağa çıkan ok.
BELGE = "M7 0H189L253 65V85H187V32H37.5V187.5L7 222ZM64 64H164V85H64ZM64 105H153V126H64ZM104 228H236V260H76Z"
OK = "M0 260L95 153H218.5L187 118.5H222L267 165L221 213H187L212.5 186H114L49 260Z"


def izle(kutu, dy=0, kat=4):
    """Kutudaki koyu yazıyı eğrilere çevirir."""
    g = Image.open(KLASOR / "kaynak.png").convert("L").crop(kutu)
    g = g.resize((g.width * kat, g.height * kat), Image.Resampling.LANCZOS)
    f = lambda p: f"{p.x / kat + kutu[0] - X0:.1f} {p.y / kat + kutu[1] - Y0 + dy:.1f}"
    yol = ""
    for egri in potrace.Bitmap(np.array(g) >= 128).trace(turdsize=60, opttolerance=0.6):
        yol += "M" + f(egri.start_point)
        for s in egri.segments:
            yol += f"L{f(s.c)}L{f(s.end_point)}" if s.is_corner else f"C{f(s.c1)} {f(s.c2)} {f(s.end_point)}"
        yol += "Z"
    return yol


def yaz(dosya, kutu, icerik):
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{kutu}" role="img" aria-label="{AD}"><title>{AD}</title>{icerik}</svg>\n'
    (KLASOR / dosya).write_text(svg, encoding="utf-8")


simge = lambda koyu, ok=TURUNCU: f'<path fill="{koyu}" d="{BELGE}"/><path fill="{ok}" d="{OK}"/>'
ad, slogan = izle((425, 380, 1425, 550)), izle((500, 565, 1320, 645))
ad_ortada = izle((425, 380, 1425, 550), dy=48)  # slogansız kullanımda ad simgeye ortalanır
kutu = "0 0 1293 260"
yol = lambda renk, d: f'<path fill="{renk}" d="{d}"/>'

yaz("simge.svg", "-10 -13 287 287", simge(SIYAH))
yaz("simge-kutulu.svg", "0 0 64 64", f'<path fill="{BEYAZ}" d="M10 0H54A10 10 0 0 1 64 10V54A10 10 0 0 1 54 64H10A10 10 0 0 1 0 54V10A10 10 0 0 1 10 0Z"/><g transform="translate(8 8.6) scale(.18)">{simge(SIYAH)}</g>')
yaz("logo.svg", kutu, simge(SIYAH) + yol(SIYAH, ad) + yol(SIYAH, slogan))
yaz("logo-koyu-zemin.svg", kutu, simge(BEYAZ) + yol(BEYAZ, ad) + yol(BEYAZ, slogan))
yaz("logo-tek-renk.svg", kutu, simge(SIYAH, SIYAH) + yol(SIYAH, ad) + yol(SIYAH, slogan))
# Arayüzde yazı rengini sayfadan alır, koyu görünümde açık renge döner.
yaz("logo-arayuz.svg", kutu, simge("currentColor") + yol("currentColor", ad_ortada))
yaz("logo-arayuz-sloganli.svg", kutu, simge("currentColor") + yol("currentColor", ad) + yol("currentColor", slogan))
