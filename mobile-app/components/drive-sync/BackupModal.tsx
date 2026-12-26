import React, { useEffect, useReducer } from "react";

import { BackupSheet } from "@/components/drive-sync/BackupSheet";
import { dismissBackupResult, requestBackupCancel } from "@/core/drive-sync/backup-session";
import { deriveBackupModalView, initialBackupModalUi, reduceBackupModal } from "@/core/ui/backup-modal-state";
import { useBackupSession } from "@/hooks/use-backup-session";

/**
 * The one backup modal, mounted once at the app root. It holds the person
 * until the backup ends: tapping outside or pressing Android's back asks
 * whether to cancel instead of closing, and a finished backup closes only
 * through OK. Works for both scopes; only the stage text differs.
 */
export function BackupModal() {
  const session = useBackupSession();
  const [ui, dispatch] = useReducer(
    (state: typeof initialBackupModalUi, event: Parameters<typeof reduceBackupModal>[1]) =>
      reduceBackupModal(state, event, session),
    initialBackupModalUi,
  );

  useEffect(() => {
    dispatch({ type: "sessionChanged" });
  }, [session]);

  const view = deriveBackupModalView(session, ui);
  // Mounted only while there is something to show, so its portal lands above the ones already there.
  if (view.kind === "hidden") return null;

  const scope = session.phase === "idle" || session.phase === "checking" ? "points" : session.scope;

  return (
    <BackupSheet
      view={view}
      scope={scope}
      stage={session.phase === "running" ? session.stage : null}
      log={session.phase === "running" ? session.log : []}
      onBackPressed={() => dispatch({ type: "backPressed" })}
      onKeepGoing={() => dispatch({ type: "keepGoing" })}
      onConfirmCancel={() => {
        dispatch({ type: "cancelConfirmed" });
        requestBackupCancel();
      }}
      onDismissResult={dismissBackupResult}
    />
  );
}
