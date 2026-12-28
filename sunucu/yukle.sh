#!/usr/bin/env bash
# Çalışan İhracat Ofisim kurulumunu bu klasördeki kaynağa günceller ve katalog okuyucuyu kurar.
# Kullanım: depo kökünün bir kopyasında `bash sunucu/yukle.sh`
# .env, şifreler, veri birimi, compose dosyası ve sunucudaki diğer siteler değişmez.
set -euo pipefail
cd "$(dirname "$0")/.."
KAYNAK=$PWD
SURUM=$(sed -n 's/.*"version": "\(.*\)".*/\1/p' sunucu/package.json | head -1)
OKUYUCU=ihracatcim-okuyucu
yaz() { printf '\n== %s\n' "$*"; }
dur() { printf '\nDURDU: %s\n' "$*" >&2; exit 1; }
etiket() { docker inspect -f "{{index .Config.Labels \"com.docker.compose.$2\"}}" "$1"; }

yaz "Kurulu site aranıyor"
UYG=()
for k in $(docker ps -q --filter label=com.docker.compose.service); do
  if docker exec "$k" test -f /uygulama/sunucu.mjs 2>/dev/null; then UYG+=("$k"); fi
done
[ ${#UYG[@]} -eq 1 ] || dur "Çalışan İhracat Ofisim konteyneri bulunamadı ya da birden fazla (${#UYG[@]}). Hiçbir şey değişmedi."
PROJE=$(etiket "${UYG[0]}" project); SERVIS=$(etiket "${UYG[0]}" service); KLASOR=$(etiket "${UYG[0]}" project.working_dir)
DOSYALAR=(); IFS=, read -ra c <<<"$(etiket "${UYG[0]}" project.config_files)"; for d in "${c[@]}"; do DOSYALAR+=(-f "$d"); done
IMAJ=$(docker inspect -f '{{.Config.Image}}' "${UYG[0]}")
case "$IMAJ" in sha256:*|*@*) dur "Sitenin Docker imajının adı yok ($IMAJ). Hiçbir şey değişmedi.";; esac
for d in "${c[@]}"; do [ -f "$d" ] || dur "Compose dosyası yerinde değil: $d. Hiçbir şey değişmedi."; done
echo "Klasör: $KLASOR, proje: $PROJE, imaj: $IMAJ"
BELLEK=$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo); DISK=$(df -Pm "$(docker info -f '{{.DockerRootDir}}')" | awk 'NR==2{print $4}')
echo "Boş bellek: $BELLEK MB, boş disk: $DISK MB, çekirdek: $(nproc)"
[ "$DISK" -ge 2500 ] || dur "Kurulum için 2500 MB boş disk gerekiyor. Hiçbir şey değişmedi."

compose() { docker compose -p "$PROJE" --project-directory "$KLASOR" "${DOSYALAR[@]}" "$@"; }
# Konteyner var olan imajdan yeniden açılır; klasördeki kaynaktan derleme yapılmaz.
kur() { compose up -d --no-build --no-deps --force-recreate "$SERVIS"; }
konteyner() { compose ps -q "$SERVIS"; }
getir() { docker exec "$(konteyner)" node -e 'fetch(process.argv[1].replace("PORT",process.env.PORT||8080)).then(async y=>process.stdout.write(await y.text())).catch(()=>{})' "$1" 2>/dev/null || true; }
saglikli() {
  for _ in $(seq 30); do
    if [ "$(getir http://127.0.0.1:PORT/saglik)" = tamam ]; then return 0; fi
    sleep 1
  done
  return 1
}

yaz "Sürüm $SURUM derleniyor"
trap 'rm -rf "$KAYNAK"/{prototip,sunucu}/node_modules' EXIT
docker run --rm --cpu-shares 256 --memory 1000m -v "$KAYNAK:/is" -w /is node:22-slim sh -c \
  'npm ci --no-audit --no-fund --prefix prototip && npm ci --no-audit --no-fund --prefix sunucu && npm run paket --prefix sunucu' >/tmp/ihracatcim-derleme.log 2>&1 \
  || { tail -30 /tmp/ihracatcim-derleme.log; dur "Derleme olmadı. Site eski sürümüyle çalışıyor."; }

yaz "Site güncelleniyor"
YEDEK="ihracatcim-yedek:$(date +%Y%m%d-%H%M%S)"
docker tag "$IMAJ" "$YEDEK"
printf 'FROM %s\nCOPY sunucu.mjs index.html giris.html yonetim.html tanitim.html onizleme.png pazar.dat pazar.json /uygulama/\nCOPY firma-verisi /uygulama/firma-verisi\n' "$YEDEK" >sunucu/dist/Dockerfile.yeni
docker build -q -t "$IMAJ" -f sunucu/dist/Dockerfile.yeni sunucu/dist >/dev/null || { docker tag "$YEDEK" "$IMAJ"; dur "İmaj hazırlanamadı. Site eski sürümüyle çalışıyor."; }
if ! kur || ! saglikli; then
  docker tag "$YEDEK" "$IMAJ"; kur || true
  if saglikli; then dur "Yeni sürüm açılmadı, önceki sürüme dönüldü ve site çalışıyor."; fi
  dur "Yeni sürüm açılmadı ve önceki sürüm de yanıt vermiyor. Günlük: docker logs $(konteyner)"
