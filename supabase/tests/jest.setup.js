// Partes nativas que não existem no Node.
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: () => null, setItemSync: () => {}, removeItemSync: () => {} },
}));
jest.mock('expo-crypto', () => ({ randomUUID: () => require('crypto').randomUUID() }));
