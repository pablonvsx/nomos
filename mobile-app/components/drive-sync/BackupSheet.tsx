import React, { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { BackupActivityLog } from "@/components/drive-sync/BackupActivityLog";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { spacing } from "@/constants/tokens";
import { useI18n } from "@/contexts/i18n-context";
import { failureHeading } from "@/core/drive-sync/backup-labels";
import type { BackupResult, BackupSessionScope, BackupStage } from "@/core/drive-sync/backup-session";
import type { ActivityEvent } from "@/core/ui/activity-log";
import { modalCopyKeys, resultCopy, type BackupModalView, type ModalCopyKeys } from "@/core/ui/backup-modal-state";
import { useTokens } from "@/hooks/use-tokens";

export type BackupSheetView = Exclude<BackupModalView, { kind: "hidden" }>;

export interface BackupSheetProps {
  view: BackupSheetView;
  scope: BackupSessionScope;
  stage: BackupStage | null;
  log: readonly ActivityEvent[];
  /** Back button, a tap outside, or the Cancel button. */
  onBackPressed: () => void;
  onKeepGoing: () => void;
  onConfirmCancel: () => void;
  onDismissResult: () => void;
}

/**
 * What the backup modal shows in each state. It only presents: the session and
 * the cancel confirmation belong to BackupModal.
 */
export function BackupSheet({
  view,
  scope,
  stage,
  log,
  onBackPressed,
  onKeepGoing,
  onConfirmCancel,
  onDismissResult,
}: BackupSheetProps) {
  const tokens = useTokens();
  const { t } = useI18n();
  const copy = modalCopyKeys(scope);

  const title =
    view.kind === "finished"
      ? t(resultCopy(scope, view.result).titleKey)
      : t(view.kind === "confirmingCancel" ? copy.cancelTitle : copy.title);

  return (
    <ModalSheet
      visible
      title={title}
      // Never closes by itself: while running this asks whether to cancel, and a
      // finished backup ignores it and closes only through OK.
      onDismiss={onBackPressed}
      footer={
        <BackupFooter
          view={view}
          copy={copy}
          onBackPressed={onBackPressed}
          onKeepGoing={onKeepGoing}
          onConfirmCancel={onConfirmCancel}
          onDismissResult={onDismissResult}
        />
      }
    >
      {view.kind === "running" && (
        <>
          <AppText>{stage ? t(stage.key, stage.params) : t("driveBackup.stage.preparing")}</AppText>
          <View style={styles.progress}>
            {view.progress === null ? (
              <ActivityIndicator color={tokens.primary} />
            ) : (
              <ProgressBar fraction={view.progress} accessibilityLabel={t(copy.title)} />
            )}
          </View>
          <BackupActivityLog log={log} />
          <AppText variant="small" color="textSecondary">
            {t("driveBackup.keepAppOpen")}
          </AppText>
        </>
      )}

      {view.kind === "confirmingCancel" && <AppText color="textSecondary">{t(copy.cancelMessage)}</AppText>}

      {view.kind === "cancelling" && (
        <View style={styles.cancelling}>
          <ActivityIndicator color={tokens.primary} />
          <AppText style={styles.cancellingText}>{t("driveBackup.cancelling")}</AppText>
        </View>
      )}

      {view.kind === "finished" && <FinishedBody scope={scope} result={view.result} />}
    </ModalSheet>
  );
}

function BackupFooter({
  view,
  copy,
  onBackPressed,
  onKeepGoing,
  onConfirmCancel,
  onDismissResult,
}: {
  view: BackupSheetView;
  copy: ModalCopyKeys;
} & Pick<BackupSheetProps, "onBackPressed" | "onKeepGoing" | "onConfirmCancel" | "onDismissResult">) {
  const { t } = useI18n();

  switch (view.kind) {
    case "running":
      return <ModalFooter variant="confirm" cancel={{ label: t("common.cancel"), onPress: onBackPressed }} />;
    case "confirmingCancel":
      return (
        <ModalFooter
          variant="confirm"
          cancel={{ label: t(copy.keepGoing), onPress: onKeepGoing }}
          confirm={{ label: t(copy.cancelConfirm), onPress: onConfirmCancel, destructive: true }}
        />
      );
    case "finished":
      return <ModalFooter variant="confirm" confirm={{ label: t("common.ok"), onPress: onDismissResult }} />;
    case "cancelling":
      return null;
  }
}

function FinishedBody({ scope, result }: { scope: BackupSessionScope; result: BackupResult }) {
  const { t } = useI18n();
  const [showDetails, setShowDetails] = useState(false);

  const copy = resultCopy(scope, result);
  let message = t(copy.messageKey, copy.params);
  // Incomplete: counts plus, at most, the reason most items share. Item by item is in the details.
  if (copy.reason) message += `\n${t(copy.reason.key, copy.reason.params)}`;

  const details = failureDetailLines(result, t);

  return (
    <>
      <AppText color="textSecondary">{message}</AppText>

      {details.length > 0 && (
        <>
          <Button
            variant="link"
            label={showDetails ? t("driveBackup.hideDetails") : t("driveBackup.showDetails")}
            onPress={() => setShowDetails((value) => !value)}
            style={styles.detailsToggle}
          />
          {showDetails && (
            <AppText selectable variant="small" color="textSecondary">
              {details.join("\n\n")}
            </AppText>
          )}
        </>
      )}
    </>
  );
}

/** One block per failed item: its name, the reason in plain words, then the technical text. */
function failureDetailLines(result: BackupResult, t: (key: string, params?: Record<string, string>) => string): string[] {
  const lines = result.failures.map((failure) => {
    const head = `${failureHeading(failure, t)}: `;
    const technical = failure.detail ? `\n${failure.detail}` : "";
    return `${head}${t(failure.reasonKey, failure.reasonParams)}${technical}`;
  });
  if (lines.length === 0 && result.error?.detail) lines.push(result.error.detail);
  return lines;
}

const styles = StyleSheet.create({
  // The same height for the bar and the spinner, so the sheet does not jump.
  progress: {
    height: spacing.five,
    justifyContent: "center",
  },
  cancelling: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.three,
  },
  cancellingText: {
    flex: 1,
  },
  detailsToggle: {
    alignSelf: "flex-start",
    paddingHorizontal: 0,
  },
});
