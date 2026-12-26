import React, { useEffect } from "react";

import { GoogleConnectionSheet } from "@/components/google-account/GoogleConnectionSheet";
import { useGoogleAccount } from "@/hooks/use-google-account";
import type { GoogleAccount } from "@/core/google-auth/google-auth-service";

interface GoogleConnectionModalProps {
  visible: boolean;
  onDismiss: () => void;
  /** Called once the account connects successfully, so a caller can resume
   * whatever action needed a connected account in the first place (section
   * 10.1) - used by projects.tsx and project-details/[id].tsx to
   * automatically retry the pending Drive action (activate backup, back up,
   * restore) once the account is connected. */
  onConnected?: (account: GoogleAccount) => void;
  /** Called after any connect or disconnect attempt finishes, so a caller that
   * shows the connection status can re-read it: this modal's useGoogleAccount()
   * state is its own, not the caller's. */
  onAccountChange?: () => void;
  /** Sign out before signing in so Android shows the account chooser instead of silently reusing the last account ("use another account" flow). */
  forceAccountChooser?: boolean;
}

export const GoogleConnectionModal: React.FC<GoogleConnectionModalProps> = ({
  visible,
  onDismiss,
  onConnected,
  onAccountChange,
  forceAccountChooser = false,
}) => {
  const { account, isConnecting, error, unavailable, connect, disconnect, refresh } = useGoogleAccount();

  // Each useGoogleAccount() instance has its own state, so re-sync with the
  // native module whenever the modal opens (another screen may have changed
  // the connection since this one mounted).
  useEffect(() => {
    if (visible) refresh();
  }, [visible, refresh]);

  // onConnected fires from the sign-in itself (not from an account-state
  // effect), so opening the modal on an already-connected account or the
  // re-sync above can never be mistaken for a fresh connection.
  const handleConnect = async () => {
    const connected = await connect({ forceAccountChooser });
    onAccountChange?.();
    if (connected) onConnected?.(connected);
  };

  const handleDisconnect = async () => {
    await disconnect();
    onAccountChange?.();
  };

  return (
    <GoogleConnectionSheet
      visible={visible}
      email={account?.email ?? null}
      connecting={isConnecting}
      failed={Boolean(error)}
      unavailable={unavailable}
      onConnect={handleConnect}
      onDisconnect={handleDisconnect}
      onDismiss={onDismiss}
    />
  );
};
