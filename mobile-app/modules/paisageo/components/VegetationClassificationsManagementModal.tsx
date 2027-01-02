import React, { useState, useCallback, useEffect } from "react";
import { View, StyleSheet } from "react-native";
import { ActivityIndicator } from "react-native-paper";

import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconAction } from "@/components/ui/IconAction";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { spacing } from "@/constants/tokens";
import { VegetationClassification } from "@/types/database";
import {
  getVegetationClassificationsByProject,
  deleteVegetationClassification,
} from "@/db/queries/vegetation-classifications";
import { useI18n } from "@/contexts/i18n-context";
import { countLabel } from "@/core/ui/count";
import { useAlertDialog, withDialogScope } from "@/hooks/use-dialog";
import { useTokens } from "@/hooks/use-tokens";
import VegetationClassesModal from "./VegetationClassesModal";

interface VegetationClassificationsManagementModalProps {
  projectId: number;
  visible: boolean;
  onClose: () => void;
  onClassificationsChanged?: () => void;
}

function VegetationClassificationsManagementModal({
  projectId,
  visible,
  onClose,
  onClassificationsChanged,
}: VegetationClassificationsManagementModalProps) {
  const tokens = useTokens();
  const { t } = useI18n();
  const { confirm, alert } = useAlertDialog();

  const [classifications, setClassifications] = useState<VegetationClassification[]>([]);
  const [loading, setLoading] = useState(false);
  const [classesModalVisible, setClassesModalVisible] = useState(false);
  const [editingClassification, setEditingClassification] = useState<VegetationClassification | null>(null);

  // Load classifications when modal opens
  useEffect(() => {
    if (!visible) return;

    const loadClassifications = async () => {
      setLoading(true);
      try {
        const data = await getVegetationClassificationsByProject(projectId);
        setClassifications(data);
      } catch (error) {
        console.error("Error loading vegetation classifications:", error);
        alert(t("common.error"), t("vegetationClassification.errorSavingClassification"));
      } finally {
        setLoading(false);
      }
    };

    loadClassifications();
  }, [visible, projectId, alert, t]);

  const handleCreateNew = useCallback(() => {
    setEditingClassification(null);
    setClassesModalVisible(true);
  }, []);

  const handleEdit = useCallback((classification: VegetationClassification) => {
    setEditingClassification(classification);
    setClassesModalVisible(true);
  }, []);

  const handleDelete = useCallback((classification: VegetationClassification) => {
    confirm(
      t("common.confirm"),
      `${t("common.delete")} "${classification.name}"?`,
      async () => {
        try {
          await deleteVegetationClassification(classification.id);
          // Reload classifications
          const data = await getVegetationClassificationsByProject(projectId);
          setClassifications(data);
          if (onClassificationsChanged) {
            onClassificationsChanged();
          }
        } catch (error) {
          console.error("Error deleting classification:", error);
          alert(t("common.error"), t("vegetationClassification.errorSavingClassification"));
        }
      }
    );
  }, [projectId, confirm, alert, t, onClassificationsChanged]);

  return (
    <>
      <ModalSheet
        visible={visible}
        title={t("vegetationClassification.manageClassifications")}
        onDismiss={onClose}
        close={{ onPress: onClose }}
        footer={
          <ModalFooter
            variant="form"
            confirm={{ label: t("common.add"), onPress: handleCreateNew }}
          />
        }
      >
        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator animating size="large" color={tokens.primary} />
          </View>
        ) : classifications.length === 0 ? (
          <EmptyState message={t("vegetationClassification.noCustomClassifications")} />
        ) : (
          classifications.map((item) => (
            <Card key={item.id} style={styles.card}>
              <View style={styles.info}>
                <AppText variant="smallBold">{item.name}</AppText>
                <AppText variant="small" color="textSecondary">
                  {countLabel(item.classes.length, t("vegetationClassification.classSingular"), t("vegetationClassification.classes"))}
                </AppText>
              </View>
              <IconAction
                icon="pencil"
                accessibilityLabel={t("common.edit")}
                onPress={() => handleEdit(item)}
              />
              <IconAction
                icon="delete"
                color="danger"
                accessibilityLabel={t("common.delete")}
                onPress={() => handleDelete(item)}
              />
            </Card>
          ))
        )}
      </ModalSheet>

      {/* Rendered after the sheet above, so it opens on top of it. */}
      <VegetationClassesModal
        projectId={projectId}
        visible={classesModalVisible}
        existingClassification={editingClassification}
        onClose={() => {
          setClassesModalVisible(false);
          setEditingClassification(null);
        }}
        onSave={() => {
          setClassesModalVisible(false);
          setEditingClassification(null);
          // Reload classifications
          getVegetationClassificationsByProject(projectId).then(data => {
            setClassifications(data);
            if (onClassificationsChanged) {
              onClassificationsChanged();
            }
          });
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  loading: {
    alignItems: "center",
    paddingVertical: spacing.four,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.one,
    paddingVertical: spacing.two,
    paddingRight: spacing.two,
  },
  info: {
    flex: 1,
  },
});

// Own dialog scope: the confirmations must show above the sheets.
export default withDialogScope(VegetationClassificationsManagementModal);
