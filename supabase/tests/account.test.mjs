import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';

import { admin, env, newClient, newUser, ok, removeUsers, sql } from './helpers.js';

const SUBJECT = 'Seu código do ListaHub';

after(removeUsers);

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Espera o e-mail de número `count` chegar à caixa de testes e devolve o mais recente. */
async function readEmail(address, count) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const search = await fetch(`${env.MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${address}`)}`);
    const { messages } = await search.json();
    if (messages.length >= count) {
      return (await fetch(`${env.MAILPIT_URL}/api/v1/message/${messages[0].ID}`)).json();
    }
    await wait(100);
  }
  throw new Error('O e-mail não chegou');
}

/**
 * O login pode ligar antes do serviço que entrega o nosso modelo de e-mail, e usa o padrão até tentar de novo.
 * Se o modelo nunca carregar, o teste segue e falha ao conferir o assunto.
 */
async function waitForTemplate() {
  for (let attempt = 0; attempt < 15; attempt += 1) {
    const email = `${randomUUID()}@example.com`;
    await ok(newClient().auth.signInWithOtp({ email }));
    const { Subject } = await readEmail(email, 1);
    sql(`delete from auth.users where email = '${email}'`);
    if (Subject === SUBJECT) return;
    await wait(2000);
  }
}

test('entra com o código do e-mail, no primeiro acesso e nos seguintes', async () => {
  await waitForTemplate();
  const email = `${randomUUID()}@example.com`;
  const ids = [];
  for (const count of [1, 2]) {
    const db = newClient();
    if (count > 1) await wait(1100); // Intervalo mínimo entre dois envios.
    await ok(db.auth.signInWithOtp({ email }));

    const message = await readEmail(email, count);
    assert.equal(message.Subject, SUBJECT);
    assert.doesNotMatch(message.HTML, /href=/, 'o link abriria o navegador, fora do app');
    const code = message.HTML.match(/>(\d{6})</)[1];

    const wrong = code === '000000' ? '111111' : '000000';
    const refused = await db.auth.verifyOtp({ email, token: wrong, type: 'email' });
    assert.equal(refused.error?.code, 'otp_expired');

    const { user } = await ok(db.auth.verifyOtp({ email, token: code, type: 'email' }));
    assert.equal(user.email, email);
    ids.push(user.id);

    const reused = await newClient().auth.verifyOtp({ email, token: code, type: 'email' });
    assert.ok(reused.error, 'o código só vale uma vez');
  }
  assert.equal(ids[0], ids[1]);
  await admin.auth.admin.deleteUser(ids[0]);
});

async function deleteAccount(token, options = {}) {
  const response = await fetch(`${env.API_URL}/functions/v1/delete-account`, {
    method: 'POST',
    headers: { apikey: env.PUBLISHABLE_KEY, ...(token && { Authorization: `Bearer ${token}` }) },
    ...options,
  });
  return { status: response.status, body: await response.json() };
}

const exists = async (user) => !!(await admin.auth.admin.getUserById(user.id)).data.user;

test('exclui só a conta de quem pede, e repetir dá o mesmo resultado', async () => {
  const ana = await newUser();
  const bruno = await newUser();
  const list = randomUUID();
  await ok(ana.db.from('lists').insert({ id: list, type: 'market', name: 'Mercado' }));

  // Um id no corpo é ignorado.
  const body = JSON.stringify({ user_id: bruno.id, id: bruno.id });
  assert.deepEqual(await deleteAccount(ana.token, { body }), { status: 200, body: { ok: true } });
  assert.equal(await exists(ana), false);
  assert.equal(await exists(bruno), true);
  assert.deepEqual(await ok(admin.from('lists').select().eq('id', list)), []);

  assert.deepEqual(await deleteAccount(ana.token), { status: 200, body: { ok: true } });
});

test('não exclui a conta sem um acesso válido', async () => {
  const ana = await newUser();
  const refused = { status: 401, body: { error: 'unauthorized' } };
  const [header, , signature] = ana.token.split('.');
  const forged = Buffer.from(JSON.stringify({ sub: ana.id, role: 'authenticated', exp: 4102444800 })).toString('base64url');

  assert.deepEqual(await deleteAccount(null), refused);
  assert.deepEqual(await deleteAccount('invalido'), refused);
  assert.deepEqual(await deleteAccount(`${header}.${forged}.${signature}`), refused);
  assert.deepEqual(await deleteAccount(env.PUBLISHABLE_KEY), refused);
  assert.equal((await deleteAccount(ana.token, { method: 'GET' })).status, 405);

  await ok(ana.db.auth.signOut().then(({ error }) => ({ data: null, error })));
  assert.deepEqual(await deleteAccount(ana.token), refused, 'quem saiu precisa entrar de novo');
  assert.equal(await exists(ana), true);
});
