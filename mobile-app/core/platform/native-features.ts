// Features that need a native module Expo Go does not ship. Screens ask here before offering them,
// and the services below never `require` those libraries when the answer is no.
import Constants, { ExecutionEnvironment } from "expo-constants";

// Expo Go is the only environment reported as StoreClient here: installed builds report "bare".
const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

/** Google sign-in, and therefore Drive backup and restore. */
export const driveAvailable = !isExpoGo;

/** ZIP packages: point export and import, media export. */
export const zipAvailable = !isExpoGo;
