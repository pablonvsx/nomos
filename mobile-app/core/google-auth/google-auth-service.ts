// IMPORTANT: never statically `import` from '@react-native-google-signin/google-signin'
// at module scope. Its native binding module calls
// TurboModuleRegistry.getEnforcing('RNGoogleSignin') at import time (not on
// first use), which throws synchronously in any environment that doesn't
// have the native module compiled in - Expo Go above all. Since this
// service is reachable from the Settings screen (always mounted, part of
// the tab bar), a static import here would crash that whole screen for
// every user running Expo Go, not just whoever taps "Connect". Every
// access below goes through a lazily-required, memoized handle instead.
import type {
  GoogleSignin as GoogleSigninType,
  User,
} from '@react-native-google-signin/google-signin';
import Constants from 'expo-constants';
import { NetworkTimeoutError, withTimeout } from '@/core/net/network-timeout';
import { driveAvailable } from '@/core/platform/native-features';

const GOOGLE_WEB_CLIENT_ID = Constants.expoConfig?.extra?.googleWebClientId as string;
const DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file';

// React Native gives native calls no timeout of their own, so a stalled
// connection would leave a screen waiting forever. Non-interactive calls
// (Play Services check, sign-out, the token request - the only one that
// touches the network) use the same short limit as Drive metadata requests.
export const GOOGLE_AUTH_TIMEOUT_MS = 30_000;
// signIn() is interactive - the person picks the account, may type a password
// or pass a 2-step check - so the short limit would cut off a normal login.
// This one only exists so a login that never returns can't block forever.
export const GOOGLE_SIGN_IN_TIMEOUT_MS = 120_000;

/** Races a native Google call against a timer (these calls take no AbortSignal). */
function withGoogleTimeout<T>(call: () => Promise<T>, timeoutMs: number): Promise<T> {
  return withTimeout(
    () => call(),
    timeoutMs,
    () => new NetworkTimeoutError(timeoutMs, `Google did not respond within ${timeoutMs} ms.`),
  );
}

/** Thrown when the native Google Sign-In module isn't available in this build (e.g. Expo Go). */
export class GoogleSignInUnavailableError extends Error {
  constructor() {
    super(
      'O login com Google não está disponível nesta versão do app. É necessário um build nativo (APK/development build).',
    );
    this.name = 'GoogleSignInUnavailableError';
  }
}

let cachedModule: typeof GoogleSigninType | null | undefined;

function loadGoogleSignin(): typeof GoogleSigninType | null {
  // In Expo Go the require must not even run: Metro reports a module that fails to load as a
  // fatal error, and the try/catch below does not stop that.
  if (!driveAvailable) return null;
  if (cachedModule === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      cachedModule = require('@react-native-google-signin/google-signin').GoogleSignin;
    } catch {
      cachedModule = null;
    }
  }
  return cachedModule ?? null;
}

function requireGoogleSignin(): typeof GoogleSigninType {
  const module = loadGoogleSignin();
  if (!module) {
    throw new GoogleSignInUnavailableError();
  }
  return module;
}

let configured = false;

function ensureConfigured(): void {
  if (configured) return;
  requireGoogleSignin().configure({
    webClientId: GOOGLE_WEB_CLIENT_ID,
    scopes: [DRIVE_FILE_SCOPE],
    offlineAccess: false,
  });
  configured = true;
}

export interface GoogleAccount {
  email: string;
  name: string | null;
}

function toGoogleAccount(user: User): GoogleAccount {
  return { email: user.user.email, name: user.user.name };
}

export interface SignInOptions {
  /**
   * Android's Google Sign-In has no "force account chooser" flag: signIn()
   * returns the last signed-in (or previously consented) account without any
   * UI, even after the app's data was cleared. Signing out first is the
   * documented way to get the chooser back; consent for the Drive scope is
   * kept (revokeAccess() would drop it too).
   */
  forceAccountChooser?: boolean;
}

export async function signInWithGoogle(options: SignInOptions = {}): Promise<GoogleAccount> {
  const googleSignin = requireGoogleSignin();
  ensureConfigured();
  await withGoogleTimeout(() => googleSignin.hasPlayServices(), GOOGLE_AUTH_TIMEOUT_MS);
  if (options.forceAccountChooser) {
    try {
      await withGoogleTimeout(() => googleSignin.signOut(), GOOGLE_AUTH_TIMEOUT_MS);
    } catch {
      // Nothing cached to clear (or it didn't answer) is fine - we only want the chooser to show.
    }
  }
  const response = await withGoogleTimeout(() => googleSignin.signIn(), GOOGLE_SIGN_IN_TIMEOUT_MS);
  if (response.type !== 'success') {
    throw new Error('Login cancelado pelo usuário.');
  }
  return toGoogleAccount(response.data);
}

/**
 * Never throws - if the native module isn't available (e.g. Expo Go) or
 * nothing is signed in, simply reports "not connected". Called eagerly
 * whenever the Settings screen (or the connection modal) mounts, so it
 * must always be safe to call.
 */
export function getCurrentGoogleAccount(): GoogleAccount | null {
  const module = loadGoogleSignin();
  if (!module) return null;
  try {
    ensureConfigured();
    const current = module.getCurrentUser();
    return current ? toGoogleAccount(current) : null;
  } catch {
    return null;
  }
}

export async function signOutFromGoogle(): Promise<void> {
  const googleSignin = requireGoogleSignin();
  ensureConfigured();
  await withGoogleTimeout(() => googleSignin.signOut(), GOOGLE_AUTH_TIMEOUT_MS);
}

// The Google Sign-In library admits ONE getTokens() call at a time: a second
// call while the first is pending overwrites its promise ("PGMN-2: previous
// promise did not settle"), and the first caller then never hears back. Every
// Drive request asks for a token, so all callers share the call in flight.
// The share is tied to the NATIVE promise, not to the caller's timeout: a
// call that outlives its timeout is still pending natively, and the next
// caller must join it instead of stacking another one on top.
let tokenInFlight: { promise: Promise<string>; startedAt: number } | null = null;

// A native call pending for this long is treated as lost (the library never
// answered), so a new one may start instead of waiting on it forever.
export const TOKEN_CALL_STALE_MS = GOOGLE_AUTH_TIMEOUT_MS * 2;

export async function getDriveAccessToken(): Promise<string> {
  const googleSignin = requireGoogleSignin();
  ensureConfigured();
  const now = Date.now();
  if (!tokenInFlight || now - tokenInFlight.startedAt > TOKEN_CALL_STALE_MS) {
    const promise = googleSignin.getTokens().then(({ accessToken }) => accessToken);
    const entry = { promise, startedAt: now };
    tokenInFlight = entry;
    const release = () => {
      if (tokenInFlight === entry) tokenInFlight = null;
    };
    promise.then(release, release);
  }
  const shared = tokenInFlight.promise;
  return withGoogleTimeout(() => shared, GOOGLE_AUTH_TIMEOUT_MS);
}

/** Test hook: forgets the shared call. */
export function resetTokenInFlightForTests(): void {
  tokenInFlight = null;
}
