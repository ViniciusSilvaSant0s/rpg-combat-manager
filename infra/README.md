# Produção

Este guia descreve a configuração de produção e a atualização da aplicação na
VPS Ubuntu. O ambiente de desenvolvimento continua usando o `docker-compose.yml`
da raiz e não é alterado pelos comandos de produção.

## Como os componentes se conectam

```text
Navegador → HTTPS → Caddy → frontend estático
                         └→ /api → Express → PostgreSQL
Navegador → Firebase Authentication; Express valida o ID token
```

O Caddy atende o domínio, serve o build do frontend, encaminha `/api/*` para a
API removendo o prefixo e fornece o fallback `index.html` para rotas do React.
Também solicita e renova o certificado HTTPS. O backend e o PostgreSQL usam a
rede interna do Compose; a porta do banco não é publicada.

A imagem `web` contém o Caddy e o build do frontend; `server` contém o backend
compilado; `migrate` contém Prisma, migrations e arquivos de desenvolvimento e
é usada como tarefa pontual. Mantenha as imagens privadas. O PostgreSQL usa a
imagem oficial `postgres:17`.

Na VPS atual, os arquivos de configuração ficam em `/opt/rpg-combat-manager/`:

| Arquivo | Finalidade |
| --- | --- |
| `compose.prod.yml` | Serviços, imagens, rede, variáveis e volumes. |
| `Caddyfile` | HTTPS, arquivos estáticos e proxy da API. |
| `.env` | Domínio, imagens, Firebase e credenciais do banco. É privado. |
| `atualizar.sh` | Atualização interativa após ser copiado para a VPS. |

O Docker armazena imagens e volumes fora dessa pasta. Os volumes `postgres_data`,
`caddy_data` e `caddy_config` mantêm, respectivamente, dados do PostgreSQL e
configurações e dados do Caddy. Um volume persistente não substitui backup.

## Configuração

1. Copie `infra/.env.example` para `infra/.env` no computador e preencha os
   valores. Esse arquivo é ignorado pelo Git. Na VPS há um `.env` separado em
   `/opt/rpg-combat-manager/`; uma alteração em um não atualiza o outro.
2. Configure `DOMAIN` somente com o nome do domínio, sem protocolo ou barra.
   Aponte o DNS para a VPS e libere HTTP e HTTPS também no firewall do provedor,
   caso exista. O Compose define `CORS_ORIGIN` como `https://` mais `DOMAIN`;
   o CORS só afeta navegadores e não substitui autenticação.
3. Configure `POSTGRES_USER`, `POSTGRES_PASSWORD` e `POSTGRES_DB`, e use os
   mesmos valores em `DATABASE_URL`, com host `postgres` e porta `5432`.
   Codifique caracteres especiais da senha para uso em URL. Essas variáveis de
   inicialização não mudam a senha de um banco com volume já existente.
4. No Firebase Console, registre um aplicativo Web e copie os valores de sua
   configuração para as variáveis `VITE_FIREBASE_...`. Use o mesmo `projectId`
   em `VITE_FIREBASE_PROJECT_ID` e `FIREBASE_PROJECT_ID`. Ative autenticação
   por e-mail/senha e Google e adicione o domínio aos domínios autorizados.
   Consulte a pasta de spam se o e-mail de confirmação não chegar à caixa de
   entrada. A configuração Web e os valores `VITE_` são públicos; nunca inclua
   segredos neles. Eles são incorporados no build do frontend, portanto uma
   alteração exige gerar e publicar uma nova imagem.
5. No `.env` da VPS, defina `SERVER_IMAGE`, `MIGRATION_IMAGE` e `WEB_IMAGE` com
   os nomes completos e a mesma tag das imagens. O script de atualização exige
   exatamente uma linha ativa de cada variável e uma linha `DOMAIN`.

