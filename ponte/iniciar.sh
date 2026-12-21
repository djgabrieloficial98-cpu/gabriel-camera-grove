#!/usr/bin/env bash
# Ponte de vídeo do painel DJ GABRIEL CAMERA
# Converte o RTSP das câmeras em vídeo HLS e publica num endereço HTTPS.
set -euo pipefail
cd "$(dirname "$0")"

MEDIAMTX_VERSION="v1.15.2"

os=$(uname -s | tr '[:upper:]' '[:lower:]')
arch=$(uname -m)
case "$os:$arch" in
  darwin:arm64)  MM_PKG="mediamtx_${MEDIAMTX_VERSION}_darwin_arm64.tar.gz"; CF_BIN="cloudflared-darwin-arm64" ;;
  darwin:x86_64) MM_PKG="mediamtx_${MEDIAMTX_VERSION}_darwin_amd64.tar.gz"; CF_BIN="cloudflared-darwin-amd64" ;;
  linux:x86_64)  MM_PKG="mediamtx_${MEDIAMTX_VERSION}_linux_amd64.tar.gz";  CF_BIN="cloudflared-linux-amd64" ;;
  linux:aarch64) MM_PKG="mediamtx_${MEDIAMTX_VERSION}_linux_arm64.tar.gz";  CF_BIN="cloudflared-linux-arm64" ;;
  *) echo "Este computador não é reconhecido ($os $arch)."; exit 1 ;;
esac

if [ ! -x ./mediamtx ]; then
  echo "Baixando o conversor de vídeo..."
  curl -fsSL -o /tmp/mediamtx.tar.gz \
    "https://github.com/bluenviron/mediamtx/releases/download/${MEDIAMTX_VERSION}/${MM_PKG}"
  tar xzf /tmp/mediamtx.tar.gz -C . mediamtx
fi

if [ ! -x ./cloudflared ]; then
  echo "Baixando o túnel HTTPS..."
  curl -fsSL -o cloudflared \
    "https://github.com/cloudflare/cloudflared/releases/latest/download/${CF_BIN}"
  chmod +x cloudflared
fi

echo
echo "Informe a senha de cada câmera (é a chave criada no aplicativo Mibo, não a senha do painel)."
read -s -p "Senha da câmera ESTÚDIO (192.168.1.2): " PASS_ESTUDIO; echo
read -s -p "Senha da câmera ESCRITÓRIO (192.168.1.36): " PASS_ESCRITORIO; echo

cat > mediamtx-run.yml <<YML
logLevel: info
hls: yes
hlsAddress: 127.0.0.1:8888
hlsAllowOrigin: '*'
paths:
  estudio:
    source: "rtsp://admin:${PASS_ESTUDIO}@192.168.1.2:554/cam/realmonitor?channel=1&subtype=0"
  escritorio:
    source: "rtsp://admin:${PASS_ESCRITORIO}@192.168.1.36:554/cam/realmonitor?channel=1&subtype=0"
YML
chmod 600 mediamtx-run.yml

./mediamtx mediamtx-run.yml > mediamtx.log 2>&1 &
MM_PID=$!
./cloudflared tunnel --url http://127.0.0.1:8888 > cloudflared.log 2>&1 &
CF_PID=$!
trap 'kill $MM_PID $CF_PID 2>/dev/null' EXIT

echo "Aguardando o endereço HTTPS..."
URL=""
for _ in $(seq 1 60); do
  URL=$(rg -o 'https://[a-z0-9-]+\.trycloudflare\.com' cloudflared.log | head -1 || true)
  [ -n "$URL" ] && break
  sleep 1
done

if [ -z "$URL" ]; then
  echo "O túnel HTTPS não abriu. Veja o arquivo cloudflared.log."
  exit 1
fi

sleep 3
echo
echo "=================================================="
echo "Endereço do ESTÚDIO:"
echo "  $URL/estudio/index.m3u8"
echo
echo "Endereço do ESCRITÓRIO:"
echo "  $URL/escritorio/index.m3u8"
echo "=================================================="
echo
for name in estudio escritorio; do
  if curl -fsS -m 20 "http://127.0.0.1:8888/$name/index.m3u8" > /dev/null 2>&1; then
    echo "OK: vídeo de $name confirmado neste computador."
  else
    echo "Ainda sem vídeo: $name. Confira a senha e se a câmera está na mesma rede."
  fi
done
echo
echo "Cole o endereço acima no campo 'Endereço do vídeo ao vivo (HLS)' da câmera no painel."
echo "Deixe esta janela aberta: fechar a janela interrompe o vídeo."

wait
