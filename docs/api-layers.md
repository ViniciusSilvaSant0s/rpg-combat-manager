# Padrão de desenvolvimento da API

Este guia descreve a organização das entidades da API. O fluxo de perfil é o
exemplo de referência. O fluxo de uma requisição é:

```mermaid
flowchart LR
  requisicao[Requisição HTTP] --> rota[Route]
  rota --> autenticacao[Middleware de autenticação]
  autenticacao --> controller[Controller]
  controller --> service[Service]
  service --> repository[Repository]
  repository --> postgres[(PostgreSQL)]
  controller -. usa tipos .-> model[Model]
  service -. usa tipos .-> model
  repository -. usa tipos .-> model
```

O middleware pode ser associado às rotas que exigem autenticação. Ele valida o
token e fornece a identidade verificada ao controller; uma rota pública não
precisa dele. No fluxo de perfil, essa identidade vem de `res.locals.identity`,
nunca de um UID enviado no corpo da requisição.

## Models

Em `server/src/models`, declare entidades e contratos de entrada, saída e
persistência usados pelas outras camadas. Mantenha nomes em inglês e represente
campos opcionais ou nulos conforme o domínio. O model não recebe objetos Express,
não executa consultas e não converte erros em respostas HTTP. Consulte
[`profile.ts`](../server/src/models/profile.ts).

## Rotas da API

O frontend acessa as rotas pelo prefixo `/api`, removido pelo proxy do Vite no
desenvolvimento e pelo Caddy em produção antes de encaminhar ao Express.
Quando `CORS_ORIGIN` está configurado, o middleware CORS autoriza essa origem
no navegador; em produção ela é `https://` seguido de `DOMAIN`. CORS não
substitui autenticação nem autorização da API.

| Caminho no Express | Métodos | Acesso |
| --- | --- | --- |
| `/health` | GET | Público |
| `/profile` | GET, POST, PATCH | Token Firebase |
| `/combatants` | GET, POST | Token Firebase |
| `/combatants/:id` | PUT, DELETE | Token Firebase |
| `/combatants/:id/combats/count` | GET | Token Firebase |
| `/combats` | GET, POST | Token Firebase |
| `/combats/:id` | GET, PUT, DELETE | Token Firebase |
| `/pages/combatants`, `/pages/combats` | GET | Token Firebase; filtros e paginação |
| `/pages/combat/:id/sources` | GET | Token Firebase; fichas dos participantes do próprio combate |
| `/feedback` | POST | Token Firebase e perfil cadastrado |
| `/feedback`, `/feedback/:id` | GET | Token Firebase e flag administrativa no banco |

O cadastro da conta e o login acontecem no frontend com o Firebase.
`POST /profile` cria o perfil do jogo para a identidade autenticada. O campo
`id` do perfil é o UID do Firebase, retornado como string. A API obtém o UID
do token validado.

Os parâmetros `:id` de fichas e combates e os campos `id`, `combatantId` e
`currentParticipantId` associados a esses recursos usam strings UUID.
`currentParticipantId` também aceita `null`. Ao adicionar uma participação,
o cliente gera seu UUID e o envia no `PUT /combats/:id`. O UUID deve identificar
uma única participação. O campo `version` continua sendo um inteiro usado para
detectar atualizações concorrentes.

Em `server/src/routes`, crie um `Router`, associe os middlewares necessários e
importe os handlers do controller e associe cada método e caminho ao handler
correspondente. Registre os grupos em
[`routes/index.ts`](../server/src/routes/index.ts). A rota encaminha a requisição
ao handler e passa o repositório recebido na configuração do grupo. Veja
[`routes/profile.ts`](../server/src/routes/profile.ts).

## Controllers

Em `server/src/controllers`, encaminhe o corpo e os parâmetros da requisição
ao service junto com a identidade obtida do middleware. Converta resultados e
erros em status e mensagens HTTP sem expor detalhes internos.

## Services

Em `server/src/services`, valide os dados de entrada antes de consultar ou
alterar os dados pelo repository. Exporte cada operação como uma função que
recebe o contrato do repository, como em
[`services/profile.ts`](../server/src/services/profile.ts). O service trabalha
com os dados da operação e retorna resultados que o controller traduz para HTTP.
O service de Firebase é uma integração separada utilizada pelo middleware.

## Repositories

O model define o contrato e o repository fornece o objeto que o implementa.
Por exemplo, a interface `Combatants` declara `list`, e
[`repositories/combatants.ts`](../server/src/repositories/combatants.ts) exporta
o objeto `combatants` com a função que consulta o PostgreSQL via Prisma. Quando o service chama
`combatants.list(identity)`, executa a implementação do objeto que recebeu.

Em `server/src/repositories`, concentre as consultas, parâmetros, mapeamento de
resultados e persistência. Use parâmetros vinculados em SQL e feche conexões.
Informe falhas ou conflitos à camada superior sem emitir respostas HTTP. O
repository de perfil também sincroniza e-mail e nome ao buscar o perfil; esse é
um comportamento existente que deve ser considerado ao alterá-lo. Veja
[`profiles.ts`](../server/src/repositories/profiles.ts).

## Composição, erros e testes

Passe os repositories de [`app.ts`](../server/src/app.ts) para os routers.
Cada rota passa seu repository ao handler, que o encaminha à função do service.
Isso permite substituir os repositories em testes de `createApp`.
O middleware de autenticação deve ser associado antes dos handlers protegidos.

O controller transforma erros conhecidos em respostas adequadas e usa mensagens
genéricas para falhas inesperadas. Ao implementar uma entidade, teste os fluxos
HTTP relevantes: autenticação quando aplicável, entrada inválida, sucesso,
recurso ausente, conflito e falha de persistência. Use substitutos para
integrações externas em testes automatizados e informe separadamente quando a
integração real não tiver sido verificada.