Antes de atualizar a VPS, configure `FIREBASE_ADMIN_CREDENTIALS_FILE` no
`.env` com o caminho absoluto do arquivo de credenciais da conta de serviço
do mesmo projeto Firebase. Para a checagem de revogação, conceda à conta a
permissão `firebaseauth.users.get` por meio de um papel IAM personalizado.
Mantenha o JSON fora do Git e dos contextos de build do Docker. Restrinja
o arquivo para leitura pelo usuário do container da API (`node`, UID 1000
na imagem padrão). O Compose monta o arquivo somente para leitura. Confira
que o arquivo existe e pode ser lido antes de iniciar o serviço.

O painel administrativo consulta o Firebase para detectar sessões revogadas.
A API aplica 300 requisições por minuto por IP e 90 escritas por minuto por
conta autenticada. Ao exceder um limite, responde com `429` e `Retry-After`.
Os contadores ficam em memória e pressupõem uma única instância da API. Em
produção, o Express confia em um salto até o Caddy. Mantenha a porta da API
interna e revise essa configuração se adicionar outro proxy ou CDN.

Mantenha o `.env` com acesso restrito. A configuração Web do Firebase é pública.

## Publicar novas imagens no computador

São necessários Node.js 22.12 ou superior na linha 22, ou Node.js 24 ou
superior, npm, Docker com Compose e acesso ao GHCR. Instale as dependências
antes da primeira execução:

```sh
npm ci --prefix server
npm ci --prefix rcm-front
```

O script usa o namespace `ghcr.io/viniciussilvasant0s` e gera imagens para
`linux/amd64`, arquitetura da VPS atual. Autentique o Docker no GHCR com uma
credencial autorizada a publicar. Se o GitHub CLI estiver autenticado com as
permissões necessárias, no PowerShell pode ser usado:

```powershell
gh auth token | docker login ghcr.io -u ViniciusSilvaSant0s --password-stdin
```

Não exiba nem compartilhe o token. Com `infra/.env` configurado, execute na raiz:

```sh
npm run publicar-imagens
```

O comando pede a tag anterior na primeira execução, sugere a próxima quando ela
termina em número, mostra os nomes das imagens e solicita confirmação. Em
seguida, executa testes e builds dos dois projetos, valida o Compose e gera as
imagens. Ele pede nova confirmação antes de enviá-las ao GHCR. Os testes de
integração do PostgreSQL só são executados se `TEST_DATABASE_URL` estiver
configurada para uma base de testes apropriada.

A última tag enviada com sucesso é guardada localmente em
`infra/.last-published-tag`, ignorada pelo Git. Ela indica o último envio feito
naquele computador, não necessariamente a versão instalada na VPS. O script
exige uma tag diferente da anterior, mas não verifica se ela já existe no
registro: escolha uma tag nova. Se o envio falhar parcialmente, confira os
pacotes enviados antes de tentar novamente.

## Configurar os logs na VPS

Antes de iniciar a primeira versão com logs, copie os arquivos abaixo da pasta
`infra/` para a VPS e execute os comandos na pasta que contém as cópias.
Faça esta configuração também em uma VPS existente antes de atualizar o Compose.

```sh
sudo install -d -o 1000 -g 1000 -m 0750 /var/log/rpg-combat-manager
sudo install -D -m 0755 scripts/limpar-logs.sh /usr/local/libexec/rpg-combat-manager/limpar-logs.sh
sudo install -m 0644 rpg-combat-manager-logs.service rpg-combat-manager-logs.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now rpg-combat-manager-logs.timer
sudo systemctl start rpg-combat-manager-logs.service
```

O usuário `node` da imagem roda com UID/GID 1000 e grava arquivos JSON, um evento
por linha, em `/var/log/rpg-combat-manager/error-AAAA-MM-DD.log` no host. A
limpeza roda à meia-noite de São Paulo e conserva hoje e os dois dias anteriores.
O timer fica no host e funciona mesmo com o backend parado. Verifique o próximo
horário com `systemctl list-timers rpg-combat-manager-logs.timer`.

Para investigar um erro, copie o valor de `X-Request-Id` da resposta no
navegador e procure nos arquivos pela sessão SSH. O log inclui horário, rota
quando disponível, status e informações da falha, como código e locais da pilha.

