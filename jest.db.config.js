/** Sincronização de verdade, contra o Supabase local. Sem o preset do Expo, que simula a rede. */
module.exports = {
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/supabase/tests/jest.setup.js'],
  transform: { '\\.[jt]sx?$': ['babel-jest', { presets: ['expo/internal/babel-preset'] }] },
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  testMatch: ['<rootDir>/supabase/tests/**/*.test.ts'],
  testTimeout: 60_000,
};
