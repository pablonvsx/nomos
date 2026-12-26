import React from "react";

import { AppText } from "@/components/ui/AppText";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { useI18n } from "@/contexts/i18n-context";
import { driveAvailable } from "@/core/platform/native-features";
import type { ExportGateReason } from "@/core/project-sharing/export-gate";

interface Props {
  /** null hides the dialog. */
  warning: { reason: ExportGateReason; canBackup: boolean } | null;
  /** Back or a tap outside: cancels, nothing is exported. */
  onDismiss: () => void;
  onExportAnyway: () => void;
  onBackup: () => void;
  /** Whether Drive runs in this build. Set only by the component gallery. */
  available?: boolean;
}

/** Shown before the owner exports a package that is out of date with (or cannot be checked against) the Drive backup. */
export function ExportWarningDialog({
  warning,
  onDismiss,
  onExportAnyway,
  onBackup,
  available = driveAvailable,
}: Props) {
  const { t } = useI18n();

  return (
    <ModalSheet
      visible={warning !== null}
      title={t("driveBackup.exportWarning.title")}
      onDismiss={onDismiss}
      footer={
        <ModalFooter
          variant="confirm"
          cancel={{ label: t("driveBackup.exportWarning.exportAnyway"), onPress: onExportAnyway }}
          confirm={{
            label: t("driveBackup.exportWarning.backup"),
            onPress: onBackup,
            disabled: !available || (warning !== null && !warning.canBackup),
          }}
        />
      }
    >
      <AppText color="textSecondary">
        {warning?.reason === "pending"
          ? t("driveBackup.exportWarning.pending")
          : t("driveBackup.exportWarning.unverifiable")}
      </AppText>
      {warning && (!available || !warning.canBackup) && (
        <AppText variant="small" color="danger">
          {available ? t("driveBackup.exportWarning.offline") : t("common.unavailableInExpoGo")}
        </AppText>
      )}
    </ModalSheet>
  );
}
