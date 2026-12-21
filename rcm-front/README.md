# Frontend

O frontend usa React, TypeScript e Vite. As telas ficam em `src/screens` e os
componentes reutilizáveis em `src/components`. A aplicação apresenta o
indicador BETA e uma janela de créditos com o desenvolvedor e os recursos de
interface e personagens utilizados.

## Créditos

Desenvolvedor: Vinicius Silva dos Santos.

Recursos de interface:

- [Raven Fantasy Icons](https://clockworkraven.itch.io/raven-fantasy-icons)
- [Icon Godot Node](https://pixel-boy.itch.io/icon-godot-node)
- [Basic Pixel Health Bar and Scroll Bar](https://bdragon1727.itch.io/basic-pixel-health-bar-and-scroll-bar)
- [MGS1 Fonts](https://gleeson.itch.io/mgs1-fonts)

Personagens: [72 Cute Pixel Character](https://bdragon1727.itch.io/72-cute-pixel-character).

## Autenticação e chamadas à API

O cadastro e o login usam o SDK do Firebase em `src/screens/AuthScreen.tsx`.
Para login com e-mail e senha, a pessoa precisa confirmar o endereço antes de
acessar o perfil. A tela oferece reenvio do e-mail de confirmação. Após a
confirmação, o ID token é renovado antes da consulta ao perfil.

As chamadas HTTP ficam em `src/services`. Os services usam o cliente
compartilhado `services/api.ts`, que envia o token Firebase em `Authorization`
quando necessário e preserva a resposta HTTP para cada tela tratar erros.
Fichas e combates obtêm o token pelo usuário autenticado; o SDK reutiliza ou
renova esse token conforme sua validade.

```text
Tela → service da funcionalidade → services/api.ts → /api → backend
```

Em desenvolvimento, o proxy do Vite encaminha `/api` à API. Em produção, o
Caddy faz esse encaminhamento e serve os arquivos gerados pelo build. Em ambos
os casos, o prefixo `/api` é removido antes da requisição chegar ao Express.

## Configuração e testes

Copie `.env.example` para `.env` no desenvolvimento e preencha a configuração
Web do Firebase. Os valores `VITE_` são públicos e incorporados ao frontend;
nunca coloque senhas ou chaves de conta de serviço nessas variáveis.

No diretório `rcm-front`, execute `npm test`, `npm run lint` e `npm run build`
conforme a alteração. Para produção, os valores `VITE_` são incorporados quando
a imagem é gerada; alterações exigem uma nova imagem. O Caddy serve `index.html`
para acessos diretos às rotas da aplicação. Consulte o
[guia de produção](../infra/README.md).
