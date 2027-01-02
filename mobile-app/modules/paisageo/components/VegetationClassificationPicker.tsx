import React, { useState, useEffect, useCallback } from "react";
import { View, StyleSheet } from "react-native";
import { ActivityIndicator } from "react-native-paper";

import { EmptyState } from "@/components/ui/EmptyState";
import { ListRow } from "@/components/ui/ListRow";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { spacing } from "@/constants/tokens";
import {
  getVegetationClassificationsByProject,
  setActiveVegetationClassification,
  getActiveVegetationClassificationConfig,
} from "@/db/queries/vegetation-classifications";
import { VegetationClassification } from "@/types/database";
import { useI18n } from "@/contexts/i18n-context";
import { countLabel } from "@/core/ui/count";
import { useTokens } from "@/hooks/use-tokens";

interface VegetationClassificationPickerProps {
  projectId: number;
  visible: boolean;
  onClose: () => void;
  onConfigChange?: () => void;
}

export default function VegetationClassificationPicker({
  projectId,
  visible,
  onClose,
  onConfigChange,
}: VegetationClassificationPickerProps) {
  const tokens = useTokens();
  const { t } = useI18n();

  const [selectedClassificationId, setSelectedClassificationId] = useState<number | null>(null);
  const [customClassifications, setCustomClassifications] = useState<VegetationClassification[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Load current selection and classifications when modal opens
  useEffect(() => {
    if (!visible) return;

    const loadData = async () => {
      setLoading(true);
      try {
        // Get current selection
        const config = await getActiveVegetationClassificationConfig(projectId);
        if (config && config.type === "custom") {
          setSelectedClassificationId(config.classificationId);
        }

        // Get all classifications
        const classifications = await getVegetationClassificationsByProject(projectId);
        setCustomClassifications(classifications);
      } catch (error) {
        console.error("Error loading vegetation classifications:", error);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [visible, projectId]);

  const handleSave = useCallback(async () => {
    if (!selectedClassificationId) return;

    setSaving(true);
    try {
      await setActiveVegetationClassification(projectId, selectedClassificationId, "custom");

      if (onConfigChange) {
        onConfigChange();
      }

      onClose();
    } catch (error) {
      console.error("Error saving vegetation classification:", error);
    } finally {
      setSaving(false);
    }
  }, [projectId, selectedClassificationId, onClose, onConfigChange]);

  return (
    <ModalSheet
      visible={visible}
      title={t("vegetationClassification.selectClassification")}
      onDismiss={onClose}
      close={{ onPress: onClose, disabled: saving }}
      footer={
        <ModalFooter
          variant="form"
          confirm={{
            label: t("common.save"),
            onPress: handleSave,
            busy: saving,
            disabled: loading || !selectedClassificationId,
          }}
        />
      }
    >
      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator animating size="large" color={tokens.primary} />
        </View>
      ) : customClassifications.length === 0 ? (
        <EmptyState message={t("vegetationClassification.noCustomClassifications")} />
      ) : (
        <View>
          {customClassifications.map((item) => (
            <ListRow
              key={item.id}
              title={item.name}
              description={countLabel(item.classes.length, t("vegetationClassification.classSingular"), t("vegetationClassification.classes"))}
              indicator="radio"
              checked={selectedClassificationId === item.id}
              onPress={() => setSelectedClassificationId(item.id)}
            />
          ))}
        </View>
      )}
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  loading: {
    alignItems: "center",
    paddingVertical: spacing.four,
  },
});
