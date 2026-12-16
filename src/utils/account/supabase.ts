import { createClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';

import { createSessionStorage } from './session-storage';
import { supabaseConfig } from './supabase-config';

const REQUEST_TIMEOUT_MS = 30_000;

/** Sem prazo, uma conexão que morre no meio deixaria a sincronização esperando para sempre. */
const fetchWithTimeout: typeof fetch = (input, init) => {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (init?.signal?.aborted) abort();
  init?.signal?.addEventListener('abort', abort);
  // Não é cancelado na resposta porque o conteúdo ainda pode travar. Depois do fim, não tem efeito.
  setTimeout(abort, REQUEST_TIMEOUT_MS);
  return fetch(input, { ...init, signal: controller.signal });
};

const config = supabaseConfig({
  url: process.env.EXPO_PUBLIC_SUPABASE_URL,
  key: process.env.EXPO_PUBLIC_SUPABASE_KEY,
  dev: __DEV__,
  hostUri: Constants.expoConfig?.hostUri,
});

/** `null` quando não há servidor configurado: o app funciona só no aparelho, sem mostrar nada de conta. */
export const supabase = config
  ? createClient(config.url, config.key, {
      auth: { storage: createSessionStorage(), storageKey: 'listahub-session', detectSessionInUrl: false, autoRefreshToken: false },
      global: { fetch: fetchWithTimeout },
    })
  : null;
