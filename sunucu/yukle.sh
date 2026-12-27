#!/usr/bin/env bash
# Çalışan İhracatçım kurulumunu bu klasördeki kaynağa günceller ve katalog okuyucuyu kurar.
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
[ ${#UYG[@]} -eq 1 ] || dur "Çalışan İhracatçım konteyneri bulunamadı ya da birden fazla (${#UYG[@]}). Hiçbir şey değişmedi."
PROJE=$(etiket "${UYG[0]}" project); SERVIS=$(etiket "${UYG[0]}" service); KLASOR=$(etiket "${UYG[0]}" project.working_dir)
DOSYALAR=(); IFS=, read -ra c <<<"$(etiket "${UYG[0]}" project.config_files)"; for d in "${c[@]}"; do DOSYALAR+=(-f "$d"); done
[ -f "$KLASOR/sunucu.mjs" ] && [ -f "$KLASOR/index.html" ] && [ -f "$KLASOR/giris.html" ] || dur "$KLASOR içinde beklenen dosyalar yok. Hiçbir şey değişmedi."
echo "Klasör: $KLASOR, proje: $PROJE"
kur() { docker compose -p "$PROJE" --project-directory "$KLASOR" "${DOSYALAR[@]}" up -d --build --no-deps "$SERVIS"; }
konteyner() { docker compose -p "$PROJE" --project-directory "$KLASOR" "${DOSYALAR[@]}" ps -q "$SERVIS"; }
saglikli() {
  for _ in $(seq 30); do
    if [ "$(docker exec "$(konteyner)" wget -qO- http://127.0.0.1:8080/saglik 2>/dev/null)" = tamam ]; then return 0; fi
    sleep 1
  done
  return 1
}

yaz "Sürüm $SURUM derleniyor"
docker run --rm --cpu-shares 256 -v "$KAYNAK:/is" -w /is node:22-slim sh -c \
  'npm ci --no-audit --no-fund --prefix prototip && npm ci --no-audit --no-fund --prefix sunucu && npm run paket --prefix sunucu' >/tmp/ihracatcim-derleme.log 2>&1 \
  || { tail -30 /tmp/ihracatcim-derleme.log; dur "Derleme olmadı. Site eski sürümüyle çalışıyor."; }

yaz "Site güncelleniyor"
YEDEK="$KLASOR/yedek-$(date +%Y%m%d-%H%M%S)"; mkdir "$YEDEK"
cp -p "$KLASOR"/{sunucu.mjs,index.html,giris.html} "$YEDEK/"
cp sunucu/dist/{sunucu.mjs,index.html,giris.html} "$KLASOR/"
if ! kur || ! saglikli; then
  cp -p "$YEDEK"/* "$KLASOR/"; kur || true
  if saglikli; then dur "Yeni sürüm açılmadı, önceki sürüme dönüldü ve site çalışıyor."; fi
  dur "Yeni sürüm açılmadı ve önceki sürüm de yanıt vermiyor. Günlük: docker logs $(konteyner)"
fi
echo "Site $SURUM sürümünde çalışıyor. Önceki dosyalar: $YEDEK"

yaz "Katalog okuyucu kuruluyor"
okuyucusuz() { dur "$* Site $SURUM sürümünde çalışıyor, ama kendi kataloğunu yükleyenler okuyucunun çalışmadığını görür."; }
[ "$(uname -m)" = x86_64 ] || okuyucusuz "Okuyucu bu işlemci türünü ($(uname -m)) desteklemiyor."
if ! docker ps -q --filter "name=^$OKUYUCU$" | grep -q .; then
  BELLEK=$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo); DISK=$(df -Pm "$(docker info -f '{{.DockerRootDir}}')" | awk 'NR==2{print $4}')
  echo "Boş bellek: $BELLEK MB, boş disk: $DISK MB, çekirdek: $(nproc)"
  [ "$BELLEK" -ge 6000 ] || okuyucusuz "Okuyucu için 6000 MB boş bellek gerekiyor."
  [ "$DISK" -ge 8000 ] || okuyucusuz "Okuyucu için 8000 MB boş disk gerekiyor."
fi
AGLAR=$(docker inspect -f '{{range $a, $_ := .NetworkSettings.Networks}}{{println $a}}{{end}}' "$(konteyner)")
AG=$(grep -Fx "${PROJE}_default" <<<"$AGLAR" || head -1 <<<"$AGLAR")
case "$AG" in ''|host|bridge|none) okuyucusuz "Sitenin Docker ağı ($AG) okuyucuya bağlanmaya uygun değil.";; esac
docker build -t "$OKUYUCU" okuyucu >/tmp/ihracatcim-okuyucu.log 2>&1 || { tail -30 /tmp/ihracatcim-okuyucu.log; okuyucusuz "Okuyucu derlenemedi."; }
docker rm -f "$OKUYUCU" >/dev/null 2>&1 || true
# Dışarı port açılmaz. İşlemci önceliği düşüktür: diğer siteler yoğunken okuyucu bekler.
docker run -d --name "$OKUYUCU" --restart unless-stopped --network "$AG" -v ihracatcim-model:/model \
  --cpu-shares 128 --memory 5500m --memory-swap 5500m --pids-limit 256 --cap-drop ALL --security-opt no-new-privileges \
  --log-opt max-size=5m "$OKUYUCU" >/dev/null
echo "Model indiriliyor (ilk kurulumda 3,1 GB). Bu pencereyi kapatsanız da sürer."
for i in $(seq 360); do
  DURUM=$(docker exec "$(konteyner)" wget -qO- "http://$OKUYUCU:8081/durum" 2>/dev/null || true)
  [ "$DURUM" = hazir ] && break
  if [ $((i % 6)) -eq 0 ]; then echo "  $(docker exec "$OKUYUCU" du -sm /model 2>/dev/null | cut -f1 || true) / 2963 MB"; fi
  sleep 5
done
[ "$DURUM" = hazir ] || { docker logs --tail 20 "$OKUYUCU"; okuyucusuz "Okuyucu 30 dakikada hazır olmadı."; }

yaz "BİTTİ: sürüm $SURUM yüklendi, katalog okuyucu hazır. Şifreniz aynı."
