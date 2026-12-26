import React, { useEffect, useState } from "react";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { TextField } from "@/components/ui/TextField";
import { useI18n } from "@/contexts/i18n-context";

interface RejectPointDialogProps {
  visible: boolean;
  /** True while the rejection is being saved: locks the buttons. */
  busy?: boolean;
  onCancel: () => void;
  /** Receives the trimmed, non-empty reason. */
  onConfirm: (reason: string) => void;
}

/**
 * Asks the owner for the (required) reason of a rejection. Shared by the
 * pending-approvals queue and the point details review mode. It has its own
 * Portal, so a caller that has to report an error must close it first and
 * wait (core/ui/close-then-show.ts) - an alert shown while it is open would
 * render behind it.
 */
export function RejectPointDialog({ visible, busy = false, onCancel, onConfirm }: RejectPointDialogProps) {
  const { t } = useI18n();
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (visible) setReason("");
  }, [visible]);

  const trimmed = reason.trim();

  return (
    <ModalSheet
      visible={visible}
      title={t("pointApproval.reject")}
      onDismiss={onCancel}
      dismissable={!busy}
      footer={
        <ModalFooter
          variant="confirm"
          confirm={{
            label: t("pointApproval.reject"),
            onPress: () => onConfirm(trimmed),
            disabled: !trimmed,
            busy,
            destructive: true,
          }}
          cancel={{ label: t("common.cancel"), onPress: onCancel, disabled: busy }}
        />
      }
    >
      <TextField
        label={t("pointApproval.rejectionReasonLabel")}
        placeholder={t("pointApproval.rejectionReasonPlaceholder")}
        value={reason}
        onChangeText={setReason}
        multiline
        editable={!busy}
      />
    </ModalSheet>
  );
}
