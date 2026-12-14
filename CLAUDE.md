# ListaHub

App de listas para Android e iOS (Expo), com comparação de preços em 3 supermercados. Situação, decisões e próximos passos:

@PLANEJAMENTO.md

Antes de mexer em telas, regras, banco ou textos, use a skill `listas-app` (`.claude/skills/listas-app`).

## Como trabalhar com o dono do projeto

- Responda em português do Brasil, com linguagem simples e sem jargão.
- Ele testa no próprio iPhone, pelo Expo Go. Não use emulador: o computador em que o projeto começou não suporta.
- Visual: ele rejeitou verde, cores chamativas demais e o monocromático. O equilíbrio atual foi aprovado.
- Publicar, criar recurso pago ou alterar banco remoto só com pedido dele.

## Comandos

- `npm install` e `npm start`: abrir o app. No iPhone, o computador (`npx expo login`) e o Expo Go precisam estar na mesma conta Expo. O login é feito por ele.
- `npm run typecheck`, `npm run lint` e `npm test`: rodar antes de cada commit.

## Cuidados

- O projeto usa Expo SDK 58. Confira a documentação dessa versão; as importações de navegação mudaram (veja `references/frontend.md` na skill).
- O Expo Go das lojas abre uma versão do SDK por vez. Antes de atualizar o SDK, confirme que o Expo Go do iPhone já a aceita.
- Ao concluir algo, marque em `PLANEJAMENTO.md`. Se uma decisão mudar, atualize também a skill.

## Falta conferir em um aparelho

Nenhum resultado de teste em celular foi registrado até 13/12/2026. Quando houver, atualize esta seção.

- O teclado cobre o terceiro preço, a observação ou o botão "Adicionar à lista"?
- Depois de salvar um produto, o teclado volta para o campo de adicionar?
- As cores e os tamanhos estão como no layout aprovado?