```sh
sudo grep -F -- 'ID_DA_REQUISICAO' /var/log/rpg-combat-manager/error-*.log
```

## Primeira instalação na VPS

Com Docker e Docker Compose instalados, crie `/opt/rpg-combat-manager/`, copie
`compose.prod.yml`, `Caddyfile` e o `.env` de produção com acesso restrito.
Configure no firewall SSH, HTTP e HTTPS conforme necessário. Atenção: portas
publicadas pelo Docker podem não obedecer às regras de UFW como esperado;
confira também as regras do provedor. Não publique a porta do PostgreSQL.

Para baixar as imagens privadas, autentique o Docker usado com `sudo` no GHCR
com uma credencial que tenha permissão de leitura dos pacotes:

```sh
sudo docker login ghcr.io -u SEU_USUARIO_GITHUB
```

Informe o token quando solicitado; não o inclua na linha de comando nem o
compartilhe. Consulte a documentação do GitHub para criação, prazo e revogação
adequados da credencial.

Na VPS, dentro de `/opt/rpg-combat-manager/`:

```sh
sudo docker compose --env-file .env -f compose.prod.yml config --quiet
sudo docker compose --env-file .env -f compose.prod.yml --profile tools pull
sudo docker compose --env-file .env -f compose.prod.yml up -d --wait postgres
sudo docker compose --env-file .env -f compose.prod.yml --profile tools run --rm migrate
sudo docker compose --env-file .env -f compose.prod.yml up -d --no-build server web
sudo docker compose --env-file .env -f compose.prod.yml ps
```

Não prossiga se uma etapa falhar. A migration cria ou atualiza as tabelas do
banco; em bancos existentes, confira compatibilidade e backup antes de aplicá-la.
Valide o HTTPS, os logins e uma operação de gravação após a instalação.

## Atualizar a VPS

Copie o script na primeira utilização e quando ele mudar. Por exemplo, no
computador, a partir da raiz do projeto:

```sh
scp infra/scripts/atualizar.sh 185.21.252.16:/opt/rpg-combat-manager/atualizar.sh
```

Na VPS, com `sudo`, Docker autenticado no GHCR e as variáveis de imagem definidas:

```sh
cd /opt/rpg-combat-manager
sh atualizar.sh
```

O script exige terminal interativo. Ele mostra as imagens configuradas, pede a
nova tag e confirma a existência de backup recente e recuperável antes do
download. Também solicita confirmação antes de aplicar migrations e atualizar
os serviços. O script **não cria nem testa um backup**; quem administra deve
fazer isso. Após iniciar os serviços, grava as novas tags no `.env` e consulta
`https://DOMINIO/api/health`. O teste de saúde não substitui testar login e dados.

Se houver falha antes da atualização do `.env`, ele mantém as tags anteriores,
mas uma migration pode já ter sido aplicada e até ter alterado o banco. Uma
falha após gravar o `.env`, como no teste de saúde, deixa as novas tags salvas.
O script não desfaz migrations nem faz rollback automático: consulte os logs e
avalie a compatibilidade da versão anterior e a recuperação pelo backup.

O script usa `.atualizacao.lock` para evitar execuções simultâneas. Após uma
interrupção abrupta, verifique se não há outro processo em execução antes de
remover manualmente esse diretório. O token do GHCR pode expirar; se o download
falhar por autenticação, renove a credencial de leitura.

## Verificação e backups

Na VPS, em `/opt/rpg-combat-manager/`:

```sh
sudo docker compose --env-file .env -f compose.prod.yml ps
sudo docker compose --env-file .env -f compose.prod.yml logs --tail=100 server web
```

Configure cópias do PostgreSQL fora da VPS, confirme sua frequência e retenção
e teste a restauração antes de depender delas. As ferramentas e o destino de
backup ainda precisam ser definidos e verificados no ambiente. Não execute
`docker compose down -v` em produção: a opção remove os volumes e seus dados.
