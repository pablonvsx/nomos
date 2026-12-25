// IMPORTANT: never statically `import` from 'react-native-zip-archive'. Importing it already builds
// a NativeEventEmitter over its native module, which throws on iOS when that module is missing
// (Expo Go). The files that use it also do CSV and GeoJSON export, which must keep loading.
import { zipAvailable } from "@/core/platform/native-features";

type ZipArchive = typeof import("react-native-zip-archive");

/** Thrown when ZIP is used in a build without the native module (Expo Go). */
export class ZipUnavailableError extends Error {
  constructor() {
    super("ZIP is not available in this build of the app. A native build is required.");
    this.name = "ZipUnavailableError";
  }
}

function loadZipArchive(): ZipArchive {
  if (!zipAvailable) throw new ZipUnavailableError();
  return require("react-native-zip-archive");
}

export async function zip(source: string, target: string): Promise<string> {
  return loadZipArchive().zip(source, target);
}

export async function unzip(source: string, target: string): Promise<string> {
  return loadZipArchive().unzip(source, target);
}
