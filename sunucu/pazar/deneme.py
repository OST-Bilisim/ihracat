"""hazirla.py'yi küçük, kurgusal bir BACI klasörüyle sınar: python3 sunucu/pazar/deneme.py"""
import gzip, json, tempfile
from pathlib import Path
from hazirla import hazirla

with tempfile.TemporaryDirectory() as g:
    g = Path(g)
    (g / 'country_codes_V202601.csv').write_text('country_code,country_name,country_iso2,country_iso3\n380,Italy,IT,ITA\n792,Türkiye,TR,TUR\n156,China,CN,CHN\n31,Azerbaijan,AZ,AZE\n490,Other Asia,,\n')
    for y in range(2017, 2025):
        s = [(y, '010121', 156, 380, 100 * (y - 2016), '  50'), (y, '010121', 792, 380, 100, '  NA'), (y, '010121', 490, 380, 20, '1'), (y, '010121', 380, 792, 7, '1')]
        if y == 2024: s.append((y, '010121', 792, 31, 5, '2'))
        (g / f'BACI_HS17_Y{y}_V202601.csv').write_text('t,k,i,j,v,q\n' + ''.join(','.join(map(str, x)) + '\n' for x in s))
    hazirla(g, '202601', g)
    d = json.loads((g / 'pazar.json').read_text())
    b, boy, dunya = d['urunler']['010121']
    r = json.loads(gzip.decompress((g / 'pazar.dat').read_bytes()[b:b + boy]))
    assert d['yillar'] == [2019, 2020, 2021, 2022, 2023, 2024] and d['revizyon'] == '2017' and dunya == 932
    it = r['u']['IT']
    assert it[0] == [420, 520, 620, 720, 820, 920] and it[1] == [100] * 6
    assert it[2] == round(820 / 51, 2) and it[3] is None  # miktarı bilinmeyen akış birim fiyata katılmaz
    assert it[4] == [['CN', 800, 300, 16.0], ['TR', 100, 100, None]]
    assert r['u']['AZ'][0] == [None] * 5 + [5] and r['u']['AZ'][3] == 2.5
    assert 'TR' not in r['u'] and r['t'] == [100] * 5 + [105]
print('tamam')