fi
# Dosyaları klasörde duran kurulumlarda elle yapılacak bir derleme eski sürüme dönmesin.
if [ -f "$KLASOR/sunucu.mjs" ]; then cp -r sunucu/dist/{sunucu.mjs,index.html,giris.html,yonetim.html,tanitim.html,onizleme.png,pazar.dat,pazar.json,firma-verisi,Dockerfile} "$KLASOR/"; fi
echo "Site $SURUM sürümünde çalışıyor. Önceki imaj: $YEDEK"
if ! docker exec "$(konteyner)" test -f /veri/calisanlar.json 2>/dev/null; then
  yaz "Yönetim paneli için ilk yöneticiyi açın (şifre bir kez görünür)"
  echo "docker exec $(docker inspect -f '{{.Name}}' "$(konteyner)" | tr -d /) node sunucu.mjs yonetici KULLANICI_ADI"
fi

yaz "Firma araştırması için internet erişimi deneniyor"
ERISIM=$(docker exec "$(konteyner)" node -e 'Promise.any(["https://www.wikipedia.org","https://www.google.com","https://ihracatofisim.com"].map(a=>fetch(a,{signal:AbortSignal.timeout(10000)}))).then(()=>console.log("var"),()=>console.log("yok"))' 2>/dev/null || echo yok)
if [ "$ERISIM" = var ]; then echo "Erişim var, firma araştırması çalışır."; else echo "UYARI: konteyner dışarıya bağlanamıyor. Site ve katalog okuma çalışır, firma araştırması çalışmaz. Docker ağının dışarı çıkışını açın."; fi

yaz "Katalog okuyucu kuruluyor"
okuyucusuz() { dur "$* Site $SURUM sürümünde çalışıyor, ama katalogların yalnızca tabloları okunur; ürün tanıtımı yazılmaz."; }
[ "$(uname -m)" = x86_64 ] || okuyucusuz "Okuyucu bu işlemci türünü ($(uname -m)) desteklemiyor."
if ! docker ps -q --filter "name=^$OKUYUCU$" | grep -q .; then
  BELLEK=$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo)
  [ "$BELLEK" -ge 1200 ] || okuyucusuz "Okuyucu için 1200 MB boş bellek gerekiyor, $BELLEK MB var."
fi
AGLAR=$(docker inspect -f '{{range $a, $_ := .NetworkSettings.Networks}}{{println $a}}{{end}}' "$(konteyner)")
AG=$(grep -Fx "${PROJE}_default" <<<"$AGLAR" || head -1 <<<"$AGLAR")
case "$AG" in ''|host|bridge|none) okuyucusuz "Sitenin Docker ağı ($AG) okuyucuya bağlanmaya uygun değil.";; esac
docker build -t "$OKUYUCU" okuyucu >/tmp/ihracatcim-okuyucu.log 2>&1 || { tail -30 /tmp/ihracatcim-okuyucu.log; okuyucusuz "Okuyucu derlenemedi."; }
docker rm -f "$OKUYUCU" >/dev/null 2>&1 || true
# Dışarı port açılmaz. İşlemci önceliği düşüktür: diğer siteler yoğunken okuyucu bekler.
docker run -d --name "$OKUYUCU" --restart unless-stopped --network "$AG" -v ihracatcim-model:/model \
  --cpu-shares 128 --memory 1000m --memory-swap 1000m --pids-limit 256 --cap-drop ALL --security-opt no-new-privileges \
  --log-opt max-size=5m "$OKUYUCU" >/dev/null
echo "Model indiriliyor (ilk kurulumda 0,5 GB). Bu pencereyi kapatsanız da sürer."
for i in $(seq 360); do
  DURUM=$(getir "http://$OKUYUCU:8081/durum")
  [ "$DURUM" = hazir ] && break
  if [ $((i % 6)) -eq 0 ]; then echo "  $(docker exec "$OKUYUCU" du -sm /model 2>/dev/null | cut -f1 || true) / 508 MB"; fi
  sleep 5
done
[ "$DURUM" = hazir ] || { docker logs --tail 20 "$OKUYUCU"; okuyucusuz "Okuyucu 30 dakikada hazır olmadı."; }

yaz "BİTTİ: sürüm $SURUM yüklendi, katalog okuyucu hazır. Şifreniz aynı."
