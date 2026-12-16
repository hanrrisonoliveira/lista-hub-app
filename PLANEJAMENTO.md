# Planejamento do ListaHub

Atualizado em 16/12/2026. Marque os itens conforme forem concluídos.

## Objetivo

Um aplicativo de listas muito fácil de usar, para mercado, farmácia, tarefas, casa, viagem ou qualquer outra coisa. O diferencial é comparar o preço da compra em 3 supermercados e mostrar em qual compensa comprar tudo, com os preços aprendidos das notas fiscais da própria pessoa.

## Situação

| Fase | Situação |
|---|---|
| 1. Base do projeto | Pronta |
| 2. Listas no celular | Quase pronta: falta testar em um Android de verdade e decidir os extras |
| 3. Conta e nuvem | Iniciada: login por e-mail e sincronização prontos no app e testados com o servidor do computador; banco na nuvem criado; faltam o envio de e-mails, ligar o app à nuvem e os logins do Google e da Apple |
| 4. Publicação nas lojas | Não iniciada |
| Versão web | Adiada: o início é só para celular |
| 5. Compartilhar listas | Depois do lançamento |
| 6. Preços pelas notas fiscais | Em planejamento: leitura de 2 notas reais testada no computador (16/12/2026). O robô nos sites dos mercados foi abandonado |

## Decisões tomadas

- O app funciona sem conta e sem internet. O login servirá para salvar e sincronizar.
- O lançamento nas lojas será já com o login (decidido em 14/12/2026).
- Os preços são digitados pela pessoa, em 3 supermercados por lista, com nomes editáveis.
- O total inclui os itens já marcados, para o resultado não mudar no meio da compra.
- Só entra na soma o produto com preço em todos os mercados da comparação (os 3, ou 1 ou 2 quando a pessoa tira um). O app avisa quantos ficaram de fora.
- A lista de mercado é separada por corredor.
- Lista com todos os itens marcados vai sozinha para "Finalizadas", no fim do Início. Desmarcar ou adicionar um item a traz de volta. Arquivar continua manual, no Perfil.
- Na lista, dois botões fixos no topo separam "Faltam" e "No carrinho" ("Concluídos" fora do Mercado). Aparecem após o primeiro item marcado, com o último marcado no topo.
- A ordem das tarefas muda só entre as do mesmo dia, ou entre as sem data. A data continua mandando.
- Lista excluída fica 30 dias em "Excluídas recentemente", no Perfil, e depois é apagada de vez. Item excluído só tem o "Desfazer".
- As sugestões vêm só de listas do mesmo tipo, para um remédio não aparecer no mercado. Não trazem preços antigos.
- Só a lista de mercado tem medida (kg, litro, dúzia, pacote). Farmácia, Casa, Viagem e Outra têm só a quantidade.
- O banco é o PostgreSQL do Supabase, com um só backend para celular e web. O acesso é controlado por lista, sem multi-tenant.
- Arquivar e ordenar listas vale só para a própria pessoa, mesmo em lista compartilhada.
- Os corredores escolhidos pela pessoa acompanham a conta.
- Toda versão nova precisa permitir voltar à anterior: o banco só recebe acréscimos e muda antes do app.
- As boas-vindas aparecem só na primeira abertura, para quem não tem listas nem conta. O tutorial e a ajuda continuam disponíveis no Perfil.
- Sair da conta tira as listas dela do aparelho. Se algo ainda não foi salvo, o app avisa e oferece salvar antes.
- Os testes do banco rodam no computador, com Docker.
- Os preços automáticos vêm das notas fiscais da própria pessoa, lidas pelo QR code do cupom. O robô nos sites dos mercados foi abandonado: não houve acesso aos dados e o custo de coletar cada site é inviável (decidido em 16/12/2026). O preço digitado sempre vale mais.
- A nota é lida pelo próprio celular, nunca por um servidor nosso. O CPF e o nome que aparecem na nota nunca são guardados nem enviados (decidido em 16/12/2026).
- As lojas que aparecem nas notas formam "Minhas lojas". Cada lista de Mercado compara até 3 delas, e a pessoa pode trocar ou tirar uma. O produto é reconhecido pelo código de barras e, sem ele, pelo código interno da loja (decidido em 16/12/2026).
- As notas lidas, "Minhas lojas" e os vínculos de produtos só são guardados com login. Sem conta, o app não guarda nada da nota (decidido em 16/12/2026).
- O tipo da loja sai da mistura dos produtos da nota, pelo código fiscal de cada um, e fica guardado pelo CNPJ. Produtos que não são comida, comprados no mercado, entram na comparação. Na dúvida, o app pergunta uma vez (decidido em 16/12/2026).
- O visual é colorido com equilíbrio, uma cor por tipo de lista, com menu inferior.
- Os testes no celular são feitos pelo Expo Go. O emulador Android é um apoio, no computador que o tiver.

