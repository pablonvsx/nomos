import React, { useRef, useState } from "react";
import { Card } from "@/components/ui/Card";
import { ListRow } from "@/components/ui/ListRow";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  resolvePointDuplicate,
  type PendingDuplicate,
} from "@/core/project-sharing/import-points";
import {
  beginDecision,
  endDecision,
  type DuplicateAction,
} from "@/core/project-sharing/duplicates-session";
import { useI18n } from "@/contexts/i18n-context";

interface PointDuplicatesModalProps {
  visible: boolean;
  /** Duplicates still waiting for a decision. Owned by the caller: this modal never keeps its own copy. */
  duplicates: PendingDuplicate[];
  onDismiss: () => void;
  /**
   * Called after a duplicate is resolved. The caller removes it from `duplicates`,
   * refreshes what it shows and, when the list is empty, closes the modal and
   * shows the consolidated summary.
   */
  onResolved: (pointId: string, action: DuplicateAction) => void;
  /** Writes the decision. The component gallery passes one that writes nothing. */
  resolveDuplicate?: typeof resolvePointDuplicate;
}

export const PointDuplicatesModal: React.FC<PointDuplicatesModalProps> = ({
  visible,
  duplicates,
  onDismiss,
  onResolved,
  resolveDuplicate = resolvePointDuplicate,
}) => {
  const { t } = useI18n();

  const [busyUuid, setBusyUuid] = useState<string | null>(null);
  // Checked synchronously: a disabled button only takes effect after the
  // next render, so a quick second tap would otherwise resolve the point twice.
  const inFlight = useRef<Set<string>>(new Set());

  const resolve = async (duplicate: PendingDuplicate, action: DuplicateAction) => {
    const pointId = duplicate.incoming.point_uuid;
    if (!beginDecision(inFlight.current, pointId)) return;
    setBusyUuid(pointId);
    try {
      await resolveDuplicate(duplicate, action);
      onResolved(pointId, action);
    } catch (error) {
      // The item stays in the list so the person can try again.
      console.error("Error resolving duplicate point:", error);
    } finally {
      endDecision(inFlight.current, pointId);
      setBusyUuid(null);
    }
  };

  return (
    <ModalSheet
      visible={visible}
      title={t("pointDuplicates.title")}
      onDismiss={onDismiss}
      footer={<ModalFooter variant="confirm" cancel={{ label: t("common.close"), onPress: onDismiss }} />}
    >
      {duplicates.map((duplicate) => (
        <Card key={duplicate.incoming.point_uuid}>
          <ListRow title={`${t("surveyView.point")} ${duplicate.incoming.point_number}`} />
          <ModalFooter
            variant="confirm"
            cancel={{
              label: t("pointDuplicates.discard"),
              onPress: () => resolve(duplicate, "discard"),
              disabled: busyUuid !== null,
            }}
            confirm={{
              label: t("pointDuplicates.replace"),
              onPress: () => resolve(duplicate, "replace"),
              disabled: busyUuid !== null,
              busy: busyUuid === duplicate.incoming.point_uuid,
            }}
          />
        </Card>
      ))}
    </ModalSheet>
  );
};
