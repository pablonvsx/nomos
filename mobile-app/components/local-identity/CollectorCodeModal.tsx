import React, { useEffect, useState } from "react";
import { AppText } from "@/components/ui/AppText";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { TextField } from "@/components/ui/TextField";
import { getLocalCollectorCode, setLocalCollectorCode } from "@/core/local-identity/collector-code";
import { useI18n } from "@/contexts/i18n-context";

interface CollectorCodeModalProps {
  visible: boolean;
  onDismiss: () => void;
  /** Called after a successful save, in addition to closing the modal. */
  onSaved?: (code: string) => void;
}

export const CollectorCodeModal: React.FC<CollectorCodeModalProps> = ({
  visible,
  onDismiss,
  onSaved,
}) => {
  const { t } = useI18n();

  const [code, setCode] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setError(null);
    getLocalCollectorCode().then((existing) => setCode(existing ?? ""));
  }, [visible]);

  const handleSave = async () => {
    setError(null);
    try {
      setSaving(true);
      const normalized = code.trim().toUpperCase();
      await setLocalCollectorCode(normalized);
      onSaved?.(normalized);
      onDismiss();
    } catch {
      setError(t("collectorCode.invalidLength"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet
      visible={visible}
      title={t("collectorCode.modalTitle")}
      onDismiss={onDismiss}
      footer={
        <ModalFooter
          variant="form"
          confirm={{
            label: t("collectorCode.save"),
            icon: "content-save-outline",
            onPress: handleSave,
            busy: saving,
            disabled: !code.trim(),
          }}
          cancel={{ label: t("common.close"), onPress: onDismiss }}
        />
      }
    >
      <AppText color="textSecondary">{t("collectorCode.description")}</AppText>
      <TextField
        label={t("collectorCode.inputLabel")}
        value={code}
        onChangeText={(value) => setCode(value.toUpperCase())}
        controlled
        maxLength={4}
        autoCapitalize="characters"
        editable={!saving}
        error={error ?? undefined}
      />
    </ModalSheet>
  );
};
