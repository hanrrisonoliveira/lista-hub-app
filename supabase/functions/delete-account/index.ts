import { createClient } from '@supabase/supabase-js';

const reply = (status: number, body: { ok: true } | { error: string }) => Response.json(body, { status });

/** Exclui a conta de quem chama. O banco apaga o resto em cascata. */
Deno.serve(async (request) => {
  if (request.method !== 'POST') return reply(405, { error: 'method_not_allowed' });

  const token = request.headers.get('Authorization')?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return reply(401, { error: 'unauthorized' });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // A pessoa vem do token, conferido pelo Auth, e nunca do corpo do pedido.
  const { data, error } = await admin.auth.getUser(token);
  // Token válido de conta que já não existe: é a repetição de um pedido que deu certo.
  if (error?.code === 'user_not_found') return reply(200, { ok: true });
  if (error) {
    const unavailable = !error.status || error.status >= 500;
    return unavailable ? reply(503, { error: 'unavailable' }) : reply(401, { error: 'unauthorized' });
  }

  const { error: failure } = await admin.auth.admin.deleteUser(data.user.id);
  if (failure && failure.code !== 'user_not_found') {
    console.error('delete-account', data.user.id, failure.code);
    return reply(500, { error: 'delete_failed' });
  }
  return reply(200, { ok: true });
});
