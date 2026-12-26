import React, { useCallback, useState } from "react";
import { View, StyleSheet } from "react-native";
import { ActivityIndicator } from "react-native-paper";
import { AppText } from "@/components/ui/AppText";
import { useLocalSearchParams, useFocusEffect, useRouter, Stack } from "expo-router";
import { useAlertDialog } from "@/hooks/use-dialog";
import { useI18n } from "@/contexts/i18n-context";
import { useBottomContentPadding } from "@/hooks/use-bottom-content-padding";
import { getRejectedPointsByProject, returnPointToPending } from "@/db/queries/points";
import { deletePointPermanently } from "@/core/points/delete-point-media";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ResponsiveList } from "@/components/ui/ResponsiveList";
import { maxWidth, spacing } from "@/constants/tokens";
import { useTokens } from "@/hooks/use-tokens";
import { useMapData } from "@/contexts/map-data-context";
import { getProjectById } from "@/db/queries/projects";
import { getProjectActionVisibility } from "@/core/project-sharing/action-visibility";
import type { Point } from "@/types/database";
import { getPointDisplayLabel } from "@/core/points/point-label";

export default function ProjectRejectedScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { clearMapData } = useMapData();
  const tokens = useTokens();
  const { t } = useI18n();
  const { alert, confirm } = useAlertDialog();
  const bottomPadding = useBottomContentPadding();

  const [points, setPoints] = useState<Point[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      // Owner-only area (section 10.0): never show it for a collaborator copy,
      // even if the route is reached directly.
      const project = await getProjectById(parseInt(id));
      if (!getProjectActionVisibility(project?.collaboration_role).rejectedPoints) {
        router.back();
        return;
      }
      const rows = await getRejectedPointsByProject(parseInt(id));
      setPoints(rows);
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const handleDelete = (point: Point) => {
    confirm(
      t("pointApproval.deletePermanently"),
      t("pointApproval.deletePermanentlyConfirm"),
      async () => {
        setBusyId(point.id);
        try {
          await deletePointPermanently(point);
          setPoints((prev) => prev.filter((p) => p.id !== point.id));
        } catch (error) {
          console.error("Error deleting rejected point:", error);
          alert(t("common.error"), t("pointApproval.errorDeleting"));
        } finally {
          setBusyId(null);
        }
      },
      () => {},
      t("common.delete"),
      t("common.cancel"),
      true,
    );
  };

  // A point rejected by mistake goes back to the approval queue (no confirmation: it can be rejected again).
  const handleReturnToQueue = async (point: Point) => {
    setBusyId(point.id);
    try {
      const ok = await returnPointToPending(point.id);
      if (!ok) throw new Error("returnPointToPending failed");
      setPoints((prev) => prev.filter((p) => p.id !== point.id));
      alert(t("common.success"), t("pointApproval.returnedToQueue"));
    } catch (error) {
      console.error("Error returning point to the approval queue:", error);
      alert(t("common.error"), t("pointApproval.errorReturning"));
    } finally {
      setBusyId(null);
    }
  };

  // Read-only details (no edit actions): see what was rejected and why.
  const openPointDetails = (point: Point) => {
    router.push(`/survey-point-details/${point.id}?projectId=${id}` as any);
  };

  const renderItem = ({ item }: { item: Point }) => (
    <Card title={getPointDisplayLabel(item)} onPress={() => openPointDetails(item)}>
      {item.rejection_reason ? (
        <AppText variant="small" color="textSecondary">
          {item.rejection_reason}
        </AppText>
      ) : null}
      <Button
        variant="secondary"
        icon="eye-outline"
        label={t("pointApproval.viewPointData")}
        onPress={() => openPointDetails(item)}
        disabled={busyId !== null}
      />
      <Button
        variant="secondary"
        icon="undo"
        label={t("pointApproval.returnToQueue")}
        onPress={() => handleReturnToQueue(item)}
        busy={busyId === item.id}
        disabled={busyId !== null}
      />
      <Button
        variant="destructive"
        label={t("pointApproval.deletePermanently")}
        onPress={() => handleDelete(item)}
        busy={busyId === item.id}
        disabled={busyId !== null}
      />
    </Card>
  );

  return (
    <View style={[styles.container, { backgroundColor: tokens.background }]}>
      <Stack.Screen options={{ title: t("pointApproval.rejectedPointsTitle"), headerBackTitle: "" }} />

      {isLoading ? (
        <ActivityIndicator animating size="large" color={tokens.primary} style={styles.loading} />
      ) : (
        <ResponsiveList
          data={points}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
          ListEmptyComponent={<EmptyState message={t("pointApproval.noRejected")} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loading: { marginTop: spacing.six },
  // The same column as ui/Screen, around a virtualized list.
  content: {
    width: "100%",
    maxWidth: maxWidth.screen,
    alignSelf: "center",
    padding: spacing.three,
    gap: spacing.three,
  },
});
