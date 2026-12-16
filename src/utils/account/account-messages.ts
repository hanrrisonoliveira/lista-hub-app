import type { SyncStatus } from '../sync/engine';

/** Formato do e-mail. Se ele existe mesmo, só a chegada do código confirma. */
export function checkEmail(email: string): string | null {
  if (!email) return 'Digite seu e-mail para receber o código.';
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? null : INVALID_EMAIL;
}

const INVALID_EMAIL = 'Confira o e-mail. Exemplo: voce@exemplo.com';
const OFFLINE = 'Sem conexão. Confira a internet e tente de novo.';
const UNAVAILABLE = 'Não deu certo agora. Tente de novo em alguns minutos.';

type Failure = { code?: string; status?: number; name?: string };

/** Traduz o erro do login. O servidor usa o mesmo código para número errado e vencido. */
export function describeLoginError(error: unknown): string {
  const { code, status, name } = (error ?? {}) as Failure;
  if (status === 429 || code?.endsWith('_rate_limit')) return 'Muitas tentativas. Espere um pouco e tente de novo.';
  if (code === 'otp_expired') return 'Código incorreto ou vencido. Confira os números ou peça outro.';
  if (code === 'email_address_invalid' || code === 'validation_failed') return INVALID_EMAIL;
  return name === 'AuthRetryableFetchError' && !status ? OFFLINE : UNAVAILABLE;
}

const changes = (count: number) => (count === 1 ? '1 alteração' : `${count} alterações`);

export type SyncView = { title: string; detail: string | null; state: 'ok' | 'busy' | 'waiting' | 'signed-out' };

/** Situação da conta em linguagem simples. `pending`: mudanças que ainda não chegaram ao servidor. */
export function describeSync(status: SyncStatus, pending: number): SyncView {
  if (status === 'signed-out') {
    return {
      title: 'Entre de novo para salvar na conta',
      detail: 'Suas listas continuam neste aparelho.',
      state: 'signed-out',
    };
  }
  if (status === 'offline') {
    return {
      title: 'Sem conexão',
      detail:
        pending > 0
          ? `${changes(pending)} ${pending === 1 ? 'será salva' : 'serão salvas'} quando a internet voltar.`
          : 'Pode continuar usando. O app salva quando a internet voltar.',
      state: 'waiting',
    };
  }
  if (status === 'paused') {
    return {
      title: 'Salvamento na conta em pausa',
      detail:
        pending > 0
          ? `Estamos fazendo uma manutenção. ${changes(pending)} ${pending === 1 ? 'será salva' : 'serão salvas'} quando ela terminar.`
          : 'Estamos fazendo uma manutenção. Pode continuar usando: suas listas ficam neste aparelho.',
      state: 'waiting',
    };
  }
  if (pending > 0) return { title: 'Salvando…', detail: null, state: 'busy' };
  if (status === 'syncing') return { title: 'Atualizando…', detail: null, state: 'busy' };
  return { title: 'Tudo salvo na sua conta', detail: null, state: 'ok' };
}

/** Mudanças recusadas de vez pelo servidor. */
export function describeRejected(count: number): string | null {
  if (count === 0) return null;
  return count === 1
    ? '1 alteração não foi aceita pela conta. Ela está só neste aparelho.'
    : `${count} alterações não foram aceitas pela conta. Elas estão só neste aparelho.`;
}

/** O que a pessoa perde ao sair agora. */
export function describeSignOut(pending: number, rejected: number): string {
  const unsaved = pending + rejected;
  if (unsaved === 0) return 'As listas da conta saem deste aparelho. Para vê-las de novo, é só entrar.';
  return `${changes(unsaved)} ainda não ${unsaved === 1 ? 'foi salva' : 'foram salvas'} na conta. Se você sair agora, ${
    unsaved === 1 ? 'ela se perde' : 'elas se perdem'
  }.`;
}
