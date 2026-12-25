const loadLibraryMock = jest.fn();
const zipMock = jest.fn(async (_source: string, target: string) => target);
const unzipMock = jest.fn(async (_source: string, target: string) => target);

function loadZip(executionEnvironment: "storeClient" | "bare"): typeof import("../zip-archive") {
  jest.resetModules();
  jest.doMock("expo-constants", () => ({
    __esModule: true,
    ExecutionEnvironment: { StoreClient: "storeClient" },
    default: { executionEnvironment },
  }));
  jest.doMock("react-native-zip-archive", () => {
    loadLibraryMock();
    return { zip: zipMock, unzip: unzipMock };
  });
  return require("../zip-archive");
}

beforeEach(() => jest.clearAllMocks());

describe("zip-archive in Expo Go", () => {
  it("never loads the library, not even when imported", async () => {
    const archive = loadZip("storeClient");
    await expect(archive.zip("/in", "/out.zip")).rejects.toBeInstanceOf(archive.ZipUnavailableError);
    await expect(archive.unzip("/in.zip", "/out")).rejects.toBeInstanceOf(archive.ZipUnavailableError);
    expect(loadLibraryMock).not.toHaveBeenCalled();
  });
});

describe("zip-archive in an installed build", () => {
  it("passes zip and unzip to the library", async () => {
    const archive = loadZip("bare");
    await expect(archive.zip("/in", "/out.zip")).resolves.toBe("/out.zip");
    await expect(archive.unzip("/in.zip", "/out")).resolves.toBe("/out");
    expect(zipMock).toHaveBeenCalledWith("/in", "/out.zip");
    expect(unzipMock).toHaveBeenCalledWith("/in.zip", "/out");
  });
});
