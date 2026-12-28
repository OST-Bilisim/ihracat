"""Overture Maps açık firma rehberinden ülke başına küçük firma listesi çıkarır (sunucu bunları okur).

Kullanım: pip install pyarrow && python3 hazirla.py 2026-12-16.0 [IT DE ...]
Sürüm adları: https://docs.overturemaps.org/release/latest/ . Çıktı bu klasördeki <ÜLKE>.tsv.gz ve surum.json dosyalarıdır.
Kişisel veri alınmaz: yalnızca ad, şehir, site ve faaliyet grubu yazılır; telefon ve e-posta araştırma anında firmanın sitesinden okunur.
"""
import collections, gzip, json, os, re, sys
from urllib.parse import urlsplit
import pyarrow.compute as pc, pyarrow.dataset as ds, pyarrow.fs as fs

KUTU = {'IT': (6.6, 36.6, 18.6, 47.1), 'AZ': (44.7, 38.3, 50.6, 41.95), 'DE': (5.8, 47.2, 15.1, 55.1), 'PL': (14.1, 49.0, 24.2, 54.9), 'RO': (20.2, 43.6, 29.8, 48.3), 'AE': (51.0, 22.6, 56.5, 26.2), 'UZ': (55.9, 37.1, 73.2, 45.6)}
# Faaliyet grubu: Overture kategorileri. Harfler sunucu/src/firma.ts içindeki GRUPLAR ile aynıdır.
GRUP = {
    'i': 'hvac_supplier hvac_service commercial_refrigeration air_duct_cleaning_service water_heater_installation_repair',
    'p': 'plumbing chimney_service bathroom_fixture_store kitchen_and_bath_store',
    'h': 'hydraulic_equipment_supplier hydraulic_repair_service pipe_supplier',
    's': 'b2b_water_treatment_service water_softening_equipment_supplier water_purification_service irrigation_service well_drilling pool_and_hot_tub_service',
    'e': 'electrical_wholesaler electrical_supply_store electronic_equipment_supplier electronic_parts_supplier lighting_store lighting_fixture_manufacturer lighting_fixtures_and_equipment solar_installation b2b_energy_and_utility_service energy_company energy_management_service b2b_power_plants_and_power_plant_service wind_energy',
    'o': 'automation_service instrumentation_engineer laboratory_equipment_supplier b2b_scientific_equipment scale_supplier home_automation',
    'm': 'industrial_equipment_manufacturer machinery_and_tool_manufacturer manufacturer industrial_company commercial_industrial appliance_manufacturer b2b_industrial_and_machine_service b2b_equipment_maintenance_and_repair mechanical_engineer tools_wholesaler spring_supplier bearing_supplier hardware_and_fastener_manufacturer',
    'd': 'supplier_or_distributor distribution_service wholesaler importer exporter import_export_service b2b_international_trade_service b2b_domestic_trade_service',
    'f': 'metal_fabricator machine_shop steel_fabricator sheet_metal_fabricator iron_fabricator welder welding_supply_store laser_cutting_service metal_supplier aluminum_supplier fastener_supplier turnery casting_molding_service metal_plating_service powder_coating_service abrasives_supplier',
    'k': 'plastics_company plastic_manufacturer rubber_and_plastics_manufacturer plastic_injection_molding_service recycling_center',
    'g': 'restaurant_equipment_and_supply kitchen_supply_store hotel_supply_service food_beverage_distributor beverage_supplier b2b_food_products flour_mill mill wholesale_grocer meat_wholesaler b2b_dairy vending_machine_supplier',
    'a': 'packing_supply_store packaging_contractors_and_service packing_service',
    'c': 'chemical_plant pharmaceutical_company b2b_oil_and_gas b2b_oil_refinery b2b_oil_and_gas_equipment b2b_mining cement_supplier paper_mill',
    't': 'farm_equipment_and_supply farming_equipment_store farm_equipment_repair_service agricultural_cooperative tractor_dealer agricultural_service livestock_feed_and_supply_store greenhouse',
    'l': 'warehouse forklift_dealer crane_service storage_facility elevator_service freight_and_cargo_service',
    'y': 'building_supply_store lumber_store roofing window_supplier windows_installation door_sales_service insulation_installation drywall_service construction_management building_or_construction_service building_contractor',
    'n': 'engineering_service civil_engineer structural_engineer',
    'r': 'furniture_wholesaler furniture_manufacturer office_supply_store business_office_supplies_and_stationery',
    'x': 'hardware_store do_it_yourself_store hardware_home_and_garden_store home_improvement_store',
    'q': 'auto_parts_store fire_protection_service safety_equipment_store',
}
KOD = {k: g for g, l in GRUP.items() for k in l.split()}
# Çok kalabalık ya da belirsiz gruplarda (ve listede olmayan kategorilerde) yalnızca adı sanayi ürünü çağrıştıran firmalar alınır.
ADA_BAKILAN = set('pylnrxq')
KUCUK = ('AZ', 'UZ', 'RO', 'AE')  # rehberde az firma olan ülkelerde ölçüt gevşektir
AD = re.compile(r'''valv|armatur|zawor|zawór|armatura|supap|robinet|клапан|арматур|raccord|fitting|flang|kołnierz|pomp|pump|насос|nasos|hidro|hydra|гидр|idraul|termo|thermo|therm\b|термо|klima|clima|климат|iqlim|iqlim|hvac|vent[iy]l|вентил|havaland|lüft|luft|aeraul|kälte|kaelte|refriger|chłod|chlod|frig|холод|soyuq|heiz|ısıt|isit|isitma|ogrzew|grzew|kotł|calda|boiler|încălz|incalz|отоп|котел|sanit|санит|installaz|impiant|anlagen|instal|filt|фильтр|kompres|compres|компресс|pneum|druckluft|maschin|macchin|maszyn|masin|mașin|machin|станк|техник|technik|tecnic|techni|tehnic|texnik|equip|attrezz|urządz|utilaj|echipament|оборуд|avadanl|uskuna|indust|przem|промышл|sanoat|sənaye|senaye|engineer|ingegner|inżynier|automat|автомат|elek[tc]r|elettr|электр|kabel|cavi\b|cabl|кабел|metal|stahl|stal\b|steel|acciai|inox|oțel|metall|метал|сталь|tub[iy]|rohr|\brur|pipe|труб|bearing|cuscinett|lager|łożysk|rulment|подшип|bulloner|viter|schraub|śrub|bolt|screw|kunststoff|plast|gastro|küchentechnik|kitchen equip|horeca|verpack|pakow|imball|ambalaj|packag|упаков|agro|landtechnik|irrig|bewässer|nawadn|gabelstapler|carrell|wózk|forklift|conveyor|förder|przenośnik|nastri|großhandel|grosshandel|hurt|ingrosso|wholesale|angro|import|export|trading|supply|suppl|distrib|handels|torg|торг|snab|снаб|water|wasser|acqu[ae]|wod[ay]|\bapa\b|\bsu\b|вода|oil ?field|petrol|gas\b|gaz\b|газ|energ|solar|fotowolt|fotovolt|led\b|light|osvet|oświetl|illumin''', re.I)
YOK = re.compile(r'(^|\.)(facebook|instagram|linkedin|twitter|x|youtube|tiktok|google|goo|business|wixsite|blogspot|wordpress|booking|tripadvisor|paginegialle|paginebianche|gelbeseiten|dasoertliche|11880|allegro|olx|ebay|amazon|t|wa|telegram|linktr|bit|yell|jimdosite|jimdofree|webnode|weebly|altervista|virgilio|tiscali|libero|panoramafirm|pkt|firmy|aleo|goldenpages|yellowpages|2gis|yandex|site123|business\.site|odoo|myshopify|page|vk|ok|taplink|tilda)\.[a-z.]{2,6}$')


