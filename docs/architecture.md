# Arquitetura

Este documento é a referência de arquitetura para quem contribui com o RPG
Combat Manager. Ele separa o estado já implementado da direção definida para a
evolução do projeto.

## Visão geral

O sistema é uma aplicação full-stack formada por um frontend React e uma API
Express. Durante o desenvolvimento, os dois serviços são executados pelo Docker
Compose.

```mermaid
flowchart LR
  browser[Navegador]
  front[Frontend\nReact + Vite\nporta 5173]
  proxy[Proxy de desenvolvimento\n/api]
  api[API\nExpress\nporta 3000]
  health[Health check\nGET /health]

  browser --> front
  front --> proxy
  proxy --> api
  api --> health
```

O navegador acessa o frontend em `http://localhost:5173`. Requisições para
`/api` são encaminhadas pelo proxy do Vite para o serviço `server` na rede do
Docker Compose, removendo o prefixo `/api`. Por isso,
`/api/health` no frontend chega a `GET /health` na API.

O Compose expõe a API diretamente em `127.0.0.1:3000`, mantém os
`node_modules` de cada serviço em volumes separados e só inicia o frontend
depois que o health check da API estiver saudável.

### Produção

O Caddy recebe HTTPS, serve o build do Vite e encaminha `/api/*` à API removendo
o prefixo. Para rotas da aplicação que não sejam arquivos estáticos, ele usa
`index.html`. A API e o PostgreSQL se comunicam pela rede interna do Compose,
sem publicar a porta do banco. O navegador autentica no Firebase; a API valida
o ID token antes de acessar dados protegidos.

```mermaid
flowchart LR
  navegador[Navegador] -->|HTTPS| caddy[Caddy e frontend]
  navegador -->|autenticação| firebase[Firebase Authentication]
  caddy -->|/api| api[API Express]
  api --> db[(PostgreSQL)]
  db --> volume[Volume persistente]
```

As imagens do frontend, backend e migrations são geradas fora da VPS e guardadas
no GHCR. Veja o [guia de produção](../infra/README.md).

## Estado atual

### Frontend

O frontend usa React e Vite. A aplicação oferece combate rápido offline e acesso
autenticado por Firebase, com perfil, fichas e combates persistidos pela API.
Um indicador BETA e uma janela de créditos ficam disponíveis na aplicação.

### API

A API usa Express. Ela disponibiliza `GET /health`, que responde
`{ "status": "ok" }`, e responde `404` com `{ "error": "Not found" }` para
rotas não encontradas. A API valida tokens Firebase e persiste perfis, fichas e
combates no PostgreSQL. Quando `CORS_ORIGIN` está definido, o middleware CORS
autoriza essa origem no navegador; em produção o Compose usa `https://` mais
`DOMAIN`. Sem a variável, a API não adiciona cabeçalhos CORS. O fluxo normal
via Vite ou Caddy usa a mesma origem; CORS não substitui autenticação.

## Arquitetura de evolução

### Frontend: componentes e páginas

O frontend seguirá uma arquitetura orientada a componentes baseada no modelo
atômico. Os componentes devem ser tão pequenos e coesos quanto possível, sem
concentrar lógica de negócio ou regras específicas de uma tela. Devem apresentar
dados e expor eventos por propriedades e callbacks; a lógica associada a esses
eventos deve ser aplicada nas páginas. Assim, os mesmos componentes podem ser
reutilizados em diferentes funcionalidades e contextos.

- **Páginas** compõem a interface de cada tela, administram estado e concentram
  regras e comportamentos específicos daquela tela.
- **Componentes reutilizáveis** são unidades pequenas de apresentação, recebem
  dados e callbacks por propriedades e comunicam interações por eventos.
- Regras particulares de uma página não devem ser acopladas a componentes
  reutilizáveis.

Ao adicionar uma funcionalidade, a página deve ser o ponto de integração entre
estado, comportamentos da tela e componentes visuais.

Para cada nova funcionalidade do frontend ou alteração em uma funcionalidade
existente, deve ser criado ou atualizado ao menos um teste que cubra o
comportamento implementado ou modificado.

### Estilização e identidade visual

O Tailwind CSS deve constituir a abordagem preferencial para a implementação
de estilos no frontend, em razão de sua capacidade de promover consistência e
composição eficiente da interface. Essa preferência não é absoluta: outra
solução de estilização pode ser adotada quando se mostrar tecnicamente mais
adequada ao contexto da funcionalidade.

