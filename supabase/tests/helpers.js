// Os testes usam a API, como o app faz. Requerem o Supabase local ligado (npm run db:start).
import assert from 'node:assert/strict';
import { execFileSync, execSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

import { createClient } from '@supabase/supabase-js';

export const env = JSON.parse(execSync('npx --no-install supabase status -o json', { encoding: 'utf8', stdio: 'pipe' }));
assert.match(env.API_URL, /^http:\/\/(127\.0\.0\.1|localhost):/, 'Estes testes só podem rodar no banco local');

const connect = (key) => createClient(env.API_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
export const admin = connect(env.SECRET_KEY);
export const visitor = connect(env.PUBLISHABLE_KEY);
export const newClient = () => connect(env.PUBLISHABLE_KEY);

const users = [];

export async function newUser() {
  const email = `${randomUUID()}@example.com`;
  const password = randomUUID();
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  assert.ifError(error);
  users.push(data.user.id);
  const db = newClient();
  const login = await db.auth.signInWithPassword({ email, password });
  assert.ifError(login.error);
  return { id: data.user.id, db, token: login.data.session.access_token };
}

export async function removeUsers() {
  for (const id of users) await admin.auth.admin.deleteUser(id);
}

export async function ok(query) {
  const { data, error } = await query;
  assert.equal(error, null, error?.message);
  return data;
}

export async function fails(query, code) {
  const { error } = await query;
  assert.equal(error?.code, code, error?.message ?? 'deveria ter falhado');
}

/** SQL direto no banco local, para simular o que a API não permite. */
export const sql = (text) =>
  execFileSync(
    'docker',
    ['exec', '-i', 'supabase_db_lista-hub-app', 'psql', '-U', 'postgres', '-qAt', '-v', 'ON_ERROR_STOP=1'],
    { input: text, encoding: 'utf8' },
  ).trim();
