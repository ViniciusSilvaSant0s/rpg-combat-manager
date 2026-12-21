#!/bin/sh
set -eu

cd "$(dirname "$0")"
ENV_FILE=.env
COMPOSE_FILE=compose.prod.yml
LOCK_DIR=.atualizacao.lock
TMP_ENV=

cleanup() {
  [ -z "$TMP_ENV" ] || rm -f -- "$TMP_ENV"
  rmdir "$LOCK_DIR" 2>/dev/null || true
}
fail() { printf '\nAtualização interrompida: %s\n' "$1" >&2; exit 1; }
confirm() {
  printf '%s [s/N]: ' "$1"
  IFS= read -r answer || fail 'Entrada encerrada.'
  case "$answer" in s|S|sim|SIM|Sim) return 0 ;; *) return 1 ;; esac
}
read_value() {
  awk -v key="$1" 'index($0, key "=") == 1 { value=substr($0, length(key)+2); count++ } END { if (count == 1) print value; else exit 1 }' "$ENV_FILE"
}
[ -t 0 ] || fail 'Execute este script em um terminal interativo.'
[ -f "$ENV_FILE" ] && [ -f "$COMPOSE_FILE" ] || fail 'Execute ao lado de .env e compose.prod.yml.'
mkdir "$LOCK_DIR" 2>/dev/null || fail 'Já existe uma atualização em andamento ou o bloqueio .atualizacao.lock precisa ser verificado.'
trap cleanup EXIT HUP INT TERM
server=$(read_value SERVER_IMAGE) || fail 'Configure exatamente uma linha SERVER_IMAGE no .env.'
migrate=$(read_value MIGRATION_IMAGE) || fail 'Configure exatamente uma linha MIGRATION_IMAGE no .env.'
web=$(read_value WEB_IMAGE) || fail 'Configure exatamente uma linha WEB_IMAGE no .env.'
domain=$(read_value DOMAIN) || fail 'Configure exatamente uma linha DOMAIN no .env.'
case "$domain" in ''|*[!a-zA-Z0-9.-]*) fail 'DOMAIN deve conter apenas um nome de domínio.' ;; esac
for image in "$server" "$migrate" "$web"; do
  case "$image" in *@*|*' '*|*'"'*|*"'"*) fail 'Use imagens sem espaços, aspas ou digest, com uma tag explícita.' ;; *:*) ;; *) fail 'Cada imagem precisa ter uma tag explícita.' ;; esac
done
old_server=${server##*:}; old_migrate=${migrate##*:}; old_web=${web##*:}
[ "$old_server" = "$old_migrate" ] && [ "$old_server" = "$old_web" ] || fail 'As três imagens atuais têm tags diferentes; confira o .env manualmente.'
printf '\nAtualizar aplicação em produção\n\nFrontend:   %s\nBackend:    %s\nMigrations: %s\n' "$web" "$server" "$migrate"
suggestion=$(printf '%s\n' "$old_server" | awk 'match($0, /[0-9]+$/) { prefix=substr($0,1,RSTART-1); number=substr($0,RSTART); printf "%s%.0f", prefix, number+1 }')
if [ -n "$suggestion" ]; then printf '\nNova versão [%s]: ' "$suggestion"; else printf '\nNova versão: '; fi
IFS= read -r tag || fail 'Entrada encerrada.'
tag=${tag:-$suggestion}
case "$tag" in ''|[!a-zA-Z0-9_]*|*[!a-zA-Z0-9_.-]*) fail 'Tag inválida.' ;; esac
[ "${#tag}" -le 128 ] || fail 'A tag deve ter no máximo 128 caracteres.'
[ "$tag" != "$old_server" ] || fail 'Escolha uma versão diferente da atual.'
printf '\nVersão atual: %s\nNova versão:  %s\n' "$old_server" "$tag"
confirm 'Já existe um backup recente e recuperável do banco?' || fail 'Faça e verifique o backup antes de continuar.'
confirm 'Baixar as novas imagens?' || fail 'Download cancelado.'

umask 077
TMP_ENV=$(mktemp .env.atualizacao.XXXXXX)
awk -v server="${server%:*}:$tag" -v migrate="${migrate%:*}:$tag" -v web="${web%:*}:$tag" '
  /^SERVER_IMAGE=/ { print "SERVER_IMAGE=" server; next }
  /^MIGRATION_IMAGE=/ { print "MIGRATION_IMAGE=" migrate; next }
  /^WEB_IMAGE=/ { print "WEB_IMAGE=" web; next }
  { print }
' "$ENV_FILE" > "$TMP_ENV"
sudo docker compose --env-file "$TMP_ENV" -f "$COMPOSE_FILE" config --quiet || fail 'Configuração inválida.'
sudo docker compose --env-file "$TMP_ENV" -f "$COMPOSE_FILE" --profile tools pull || fail 'Download falhou. A configuração anterior foi mantida.'
confirm 'Aplicar migrations e atualizar a aplicação agora?' || fail 'Atualização cancelada; imagens foram baixadas, mas a configuração anterior foi mantida.'
sudo docker compose --env-file "$TMP_ENV" -f "$COMPOSE_FILE" up -d --wait postgres || fail 'PostgreSQL não ficou pronto.'
sudo docker compose --env-file "$TMP_ENV" -f "$COMPOSE_FILE" --profile tools run --rm migrate || fail 'Migration falhou. Confira o banco e os logs antes de tentar novamente.'
printf '\nMigration concluída. A atualização dos serviços pode causar uma breve interrupção.\n'
sudo docker compose --env-file "$TMP_ENV" -f "$COMPOSE_FILE" up -d --no-build server web || fail 'Falha ao iniciar os serviços. A migration pode ter sido aplicada; confira o estado antes de recuperar.'
mv -f -- "$TMP_ENV" "$ENV_FILE"
TMP_ENV=
sudo docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" ps
if command -v curl >/dev/null 2>&1 && curl --fail --silent --show-error --max-time 15 "https://$domain/api/health" >/dev/null; then
  printf '\nAPI respondeu pelo domínio.\n'
else
  printf '\nNão foi possível confirmar a resposta HTTPS. Verifique o site e os logs.\n' >&2
  exit 1
fi
printf 'Versão anterior: %s\nVersão atual: %s\n' "$old_server" "$tag"
