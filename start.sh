#!/bin/sh
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS"
if ! node -e 'process.exit(Number(process.versions.node.split(".")[0])>=22?0:1)' 2>/dev/null; then
  echo 'Node.js 22+ gerekli. https://nodejs.org/ adresinden güncel LTS sürümünü kur, Terminal’i yeniden aç ve sh start.sh çalıştır.'
  echo 'Sadece demo için python3 -m http.server 8000 --bind 127.0.0.1 --directory web'
  exit 1
fi
command -v python3 >/dev/null || echo 'Sunum işlemleri için Python 3 kur. https://python.org/downloads/'
export YONTU_OPEN="${YONTU_OPEN:-1}"
exec node server.js
