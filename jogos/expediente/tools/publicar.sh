#!/usr/bin/env bash
# Exporta o Trampo para Windows e publica na branch "jogo" (o Jogar.ps1 do PC do Patrick baixa dali).
# Uso: tools/publicar.sh <godot>   (rodar da pasta jogos/expediente)
# O motor (Trampo.exe + .dll) só é baixado de novo quando MOTOR muda (troca de versão do Godot ou do addon).
set -euo pipefail
G="${1:?caminho do Godot}"
MOTOR="4.4.1-1"
OUT="$(cd ../.. && pwd)/build/Trampo"
mkdir -p "$OUT"
"$G" --headless --path . --export-release "Windows" "$OUT/Trampo.exe"
D="$(mktemp -d)"
V="$(date -u +%Y%m%d%H%M)"
# nome por versão: o cache do raw.githubusercontent.com (uns 5 min) nunca entrega arquivo velho
cp "$OUT"/Trampo.exe "$D/Trampo-$MOTOR.exe"
cp "$OUT"/Trampo.pck "$D/Trampo-$V.pck"
# guarda também o pacote anterior: por uns 5 min o cache ainda entrega o versao.json velho
OLD="$(gh api "repos/patrickDjesus/plataforma_de_estudos/contents/versao.json?ref=jogo" --jq .content 2>/dev/null | base64 -d 2>/dev/null | python3 -c 'import json,sys; print(json.load(sys.stdin).get("pck",""))' 2>/dev/null || true)"
if [ -n "$OLD" ] && [ "$OLD" != "Trampo-$V.pck" ]; then
  curl -sfL -o "$D/$OLD" "https://raw.githubusercontent.com/patrickDjesus/plataforma_de_estudos/jogo/$OLD" || rm -f "$D/$OLD"
fi
cp "$OUT"/libgdsqlite.windows.template_release.x86_64.dll instalador/Jogar.ps1 "$D/"
EB=$(stat -c %s "$D/Trampo-$MOTOR.exe"); PB=$(stat -c %s "$D/Trampo-$V.pck")
printf '{"versao": "%s", "motor": "%s", "pck": "Trampo-%s.pck", "exe": "Trampo-%s.exe", "exe_bytes": %s, "pck_bytes": %s}\n' "$V" "$MOTOR" "$V" "$MOTOR" "$EB" "$PB" > "$D/versao.json"
printf 'Arquivos do jogo Trampo para o atualizador (Jogar.ps1). Gerado sozinho; nao editar.\n' > "$D/LEIA.txt"
cd "$D"
git init -q -b jogo
git config user.name "$(git -C "$OLDPWD" config user.name)"
git config user.email "$(git -C "$OLDPWD" config user.email)"
git add -A && git commit -qm "Trampo $V"
git push -f -q https://github.com/patrickDjesus/plataforma_de_estudos jogo
echo "publicado $V"