## Fase 1: base do projeto

- [x] Projeto para Android e iOS
- [x] Cores, textos e componentes visuais
- [x] Testes automáticos e checagem no GitHub
- [x] Repositório `lista-hub-app`
- [x] Código organizado em `app`, `screens`, `components`, `hooks` e `utils`

## Fase 2: listas no celular

- [x] Criar, renomear, duplicar, arquivar e excluir listas
- [x] Adicionar itens com quantidade e medida ("2 kg de batata")
- [x] Preço em 3 supermercados, soma e indicação de onde compensa
- [x] Separação por corredor
- [x] Datas nas tarefas
- [x] Busca, aba Preços e Perfil
- [x] Desfazer ao excluir, arquivar e desmarcar tudo
- [x] Testar no iPhone e ajustar
- [x] Testar no emulador Android e corrigir o formulário com o teclado aberto
- [x] Preço no formato brasileiro, com centavos automáticos ("12597" vira "125,97")
- [x] Nomes dos mercados inteiros nos totais com letra grande
- [x] Nomes dos mercados inteiros nos preços de cada item, na aba Preços e no destaque do Início com letra grande, conferidos no tablet, no emulador Android e no iPhone em 15/12/2026
- [x] Tirar a medida das listas que não são de mercado
- [x] Separar as listas finalizadas no Início
- [x] Segurar uma lista no Início para abrir as opções
- [x] Restaurar listas excluídas há até 30 dias, no Perfil
- [x] Animação suave ao trocar de aba
- [x] Fundo escuro dos painéis aparece suavemente, sem subir junto
- [x] Corrigir o teclado sobre os formulários e o botão atrás da barra do sistema, vistos no tablet Android
- [ ] Testar o app inteiro em um Android de verdade
- [x] Sugerir itens já usados
- [x] Colar vários itens de uma vez
- [x] Botões "Faltam" e "No carrinho" no topo da lista
- [x] Mudar a ordem das tarefas manualmente
- [ ] Tema escuro

## Fase 3: conta e nuvem

- [x] Tabelas e regras de segurança, testadas no Supabase local com Docker
- [x] Criar o projeto no Supabase (`lista-hub-app`, São Paulo) e aplicar as tabelas na nuvem, conferidas com contas de teste em 14/12/2026
- [ ] Ligar o app à nuvem
- [x] Tabela para os corredores escolhidos pela pessoa acompanharem a conta
- [x] Login por código no e-mail: servidor pronto e testado no computador
- [x] Limpeza automática no servidor, 90 dias após a exclusão
- [x] Protótipo da entrada (boas-vindas, tutorial, login e ajuda), aprovado em 14/12/2026 e guardado para depois: https://claude.ai/artifact/7jDrH2EtLr8JXUp7yB5Rrz (privado)
- [x] Colocar no app as boas-vindas, o tutorial e a ajuda, conferidos no tablet e no emulador Android
- [x] Conferir as boas-vindas, o tutorial e a ajuda no iPhone
- [x] Tela de login no app, com código por e-mail
- [x] Conta no Perfil: situação da sincronização, sair e excluir conta
- [x] Testar o login no iPhone, pelo Expo Go
- [ ] Login com Google e Apple
- [ ] Serviço de envio de e-mails para a nuvem. Sem ele, o plano gratuito não aceita o nosso modelo, e o e-mail padrão não traz o código
- [x] Motor da sincronização, testado com dois celulares simulados e quedas de internet
- [x] Levar para a conta as listas criadas antes do login (no motor)
- [x] Ligar a sincronização ao app, junto com a tela de login
- [x] Testes garantindo que uma pessoa não acessa as listas de outra