As interfaces devem priorizar uma identidade visual associada à fantasia, em
consonância com a natureza de um sistema de gerenciamento de combates de RPG
por turnos. Essa diretriz deve orientar escolhas de composição, elementos
visuais e linguagem de interface, sem comprometer legibilidade, acessibilidade
ou usabilidade.

### API: MVC

A API segue as seguintes camadas:

| Camada | Responsabilidade |
| --- | --- |
| `routes` | Registrar os grupos em `routes/index.ts` e associar cada endpoint ao seu handler. |
| `controllers` | Encaminhar a entrada e a identidade aos services e traduzir o resultado para HTTP. |
| `services` | Validar e normalizar a entrada, aplicar regras de negócio e acionar os repositories. |
| `repositories` | Acessar e persistir dados. |
| `models` | Definir entidades e estruturas do domínio. |

O [`app.ts`](../server/src/app.ts) configura o Express, registra o health check
e passa os repositórios e o middleware de autenticação ao roteador principal.
Cada grupo importa seus handlers por nome. Controllers e services exportam
funções independentes, e os testes podem fornecer repositórios substitutos
por meio de `createApp`.

```mermaid
flowchart LR
  rota[Route] --> autenticacao[Middleware Firebase]
  autenticacao --> controller[Controller de perfil]
  controller --> service[Service de perfil]
  service --> repository[Repository de perfil]
  repository --> banco[(PostgreSQL)]
  controller -. contratos .-> model[Model de perfil]
  service -. contratos .-> model
  repository -. contratos .-> model
```

O [guia das camadas da API](api-layers.md) detalha como implementar novas
entidades, as responsabilidades de cada camada e os testes esperados.
Para cada nova funcionalidade da API ou alteração em uma funcionalidade
existente, deve ser criado ou atualizado ao menos um teste que cubra o
comportamento implementado ou modificado.

## Convenções para contribuições

- Identificadores de código, incluindo variáveis, funções, classes, tipos,
  arquivos e símbolos equivalentes, devem ser escritos em inglês.
- A interface de usuário e a documentação do projeto devem ser redigidas em
  português formal.
- Preserve o frontend e a API como aplicações independentes, conectadas pelo
  prefixo `/api` durante o desenvolvimento.
- Coloque lógica de tela nas páginas e mantenha componentes reutilizáveis sem
  dependência de regras de negócio específicas.
- Ao criar funcionalidades da API, respeite as fronteiras entre routes,
  controllers, services, repositories e models.
- Atualize este documento quando uma decisão arquitetural mudar ou quando uma
  nova área passar a exigir documentação própria.

## Operação local

O ambiente é iniciado com Docker Compose e usa hot reload por bind mounts. Os
comandos de inicialização, logs, reinicialização e encerramento estão no
[README](../README.md). Consulte-o para os detalhes operacionais completos.

## Próximos documentos

Este é o documento único de arquitetura enquanto o projeto permanece pequeno.
Quando o frontend ou a API acumularem decisões próprias relevantes, podem ser
adicionados documentos específicos, como `frontend-architecture.md` ou
`backend-architecture.md`, sem duplicar a visão geral mantida aqui.

### Autenticação e persistência

O frontend cadastra e autentica usuários pelo SDK do Firebase, com e-mail e
senha ou Google. A SPA obtém o ID token com `getIdToken()` e o envia como Bearer
às rotas protegidas. O SDK gerencia a renovação. O middleware da API valida o
token com Firebase Admin, exige e-mail verificado para login com senha e
disponibiliza a identidade em `res.locals.identity`.

Os repositórios usam o Prisma Client para consultar o PostgreSQL com o UID
verificado do Firebase, que é a chave primária do usuário. A API oferece GET, POST e PATCH
em `/profile` para consultar, criar e atualizar o perfil do próprio usuário.
O perfil guarda o nickname e a data de nascimento. O health check verifica o
processo HTTP.

Combates autenticados são persistidos por usuário com participações independentes
das fichas. Cada alteração é salva com uma versão para detectar alterações
concorrentes; conflitos devem ser resolvidos carregando o estado mais recente.
O histórico de desfazer permanece somente na memória da sessão. Ao reduzir a
vida máxima da ficha, o excesso de vida atual de cada participação é somado à
vida adicional. A exclusão da ficha remove suas participações vinculadas.

O PostgreSQL roda com volume persistente na rede do Docker Compose. O Prisma
Migrate aplica o schema inicial e as mudanças posteriores. Combates, fichas e
participações usam UUIDs. O nickname tem índice único sem distinção de caixa e
o e-mail tem índice próprio. A configuração Web do Firebase é pública no navegador;
credenciais de banco e arquivos locais são ignorados pelo Git.
