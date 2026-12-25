// In Expo Go the native module must never be required: Metro reports a failing require as fatal
// even inside try/catch, so the service has to decide before calling it.
const loadLibraryMock = jest.fn();

function loadService(executionEnvironment: "storeClient" | "bare"): typeof import("../google-auth-service") {
  jest.resetModules();
  jest.doMock("expo-constants", () => ({
    __esModule: true,
    ExecutionEnvironment: { StoreClient: "storeClient" },
    default: { executionEnvironment, expoConfig: { extra: { googleWebClientId: "test-client-id" } } },
  }));
  jest.doMock("@react-native-google-signin/google-signin", () => {
    loadLibraryMock();
    return {
      GoogleSignin: {
        configure: jest.fn(),
        getCurrentUser: () => ({ user: { email: "owner@example.com", name: "Owner" } }),
      },
    };
  });
  return require("../google-auth-service");
}

beforeEach(() => jest.clearAllMocks());

describe("google-auth-service in Expo Go", () => {
  it("reports no account and rejects everything else without requiring the library", async () => {
    const service = loadService("storeClient");
    expect(service.getCurrentGoogleAccount()).toBeNull();
    await expect(service.signInWithGoogle()).rejects.toBeInstanceOf(service.GoogleSignInUnavailableError);
    await expect(service.signOutFromGoogle()).rejects.toBeInstanceOf(service.GoogleSignInUnavailableError);
    await expect(service.getDriveAccessToken()).rejects.toBeInstanceOf(service.GoogleSignInUnavailableError);
    expect(loadLibraryMock).not.toHaveBeenCalled();
  });
});

describe("google-auth-service in an installed build", () => {
  it("requires the library and reads the signed-in account", () => {
    const service = loadService("bare");
    expect(service.getCurrentGoogleAccount()).toEqual({ email: "owner@example.com", name: "Owner" });
    expect(loadLibraryMock).toHaveBeenCalled();
  });
});