**Depende do dono:** domínio e serviço de envio de e-mails, credenciais de login do Google e conta Apple Developer para o login da Apple.

## Fase 4: publicação nas lojas

- [ ] Política de privacidade
- [x] Exclusão de conta: servidor pronto e testado no computador
- [x] Exclusão de conta no app
- [ ] Exclusão de conta por uma página web
- [ ] Exportação dos dados (LGPD)
- [ ] Aviso automático de erros, sem expor o conteúdo das listas
- [x] Plano para voltar de versão e restaurar o banco ([CONTINGENCIA.md](CONTINGENCIA.md))
- [x] Ensaiar uma volta de versão: atualização publicada e desfeita no app de teste do Android, pelo EAS Update (15/12/2026)
- [x] Chave no servidor para pausar a sincronização e versão anterior testada no banco novo (15/12/2026)
- [x] Projeto Supabase de teste (`lista-hub-app-test`) com as tabelas e a exclusão de conta, ligado ao app de teste, e backup restaurado nele (15/12/2026)
- [ ] Terminar a preparação do plano: decisão sobre o backup (Pro ou manual), aviso de erros e a chave de pausa no projeto principal
- [ ] Gerar os aplicativos e enviar para a App Store e o Google Play

**Depende do dono:** contas Apple Developer (anual) e Google Play (taxa única) e um domínio. O Google pode exigir um teste fechado antes do lançamento; confirmar a regra vigente.

## Versão web

- [ ] Adaptar para o navegador, com menu lateral em telas largas
- [ ] Testar em diferentes tamanhos de tela
- [ ] Hospedar

Ainda sem data. Pode entrar antes ou depois do lançamento nas lojas.

## Depois do lançamento

### Fase 5: compartilhar listas

- [ ] Convite por link
- [ ] Alterações aparecendo na hora para todos

### Fase 6: preços pelas notas fiscais

**Mudança de rumo (16/12/2026):** o plano de um robô coletando os preços nos sites dos mercados foi abandonado. Não houve acesso aos dados dos mercados, o site do Boa bloqueou o robô e manter um robô para cada site custaria caro demais. O código do catálogo, do robô (`collect-prices`) e da demonstração foi removido do repositório no mesmo dia, por inviabilidade técnica.

**Nova estratégia:** depois da compra, a pessoa escaneia o QR code do cupom fiscal (NFC-e). O app lê na página da Secretaria da Fazenda os produtos e os preços que ela pagou, naquela loja e naquele dia, e passa a lembrar esses preços. A comparação entre mercados continua, alimentada pelas notas.

- Funciona desde a primeira nota, para uma pessoa só. A tabela de preços coletiva, com as notas de todos, fica para quando houver usuários suficientes.
- A leitura é feita pelo celular: não custa nada, o site da Fazenda não recebe muitos pedidos de um mesmo lugar e o CPF não sai do aparelho.
- A loja é reconhecida pelo CNPJ e pelo endereço da nota, sem pedir localização nem CEP.
- O preço digitado continua valendo mais. O da nota aparece como "pago em 25/11", com a data.
- Escanear é opcional: quem só digita preços continua usando o app como hoje.

**Teste de 16/12/2026,** com 2 notas reais do dono (Assaí e Covabra, em Jundiaí): a página abriu sem "não sou robô" e trouxe loja, CNPJ, endereço, data, e, de cada item, nome, código interno, quantidade, unidade (UN, KG, PC), preço unitário e total. O mesmo biscoito saiu R$ 5,31 no Assaí e R$ 5,49 no Covabra. Pontos de atenção:

- **Código de barras:** a versão resumida não traz, mas a versão "Visualizar em abas" traz o código de barras (EAN) dos produtos embalados. Frutas, carnes e pães vendidos por peso vêm "SEM GTIN" e precisam ser vinculados pelo nome, que muda entre mercados ("Biscoito Agua e Sal Renata 360g" e "BISCOITO RENATA 360 GR"), com a confirmação da pessoa.
- **Descontos:** a versão resumida mostra o desconto só no total (R$ 17,64 no Covabra). A versão em abas mostra o desconto de cada item, e a soma confere com o total. O preço pago é o total do item menos o desconto dele (conferido pelo dono e no teste de 16/12/2026).
- **Dados pessoais:** a página mostra o CPF completo e o nome do consumidor.
- **Conexão:** o site recusou a conexão moderna (HTTP/2) e só respondeu à mais antiga (HTTP/1.1). Sem os cabeçalhos comuns de navegador, o firewall respondeu "Request Rejected". A versão em abas exige um segundo pedido (o clique no botão) e tem cerca de 220 KB. Falta confirmar que o celular consegue abrir as duas páginas.
- **Outros estados:** cada estado tem sua página. O teste vale só para São Paulo.

