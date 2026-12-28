#!/usr/bin/env python3
"""Pazar analizi verisini CEPII BACI dosyalarından hazırlar. Yılda bir, BACI'nin yeni sürümü çıkınca çalıştırılır.

    pip install duckdb
    python3 sunucu/pazar/hazirla.py <açılmış BACI klasörü> <sürüm, ör. 202601>

BACI (CEPII), Etalab Open Licence 2.0 ile dağıtılır: ticari kullanım serbest, kaynak gösterilir.
Sütunlar: t yıl, k HS6, i ihracatçı, j ithalatçı, v bin ABD doları, q ton.
Çıktı: pazar.dat (ürün başına gzip'li JSON, art arda) ve pazar.json (dizin). Biçim `src/pazar.ts` içinde anlatılır.
"""
import gzip, json, re, sys
from pathlib import Path
import duckdb

YIL_SAYISI, ULKE_SAYISI, TEDARIKCI = 6, 100, 8
ALTSINIR = 1000  # bin $; arayüzün puan vermediği küçük pazarlar yalnızca ilk 20 içindeyse tutulur
HER_ZAMAN = ['IT', 'AZ', 'DE', 'PL', 'RO', 'AE', 'UZ']  # arayüzdeki ülkeler, sıralamada geride kalsa da tutulur


def hazirla(klasor: Path, surum: str, cikti: Path):
    dosyalar = {int(re.search(r'_Y(\d{4})_', d.name)[1]): d for d in klasor.glob('BACI_HS*_Y*_V*.csv')}
    yillar = sorted(dosyalar)[-YIL_SAYISI:]
    revizyon = '20' + re.search(r'BACI_HS(\d\d)_', dosyalar[yillar[-1]].name)[1]
    son, ilk, n = yillar[-1], yillar[0], len(yillar)
    db = duckdb.connect()
    db.execute("SET preserve_insertion_order=false")
    kodlar = next(klasor.glob('country_codes*.csv'))
    db.execute("CREATE TABLE ulke AS SELECT CAST(country_code AS INT) kod, CASE WHEN country_iso3='NAM' THEN 'NA' ELSE country_iso2 END iso FROM read_csv(?, header=true, all_varchar=true)", [str(kodlar)])
    # BACI 202601'de Namibya'nın iki harfli kodu ("NA") boş yazılmış; yukarıda elle verilir.
    # Ülke kodu olmayan bölge toplamları (ör. "Other Asia") iki harfli koda çevrilmez, "?" altında toplanır.
    db.execute(f"""CREATE TABLE akis AS SELECT t, k, coalesce(CASE WHEN regexp_matches(a.iso,'^[A-Z]{{2}}$') THEN a.iso END,'?') i,
        coalesce(CASE WHEN regexp_matches(b.iso,'^[A-Z]{{2}}$') THEN b.iso END,'?') j, sum(v) v, sum(q) q, sum(v) FILTER (q > 0) vq
      FROM (SELECT CAST(t AS INT) t, lpad(trim(k),6,'0') k, CAST(i AS INT) i, CAST(j AS INT) j, CAST(v AS DOUBLE) v, TRY_CAST(trim(q) AS DOUBLE) q
            FROM read_csv({[str(dosyalar[y]) for y in yillar]}, header=true, all_varchar=true)) x
      LEFT JOIN ulke a ON a.kod=x.i LEFT JOIN ulke b ON b.kod=x.j GROUP BY ALL""")
    # Pazar başına satır: son yılda en çok alan ülkeler
    db.execute(f"""CREATE TABLE pazar AS SELECT k, j, sum(v) FILTER (t={son}) v, sum(vq) FILTER (t={son})/nullif(sum(q) FILTER (t={son}),0) f,
        sum(vq) FILTER (t={son} AND i='TR')/nullif(sum(q) FILTER (t={son} AND i='TR'),0) tf
      FROM akis WHERE j<>'?' AND j<>'TR' GROUP BY k, j""")
    db.execute(f"""DELETE FROM pazar WHERE v IS NULL OR (k,j) NOT IN
      (SELECT (k,j) FROM pazar WHERE v IS NOT NULL QUALIFY row_number() OVER (PARTITION BY k ORDER BY v DESC)<=CASE WHEN v>={ALTSINIR} THEN {ULKE_SAYISI} ELSE 20 END OR j IN ({','.join(f"'{u}'" for u in HER_ZAMAN)}))""")
    kayit = {}
    fiyat = lambda x: None if x is None else float(f'{x:.4g}')
    for k, t, v, tr in db.execute("SELECT k, t, sum(v), coalesce(sum(v) FILTER (i='TR'),0) FROM akis GROUP BY k, t").fetchall():
        r = kayit.setdefault(k, {'d': [0] * n, 't': [0] * n, 'u': {}})
        r['d'][t - ilk], r['t'][t - ilk] = round(v), round(tr)
    for k, j, f, tf in db.execute("SELECT k, j, f, tf FROM pazar ORDER BY k, v DESC, j").fetchall():
        kayit[k]['u'][j] = [[None] * n, [0] * n, fiyat(f), fiyat(tf), []]
    for k, j, t, v, tr in db.execute("SELECT k, j, t, sum(v), coalesce(sum(v) FILTER (i='TR'),0) FROM akis SEMI JOIN pazar USING (k,j) GROUP BY ALL").fetchall():
        u = kayit[k]['u'][j]
        u[0][t - ilk], u[1][t - ilk] = round(v), round(tr)
    for k, j, i, v, eski, f in db.execute(f"""SELECT k, j, i, sum(v) FILTER (t={son}) s, coalesce(sum(v) FILTER (t={ilk}),0), sum(vq) FILTER (t={son})/nullif(sum(q) FILTER (t={son}),0)
        FROM akis SEMI JOIN pazar USING (k,j) WHERE i<>'?' AND t IN ({son},{ilk}) GROUP BY k, j, i HAVING s IS NOT NULL
        QUALIFY row_number() OVER (PARTITION BY k, j ORDER BY s DESC, i)<={TEDARIKCI} ORDER BY k, j, s DESC, i""").fetchall():
        kayit[k]['u'][j][4].append([i, round(v), round(eski), fiyat(f)])

    dizin, konum = {}, 0
    with open(cikti / 'pazar.dat', 'wb') as f:
        for k in sorted(kayit):
            b = gzip.compress(json.dumps(kayit[k], separators=(',', ':')).encode(), 9, mtime=0)
            f.write(b)
            dizin[k] = [konum, len(b), kayit[k]['d'][-1]]
            konum += len(b)
    (cikti / 'pazar.json').write_text(json.dumps({'surum': surum, 'revizyon': revizyon, 'yillar': yillar, 'urunler': dizin}, separators=(',', ':')))
    print(f'{len(dizin)} ürün, {yillar[0]}-{son}, HS {revizyon}, {konum / 1e6:.1f} MB')


if __name__ == '__main__':
    hazirla(Path(sys.argv[1]), sys.argv[2], Path(sys.argv[3]) if len(sys.argv) > 3 else Path(__file__).parent)
