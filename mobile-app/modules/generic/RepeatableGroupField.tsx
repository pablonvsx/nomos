import React, { useState } from "react";
import { View, StyleSheet } from "react-native";
import type { DynamicGroupRule, LanguageCode } from "@/protocol-kernel/types";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { IconAction } from "@/components/ui/IconAction";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { spacing } from "@/constants/tokens";
import { useI18n } from "@/contexts/i18n-context";
import { DialogProvider } from "@/hooks/use-dialog";
import { useTokens } from "@/hooks/use-tokens";
import { GenericFieldRow } from "./GenericFieldRow";

interface Props {
  group: DynamicGroupRule;
  label: string;
  items: Record<string, unknown>[];
  onChange: (nextItems: Record<string, unknown>[]) => void;
  language: LanguageCode;
  projectId?: number;
  surveyPointId?: number;
}

/**
 * Generic, protocol-agnostic renderer for a ModuleSchema dynamic group
 * (variable-cardinality collection, e.g. custom-protocol "repeatable_group"
 * fields). Mirrors the add/edit/remove card+modal interaction pattern of
 * PAISAGEO's SoilProfileInput, but driven entirely by group.itemFields
 * instead of hardcoded soil fields.
 */
export function RepeatableGroupField({
  group,
  label,
  items,
  onChange,
  language,
  projectId,
  surveyPointId,
}: Props) {
  const tokens = useTokens();
  const { t } = useI18n();
  const [modalVisible, setModalVisible] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [draftItem, setDraftItem] = useState<Record<string, unknown>>({});

  const openAdd = () => {
    setEditingIndex(null);
    setDraftItem({});
    setModalVisible(true);
  };

  const openEdit = (index: number) => {
    setEditingIndex(index);
    setDraftItem(items[index] ?? {});
    setModalVisible(true);
  };

  const removeItem = (index: number) => {
    onChange(items.filter((_, i) => i !== index));
  };

  const removeEditedItem = () => {
    if (editingIndex !== null) removeItem(editingIndex);
    setModalVisible(false);
  };

  const saveItem = () => {
    if (editingIndex === null) {
      onChange([...items, draftItem]);
    } else {
      onChange(items.map((item, i) => (i === editingIndex ? draftItem : item)));
    }
    setModalVisible(false);
  };

  return (
    <View style={styles.container}>
      <AppText variant="small">{label}</AppText>

      {items.map((item, index) => (
        <Card key={index} style={[styles.itemCard, { backgroundColor: tokens.surfaceRaised }]}>
          <View style={styles.itemHeader}>
            <AppText variant="smallBold" style={styles.flex}>
              {label} {index + 1}
            </AppText>
            <IconAction icon="pencil" accessibilityLabel={t("common.edit")} onPress={() => openEdit(index)} />
            <IconAction
              icon="delete"
              color="danger"
              accessibilityLabel={t("common.delete")}
              onPress={() => removeItem(index)}
            />
          </View>
        </Card>
      ))}

      <Button
        variant="secondary"
        icon="plus"
        label={t("survey.addGroupItem", { label })}
        onPress={openAdd}
      />

      <ModalSheet
        visible={modalVisible}
        title={
          editingIndex === null
            ? t("survey.addGroupItem", { label })
            : `${label} ${editingIndex + 1}`
        }
        onDismiss={() => setModalVisible(false)}
        footer={
          <ModalFooter
            variant="form"
            confirm={{ label: t("common.save"), onPress: saveItem }}
            cancel={{ label: t("common.cancel"), onPress: () => setModalVisible(false) }}
          />
        }
      >
        {/* Paper renders Portal content as a sibling of the app tree, outside
            the root DialogProvider (app/_layout.tsx), so useAlertDialog() in
            PhotoInput/AudioNotesInput would throw here. A nested provider
            fixes that, and its own Portal mounts after this one, so alerts
            stack on top of the modal instead of behind it. */}
        <DialogProvider>
          <View>
            {group.itemFields.map((field) => (
              <GenericFieldRow
                key={field.id}
                field={field}
                value={draftItem[field.id]}
                onChange={(val) => setDraftItem((prev) => ({ ...prev, [field.id]: val }))}
                language={language}
                projectId={projectId}
                surveyPointId={surveyPointId}
              />
            ))}

            {editingIndex !== null && (
              <Button variant="destructive" label={t("common.remove")} onPress={removeEditedItem} />
            )}
          </View>
        </DialogProvider>
      </ModalSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.three, gap: spacing.two },
  itemCard: { paddingVertical: spacing.one, paddingRight: spacing.one },
  itemHeader: { flexDirection: "row", alignItems: "center" },
  flex: { flex: 1 },
});
