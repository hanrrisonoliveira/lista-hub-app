# ListaHub

Aplicativo de listas para Android e iOS: mercado, farmácia, tarefas, casa, viagem ou do seu jeito. Na lista de mercado, você informa o preço de cada produto em 3 supermercados e o app mostra em qual compensa fazer a compra toda.

Nesta versão os dados ficam só no aparelho, sem conta e sem internet.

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

## Onde fica cada coisa

| Pasta | Conteúdo |
|---|---|
| `src/app` | Endereços das telas e navegação |
| `src/screens` | Conteúdo de cada tela |
| `src/components` | Componentes usados em mais de uma tela |
| `src/hooks` | Estado do app |
| `src/utils` | Regras de listas, itens e preços, cores e medidas |
| `.claude/skills/listas-app` | Guia de produto, design, frontend e backend |

## Planejamento

O que está pronto e o que falta: [PLANEJAMENTO.md](PLANEJAMENTO.md).