Fica da fase anterior só a etapa 1: produto no item e loja em cada coluna. O catálogo, o robô e a demonstração foram removidos em 16/12/2026.

- [x] Pesquisar as fontes de preço em Jundiaí e testar 30 produtos no Boa e no Covabra (14/12/2026)
- [x] Etapa 1: produto no item, loja em cada coluna e regra que junta o preço digitado a outro preço, com testes e sem tela nova (15/12/2026). A regra do preço de site saiu com o robô; a das notas é `receiptPrices`
- [x] Catálogo e robô do Boa escritos e testados no computador (15/12/2026). Abandonados e removidos do código em 16/12/2026; as tabelas dele nunca foram para a nuvem
- [x] Testar a leitura de notas fiscais de São Paulo pelo QR code, com 2 notas reais (16/12/2026)
- [ ] Aplicar na nuvem as mudanças do banco da etapa 1 (`20261215140000_add_product_links.sql`) e da coluna em uso (`20261216120000_add_store_in_use.sql`) antes de publicar qualquer tela que preencha produto ou loja ou tire uma coluna da comparação
- [x] Etapa A: ler a chave (QR code, link ou 44 números) e a página da nota, nas versões em abas e resumida: loja, data e, de cada item, nome, código de barras, quantidade, medida, preço, desconto e preço pago, sem ler CPF nem nome (`src/utils/receipts/receipt.ts`, com testes de notas inventadas). Conferida também com as 2 notas do dono, sem guardá-las (16/12/2026)
- [x] Etapa B: confirmar no iPhone e no Android que o celular abre a página da Fazenda
  - [x] Emulador Android 17 (16/12/2026): a busca direta foi recusada pelo firewall da Fazenda, que barra pedidos que não vêm de navegador (o Android se identifica como "okhttp"). O app passou a abrir a página num navegador invisível dentro dele (WebView) e leu a nota do dono. Para celular, a Fazenda manda só a versão resumida, sem o botão "Visualizar em Abas"; com a versão para computador (decidida pelo dono), o app leu a versão em abas, com o desconto e o código de barras de cada item, e o total bateu com a nota
  - [x] iPhone, pelo Expo Go (conferido pelo dono em 16/12/2026)
  - [x] Desconto por item no celular: o navegador do app pede a versão para computador (16/12/2026)
- [ ] Etapa C: botão "Escanear nota", com a câmera lendo o QR code, e opção de digitar a chave de 44 números. Link colado não é aceito: só o QR code ou a chave digitada (decidido pelo dono em 16/12/2026)
  - [x] Tela de teste (`src/screens/receipt`), aberta pelo Perfil só no Expo Go: câmera com pedido de permissão, link ou chave, e a nota lida com loja, data, produtos, preço pago e total. Conferida no emulador Android 17, menos a leitura do QR code, que o emulador não tem como mostrar (16/12/2026)
  - [x] Ler um QR code de verdade no iPhone (conferido pelo dono em 16/12/2026)
  - [x] Levar o botão para a lista de Mercado, só com login, abrindo direto a câmera, com a opção de digitar a chave, só números e até 44 (16/12/2026). Conferido no emulador Android 17 até a câmera e a tela de digitar a chave
