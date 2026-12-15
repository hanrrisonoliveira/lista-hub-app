# Plano de contingência

O que fazer se uma versão nova der problema em produção. Revisado em 15/12/2026.

**Situação:** o app ainda não foi publicado. Já valem as regras de compatibilidade, a proteção dos dados no celular, a chave que pausa a sincronização e o roteiro de restauração, ensaiado no banco local. O resto depende da [preparação](#preparação-antes-do-lançamento).

O Expo Go não recebe atualizações do EAS. Para ensaiar a volta de uma atualização, é preciso um app de teste instalado (canal `preview`).

## A ideia principal

Três partes mudam em produção, e cada uma volta de um jeito:

| Parte | Como volta | Tempo |
|---|---|---|
| Código do app (telas e regras) | Republicar a versão anterior pelo EAS Update | Minutos para publicar; chega a cada celular conforme o app é reaberto |
| App da loja (parte nativa) | Parar a distribuição e enviar a versão anterior com número maior | Horas ou dias, por causa da revisão |
| Banco de dados | Não volta: corrige-se com uma nova migração. Backup só se houver perda de dados | Minutos; restaurar exige pausa |

Voltar o app só é seguro se **a versão anterior continuar funcionando com o banco novo**. É o que as regras abaixo garantem. Elas são necessárias de qualquer forma, porque nem todos atualizam o app na mesma hora.

## Regras para sempre poder voltar

**Banco**

1. Uma migração só acrescenta: tabela nova, ou coluna opcional ou com valor padrão.
2. Remover, renomear ou restringir algo leva duas versões. Primeiro o app deixa de usar; a remoção vem depois que as versões antigas saírem de uso.
3. Banco primeiro, app depois. Nunca os dois juntos.
4. Os testes da versão anterior precisam passar no banco novo (passo 2 da publicação).

**Dados no celular**

5. Formato novo só acrescenta campos, e campo existente não muda de sentido. A versão antiga mantém as listas salvas pela nova (`migrate`, em `src/hooks/use-app-store.ts`, com teste), mas ignora e pode perder o que não conhece, como um novo conjunto de dados.
6. Novo corredor, medida ou tipo de lista leva duas versões: primeiro o app aprende a exibir, depois passa a oferecer. Hoje, um item com corredor desconhecido não apareceria na lista.

**App**

7. Mudança nativa (biblioteca nativa, SDK do Expo, permissão) vai pela loja, com novo `version` no `app.json`. Só telas e regras vão pelo EAS Update.

## Publicar uma versão

1. Testes verdes no GitHub e app conferido no celular.
2. Se o banco mudou, teste a versão em produção no banco novo, com o Docker ligado. Os testes da sincronização usam o código do app, então é preciso a versão anterior inteira, numa pasta à parte:
   ```powershell
   npm run db:reset
   git archive --format=zip -o anterior.zip v1.0.0
   Expand-Archive anterior.zip ..\anterior
   cmd /c mklink /J ..\anterior\node_modules node_modules
   Push-Location ..\anterior; npm run test:db; Pop-Location
   cmd /c rmdir ..\anterior\node_modules
   ```
   Troque `v1.0.0` pela versão em produção. Depois apague a pasta `anterior` e o `anterior.zip`. Tire a ligação com `rmdir` antes: apagar a pasta com ela no lugar apaga também as bibliotecas do projeto.
3. Faça o backup do banco (abaixo).
4. Confira e aplique as migrações:
   ```bash
   npx supabase db push --remote --dry-run
   npx supabase db push --remote
   ```
   Se a exclusão de conta mudou: `npx supabase functions deploy delete-account`. Para voltar, publique de novo a partir da marca anterior.
5. Abra a versão **atual** do app e confirme que ela continua funcionando.
6. Publique para poucas pessoas: `eas update --channel production --environment production --rollout-percentage=10`. Pela loja, use o lançamento em fases (App Store) ou gradual (Google Play).
7. Acompanhe os erros por 24 horas. Sem problemas, aumente com `eas update:edit`.
8. Marque a versão, para sempre haver um ponto de retorno: `git tag v1.1.0` e `git push origin v1.1.0`.

## Deu problema: o que fazer

**Volte primeiro e investigue depois** se o app não abre, se listas somem, se alguém vê dados de outra pessoa ou se os erros aumentam muito.

### 1. O problema está no app

Enviado pelo EAS Update:

- Ainda em liberação parcial: `eas update:revert-update-rollout`
- Já liberado para todos: `eas update:rollback` e escolha a atualização anterior. Para voltar ao que veio na loja: `eas update:roll-back-to-embedded`

Por padrão, o celular baixa a correção em uma abertura e a aplica na seguinte. Oriente quem reclamar a fechar e abrir o app duas vezes.

Enviado pela loja:

1. **Google Play:** interrompa o lançamento. Mesmo com 100% liberado, dá para interromper, e quem ainda não atualizou recebe a versão anterior. Não vale para o primeiro lançamento.
2. **App Store:** pause o lançamento em fases (até 30 dias no total).
3. Quem já atualizou **continua na versão com problema**. Se o erro não for nativo, corrija pelo EAS Update.
4. Se for nativo, gere a versão anterior a partir da marca (`git switch --detach v1.0.0`) com número maior e envie. Na Apple, peça revisão acelerada.

### 2. O problema está no banco ou na sincronização

- **A sincronização está estragando listas:** pause-a em todos os aparelhos, no editor SQL do painel do Supabase:
  ```sql
  update public.sync_control set paused = true;
  ```
  O app para de enviar e de buscar e mostra "Salvamento na conta em pausa" no Perfil. As listas continuam no celular, e as mudanças esperam. Corrija, volte o app se for o caso, e desligue com `paused = false`. Os aparelhos voltam a salvar em até 5 minutos, ou ao reabrir o app. Vale para versões a partir da 0.1.0.
- **Erro de regra ou de estrutura:** crie uma nova migração que corrige, teste com `npm run db:reset` e `npm run test:db` e aplique. Não edite a migração que já foi aplicada.
- **Vazamento entre contas:** corte o acesso antes de corrigir, com `revoke all on all tables in schema public from anon, authenticated;` no painel do Supabase. O app continua funcionando sem internet; só a sincronização para. Depois, devolva as permissões por migração e avalie com apoio jurídico se a LGPD exige comunicar as pessoas e a ANPD.
- **Dados apagados ou estragados:** restaure o backup.

### 3. Restaurar o backup

Restaure em um **projeto novo** e confira antes de trocar. Assim, o original fica preservado. O que foi gravado depois do backup não vem junto.

```bash
npx supabase db push --remote=REF_DO_PROJETO_NOVO
psql --single-transaction --variable ON_ERROR_STOP=1 --file data.sql --dbname "URL_DO_PROJETO_NOVO"
```

Antes do `psql`, abra o `data.sql` e acrescente `delete from public.sync_control;` logo depois da primeira linha (`SET session_replication_role = replica;`). As migrações já criam essa linha, e o backup traz outra igual; sem isso, a restauração inteira é recusada.

**Sem a senha do banco**, use o backup em `INSERT` e o próprio Supabase, como no ensaio de 15/12/2026:

1. `npx supabase db dump --remote --data-only -f backups/data-insert.sql`, sem `--use-copy`.
2. Copie o arquivo e, na cópia, apague as linhas que começam com `\`, que só o `psql` entende. Ponha `BEGIN;` na primeira linha, `delete from public.sync_control;` depois do `SET session_replication_role = replica;` e `COMMIT;` no fim. Assim, ou entra tudo, ou nada.
3. `npx supabase db query --remote=REF_DO_PROJETO_NOVO --yes -f backups/restaurar.sql`

Use as migrações da mesma versão do backup. Depois confira a quantidade de pessoas, listas e itens, e entre com uma conta de teste. Configurações de login, chaves e Edge Functions não vêm no backup e precisam ser refeitas. O app também precisa ser atualizado com o endereço novo.

### 4. Depois

Anote o que houve, quando começou, quem foi afetado e como foi resolvido. Crie um teste que pegaria o erro antes de publicar de novo.

## Backup

```bash
npx supabase db dump --remote --data-only --use-copy -f backups/data.sql
```

- O plano gratuito do Supabase **não tem backup automático**. O Pro tem diário, com 7 dias de histórico.
- O arquivo contém dados pessoais e senhas cifradas. A pasta `backups/` fica fora do Git; guarde uma cópia protegida fora do computador e apague as antigas.
- Backup que nunca foi restaurado não é garantia. Refaça o ensaio a cada 3 meses.

**Último ensaio:** 15/12/2026, no projeto de teste `lista-hub-app-test`, na nuvem. Duas contas com lista, item, preço, posição e corredor foram salvas no backup e apagadas. Depois da restauração, as duas entraram de novo, viram tudo igual e gravaram itens e listas novos. Usou o caminho sem senha. As contas de teste e os arquivos do ensaio foram apagados no fim. O primeiro ensaio foi em 14/12/2026, no banco local.

Para fazer backup e restaurar com o `psql`, é preciso a senha do banco, que fica no painel do Supabase e não está guardada no computador.

## Preparação antes do lançamento

- [x] Instalar o `expo-updates`, com `runtimeVersion` na política `appVersion` (15/12/2026)
- [x] Canais `preview` (teste) e `production` no `eas.json` (15/12/2026)
- [x] Ligar o app ao projeto `@hanrrisons-team/lista-hub-app` na Expo (`eas init` e `eas update:configure`, 15/12/2026)
- [x] Endereços do Supabase no EAS: `preview` usa o `lista-hub-app-test` e `production` usa o `lista-hub-app` (15/12/2026)
- [x] Projeto Supabase de teste separado do de produção: `lista-hub-app-test` (criado pelo dono em 15/12/2026)
- [ ] Decidir entre o plano Pro e o backup manual
- [ ] Aviso automático de erros (já previsto na fase 4)
- [x] Chave no servidor para pausar a sincronização sem publicar o app (`sync_control`, 15/12/2026)
- [x] Ensaio no computador: a versão anterior passou todos os testes no banco novo (15/12/2026)
- [x] Ensaiar uma volta de versão completa no canal de teste (15/12/2026, abaixo)

**Último ensaio de volta do app:** 15/12/2026, no canal `preview`, com o app de teste instalado no emulador Android. Com uma lista criada, foram publicadas a atualização 1 (boa) e a 2 (com problema), cada uma marcada no rodapé do Perfil. Cada uma chegou depois de fechar e abrir o app duas vezes. A volta para a 1 (`eas update:republish --group <id da 1>`) e depois para o app instalado (`eas update:roll-back-to-embedded --branch preview --platform android --runtime-version 0.1.0`) também chegaram assim, e a lista continuou lá. Não foi ensaiado no iPhone, porque o app de teste para ele exige a conta da Apple.

Ao publicar, o `eas update` pede `--environment` e, sem modo interativo, `--message`. O `eas update:rollback` é interativo; sem terminal, use os dois comandos acima.

## Fontes

[EAS Update: voltar versão](https://docs.expo.dev/eas-update/rollbacks/) · [EAS Update: liberação gradual](https://docs.expo.dev/eas-update/rollouts/) · [Supabase: backups](https://supabase.com/docs/guides/platform/backups) · [Supabase: restaurar](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore) · [App Store: lançamento em fases](https://developer.apple.com/help/app-store-connect/update-your-app/release-a-version-update-in-phases/) · [Google Play: interromper](https://support.google.com/googleplay/android-developer/answer/16285429)
