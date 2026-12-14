# ListaHub

Aplicativo de listas para Android e iOS: mercado, farmácia, tarefas, casa, viagem ou do seu jeito. Na lista de mercado, você informa o preço de cada produto em 3 supermercados e o app mostra em qual compensa fazer a compra toda.

O app funciona sem conta e sem internet. Entrar com o e-mail é opcional e serve para guardar as listas na conta.

## Abrir no celular

Você precisa do [Node.js](https://nodejs.org) 24 (ou 22.13+) e do aplicativo **Expo Go** no celular. O computador e o celular devem estar na mesma rede Wi-Fi.

```bash
npm install
npm start
```

Leia o QR code com a câmera (iPhone) ou com o Expo Go (Android).

**No iPhone**, entre com a mesma conta Expo nos dois lados: `npx expo login` no computador e o ícone de perfil dentro do Expo Go.

## Conferir o código

```bash
npm run typecheck
npm run lint
npm test
```

## Banco de dados local

Com o [Docker](https://www.docker.com/products/docker-desktop/) ligado:

```bash
npm run db:start   # liga; a primeira vez demora
npm run test:db    # testa as regras de acesso
npm run db:stop    # desliga
```

Com o banco ligado, o app aberto pelo `npm start` já o usa para o login, inclusive no celular, pela mesma rede Wi-Fi. O código de acesso não vai para o e-mail de verdade: leia-o em http://127.0.0.1:54324. As tabelas podem ser vistas em http://127.0.0.1:54323.

Para usar outro servidor, defina `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_KEY` (chave publicável, nunca a secreta) em `.env.local`.

## Onde fica cada coisa

| Pasta | Conteúdo |
|---|---|
| `src/app` | Endereços das telas e navegação |
| `src/screens` | Conteúdo de cada tela |
| `src/components` | Componentes usados em mais de uma tela |
| `src/hooks` | Estado do app |
| `src/utils` | Regras de listas, itens e preços, cores e medidas |
| `supabase` | Tabelas, regras de acesso e testes do banco |
| `.claude/skills/listas-app` | Guia de produto, design, frontend e backend |

## Planejamento

O que está pronto e o que falta: [PLANEJAMENTO.md](PLANEJAMENTO.md).
