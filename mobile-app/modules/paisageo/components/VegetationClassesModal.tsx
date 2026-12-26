import React, { useState, useCallback } from "react";
import { View, StyleSheet } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconAction } from "@/components/ui/IconAction";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { TextField } from "@/components/ui/TextField";
import { spacing } from "@/constants/tokens";
import { VegetationClass, VegetationClassification } from "@/types/database";
import {
  createVegetationClassification,
  updateVegetationClassification,
} from "@/db/queries/vegetation-classifications";
import { useI18n } from "@/contexts/i18n-context";
import { useAlertDialog, withDialogScope } from "@/hooks/use-dialog";

interface VegetationClassesModalProps {
  projectId: number;
  visible: boolean;
  existingClassification?: VegetationClassification | null;
  onClose: () => void;
  onSave?: (classification: VegetationClassification) => void;
}

interface EditingClass extends VegetationClass {
  isNew?: boolean;
}

const generateClassId = () => `class_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

function VegetationClassesModal({
  projectId,
  visible,
  existingClassification,
  onClose,
  onSave,
}: VegetationClassesModalProps) {
  const { t } = useI18n();
  const { confirm, alert } = useAlertDialog();

  const [classificationName, setClassificationName] = useState("");
  const [classes, setClasses] = useState<EditingClass[]>([]);
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [editingClassName, setEditingClassName] = useState("");
  const [editingClassDescription, setEditingClassDescription] = useState("");
  const [saving, setSaving] = useState(false);

  // Initialize with existing data when modal opens
  React.useEffect(() => {
    if (visible) {
      if (existingClassification) {
        setClassificationName(existingClassification.name);
        setClasses(
          existingClassification.classes.map(c => ({
            ...c,
            isNew: false,
          }))
        );
      } else {
        setClassificationName("");
        setClasses([]);
      }
      setEditingClassId(null);
    }
  }, [visible, existingClassification]);

  const handleAddClass = useCallback(() => {
    const newClass: EditingClass = {
      id: generateClassId(),
      name: "",
      description: "",
      isNew: true,
    };
    setClasses([...classes, newClass]);
    setEditingClassId(newClass.id);
    setEditingClassName("");
    setEditingClassDescription("");
  }, [classes]);

  const handleEditClass = useCallback((classItem: EditingClass) => {
    setEditingClassId(classItem.id);
    setEditingClassName(classItem.name);
    setEditingClassDescription(classItem.description || "");
  }, []);

  const handleSaveClassEdit = useCallback(() => {
    if (!editingClassName.trim()) {
      alert(t("common.warning"), t("vegetationClassification.classNameRequired"));
      return;
    }

    setClasses(
      classes.map(c =>
        c.id === editingClassId
          ? {
              ...c,
              name: editingClassName.trim(),
              description: editingClassDescription.trim(),
              isNew: false,
            }
          : c
      )
    );
    setEditingClassId(null);
  }, [classes, editingClassId, editingClassName, editingClassDescription, alert, t]);

  const handleDeleteClass = useCallback((classId: string) => {
    confirm(
      t("common.confirm"),
      t("vegetationClassification.deleteClassConfirmation"),
      () => {
        setClasses(classes.filter(c => c.id !== classId));
        if (editingClassId === classId) {
          setEditingClassId(null);
        }
      }
    );
  }, [classes, editingClassId, confirm, t]);

  const handleSaveClassification = useCallback(async () => {
    if (!classificationName.trim()) {
      alert(t("common.warning"), t("vegetationClassification.classificationNameRequired"));
      return;
    }

    if (classes.length === 0) {
      alert(t("common.warning"), t("vegetationClassification.mustHaveAtLeastOneClass"));
      return;
    }

    // Save any pending edit
    if (editingClassId !== null) {
      handleSaveClassEdit();
      return;
    }

    setSaving(true);
    try {
      const classesData = classes.map(({ isNew, ...rest }) => rest);

      let result;
      if (existingClassification) {
        const success = await updateVegetationClassification(
          existingClassification.id,
          classificationName.trim(),
          classesData
        );
        result = success ? existingClassification : null;
      } else {
        const classificationId = await createVegetationClassification(
          projectId,
          classificationName.trim(),
          classesData
        );
        result = classificationId ? { id: classificationId } : null;
      }

      if (result && onSave) {
        onSave({
          id: result.id || existingClassification?.id || 0,
          project_id: projectId,
          name: classificationName.trim(),
          classes: classesData,
          created_at: existingClassification?.created_at || new Date().toISOString(),
          last_updated: new Date().toISOString(),
        });
      }

      onClose();
    } catch (error) {
      console.error("Error saving vegetation classification:", error);
      alert(t("common.error"), t("vegetationClassification.errorSavingClassification"));
    } finally {
      setSaving(false);
    }
  }, [
    projectId,
    classificationName,
    classes,
    existingClassification,
    editingClassId,
    handleSaveClassEdit,
    onSave,
    onClose,
    alert,
    t,
  ]);

  return (
    <ModalSheet
      visible={visible}
      title={t("vegetationClassification.manageClasses")}
      onDismiss={onClose}
      footer={
        <ModalFooter
          variant="form"
          confirm={{ label: t("common.save"), onPress: handleSaveClassification, busy: saving }}
          cancel={{ label: t("common.cancel"), onPress: onClose }}
        />
      }
    >
      {/* Classification Name */}
      {!editingClassId && (
        <TextField
          label={t("vegetationClassification.classificationName")}
          value={classificationName}
          onChangeText={setClassificationName}
          editable={!saving}
        />
      )}

      {/* Classes List */}
      <AppText variant="smallBold">{t("vegetationClassification.vegetationClasses")}</AppText>

      {editingClassId ? (
        // Edit Form
        <Card selected>
          <TextField
            label={t("vegetationClassification.className")}
            value={editingClassName}
            onChangeText={setEditingClassName}
            editable={!saving}
          />
          <TextField
            label={t("vegetationClassification.classDescription")}
            value={editingClassDescription}
            onChangeText={setEditingClassDescription}
            multiline
            editable={!saving}
          />
          <View style={styles.formButtons}>
            <Button
              variant="link"
              label={t("common.cancel")}
              onPress={() => setEditingClassId(null)}
              disabled={saving}
            />
            <Button label={t("common.save")} onPress={handleSaveClassEdit} disabled={saving} />
          </View>
        </Card>
      ) : classes.length === 0 ? (
        <EmptyState message={t("vegetationClassification.noClassesAdded")} />
      ) : (
        classes.map((item) => (
          <Card key={item.id} style={styles.classCard}>
            <View style={styles.classInfo}>
              <AppText variant="smallBold">{item.name}</AppText>
              {item.description ? (
                <AppText variant="small" color="textSecondary">
                  {item.description}
                </AppText>
              ) : null}
            </View>
            <IconAction
              icon="pencil"
              accessibilityLabel={t("common.edit")}
              onPress={() => handleEditClass(item)}
              disabled={saving}
            />
            <IconAction
              icon="delete"
              color="danger"
              accessibilityLabel={t("common.delete")}
              onPress={() => handleDeleteClass(item.id)}
              disabled={saving}
            />
          </Card>
        ))
      )}

      {!editingClassId && (
        <Button
          variant="secondary"
          icon="plus"
          label={t("vegetationClassification.addClass")}
          onPress={handleAddClass}
          disabled={saving}
        />
      )}
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  formButtons: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: spacing.two,
  },
  classCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.one,
    paddingVertical: spacing.two,
    paddingRight: spacing.two,
  },
  classInfo: {
    flex: 1,
  },
});

// Own dialog scope: its alerts and confirmations must show above its sheet.
export default withDialogScope(VegetationClassesModal);