- [ ] Etapa D: guardar no aparelho os preços de cada loja e sugerir o preço pago ao adicionar ou editar um item, vinculando pelo código de barras, pelo código interno da loja e, sem eles, pelo nome com a confirmação da pessoa. Junto, "Minhas lojas" e a escolha das até 3 lojas de cada lista
  - [x] Parte sem tela (16/12/2026), com testes: a leitura traz o código fiscal (NCM) de cada produto; o tipo da loja sai da mistura das notas dela (`src/utils/receipts/store-kind.ts`); as notas inteiras, "Minhas lojas" e os vínculos de produtos ficam guardados no aparelho só com login, numa gravação separada das listas, que muda de conta junto com elas (`src/hooks/use-receipt-store.ts`); o preço pago mais recente de cada loja é achado pelo código de barras ou pelo código interno, e o nome só sugere produtos para a pessoa confirmar (`src/utils/receipts/receipt-data.ts`)
  - [x] Protótipo das telas (escanear, salvar ou não, loja nova, confirmar e vincular produtos, Minhas lojas), aprovado pelo dono em 16/12/2026: https://claude.ai/artifact/2VkePVBdMiRAQSG6Eyz4qy (privado)
  - [x] Conferir com uma nota real que a versão em abas traz o NCM com o rótulo "Código NCM": conferido pelo dono no iPhone com a nota de uma loja de utilidades, que o app corretamente não classificou como nenhum tipo da lista (16/12/2026). O NCM não aparece na tela: o app o usa só por trás, para saber o tipo da loja (decidido pelo dono em 16/12/2026)
  - [x] Comparar 1, 2 ou 3 lojas na soma e guardar na lista quais colunas estão em uso: campo "em uso" no celular, na sincronização e no banco (`20261216120000_add_store_in_use.sql`), e as telas escondem a coluna fora. Ainda sem botão para tirar uma coluna, que vem com a escolha da loja (16/12/2026)
  - [x] Telas para guardar a nota (16/12/2026): "Nota lida" com "Salvar" e "Não salvar" (voltar também descarta); loja nova com o nome que a pessoa usa e a escolha da coluna, com a coluna ainda sem loja sugerida; loja que já está numa coluna salva direto; a mesma nota lida de novo só mostra "Nota já salva", sem buscar na Fazenda nem mostrar os produtos; nota que não parece de mercado avisa e sugere "Não colocar nesta lista"; aviso "Nota salva. 1 preço do Assaí entrou na lista." com "Desfazer", que tira a nota, a loja nova e volta as colunas, e confirma com "Nota descartada.". Sem login, convida a entrar. Testes em `src/screens/receipt.test.tsx`
  - [x] Conferir no iPhone, com uma nota real, a leitura pela lista, a loja nova, a coluna e o "Desfazer" (conferido pelo dono em 16/12/2026)
  - [x] "É o mesmo produto?", o último passo antes de guardar a nota (16/12/2026): itens da lista que parecem estar na nota, mesmo com preço digitado na coluna daquela loja, com a mesma medida, com "Sim", "Não" e "Mudar", "Concluir" e "Pular por agora". Cada item é perguntado uma vez por loja; pular pergunta de novo na próxima nota. No "Sim", o preço digitado sai e passa a valer o pago na nota; o "Desfazer" do aviso devolve o preço digitado e tira os vínculos (decidido pelo dono em 16/12/2026)
  - [x] No formulário do item (16/12/2026): o preço da nota aparece como sugestão no campo ("11,59, da nota"), com "pago em 25/11", o nome na nota e "Trocar"; coluna sem preço mostra "Vincular a um produto da nota", com os produtos das notas daquela loja, os mais parecidos primeiro, e uma busca. Dá para tirar o vínculo ("Não é nenhum destes"); a escolha vale ao salvar o item. O produto escolhido na loja vale mais que o código de barras
  - [x] Formato no aparelho: só acréscimos. As notas ganharam `asked` (itens já perguntados por loja) e cada vínculo ganhou `off` (lojas em que a pessoa tirou o vínculo). Uma versão anterior ignora os dois
  - [x] Conferido no emulador Android 17 com 2 notas reais do dono (Covabra e Assaí), em 16/12/2026: "Voltar" em cada passo, loja nova com nome e coluna, "É o mesmo produto?" com saída pelo "Voltar", vínculo pelo formulário e o preço do Assaí vindo sozinho pelo código de barras do produto vinculado no Covabra. A escolha do produto mostra só os da mesma medida do item
  - [x] Botão de teste no Perfil, só no Expo Go, para apagar as notas, "Minhas lojas" e os vínculos e soltar as colunas das listas, que voltam ao nome padrão (16/12/2026)
  - [x] Coluna sugerida para a loja da nota: primeiro a coluna sem loja que já tem o nome dela ("Covabra" para a "Covabra Supermercados"), depois a de nome padrão. Sem sugestão, nada vem marcado e a pessoa escolhe; antes, vinha marcado "Não colocar nesta lista", e a loja ficava fora da lista sem perguntas nem vínculos (16/12/2026)
  - [ ] Conferir no iPhone, com notas reais, a pergunta depois de salvar e o vínculo pelo formulário do item
  - [ ] Telas: escolher as lojas de cada lista
  - [x] Usar os preços das notas na soma e na comparação: entram na lista, nos totais, no Início e na aba Preços, e a linha do item mostra "pago em 25/11". Só aparecem quando a coluna estiver ligada a uma loja, o que as telas da etapa D vão permitir (16/12/2026)
