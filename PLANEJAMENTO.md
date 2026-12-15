# Planejamento do ListaHub

Atualizado em 15/12/2026. Marque os itens conforme forem concluídos.

## Objetivo

Um aplicativo de listas muito fácil de usar, para mercado, farmácia, tarefas, casa, viagem ou qualquer outra coisa. O diferencial é comparar o preço da compra em 3 supermercados e mostrar em qual compensa comprar tudo.

## Situação

| Fase | Situação |
|---|---|
| 1. Base do projeto | Pronta |
| 2. Listas no celular | Quase pronta: falta testar em um Android de verdade e decidir os extras |
| 3. Conta e nuvem | Iniciada: login por e-mail e sincronização prontos no app e testados com o servidor do computador; banco na nuvem criado; faltam o envio de e-mails, ligar o app à nuvem e os logins do Google e da Apple |
| 4. Publicação nas lojas | Não iniciada |
| Versão web | Adiada: o início é só para celular |
| 5. Compartilhar listas | Depois do lançamento |
| 6. Preços automáticos | Em andamento: mercados autorizaram; etapa 1 pronta; catálogo e robô do Boa escritos e testados no computador, esperando o site do Boa liberar o robô; faltam Covabra, Tauste e as telas |

## Decisões tomadas

- O app funciona sem conta e sem internet. O login servirá para salvar e sincronizar.
- O lançamento nas lojas será já com o login (decidido em 14/12/2026).
- Os preços são digitados pela pessoa, em 3 supermercados por lista, com nomes editáveis.
- O total inclui os itens já marcados, para o resultado não mudar no meio da compra.
- Só entra na soma o produto com os 3 preços. O app avisa quantos ficaram de fora.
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
- Preços automáticos vêm de um catálogo próprio no servidor, atualizado por um robô; escolher o produto é opcional, e o preço digitado sempre vale mais. As lojas são escolhidas pela localização ou pelo CEP (decidido em 15/12/2026).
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

### Fase 6: preços automáticos

Piloto em Jundiaí (SP), com Boa, Covabra e Tauste.

**Estratégia** (decidida em 15/12/2026): um catálogo próprio no servidor, com 300 a 500 produtos comuns e o preço de cada loja, atualizado uma vez por dia por um robô de coleta. O app pesquisa só nesse catálogo, nunca direto nos sites dos mercados.

- Ao digitar no Mercado, aparecem sugestões do catálogo. Escolher o produto é opcional: só "café" continua funcionando como hoje.
- O produto fica ligado ao item pelo código de barras, que a pessoa nunca vê.
- Cada coluna de preço passa a ser uma loja de verdade, escolhida uma vez pela localização do celular ou pelo CEP. A posição não é guardada, só as lojas.
- O preço digitado sempre vale mais. O do site aparece como "preço do site", com a data.
- A busca não depende de login: o catálogo é igual para todos.

**Teste de 14/12/2026:** Boa e Covabra usam a mesma plataforma (VTEX), que informa o preço da loja que atende cada CEP. Dos 30 produtos, 29 estavam disponíveis nos dois mercados; dos 166 produtos iguais consultados, 74% estavam disponíveis nos dois. O site do Tauste pede que robôs não acessem. As notas fiscais não servem: São Paulo não participa do Menor Preço Brasil. O Covabra avisa que os preços do site podem diferir dos da loja.

- [x] Pesquisar as fontes de preço em Jundiaí e testar 30 produtos no Boa e no Covabra (14/12/2026)
- [ ] Conferir na loja 10 preços do teste (planilha com o dono)
- [x] Autorização dos 3 mercados para a coleta (informada pelo dono em 15/12/2026)
- [x] Etapa 1: produto (código de barras) no item, loja em cada coluna e regra que junta o preço digitado ao do site, com testes e sem tela nova (15/12/2026)
- [x] Demonstração com os 121 produtos coletados em 14/12 (`npm run start:demo`): sugestões ao digitar, preço do site em cinza no formulário e "site" ao lado do mercado. Conferida no tablet e no emulador Android em 15/12/2026; no emulador, o resumo do topo da lista ignorava o preço do site e foi corrigido (falta ver a correção na tela). No iPhone ainda não abriu: o firewall do Windows bloqueia a rede; falta liberar a porta ou usar o túnel. Desligada no `npm start` comum
- [ ] Aplicar na nuvem a mudança do banco da etapa 1 (`20261215140000_add_product_links.sql`) antes de publicar qualquer tela que preencha produto ou loja
- [ ] Etapa 2: catálogo e robô de coleta no servidor
  - [x] Tabelas do catálogo (lojas, produtos, preços), só leitura para o app, e robô do Boa (`collect-prices`): os 500 mais vendidos uma vez por semana e o preço de cada loja todo dia, uma tarefa por vez, com pausa entre pedidos (15/12/2026). Lojas: Osmundo Pellegrini (Jundiaí) e Várzea Paulista, as duas que entregam pelo site
  - [ ] **Liberação pelo Boa:** a busca de produtos funciona, mas a consulta de preço por loja responde "excesso de pedidos" ao robô, mesmo devagar. Pedir ao Boa que libere o robô (`ListaHubBot/1.0`) ou forneça uma chave de acesso da VTEX, e o ritmo aceito
  - [x] Testes do banco (`catalog.test.ts`: permissões, gravação e agendamento) aprovados no GitHub (15/12/2026)
  - [ ] Confirmar o nome da loja `boa008` (o site só mostra o código; está como "Boa Várzea Paulista")
  - [ ] Ligar na nuvem: migração, função, segredo do robô e Vault (roteiro na skill, `references/backend.md`)
  - [ ] Covabra e Tauste
- [ ] Etapa 3: sugestões ao digitar e escolha das lojas pela localização ou pelo CEP
- [ ] Etapa 4: "qualquer marca", leitura do código de barras pela câmera e o Tauste

**A decidir:** o preço do site entra na soma por até 7 dias (`SITE_PRICE_MAX_DAYS`); confirmar o prazo. Sem o Tauste, a coluna dele continua digitada, e a soma só usa itens com os 3 preços: avaliar mostrar também a comparação entre os dois mercados automáticos.

**Maior risco:** o site bloquear o robô e o preço do site ser diferente do da loja.

## Próximos passos sugeridos

1. Pedir ao Boa a liberação do robô (ou uma chave da VTEX) e então ensaiar a coleta completa.
2. Testar em um Android de verdade.
3. Escolher o domínio e o serviço de envio de e-mails e ligar o app à nuvem.

Os detalhes técnicos ficam em [`.claude/skills/listas-app`](.claude/skills/listas-app/SKILL.md).
