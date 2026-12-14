jest.mock('expo-sqlite/kv-store', () => {
  const data = new Map();
  return {
    __esModule: true,
    default: {
      getItemSync: (key) => data.get(key) ?? null,
      setItemSync: (key, value) => void data.set(key, value),
      removeItemSync: (key) => data.delete(key),
    },
  };
});
jest.mock('expo-crypto', () => ({ randomUUID: () => require('crypto').randomUUID() }));
jest.mock('expo-font', () => ({
  useFonts: () => [true, null],
  isLoaded: () => true,
  loadAsync: () => Promise.resolve(),
}));
// O mock oficial do Reanimated 4 carrega a parte nativa de CSS, que não existe no Jest.
jest.mock('react-native-reanimated/src/css/native/proxy', () => ({
  ...jest.requireActual('react-native-reanimated/src/css/native/proxy'),
  setCSSEventHandler: () => {},
}));
require('react-native-gesture-handler/jestSetup');
