import { supabaseConfig } from './supabase-config';

test('usa o servidor configurado, mesmo em desenvolvimento', () => {
  const config = { url: 'https://lista.supabase.co', key: 'publica' };
  expect(supabaseConfig({ ...config, dev: false })).toEqual(config);
  expect(supabaseConfig({ ...config, dev: true, hostUri: '192.168.0.5:8081' })).toEqual(config);
});

test.each([
  ['192.168.0.5:8081', 'http://192.168.0.5:54321'],
  ['10.0.2.2:8081', 'http://10.0.2.2:54321'],
  ['exp://192.168.0.5:8081/--/login', 'http://192.168.0.5:54321'],
  ['meu-pc.local', 'http://meu-pc.local:54321'],
])('em desenvolvimento, %s leva ao Supabase do mesmo computador', (hostUri, url) => {
  expect(supabaseConfig({ dev: true, hostUri })?.url).toBe(url);
});

test('sem configuração, fica sem servidor', () => {
  expect(supabaseConfig({ dev: false, hostUri: '192.168.0.5:8081' })).toBeNull();
  expect(supabaseConfig({ dev: true })).toBeNull();
  expect(supabaseConfig({ url: 'https://lista.supabase.co', dev: true, hostUri: '192.168.0.5:8081' })).toBeNull();
});
