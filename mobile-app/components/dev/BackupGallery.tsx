// Gallery section for the Drive and Google account pop-ups, with made-up data.
// Only the presentational parts are used, so nothing reaches Drive or Google.

import React, { useEffect, useRef, useState } from "react";

import { BackupSheet, type BackupSheetView } from "@/components/drive-sync/BackupSheet";
import { ExportWarningDialog } from "@/components/drive-sync/ExportWarningDialog";
import { RestoreSheets, type RestorableItem } from "@/components/drive-sync/RestoreSheets";
import { GoogleConnectionSheet } from "@/components/google-account/GoogleConnectionSheet";
import { BackupCollaborationCard } from "@/components/project-sharing/BackupCollaborationCard";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { OperationProgressBanner } from "@/components/ui/OperationProgressBanner";
import { useI18n } from "@/contexts/i18n-context";
import type { BackupResult } from "@/core/drive-sync/backup-session";
import type { BackupStatus } from "@/core/drive-sync/change-detection";
import type { ActivityEvent, ActivityItem } from "@/core/ui/activity-log";

const EMAIL = "pesquisadora.de.campo@universidade.example.org";

const point = (number: number): ActivityItem => ({
  kind: "point",
  label: "",
  point: { number, lat: -15.79, lon: -47.88 },
});

const LOG: ActivityEvent[] = [
  { type: "item-start", item: point(1) },
  { type: "item-done", item: point(1) },
  { type: "item-failed", item: point(2) },
  { type: "item-start", item: point(3) },
  { type: "media", item: point(3), mediaKind: "photo", index: 1, total: 3 },
];

const DONE: BackupResult = { outcome: "completed", sent: 5, notSent: 0, failures: [] };

const INCOMPLETE: BackupResult = {
  outcome: "incomplete",
  sent: 4,
  notSent: 1,
  failures: [
    {
      kind: "point",
      label: "",
      point: { number: 2, lat: -15.79, lon: -47.88 },
      reasonKey: "driveBackup.reason.timeout",
      detail: "Drive API error (504)",
    },
  ],
};

const status = (kind: BackupStatus["kind"], pendingCount: number): BackupStatus => ({
  kind,
  pendingCount,
  lastBackupAt: "2026-12-01T12:00:00Z",
  pendingKeys: new Set(),
});

type Sheet = "restore" | "export" | "exportOffline" | "google";

export function BackupGallery() {
  const { t } = useI18n();
  const [backup, setBackup] = useState<BackupSheetView | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [selected, setSelected] = useState<RestorableItem | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [googleFailed, setGoogleFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  /** Stands in for the wait on the network. */
  const later = (done: () => void) => {
    timer.current = setTimeout(done, 2000);
  };

  const close = () => setSheet(null);
  const startBackup = () => setBackup({ kind: "running", progress: 0.6 });

  const openRestore = (error: string | null) => {
    setRestoreError(error);
    setSelected(null);
    setSheet("restore");
  };

  const openGoogle = (account: string | null, failed: boolean) => {
    setEmail(account);
    setGoogleFailed(failed);
    setSheet("google");
  };

  const changeAccount = (account: string | null) => {
    setConnecting(true);
    setGoogleFailed(false);
    later(() => {
      setConnecting(false);
      setEmail(account);
    });
  };

  const items = [1, 2, 3].map((number) => ({ id: String(number), name: `${t("gallery.sampleProject")} ${number}` }));

  return (
    <>
      <Card title={t("gallery.backup")}>
        <Button variant="secondary" label={t("gallery.backupRunning")} onPress={startBackup} />
        <Button
          variant="secondary"
          label={t("gallery.backupDone")}
          onPress={() => setBackup({ kind: "finished", result: DONE })}
        />
        <Button
          variant="secondary"
          label={t("gallery.backupIncomplete")}
          onPress={() => setBackup({ kind: "finished", result: INCOMPLETE })}
        />
        <Button variant="secondary" label={t("gallery.restoreList")} onPress={() => openRestore(null)} />
        <Button
          variant="secondary"
          label={t("gallery.restoreError")}
          onPress={() => openRestore(t("common.slowConnection"))}
        />
        <Button variant="secondary" label={t("gallery.exportWarning")} onPress={() => setSheet("export")} />
        <Button variant="secondary" label={t("gallery.exportOffline")} onPress={() => setSheet("exportOffline")} />
        <Button
          variant="secondary"
          label={t("gallery.googleDisconnected")}
          onPress={() => openGoogle(null, false)}
        />
        <Button variant="secondary" label={t("gallery.googleConnected")} onPress={() => openGoogle(EMAIL, false)} />
        <Button variant="secondary" label={t("gallery.googleError")} onPress={() => openGoogle(null, true)} />
      </Card>

      <BackupCollaborationCard
        projectStatus={status("upToDate", 0)}
        pointsStatus={status("pending", 2)}
        busy={false}
        onBackupProject={startBackup}
        onBackupPoints={startBackup}
        pendingCount={2}
        rejectedCount={1}
        showPendingApprovals
        showRejectedPoints
        onOpenPendingApprovals={() => {}}
        onOpenRejectedPoints={() => {}}
        available
      />

      <OperationProgressBanner operation={{ label: t("gallery.busyLabel"), current: 2, total: 5 }} />

      {backup && (
        <BackupSheet
          view={backup}
          scope="points"
          stage={{ key: "driveBackup.stage.points", params: { current: "3", total: "5" } }}
          log={LOG}
          onBackPressed={() => {
            if (backup.kind === "running") setBackup({ kind: "confirmingCancel", progress: backup.progress });
          }}
          onKeepGoing={startBackup}
          onConfirmCancel={() => {
            setBackup({ kind: "cancelling" });
            later(() => setBackup(null));
          }}
          onDismissResult={() => setBackup(null)}
        />
      )}

      <RestoreSheets
        visible={sheet === "restore"}
        loading={false}
        items={restoreError ? [] : items}
        selected={selected}
        restoring={restoring}
        error={restoreError}
        onSelect={(id) => setSelected(items.find((item) => item.id === id) ?? null)}
        onCancelSelection={() => setSelected(null)}
        onRestore={() => {
          setRestoring(true);
          later(() => {
            setRestoring(false);
            setSelected(null);
            close();
          });
        }}
        onDismiss={close}
      />

      <ExportWarningDialog
        warning={
          sheet === "export"
            ? { reason: "pending", canBackup: true }
            : sheet === "exportOffline"
              ? { reason: "unverifiable", canBackup: false }
              : null
        }
        onDismiss={close}
        onExportAnyway={close}
        onBackup={close}
        available
      />

      <GoogleConnectionSheet
        visible={sheet === "google"}
        email={email}
        connecting={connecting}
        failed={googleFailed}
        unavailable={false}
        onConnect={() => changeAccount(EMAIL)}
        onDisconnect={() => changeAccount(null)}
        onDismiss={close}
      />
    </>
  );
}