- [ ] Etapa E: gastos do mês e orçamento da compra, com o total das notas
- [ ] Etapa F: notas e preços acompanhando a conta, na nuvem
- [ ] Etapa G (depois, com usuários): tabela de preços coletiva, com envio só de loja, produto, preço e data, e com permissão da pessoa
- [ ] Notas de outros estados

**Decidido em 16/12/2026:**

- **Desconto:** vale o preço pago, isto é, o total do item menos o desconto dele.
- **Entra sozinho na conta:** o preço da nota é usado direto no item e na comparação entre os mercados, sem a pessoa precisar confirmar. Ela pode digitar outro por cima, e o digitado sempre vale mais.
- **Versão para computador:** o navegador embutido do app abre a página da Fazenda na versão para computador, como a opção "Site para computador" do Safari e do Chrome, porque só ela traz o desconto de cada item. Um pedido por nota, sempre do celular da pessoa. Se falhar, o app fica com a versão resumida.
- **Validade:** o preço de uma nota não vence. Vale sempre o da nota mais recente daquela loja, mostrado com a data ("pago em 25/11"), porque a pessoa volta ao mercado pelo menos uma vez por mês.
- **Tipo de loja e categoria dos produtos:**
  - Escanear a partir da lista de Mercado já diz que a nota é de mercado.
  - Para conferir, o app olha a mistura da nota inteira pelo código fiscal de cada produto (NCM, que vem na versão em abas e é lido pelo app). Mercado tem de tudo, mas com boa parte de comida; padaria tem poucos itens, quase todos pão, frios e café; farmácia tem remédios e higiene; material de construção quase não tem comida.
  - Produtos que não são comida (xampu, detergente, utensílios) comprados no mercado entram na comparação normalmente.
  - Se a nota não parecer de mercado, o app avisa: "Essa nota não parece ser de mercado. Usar os preços mesmo assim?". Se a mistura não deixar claro (loja de departamento, atacarejo), pergunta uma vez o tipo da loja.
  - O tipo fica guardado pelo CNPJ, para não perguntar de novo na mesma loja, e a pessoa pode corrigir.
  - O mesmo código pode sugerir o corredor do item (Higiene, Limpeza...) e separar os gastos por categoria na etapa E.
  - Consultar a atividade da loja na Receita pelo CNPJ fica como alternativa, porque depende de um serviço de fora e a atividade registrada às vezes engana.
- **Lojas da comparação ("Minhas lojas"):**
  - Toda loja que aparece numa nota entra sozinha em "Minhas lojas", reconhecida pelo CNPJ. A pessoa também pode adicionar uma à mão.
  - Cada lista de Mercado continua comparando até 3 lojas, escolhidas entre "Minhas lojas". A tela da comparação continua a mesma.
  - A pessoa pode trocar uma loja por outra ou tirá-la da comparação e comparar só 1 ou 2. A loja tirada continua em "Minhas lojas", com as notas e o histórico.
  - Com menos de 3 lojas, entra na soma o produto com preço em todas as lojas escolhidas.
  - Cada coluna guarda se está em uso na comparação, num campo novo que começa ligado. É só um acréscimo no banco e no celular; uma versão antiga do app continua mostrando as 3 colunas (decidido pelo dono em 16/12/2026).
  - Ao escanear a nota de uma loja que não está na comparação, o app usa uma coluna ainda com nome padrão ("Mercado 1") ou pergunta: "Colocar o Assaí no lugar de qual mercado?".
  - Lojas sem número fixo na comparação foram descartadas: mudariam a tela, a soma, os dados e a sincronização, e comparar mais de 3 lojas deixa a tela poluída.
