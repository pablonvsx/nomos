function loadFeatures(executionEnvironment: string): typeof import("../native-features") {
  jest.resetModules();
  jest.doMock("expo-constants", () => ({
    __esModule: true,
    ExecutionEnvironment: { Bare: "bare", Standalone: "standalone", StoreClient: "storeClient" },
    default: { executionEnvironment },
  }));
  return require("../native-features");
}

describe("native-features", () => {
  it("reports Drive and ZIP as unavailable in Expo Go", () => {
    const features = loadFeatures("storeClient");
    expect(features.driveAvailable).toBe(false);
    expect(features.zipAvailable).toBe(false);
  });

  it.each(["bare", "standalone"])("keeps every feature in an installed build (%s)", (environment) => {
    const features = loadFeatures(environment);
    expect(features.driveAvailable).toBe(true);
    expect(features.zipAvailable).toBe(true);
  });
});
