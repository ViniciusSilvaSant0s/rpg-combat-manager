# RPG Combat Manager

O RPG Combat Manager é uma aplicação full-stack destinada ao gerenciamento de
combates de RPG por turnos.

## Desenvolvimento local

- Docker Desktop com Docker Compose habilitado.
- Para testes, builds e publicação fora do Docker, use Node.js 22.12 ou
  superior na linha 22, ou Node.js 24 ou superior, e npm.

### Inicialização

Depois de preparar os arquivos de ambiente conforme a seção abaixo, execute na raiz do projeto:

```bash
docker compose up -d --build --wait
docker compose exec server npm run db:deploy
```

Após a inicialização, a aplicação estará disponível em:

- Frontend: `http://localhost:5173`
- API — health check: `http://localhost:3000/health`

## Configuração da API

O arquivo `server/.env` contém as variáveis locais da API e não é versionado.
Em um novo checkout, copie `server/.env.example` para `server/.env` antes de
iniciar o Compose. O serviço `postgres` usa `POSTGRES_USER`,
`POSTGRES_PASSWORD` e `POSTGRES_DB` para inicializar o volume persistente.
Use os mesmos valores em `DATABASE_URL`, com host `postgres` e porta `5432`.
As credenciais do exemplo destinam-se ao ambiente local. O banco é acessado
pela rede interna do Compose.

Configure `FIREBASE_PROJECT_ID` no `server/.env`. Para o frontend, copie
`rcm-front/.env.example` para `rcm-front/.env` e preencha os dados da
configuração Web do projeto Firebase. Os valores `VITE_` são enviados ao
navegador e não são segredos; nunca coloque uma chave de conta de serviço no
frontend. O trecho anteriormente fornecido em
`server/config/firebase-service-account.json` é uma configuração Web, não uma
conta de serviço, e não é utilizado pela API.

No console Firebase Authentication, habilite e-mail/senha e Google, autorize o
domínio usado pela aplicação e configure o envio de e-mails de verificação. A
API valida o ID token com Firebase Admin e usa o identificador do projeto; ela
não precisa de chave de conta de serviço para a validação normal do token. O
healthcheck da API verifica o processo HTTP. O serviço PostgreSQL tem um healthcheck próprio.

O frontend realiza o cadastro e o login pelo SDK do Firebase. Para consultar
e salvar `/api/profile`, ele obtém o ID token com `getIdToken()` e o envia como
Bearer. O SDK renova o token quando necessário. O perfil do jogo exige nickname
de 3 a 20 letras ASCII, números ou sublinhado e data de nascimento. Para login
com senha, a API exige a confirmação do e-mail.

Usuários autenticados podem cadastrar fichas e combates próprios. Cada inclusão
de ficha em um combate mantém vida atual, vida adicional, iniciativa e condições
independentes. O combate é salvo automaticamente e pode ser retomado; o histórico
de desfazer dura apenas enquanto a tela de combate está aberta. Se outra sessão
alterar o mesmo combate, a aplicação informa o conflito e permite carregar o
estado salvo. O PostgreSQL começa vazio. Cada usuário autenticado pode criar o perfil e suas fichas.

## Documentação técnica

- [Arquitetura do projeto](docs/architecture.md)
- [Rotas e camadas da API](docs/api-layers.md)
- [Frontend e cliente HTTP](rcm-front/README.md)
- [Produção e atualização da VPS](infra/README.md)

## Produção

Em produção, o Caddy serve o frontend, encaminha `/api` à API Express e
gerencia o HTTPS. A API e o PostgreSQL executam em contêineres. As imagens
da aplicação são geradas no computador de desenvolvimento, enviadas a um
registro privado e baixadas pela VPS. O banco usa um volume persistente.

As configurações em `infra/` são separadas do Compose de desenvolvimento.
O [guia de produção](infra/README.md) descreve a instalação, as variáveis,
os scripts de publicação e atualização, backups e verificações.

## Migrations do banco

O schema Prisma fica em `server/prisma/schema.prisma` e as migrations SQL em
`server/prisma/migrations`. Para consultar o estado e aplicar migrations pendentes, use:

```bash
docker compose exec server npx prisma migrate status
docker compose exec server npm run db:deploy
```

Em desenvolvimento, crie migrations com `npx prisma migrate dev --name <nome>`
em um PostgreSQL de desenvolvimento. A execução local do backend exige Node.js
22.12 ou superior na linha 22, ou Node.js 24 ou superior.

## Testes

Rode `npm test` nos diretórios `server` e `rcm-front`. O teste de integração do
PostgreSQL é ignorado sem `TEST_DATABASE_URL`. Para incluí-lo, informe a URL de
uma base **exclusiva de testes** com a migration aplicada. Nunca use o banco de
produção. Por exemplo, em um contêiner com acesso à base de testes:

```bash
docker compose exec -e TEST_DATABASE_URL='postgresql://usuario:senha@host:5432/banco_de_testes' server npm test
```

## Diagrama do banco de dados

O arquivo [database.dbml](docs/database.dbml) descreve as tabelas e os índices
definidos pelas migrations. Para visualizar o diagrama, copie seu conteúdo para
o editor do [dbdiagram.io](https://dbdiagram.io/). Atualize o arquivo sempre
que uma migration alterar o esquema. O diagrama representa o esquema planejado
pelas migrations; o banco somente terá essas alterações após sua execução.
