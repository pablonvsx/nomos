// Picked up by Jest for every test: the real package does not load under Node.
// Default environment is an installed build; a test simulates Expo Go by mocking it itself.
export const ExecutionEnvironment = {
  Bare: "bare",
  Standalone: "standalone",
  StoreClient: "storeClient",
};

export default {
  executionEnvironment: ExecutionEnvironment.Bare,
  expoConfig: { extra: {} },
};
