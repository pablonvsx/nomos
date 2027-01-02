import { MaterialCommunityIcons } from "@expo/vector-icons";
import React, { useContext, useState } from "react";

import { DriveBackupRows, formatBackupDate } from "@/components/drive-sync/DriveBackupRows";
import { Card } from "@/components/ui/Card";
import { CollapsibleSection } from "@/components/ui/CollapsibleSection";
import { ListRow } from "@/components/ui/ListRow";
import { ReadingDensityContext } from "@/components/ui/ReadingDensityContext";
import { useI18n } from "@/contexts/i18n-context";
import { backupSummaryText, getPendingQueueBadge } from "@/core/drive-sync/backup-summary";
import type { BackupStatus } from "@/core/drive-sync/change-detection";
import { useTokens } from "@/hooks/use-tokens";

interface Props {
  projectStatus: BackupStatus | null;
  pointsStatus: BackupStatus | null;
  /** A backup is running (or its result is still on screen): no new one can start. */
  busy: boolean;
  onBackupProject: () => void;
  onBackupPoints: () => void;
  pendingCount: number;
  rejectedCount: number;
  showPendingApprovals: boolean;
  showRejectedPoints: boolean;
  onOpenPendingApprovals: () => void;
  onOpenRejectedPoints: () => void;
  /** Whether Drive runs in this build. Set only by the component gallery. */
  available?: boolean;
}

/**
 * Owner-only card that groups the Drive backup block and the point queue
 * (pending approvals, rejected points). It only presents: the screen owns the
 * backup operation, the handlers and the counts. Both levels start collapsed
 * every time the screen mounts; the open state is local and never persisted.
 */
export function BackupCollaborationCard({
  projectStatus,
  pointsStatus,
  busy,
  onBackupProject,
  onBackupPoints,
  pendingCount,
  rejectedCount,
  showPendingApprovals,
  showRejectedPoints,
  onOpenPendingApprovals,
  onOpenRejectedPoints,
  available,
}: Props) {
  const { t } = useI18n();
  const reading = useContext(ReadingDensityContext);
  const [expanded, setExpanded] = useState(false);
  const [queueExpanded, setQueueExpanded] = useState(false);

  const summary = backupSummaryText(projectStatus, pointsStatus, formatBackupDate);
  const badge = showPendingApprovals ? getPendingQueueBadge(pendingCount) : null;
  const showQueue = showPendingApprovals || showRejectedPoints;
  const queueCount = showPendingApprovals ? pendingCount : 0;

  return (
    <Card>
      <CollapsibleSection
        bordered={false}
        // It is the title of the card, and follows the other titles of a denser screen.
        titleVariant={reading ? "subtitle" : "smallBold"}
        title={t("backupCollaboration.title")}
        description={expanded ? undefined : t(summary.key, summary.params)}
        badge={badge ? t(badge.key, badge.params) : undefined}
        expanded={expanded}
        onToggle={() => setExpanded((value) => !value)}
      >
        <DriveBackupRows
          projectStatus={projectStatus}
          pointsStatus={pointsStatus}
          busy={busy}
          onBackupProject={onBackupProject}
          onBackupPoints={onBackupPoints}
          available={available}
        />

        {showQueue && (
          <CollapsibleSection
            title={t("backupCollaboration.queueTitle")}
            badge={queueCount > 0 ? String(queueCount) : undefined}
            expanded={queueExpanded}
            onToggle={() => setQueueExpanded((value) => !value)}
          >
            {showPendingApprovals && (
              <QueueRow
                label={`${t("pointApproval.pendingApprovalsTitle")} (${pendingCount})`}
                onPress={onOpenPendingApprovals}
              />
            )}
            {showRejectedPoints && (
              <QueueRow
                label={`${t("pointApproval.rejectedPointsTitle")} (${rejectedCount})`}
                onPress={onOpenRejectedPoints}
              />
            )}
          </CollapsibleSection>
        )}
      </CollapsibleSection>
    </Card>
  );
}

function QueueRow({ label, onPress }: { label: string; onPress: () => void }) {
  const tokens = useTokens();
  return (
    <ListRow
      title={label}
      right={<MaterialCommunityIcons name="chevron-right" size={24} color={tokens.textSecondary} />}
      onPress={onPress}
    />
  );
}
