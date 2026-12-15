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
| 6. Preços automáticos | Depois do lançamento |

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

- [ ] Pesquisar as fontes de preço disponíveis na cidade escolhida
- [ ] Piloto em uma cidade
- [ ] Mostrar o preço nos 3 supermercados mais próximos, com distância e data

Ordem de preferência das fontes: APIs oficiais, parcerias com redes, leitura de notas fiscais com consentimento e, por último, scraping, após avaliar os termos de uso e a lei.

**Maior risco:** a cobertura varia por estado. Validar a fonte antes de programar.

## Próximos passos sugeridos

1. Testar em um Android de verdade.
2. Escolher o domínio e o serviço de envio de e-mails e ligar o app à nuvem.

Os detalhes técnicos ficam em [`.claude/skills/listas-app`](.claude/skills/listas-app/SKILL.md).
