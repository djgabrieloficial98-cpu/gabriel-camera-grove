#!/usr/bin/env bash
# Ponte privada local para Mac Mini M1. Não abre túnel público.
set -euo pipefail
cd "$(dirname "$0")"
umask 077
MEDIAMTX_VERSION="v1.15.2"
MKCERT_VERSION="v1.4.4"
case "$(uname -s):$(uname -m)" in
  Darwin:arm64) ARCH=arm64 ;;
  Darwin:x86_64) ARCH=amd64 ;;
  *) echo "Use este pacote no macOS (Apple Silicon ou Intel)."; exit 1 ;;
esac
WORK=$(mktemp -d)
MM_PID=""
cleanup() {
  if [ -n "$MM_PID" ]; then
    kill "$MM_PID" 2>/dev/null || true
    wait "$MM_PID" 2>/dev/null || true
  fi
  rm -rf "$WORK"
  rm -f mediamtx-run.yml
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
if [ ! -x ./mediamtx ]; then
  echo "Baixando o conversor de vídeo..."
  curl -fSL --connect-timeout 15 --max-time 180 -o "$WORK/mediamtx.tar.gz" \
    "https://github.com/bluenviron/mediamtx/releases/download/${MEDIAMTX_VERSION}/mediamtx_${MEDIAMTX_VERSION}_darwin_${ARCH}.tar.gz"
  tar xzf "$WORK/mediamtx.tar.gz" -C "$WORK" mediamtx LICENSE
  mv "$WORK/mediamtx" ./mediamtx
  mv "$WORK/LICENSE" ./LICENSE-MediaMTX
  chmod 700 ./mediamtx
fi
if [ ! -x ./mkcert ]; then
  echo "Baixando o gerador de certificado local..."
  curl -fSL --connect-timeout 15 --max-time 180 -o "$WORK/mkcert" \
    "https://github.com/FiloSottile/mkcert/releases/download/${MKCERT_VERSION}/mkcert-${MKCERT_VERSION}-darwin-${ARCH}"
  chmod 700 "$WORK/mkcert"
  mv "$WORK/mkcert" ./mkcert
fi
if [ ! -f local-cert.pem ] || [ ! -f local-key.pem ]; then
  echo "Para HTTPS local, mkcert precisa instalar uma autoridade de certificados neste Mac."
  echo "O macOS pode pedir sua senha de administrador. Não compartilhe a chave dessa autoridade."
  read -r -p "Autorizar a instalação do certificado local? Digite SIM: " TRUST
  [ "$TRUST" = SIM ] || { echo "Instalação cancelada."; exit 1; }
  ./mkcert -install
  ./mkcert -cert-file local-cert.pem -key-file local-key.pem localhost 127.0.0.1 ::1
fi
read -r -p "Cole a URL HTTPS do painel aberto no navegador: " PANEL_URL
if [[ ! "$PANEL_URL" =~ ^https://[a-zA-Z0-9.-]+(:[0-9]+)?(/.*)?$ ]]; then
  echo "Informe uma URL HTTPS válida, sem credenciais."; exit 1
fi
PANEL_ORIGIN=$(printf '%s' "$PANEL_URL" | sed -E 's#^(https://[^/]+).*#\1#')
cat > mediamtx-run.yml <<YML
logLevel: error
api: no
metrics: no
pprof: no
playback: no
rtsp: no
rtmp: no
webrtc: no
srt: no
hls: yes
hlsAddress: 127.0.0.1:8888
hlsEncryption: yes
hlsServerKey: local-key.pem
hlsServerCert: local-cert.pem
hlsVariant: mpegts
hlsAllowOrigin: '$PANEL_ORIGIN'
paths:
YML
urlencode() {
  local LC_ALL=C value="$1" out="" char hex i
  for ((i=0; i<${#value}; i++)); do
    char="${value:i:1}"
    case "$char" in
      [a-zA-Z0-9.~_-]) out="$out$char" ;;
      *) printf -v hex '%%%02X' "'$char"; out="$out$hex" ;;
    esac
  done
  printf '%s' "$out"
}
COUNT=0
for name in estudio escritorio; do
  case "$name" in estudio) IP=192.168.1.2 ;; escritorio) IP=192.168.1.36 ;; esac
  echo "Câmera $name ($IP): deixe a senha vazia para pular."
  read -r -p "Usuário da câmera [admin]: " USERNAME
  USERNAME=${USERNAME:-admin}
  read -r -s -p "Senha da câmera (não é a senha do painel): " PASSWORD; echo
  [ -n "$PASSWORD" ] || continue
  ENCODED_USER=$(urlencode "$USERNAME")
  ENCODED_PASS=$(urlencode "$PASSWORD")
  cat >> mediamtx-run.yml <<YML
  $name:
    source: "rtsp://$ENCODED_USER:$ENCODED_PASS@$IP:554/cam/realmonitor?channel=1&subtype=0"
    rtspTransport: tcp
    sourceOnDemand: yes
    sourceOnDemandStartTimeout: 25s
YML
  unset PASSWORD ENCODED_PASS
  COUNT=$((COUNT + 1))
done
[ "$COUNT" -gt 0 ] || { echo "Nenhuma câmera selecionada."; exit 1; }
./mediamtx mediamtx-run.yml > "$WORK/mediamtx.log" 2>&1 &
MM_PID=$!
READY=no
for ((i=0; i<30; i++)); do
  kill -0 "$MM_PID" 2>/dev/null || { echo "O conversor não iniciou. Confira certificado e porta 8888."; exit 1; }
  if curl -s --max-time 1 --cacert local-cert.pem https://127.0.0.1:8888/ -o /dev/null; then
    READY=yes; break
  fi
  sleep 1
done
[ "$READY" = yes ] || { echo "O serviço HTTPS local não respondeu."; exit 1; }
echo
echo "Serviço HTTPS local iniciado. Isso NÃO confirma imagem das câmeras."
for name in estudio escritorio; do
  if grep -q "^  $name:" mediamtx-run.yml; then
    echo "$name: https://127.0.0.1:8888/$name/index.m3u8"
  fi
done
echo "Cole cada URL em 'Endereço do vídeo ao vivo (HLS)' e salve no painel neste mesmo Mac."
echo "Autorize acesso à rede local no navegador se solicitado. Mantenha este Terminal aberto."
echo "Só considere verificado quando a imagem REAL aparecer no painel. Ctrl+C encerra."
wait "$MM_PID"