- **Tipos de loja:** lista fixa, sem a pessoa criar tipos: Mercado, Hortifruti, Açougue, Padaria, Farmácia, Construção e Outra. Tipo novo só entra numa atualização, junto com a regra que o reconhece. Notas de lojas de comida (Mercado, Hortifruti, Açougue e Padaria) entram na lista de Mercado sem aviso; as demais, e as de tipo desconhecido, pedem confirmação.
- **Vincular o produto depois:** além da confirmação logo depois de salvar a nota, que pode ser pulada, o formulário do item mostra, em cada loja sem preço, "Vincular a um produto da nota", com os produtos das notas daquela loja, os mais parecidos primeiro e uma busca. Ali também dá para trocar ou desfazer um vínculo. Cobre os nomes muito diferentes ("Coca" e "REFRIGERANTE COLA 2L"), que a sugestão pelo nome não acha.
- **Telas (protótipo aprovado):**
  - O botão "Escanear nota fiscal" fica na lista de Mercado, logo abaixo do topo. Sem login, não aparece, nem "Minhas lojas"; as colunas continuam com os nomes digitados.
  - Depois de ler, o app mostra a nota (loja, data, descontos, valor pago e produtos) com "Salvar" e "Não salvar". Não salvar, ou voltar pelo gesto do celular, descarta a nota sem perguntar: basta escanear de novo.
  - **A nota só é guardada no último passo** ("Continuar" da loja nova, quando não há perguntas, ou "Concluir"/"Pular por agora" de "É o mesmo produto?"). Antes disso, o "Voltar" do topo e o botão de voltar do Android recuam um passo sem salvar nada, e o que foi preenchido (nome da loja, coluna, respostas) continua lá (decidido pelo dono em 16/12/2026).
  - Loja nova entra em "Minhas lojas". A pessoa dá o nome que usa ("Assaí" em vez de "SENDAS DISTRIBUIDORA S/A") e escolhe a coluna da lista: a ainda sem loja vem sugerida, ou "Não colocar nesta lista".
  - Em seguida, "É o mesmo produto?" mostra só os itens da lista aberta que parecem estar na nota, com "Sim" e "Não", e "Pular por agora". Cada produto é perguntado uma vez por loja.
  - Na lista, o preço da nota aparece com "pago em 25/11". Um aviso diz "Nota salva. 4 preços do Assaí entraram na lista.", com "Desfazer".
  - Tocar no nome de um mercado no topo da lista abre a escolha da loja daquela coluna: as de "Minhas lojas", "Cadastrar loja" e "Tirar da comparação".
  - No Perfil, "Minhas lojas" lista as lojas com o tipo, o número de notas e a última compra. Tocar numa loja permite trocar o nome e o tipo. Loja de tipo desconhecido fica em destaque, com a pergunta "Que tipo de loja é esta?".
  - No item, o preço da nota aparece como sugestão no campo, com "pago em 02/11", o nome do produto na nota e "Trocar". Loja sem preço mostra "Vincular a um produto da nota".
- **Só com login:** a nota lida só é guardada com a conta aberta, junto com "Minhas lojas" e os vínculos de produtos. Sem login, o app convida a pessoa a entrar. Ao sair da conta, as notas saem do aparelho, como as listas; até a etapa F (notas na nuvem), sair da conta as perde de vez, e o aviso de saída precisa dizer isso.
- **Código interno:** além do código de barras, o app guarda o código interno que cada loja dá ao produto na nota. Assim, frutas, carnes e pão vendidos por peso, que vêm sem código de barras, são reconhecidos na próxima nota da mesma loja sem perguntar de novo.

**Maior risco:** a Fazenda mudar a página ou passar a exigir "não sou robô". Por isso, digitar a chave da nota e digitar o preço devem continuar funcionando sempre.

## Organização do código

- [x] Pasta `src/utils` separada por assunto: `lists`, `prices`, `receipts`, `account`, `sync` e `ui` (16/12/2026)

## Próximos passos sugeridos

1. Preços pelas notas: terminar a etapa D com "Minhas lojas" e a escolha da loja de cada coluna (parte 5).
2. Testar em um Android de verdade.
3. Escolher o domínio e o serviço de envio de e-mails e ligar o app à nuvem.

Os detalhes técnicos ficam em [`.claude/skills/listas-app`](.claude/skills/listas-app/SKILL.md).
