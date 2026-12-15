// Abre o app com a demonstração dos preços de Jundiaí (src/utils/catalog-demo.ts).
// Funciona no Windows, no Mac e no Linux. Os argumentos vão para o `expo start`.
const { spawnSync } = require('node:child_process');

const result = spawnSync('npx', ['expo', 'start', '--clear', ...process.argv.slice(2)], {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, EXPO_PUBLIC_PRICE_DEMO: '1' },
});
process.exit(result.status ?? 1);
