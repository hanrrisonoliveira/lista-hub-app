-- Comparar 1, 2 ou 3 lojas (fase 6): cada coluna de preço diz se está na comparação.
-- Só acrescenta uma coluna com valor padrão: as versões anteriores do app continuam funcionando
-- e mostram as 3 colunas, como antes (CONTINGENCIA.md).

alter table public.list_stores
  add column in_use boolean not null default true;

grant update (in_use) on public.list_stores to authenticated;
