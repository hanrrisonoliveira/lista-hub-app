import { checkEmail, describeLoginError, describeRejected, describeSignOut, describeSync } from './account-messages';

test('confere o formato do e-mail', () => {
  expect(checkEmail('')).toMatch(/Digite seu e-mail/);
  for (const bad of ['ana', 'ana@', 'ana@casa', 'a na@casa.com']) expect(checkEmail(bad)).toMatch(/Confira o e-mail/);
  expect(checkEmail('ana@casa.com.br')).toBeNull();
});

test.each([
  [{ code: 'otp_expired', status: 403 }, /incorreto ou vencido/],
  [{ code: 'over_email_send_rate_limit', status: 429 }, /Muitas tentativas/],
  [{ status: 429 }, /Muitas tentativas/],
  [{ code: 'validation_failed', status: 400 }, /Confira o e-mail/],
  [{ name: 'AuthRetryableFetchError', status: 0 }, /Sem conexão/],
  [{ name: 'AuthRetryableFetchError', status: 503 }, /Não deu certo agora/],
  [new Error('qualquer'), /Não deu certo agora/],
  [null, /Não deu certo agora/],
])('explica o erro do login %#', (error, message) => {
  expect(describeLoginError(error)).toMatch(message);
});

test('descreve a situação da conta', () => {
  expect(describeSync('idle', 0)).toMatchObject({ title: 'Tudo salvo na sua conta', state: 'ok' });
  // A mudança espera 1 segundo antes de ser enviada: ainda não está salva.
  expect(describeSync('idle', 1).title).toBe('Salvando…');
  expect(describeSync('syncing', 0).title).toBe('Atualizando…');
  expect(describeSync('offline', 1).detail).toBe('1 alteração será salva quando a internet voltar.');
  expect(describeSync('offline', 3).detail).toBe('3 alterações serão salvas quando a internet voltar.');
  expect(describeSync('signed-out', 3).state).toBe('signed-out');
  expect(describeSync('paused', 0)).toMatchObject({ title: 'Salvamento na conta em pausa', state: 'waiting' });
  expect(describeSync('paused', 2).detail).toMatch(/2 alterações serão salvas quando ela terminar/);
});

test('avisa o que foi recusado e o que se perde ao sair', () => {
  expect(describeRejected(0)).toBeNull();
  expect(describeRejected(2)).toMatch(/^2 alterações não foram aceitas/);
  expect(describeSignOut(0, 0)).toMatch(/é só entrar/);
  expect(describeSignOut(1, 0)).toBe('1 alteração ainda não foi salva na conta. Se você sair agora, ela se perde.');
  expect(describeSignOut(1, 1)).toMatch(/^2 alterações.*elas se perdem/);
});
