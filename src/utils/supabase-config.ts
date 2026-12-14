export type SupabaseConfig = { url: string; key: string };

/** Chave pública que todo Supabase local usa. Não é segredo e não abre nada na nuvem. */
const LOCAL_KEY = 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH';
const LOCAL_PORT = 54321;

type Environment = { url?: string; key?: string; dev: boolean; hostUri?: string | null };

/** Qual servidor usar. `null`: nenhum, e o app funciona só no aparelho. */
export function supabaseConfig({ url, key, dev, hostUri }: Environment): SupabaseConfig | null {
  if (url && key) return { url, key };
  // Configuração pela metade é engano: melhor ficar sem conta do que ir para o servidor errado.
  if (url || key || !dev || !hostUri) return null;
  // O celular alcança o computador pelo mesmo endereço de onde baixou o app.
  const host = hostUri.replace(/^\w+:\/\//, '').replace(/[/?].*$/, '').replace(/:\d+$/, '');
  return host ? { url: `http://${host}:${LOCAL_PORT}`, key: LOCAL_KEY } : null;
}
