# ListaHub

App de listas para Android e iOS (Expo), com comparação de preços em 3 supermercados. Situação, decisões e próximos passos:

@PLANEJAMENTO.md

Antes de mexer em telas, regras, banco ou textos, use a skill `listas-app` (`.claude/skills/listas-app`).

## Como trabalhar com o dono do projeto

- Responda em português do Brasil, com linguagem simples e sem jargão.
- Ele testa no próprio iPhone, pelo Expo Go. O emulador Android pode ser usado no computador que o tiver (`emulator -list-avds`); o computador em que o projeto começou não suporta.
- Visual: ele rejeitou verde, cores chamativas demais e o monocromático. O equilíbrio atual foi aprovado.
- Publicar, criar recurso pago ou alterar banco remoto só com pedido dele.

## Comandos

- `npm install` e `npm start`: abrir o app. No iPhone, o computador (`npx expo login`) e o Expo Go precisam estar na mesma conta Expo. O login é feito por ele.
- `npm run typecheck`, `npm run lint` e `npm test`: rodar antes de cada commit.
- `npm run db:start`, `npm run db:reset` e `npm run test:db`: ligar, recriar e testar o banco local. Precisam do Docker ligado; rodar ao mudar algo em `supabase/`.

## Cuidados

- O projeto usa Expo SDK 58. Confira a documentação dessa versão; as importações de navegação mudaram (veja `references/frontend.md` na skill).
- O Expo Go das lojas abre uma versão do SDK por vez. Antes de atualizar o SDK, confirme que o Expo Go do iPhone já a aceita.
- Antes de publicar, criar migração ou mudar o formato dos dados salvos no celular, siga `CONTINGENCIA.md`.
- Ao concluir algo, marque em `PLANEJAMENTO.md`. Se uma decisão mudar, atualize também a skill.

## Testes em aparelho

Em 13/12/2026:

- **iPhone (Expo Go):** o dono testou e aprovou, inclusive a digitação do preço ("12597" vira "125,97").
- **Emulador Android 17:** o formulário ficava espremido com o teclado aberto; foi corrigido em `src/components/sheet.tsx`. Agora o teclado não cobre os campos nem o botão, e volta para o campo de adicionar ao salvar.

Em 14/12/2026, no emulador: com letra grande, os totais mostram um mercado por linha, com o nome inteiro.

Também em 14/12/2026, no emulador Android 17: adição rápida, sugestões, colagem com "Desfazer", opções ao segurar, finalizadas, arquivar, excluir e restaurar, troca de abas e o painel de colar com letra 1,5. Tudo passou. O texto selecionado estava ilegível no Android e foi corrigido em `src/utils/ui/selection.ts`.

Se o emulador ligar e ficar "offline", o estado salvo travou: abra com `emulator -avd <nome> -no-snapshot`, que não apaga os dados.

Ainda em 14/12/2026, no tablet Samsung SM-X205 (Android 14): o teclado cobria os formulários e o botão ficava atrás da barra do sistema. Corrigido em `src/components/sheet.tsx` e conferido também no emulador Android 17 e, pelo dono, no iPhone. Nesse tablet só os formulários foram testados.

Em 15/12/2026, com a letra no máximo, no mesmo tablet e no emulador Android 17: os preços de cada item e a tabela da aba Preços mostram um mercado por linha, como os totais. No emulador, a faixa amarela do destaque do Início passou a mostrar o valor abaixo da frase. A letra do tablet fica em 1,1 e a do emulador em 1,0; volte a elas depois de testar. No mesmo dia, o dono conferiu essas três telas no iPhone, com letra grande, e aprovou.

Em 16/12/2026, no emulador Android 17 deste computador (`~/Android/Sdk`, sem o SDK no PATH; `Medium_Phone_API_37.0`): a tela de teste de nota fiscal leu uma nota real pelo navegador embutido, na versão para computador, com o desconto de cada item, e a câmera abriu com o pedido de permissão. O emulador não tem como mostrar um QR code de verdade.

Ainda em 16/12/2026, o dono conferiu a mesma tela no iPhone, pelo Expo Go, lendo o QR code de uma nota real.

Também em 16/12/2026, o dono conferiu no iPhone o botão "Escanear nota fiscal" da lista de Mercado com notas reais: salvar, loja nova, escolha da coluna, "Desfazer", nota já salva, chave digitada e o aviso de nota que não parece de mercado. No emulador Android 17, foram conferidos o botão, a câmera e a tela da chave.

Falta testar o resto do app em um Android de verdade.
