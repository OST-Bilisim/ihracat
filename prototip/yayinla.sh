#!/usr/bin/env bash
# dist/index.html dosyasını FTPS ile test sitesine yükler.
# Gerekli değişkenler: FTP_SUNUCU, FTP_KULLANICI, FTP_SIFRE
set -euo pipefail
cd "$(dirname "$0")"

kacir() { local s=${1//\\/\\\\}; printf '%s' "${s//\"/\\\"}"; }
# Bilgiler curl'e standart girdiden verilir; işlem listesinde ve günlükte görünmez.
ftp() {
  printf 'user = "%s:%s"\n' "$(kacir "$FTP_KULLANICI")" "$(kacir "$FTP_SIFRE")" |
    curl -K - --silent --show-error --ssl-reqd --connect-timeout 20 --max-time 120 "$@"
}
adres="ftp://${FTP_SUNUCU}/"
gecici=$(mktemp -d)

# Yanlış klasöre, özellikle ana siteye yazmayı engelle.
ftp --list-only "$adres" | tr -d '\r' > "$gecici/liste"
if grep -qxE 'public_html|wp-config\.php|wp-content|index\.php' "$gecici/liste"; then
  echo "DURDU: FTP hesabı test sitesinin klasörüne bağlı değil. Hesabın dizinini kontrol edin." >&2; exit 1
fi
if grep -qx 'index\.html' "$gecici/liste"; then
  ftp -o "$gecici/eski.html" "${adres}index.html"
  if ! grep -q 'İhracatçım prototipi' "$gecici/eski.html"; then
    echo "DURDU: Klasörde başka bir siteye ait index.html var. Üzerine yazılmadı." >&2; exit 1
  fi
fi

# Önce yeni adla yükle, sonra adını değiştir: yarım yüklenen dosya yayına çıkmaz.
ftp -T dist/index.html -Q '-RNFR yeni.html' -Q '-RNTO index.html' "${adres}yeni.html"
ftp -o "$gecici/son.html" "${adres}index.html"
cmp dist/index.html "$gecici/son.html"
echo "Yayınlandı ve doğrulandı."
