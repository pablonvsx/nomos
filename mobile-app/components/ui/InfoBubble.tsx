import React, { useEffect, useState } from "react";

import { AppText } from "@/components/ui/AppText";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { useI18n } from "@/contexts/i18n-context";

interface InfoBubbleProps {
  text: string | null;
  onDismiss: () => void;
}

/** The explanation of a field, opened by its information button. */
export default function InfoBubble({ text, onDismiss }: InfoBubbleProps) {
  // Mounted only while there is text, so its Portal is added after the one of a
  // modal it may be opened from, and stays on top of it.
  if (!text) return null;
  return <InfoSheet text={text} onDismiss={onDismiss} />;
}

function InfoSheet({ text, onDismiss }: { text: string; onDismiss: () => void }) {
  const { t } = useI18n();
  // Shown right after mounting, so the sheet fades in.
  const [visible, setVisible] = useState(false);

  useEffect(() => setVisible(true), []);

  return (
    <ModalSheet
      visible={visible}
      title={t("common.info")}
      onDismiss={onDismiss}
      footer={<ModalFooter variant="form" cancel={{ label: t("common.ok"), onPress: onDismiss }} />}
    >
      <AppText>{text}</AppText>
    </ModalSheet>
  );
}
