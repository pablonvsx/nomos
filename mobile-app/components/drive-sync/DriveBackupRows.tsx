import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Button, type IconName } from "@/components/ui/Button";
import { spacing } from "@/constants/tokens";
import { useI18n } from "@/contexts/i18n-context";
import { backupStatusText, isBackupActionEnabled } from "@/core/drive-sync/backup-status-text";
import type { BackupStatus } from "@/core/drive-sync/change-detection";
import { driveAvailable } from "@/core/platform/native-features";
import { useTokens } from "@/hooks/use-tokens";

interface Props {
  projectStatus: BackupStatus | null;
  pointsStatus: BackupStatus | null;
  /** A backup is running (or its result is still on screen): no new one can start. */
  busy: boolean;
  onBackupProject: () => void;
  onBackupPoints: () => void;
  /** Whether Drive runs in this build. Set only by the component gallery. */
  available?: boolean;
}

export function formatBackupDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString();
}

/**
 * Owner-only "Backup no Drive" block, shown inside BackupCollaborationCard:
 * one row per backup scope, with its status and its button.
 */
export function DriveBackupRows({
  projectStatus,
  pointsStatus,
  busy,
  onBackupProject,
  onBackupPoints,
  available = driveAvailable,
}: Props) {
  const tokens = useTokens();
  const { t } = useI18n();

  const rows: { icon: IconName; title: string; status: BackupStatus | null; onPress: () => void }[] = [
    { icon: "folder-cog-outline", title: t("driveBackup.scopeProject"), status: projectStatus, onPress: onBackupProject },
    { icon: "map-marker-multiple-outline", title: t("driveBackup.scopePoints"), status: pointsStatus, onPress: onBackupPoints },
  ];

  return (
    <View style={styles.block}>
      <AppText variant="caption" style={styles.heading}>
        {t("driveBackup.cardTitle")}
      </AppText>
      {!available && (
        <AppText variant="small" color="textSecondary">
          {t("common.unavailableInExpoGo")}
        </AppText>
      )}
      {rows.map((row) => {
        const text = backupStatusText(row.status, formatBackupDate);
        return (
          <View key={row.title} style={styles.row}>
            <View style={styles.rowInfo}>
              <View style={styles.rowTitle}>
                <MaterialCommunityIcons name={row.icon} size={20} color={tokens.textSecondary} />
                <AppText variant="small" style={styles.rowTitleText}>
                  {row.title}
                </AppText>
              </View>
              <AppText variant="caption" color="textSecondary">
                {t(text.key, text.params)}
              </AppText>
            </View>
            <Button
              variant="secondary"
              label={t("driveBackup.backupButton")}
              onPress={row.onPress}
              disabled={!available || busy || !isBackupActionEnabled(row.status)}
            />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.two },
  heading: { fontWeight: "700" },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.three },
  rowInfo: { flex: 1, gap: spacing.half },
  rowTitle: { flexDirection: "row", alignItems: "center", gap: spacing.two },
  rowTitleText: { flexShrink: 1 },
});