def satirlar(surum, ulke):
    a = KUTU[ulke]
    d = ds.dataset(f'overturemaps-us-west-2/release/{surum}/theme=places/type=place/', filesystem=fs.S3FileSystem(anonymous=True, region='us-west-2'), format='parquet')
    yerel = os.environ.get('YEREL')  # önceden indirilmiş dosya varsa S3 yerine o okunur
    if yerel: d = ds.dataset(f'{yerel}/{ulke}.parquet')
    k = lambda x: pc.field('bbox', x)
    suz = (k('xmin') > a[0]) & (k('xmax') < a[2]) & (k('ymin') > a[1]) & (k('ymax') < a[3])
    for b in d.to_batches(filter=suz, columns=['names', 'taxonomy', 'websites', 'addresses', 'confidence', 'operating_status']):
        yield from zip(*(b[i].to_pylist() for i in range(6)))


def hazirla(surum, ulke):
    adaylar, adet = {}, collections.Counter()
    for ad, tak, siteler, adresler, guven, durum in satirlar(surum, ulke):
        if not (ad and tak and siteler and adresler) or adresler[0]['country'] != ulke or durum not in (None, 'open'): continue
        try: u = urlsplit(siteler[0].strip())
        except ValueError: continue
        alan = (u.hostname or '').lower().removeprefix('www.')
        if not re.fullmatch(r'[a-z0-9-]+(\.[a-z0-9-]+)+', alan) or YOK.search(alan): continue
        adet[alan] += 1
        isim = re.sub(r'\s+', ' ', ad['primary'] or '').strip()[:90]
        grup, uygun = KOD.get(tak['primary']), bool(AD.search(isim) or AD.search(alan))
        if (guven or 0) < (.35 if ulke in KUCUK else .6) or not isim: continue
        if not uygun and (grup is None or (grup in ADA_BAKILAN and ulke not in KUCUK)): continue
        if grup is None and (tak['hierarchy'] or [''])[0] not in ('services_and_business', 'shopping', 'community_and_government'): continue
        if adet[alan] > 1 and alan in adaylar and adaylar[alan][0] >= guven: continue
        sehir = re.sub(r'\s+', ' ', adresler[0]['locality'] or '').strip()[:40]
        adaylar[alan] = (guven, isim, sehir, f"{'https' if u.scheme == 'https' else 'http'}://{u.hostname.lower()}", grup or 'z')
    # Çok sayıda kaydı olan site zincir mağaza ya da rehberdir.
    liste = sorted('\t'.join((g, isim, sehir, site)) for alan, (_, isim, sehir, site, g) in adaylar.items() if adet[alan] <= 15)
    with open(f'{ulke}.tsv.gz', 'wb') as f, gzip.GzipFile('', 'wb', 9, f, 0) as z: z.write('\n'.join(liste).encode())
    return len(liste)


if __name__ == '__main__':
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    surum, *ulkeler = sys.argv[1:]
    sayi = json.load(open('surum.json'))['firma'] if ulkeler and os.path.exists('surum.json') else {}
    for u in ulkeler or KUTU:
        sayi[u] = hazirla(surum, u)
        print(u, sayi[u], os.path.getsize(f'{u}.tsv.gz') // 1024, 'KB', flush=True)
    json.dump({'tarih': surum.split('.')[0], 'firma': sayi}, open('surum.json', 'w'))
