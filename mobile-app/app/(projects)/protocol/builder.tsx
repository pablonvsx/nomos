// src/app/protocol/builder.tsx
/**
 * Protocol Builder Screen - Create/Edit custom protocols
 * Form builder interface similar to Google Forms
 */

import { ScientificModulePickerDialog } from "@/components/protocol/ScientificModulePickerDialog";
import React, { useState, useEffect, useMemo, useCallback, memo } from "react";
import { View, StyleSheet } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Stack, useLocalSearchParams, usePreventRemove, useRouter } from "expo-router";

import { AppText } from "@/components/ui/AppText";
import { Button, type IconName } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip, ChipGroup } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconAction } from "@/components/ui/IconAction";
import { ListRow } from "@/components/ui/ListRow";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { Screen } from "@/components/ui/Screen";
import { TextField } from "@/components/ui/TextField";
import { spacing } from "@/constants/tokens";
import { useI18n } from "@/contexts/i18n-context";
import { useAlertDialog } from "@/hooks/use-dialog";
import { useStableTextInput } from "@/hooks/use-stable-text-input";
import { useTokens } from "@/hooks/use-tokens";
import {
  createCustomProtocol,
  updateCustomProtocol,
  getCustomProtocolById,
} from "@/db/queries/custom-protocols";
import {
  CustomFieldConfig,
  CustomSection,
  CustomProtocolSchema,
  CustomFieldType,
  CustomFieldOption,
  SharedModuleRef,
} from "@/types/database";
import OptionsListInput from "@/modules/custom/components/OptionsListInput";
import { slugifyFieldKey, collectFieldKeys } from "@/modules/custom/slugify-field-key";
import { serializeProtocolDraft } from "@/modules/custom/protocol-draft";
import { validateProtocolDraft } from "@/modules/custom/protocol-validation";
import {
  getFieldTypeOptions,
  getItemFieldTypeOptions,
  FieldTypeOption,
  CURATED_UNITS,
} from "@/modules/custom/config/field-types";
import {
  listBuilderAttachableModules,
  SharedModuleCatalogEntry,
} from "@/modules/registry";

export default function ProtocolBuilderScreen() {
  const router = useRouter();
  const { t, currentLanguage } = useI18n();
  const { alert, confirm } = useAlertDialog();
  const tokens = useTokens();
  const params = useLocalSearchParams();
  const protocolId = params.id ? Number(params.id) : undefined;

  // Helper to get field type config with translated label
  const getFieldTypes = () => getFieldTypeOptions(t);

  const [protocolName, setProtocolName] = useState("");
  const [protocolTheme, setProtocolTheme] = useState("");
  const [protocolDescription, setProtocolDescription] = useState("");
  const [collectionInstructions, setCollectionInstructions] = useState("");
  const [sections, setSections] = useState<CustomSection[]>([]);
  const [saving, setSaving] = useState(false);

  // Unsaved changes: the draft as it was opened, and the sections holding text
  // that is only written to the draft when the field loses the focus.
  const [baseline, setBaseline] = useState<string | null>(null);
  const [released, setReleased] = useState(false);
  const [pendingSections, setPendingSections] = useState<ReadonlySet<string>>(() => new Set());
  const handlePendingText = useCallback((sectionId: string, pending: boolean) => {
    setPendingSections((current) => {
      if (current.has(sectionId) === pending) return current;
      const next = new Set(current);
      if (pending) next.add(sectionId);
      else next.delete(sectionId);
      return next;
    });
  }, []);

  // Dialog states
  const [addFieldDialog, setAddFieldDialog] = useState(false);
  const [editFieldDialog, setEditFieldDialog] = useState(false);
  const [addModuleDialog, setAddModuleDialog] = useState(false);
  const [currentSection, setCurrentSection] = useState<string | null>(null);
  const [currentFieldIndex, setCurrentFieldIndex] = useState<number | null>(
    null,
  );
  const [fieldFormData, setFieldFormData] = useState<
    Partial<CustomFieldConfig>
  >({});

  // Separate effect for initial load
  useEffect(() => {
    if (protocolId) {
      loadProtocol();
    } else {
      // Start with one empty section
      const initial = addNewSection();
      setBaseline(
        serializeProtocolDraft({
          name: "",
          theme: "",
          description: "",
          collectionInstructions: "",
          sections: initial,
        }),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [protocolId]);

  const loadProtocol = async () => {
    if (!protocolId) return;

    try {
      const protocol = await getCustomProtocolById(protocolId);
      if (protocol) {
        setProtocolName(protocol.name);
        setProtocolTheme(protocol.theme || "");
        setProtocolDescription(protocol.description || "");
        setCollectionInstructions(protocol.collection_instructions || "");
        setSections(protocol.schema.sections);
        setBaseline(
          serializeProtocolDraft({
            name: protocol.name,
            theme: protocol.theme || "",
            description: protocol.description || "",
            collectionInstructions: protocol.collection_instructions || "",
            sections: protocol.schema.sections,
          }),
        );
      }
    } catch (error) {
      console.error("Error loading protocol:", error);
      alert(t("common.error"), t("protocol.errorLoadingProtocol"));
    }
  };

  const addNewSection = () => {
    const newSection: CustomSection = {
      id: `section_${Date.now()}`,
      title: "",
      fields: [],
    };
    const next = [...sections, newSection];
    setSections(next);
    return next;
  };

  // Modules already attached to this protocol - filters them out of the
  // "attach scientific module" picker, since each shared module can only be
  // attached once (its id doubles as the section id).
  const attachedModuleRefs = sections
    .map((s) => s.moduleRef)
    .filter((ref): ref is SharedModuleRef => !!ref);
  const availableSharedModules = listBuilderAttachableModules().filter(
    (entry) => !attachedModuleRefs.includes(entry.descriptor.id as SharedModuleRef),
  );

  const addSharedModuleSection = (entry: SharedModuleCatalogEntry) => {
    const lang = (currentLanguage as string) ?? "pt";
    const newSection: CustomSection = {
      id: entry.descriptor.id,
      title: entry.descriptor.title[lang] ?? entry.descriptor.title.pt ?? entry.descriptor.id,
      fields: [],
      moduleRef: entry.descriptor.id as SharedModuleRef,
    };
    setSections([...sections, newSection]);
    setAddModuleDialog(false);
  };

  const updateSection = (
    sectionId: string,
    updates: Partial<CustomSection>,
  ) => {
    setSections(
      sections.map((s) => (s.id === sectionId ? { ...s, ...updates } : s)),
    );
  };

  const deleteSection = (sectionId: string) => {
    confirm(
      t("protocol.deleteSection"),
      t("protocol.deleteSectionConfirm"),
      () => setSections(sections.filter((s) => s.id !== sectionId)),
      () => {},
      t("common.delete"),
      t("common.cancel"),
    );
  };

  const openAddFieldDialog = (sectionId: string) => {
    setCurrentSection(sectionId);
    setCurrentFieldIndex(null);
    setFieldFormData({
      key: `field_${Date.now()}`,
      label: "",
      required: false,
      // Don't set type yet - let user choose
    });
    setAddFieldDialog(true);
  };

  const openEditFieldDialog = (sectionId: string, fieldIndex: number) => {
    const section = sections.find((s) => s.id === sectionId);
    if (!section) return;

    setCurrentSection(sectionId);
    setCurrentFieldIndex(fieldIndex);
    setFieldFormData(section.fields[fieldIndex]);
    setEditFieldDialog(true);
  };

  const saveField = (data: Partial<CustomFieldConfig>) => {
    if (!currentSection || !data.label || !data.type) return;

    const isNewField = currentFieldIndex === null;
    const key = isNewField
      ? slugifyFieldKey(data.label, collectFieldKeys(sections))
      : (data.key as string); // editing: keep the existing key frozen

    const newField: CustomFieldConfig = {
      key,
      type: data.type as CustomFieldType,
      label: data.label,
      description: data.description,
      required: data.required || false,
      options: data.options,
      min: data.min,
      max: data.max,
      unit: data.unit,
      default_value: data.default_value,
      itemFields: data.type === "repeatable_group" ? data.itemFields : undefined,
    };

    setSections(
      sections.map((section) => {
        if (section.id !== currentSection) return section;

        const newFields = [...section.fields];
        if (currentFieldIndex !== null) {
          // Edit existing field
          newFields[currentFieldIndex] = newField;
        } else {
          // Add new field
          newFields.push(newField);
        }

        return { ...section, fields: newFields };
      }),
    );

    setAddFieldDialog(false);
    setEditFieldDialog(false);
    setFieldFormData({});
  };

  const deleteField = (sectionId: string, fieldIndex: number) => {
    confirm(
      t("protocol.deleteField"),
      t("protocol.deleteFieldConfirm"),
      () => {
        setSections(
          sections.map((section) => {
            if (section.id !== sectionId) return section;
            return {
              ...section,
              fields: section.fields.filter((_, index) => index !== fieldIndex),
            };
          }),
        );
      },
      () => {},
      t("common.delete"),
      t("common.cancel"),
    );
  };

  const hasUnsavedChanges =
    !released &&
    baseline !== null &&
    (pendingSections.size > 0 ||
      serializeProtocolDraft({
        name: protocolName,
        theme: protocolTheme,
        description: protocolDescription,
        collectionInstructions,
        sections,
      }) !== baseline);

  // Covers the header arrow, the Android back button and the back gesture.
  const allowLeaving = usePreventRemove(hasUnsavedChanges, ({ repeat }) => {
    confirm(
      t("protocol.discardChangesTitle"),
      t("protocol.discardChangesMessage"),
      () => {
        setReleased(true);
        repeat();
      },
      () => {},
      t("protocol.discardChanges"),
      t("protocol.keepEditing"),
      true,
    );
  });

  // The rules live in a pure module (shared with the protocol-file import and
  // covered by tests); this only shows the first error found.
  const validateProtocol = (): boolean => {
    const error = validateProtocolDraft({
      name: protocolName,
      theme: protocolTheme,
      sections,
    });
    if (error) {
      alert(t("common.error"), t(error.key, error.params));
      return false;
    }
    return true;
  };

  const handleSave = async () => {
    if (!validateProtocol()) return;

    try {
      setSaving(true);

      const schema: CustomProtocolSchema = {
        sections,
        metadata: {
          version: "1.0",
          created_by: "user", // placeholder author: there is no user system yet
        },
      };

      if (protocolId) {
        await updateCustomProtocol(protocolId, {
          name: protocolName,
          theme: protocolTheme,
          description: protocolDescription,
          collection_instructions: collectionInstructions,
          schema,
        });
        alert(t("common.success"), t("protocol.protocolUpdated"));
      } else {
        await createCustomProtocol(
          protocolName,
          schema,
          protocolTheme,
          protocolDescription,
          collectionInstructions,
        );
        alert(t("common.success"), t("protocol.protocolCreated"));
      }

      // Saved: leaving must not ask to discard.
      setReleased(true);
      allowLeaving();
      router.back();
    } catch (error) {
      console.error("Error saving protocol:", error);
      alert(t("common.error"), t("protocol.errorSavingProtocol"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: protocolId
            ? t("protocol.editProtocol")
            : t("protocol.createProtocol"),
        }}
      />

      <Screen>
        {/* Recommendation / guidance card. Content is a placeholder for now
            (Pablo will elaborate it later) - just needs to exist here at
            the top so the section has a fixed place in the layout. */}
        <Card style={{ backgroundColor: tokens.primaryContainer }}>
          <View style={styles.guidanceTitle}>
            <MaterialCommunityIcons name="lightbulb-outline" size={20} color={tokens.onPrimaryContainer} />
            <AppText variant="subtitle" color="onPrimaryContainer" style={styles.flex}>
              {t("protocol.recommendationTitle")}
            </AppText>
          </View>
          <AppText variant="small" color="onPrimaryContainer">
            {t("protocol.recommendationText")}
          </AppText>
        </Card>

        {/* Protocol Info */}
        <Card title={t("protocol.protocolInfoTitle")}>
          <TextField
            label={t("protocol.protocolName") + " *"}
            value={protocolName}
            onChangeText={setProtocolName}
            placeholder={t("protocol.protocolNamePlaceholder")}
            autoComplete="off"
            importantForAutofill="no"
          />
          <TextField
            label={t("protocol.theme") + " *"}
            value={protocolTheme}
            onChangeText={setProtocolTheme}
            placeholder={t("protocol.themePlaceholder")}
            autoComplete="off"
            importantForAutofill="no"
          />
          <TextField
            label={t("protocol.description")}
            value={protocolDescription}
            onChangeText={setProtocolDescription}
            placeholder={t("protocol.descriptionPlaceholder")}
            multiline
            autoComplete="off"
            importantForAutofill="no"
          />
          <TextField
            label={t("protocol.collectionInstructions")}
            value={collectionInstructions}
            onChangeText={setCollectionInstructions}
            placeholder={t("protocol.collectionInstructionsPlaceholder")}
            multiline
            autoComplete="off"
            importantForAutofill="no"
          />
        </Card>

        {/* Sections */}
        {sections.map((section, sectionIndex) => (
          <SectionCard
            key={section.id}
            section={section}
            sectionIndex={sectionIndex}
            onUpdate={(updates: Partial<CustomSection>) =>
              updateSection(section.id, updates)
            }
            onDelete={() => deleteSection(section.id)}
            onAddField={() => openAddFieldDialog(section.id)}
            onEditField={(fieldIndex: number) =>
              openEditFieldDialog(section.id, fieldIndex)
            }
            onDeleteField={(fieldIndex: number) =>
              deleteField(section.id, fieldIndex)
            }
            onPendingText={handlePendingText}
            getFieldTypes={getFieldTypes}
            t={t}
          />
        ))}

        <Button
          variant="secondary"
          icon="plus"
          label={t("protocol.addSection")}
          onPress={addNewSection}
        />
        <Button
          variant="secondary"
          icon="flask-outline"
          label={t("protocol.addScientificModule")}
          onPress={() => setAddModuleDialog(true)}
          disabled={availableSharedModules.length === 0}
        />
        <Button
          icon="content-save"
          label={protocolId ? t("protocol.updateProtocol") : t("protocol.createProtocol")}
          onPress={handleSave}
          busy={saving}
        />
      </Screen>

      {/* Field Form Dialog */}
      <FieldFormDialog
        visible={addFieldDialog || editFieldDialog}
        onDismiss={() => {
          setAddFieldDialog(false);
          setEditFieldDialog(false);
        }}
        onSave={saveField}
        fieldData={fieldFormData}
        onFieldDataChange={setFieldFormData}
        isEdit={editFieldDialog}
        getFieldTypes={getFieldTypes}
        t={t}
      />

      {/* Add Scientific Module Dialog */}
      {addModuleDialog && (
        <ScientificModulePickerDialog
          visible={addModuleDialog}
          onDismiss={() => setAddModuleDialog(false)}
          modules={availableSharedModules}
          lang={(currentLanguage as string) ?? "pt"}
          onSelect={addSharedModuleSection}
          t={t}
        />
      )}
    </>
  );
}

// A field of a section, or a sub-field of a group, with its edit and delete buttons.
function FieldRow({ field, fieldType, onEdit, onDelete, t }: any) {
  return (
    <ListRow
      icon={(fieldType?.icon || "help-circle-outline") as IconName}
      title={field.required ? `${field.label} *` : field.label}
      description={fieldType?.label || field.type}
      right={
        <View style={styles.fieldActions}>
          <IconAction icon="pencil" accessibilityLabel={t("common.edit")} onPress={onEdit} />
          <IconAction icon="delete" color="danger" accessibilityLabel={t("common.delete")} onPress={onDelete} />
        </View>
      }
    />
  );
}

// Section Card Component
function SectionCard({
  section,
  sectionIndex,
  onUpdate,
  onDelete,
  onAddField,
  onEditField,
  onDeleteField,
  onPendingText,
  getFieldTypes,
  t,
}: any) {
  const [localTitle, setLocalTitle] = useState(section.title);
  const [localDescription, setLocalDescription] = useState(
    section.description || "",
  );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const fieldTypes = useMemo(() => getFieldTypes(), [t]);

  // Update local state when section changes from outside
  useEffect(() => {
    setLocalTitle(section.title);
    setLocalDescription(section.description || "");
  }, [section.id, section.title, section.description]);

  const handleTitleBlur = () => {
    if (localTitle !== section.title) {
      onUpdate({ title: localTitle });
    }
  };

  const handleDescriptionBlur = () => {
    if (localDescription !== section.description) {
      onUpdate({ description: localDescription });
    }
  };

  // Tells the screen while there is typed text that blur has not written yet.
  const pendingText =
    localTitle !== section.title || localDescription !== (section.description || "");
  useEffect(() => {
    onPendingText(section.id, pendingText);
  }, [section.id, pendingText, onPendingText]);
  useEffect(() => () => onPendingText(section.id, false), [section.id, onPendingText]);

  const deleteButton = (
    <IconAction
      icon="delete"
      color="danger"
      accessibilityLabel={t("protocol.deleteSection")}
      onPress={onDelete}
    />
  );

  // Prefab scientific module sections (moduleRef set) have a fixed identity
  // owned by the shared module's ModuleDescriptor/renderer - the real
  // renderers ignore CustomSection.title entirely, so it's shown read-only
  // instead of editable, and there's no field list to manage here.
  if (section.moduleRef) {
    return (
      <Card>
        <View style={styles.sectionHeader}>
          <AppText variant="subtitle" style={styles.flex}>
            {section.title}
          </AppText>
          {deleteButton}
        </View>
        <View style={styles.badge}>
          <Chip label={t("protocol.scientificModuleBadge")} />
        </View>
      </Card>
    );
  }

  return (
    <Card>
      <View style={styles.sectionHeader}>
        <View style={styles.flex}>
          <TextField
            accessibilityLabel={t("protocol.sectionTitle")}
            placeholder={t("protocol.sectionTitle")}
            value={localTitle}
            onChangeText={setLocalTitle}
            onBlur={handleTitleBlur}
            autoComplete="off"
            importantForAutofill="no"
          />
        </View>
        {deleteButton}
      </View>
      <TextField
        label={t("protocol.sectionDescription")}
        value={localDescription}
        onChangeText={setLocalDescription}
        onBlur={handleDescriptionBlur}
        multiline
        autoComplete="off"
        importantForAutofill="no"
      />

      {/* Fields List */}
      <View>
        {section.fields.map((field: CustomFieldConfig, fieldIndex: number) => (
          <FieldRow
            key={field.key}
            field={field}
            fieldType={fieldTypes.find((ft: FieldTypeOption) => ft.value === field.type)}
            onEdit={() => onEditField(fieldIndex)}
            onDelete={() => onDeleteField(fieldIndex)}
            t={t}
          />
        ))}
      </View>

      <Button variant="link" icon="plus" label={t("protocol.addField")} onPress={onAddField} />
    </Card>
  );
}

// Stable empty array so OptionsListInput's `value` prop keeps the same
// reference across re-renders when no options were added yet - a fresh
// `fieldData.options || []` literal on every render would defeat the
// React.memo below and force it to reconcile on unrelated keystrokes.
const EMPTY_OPTIONS: CustomFieldOption[] = [];

// Same rationale as EMPTY_OPTIONS above, for the "repeatable_group" item fields list.
const EMPTY_ITEM_FIELDS: CustomFieldConfig[] = [];

// Field type selection list, extracted so it only mounts (and reconciles
// its ~12 icon rows) while actually open, instead of sitting in the tree
// for the FieldFormDialog's whole lifetime and re-rendering on every
// keystroke typed into the label/help/guidance fields.
const TypeSelectionDialog = memo(function TypeSelectionDialog({
  visible,
  onDismiss,
  fieldTypes,
  selectedType,
  onSelect,
  t,
}: any) {
  return (
    <ModalSheet
      visible={visible}
      title={t("protocol.selectFieldType")}
      onDismiss={onDismiss}
      footer={<ModalFooter variant="confirm" cancel={{ label: t("common.close"), onPress: onDismiss }} />}
    >
      <View>
        {fieldTypes.map((type: FieldTypeOption) => (
          <ListRow
            key={type.value}
            icon={type.icon as IconName}
            title={type.label}
            checked={selectedType === type.value}
            onPress={() => onSelect(type.value as CustomFieldType)}
          />
        ))}
      </View>
    </ModalSheet>
  );
});

// Unit selection list for the Number field type. Same shape as
// TypeSelectionDialog above, mounted only while open.
const UnitSelectionDialog = memo(function UnitSelectionDialog({
  visible,
  onDismiss,
  onSelectUnit,
  onSelectCustom,
  selectedUnit,
  isCustom,
  t,
}: any) {
  const renderItem = (label: string, isSelected: boolean, onPress: () => void, key: string) => (
    <ListRow key={key} title={label} checked={isSelected} onPress={onPress} />
  );

  return (
    <ModalSheet
      visible={visible}
      title={t("protocol.selectUnit")}
      onDismiss={onDismiss}
      footer={<ModalFooter variant="confirm" cancel={{ label: t("common.close"), onPress: onDismiss }} />}
    >
      <View>
        {renderItem(t("protocol.noUnit"), !isCustom && !selectedUnit, () => onSelectUnit(undefined), "none")}
        {CURATED_UNITS.map((u) =>
          renderItem(u, !isCustom && selectedUnit === u, () => onSelectUnit(u), u),
        )}
        {renderItem(t("protocol.customUnit"), isCustom, onSelectCustom, "custom")}
      </View>
    </ModalSheet>
  );
});

// Options manager for radio/checkbox fields, kept out of the field dialog so
// that one stays short. Mounted only while open.
const OptionsManagerDialog = memo(function OptionsManagerDialog({
  visible,
  onDismiss,
  options,
  onChange,
  placeholder,
  t,
}: any) {
  return (
    <ModalSheet
      visible={visible}
      title={t("protocol.manageOptions")}
      onDismiss={onDismiss}
      footer={<ModalFooter variant="confirm" cancel={{ label: t("common.close"), onPress: onDismiss }} />}
    >
      <OptionsListInput value={options} onChange={onChange} placeholder={placeholder} />
    </ModalSheet>
  );
});

// Manages the sub-fields of a "repeatable_group" field. Reuses FieldFormDialog
// itself (below) to add/edit each sub-field, with the field-type list
// filtered to exclude "repeatable_group" (no nesting - a group's sub-fields
// mirror the kernel's DynamicGroupRule.itemFields, which never contains
// another dynamic group). Mounted only while open.
const ItemFieldsManagerDialog = memo(function ItemFieldsManagerDialog({
  visible,
  onDismiss,
  itemFields,
  onChange,
  t,
}: any) {
  const [subFieldDialogVisible, setSubFieldDialogVisible] = useState(false);
  const [subFieldEditIndex, setSubFieldEditIndex] = useState<number | null>(null);
  const [subFieldFormData, setSubFieldFormData] = useState<Partial<CustomFieldConfig>>({});
  const itemFieldTypes = useMemo(() => getItemFieldTypeOptions(t), [t]);
  const getItemFieldTypes = useCallback(() => itemFieldTypes, [itemFieldTypes]);

  const openAddSubField = () => {
    setSubFieldEditIndex(null);
    setSubFieldFormData({ key: `field_${Date.now()}`, label: "", required: false });
    setSubFieldDialogVisible(true);
  };

  const openEditSubField = (index: number) => {
    setSubFieldEditIndex(index);
    setSubFieldFormData(itemFields[index]);
    setSubFieldDialogVisible(true);
  };

  const deleteSubField = (index: number) => {
    onChange(itemFields.filter((_: CustomFieldConfig, i: number) => i !== index));
  };

  const saveSubField = (data: Partial<CustomFieldConfig>) => {
    if (!data.label || !data.type) return;

    const isNew = subFieldEditIndex === null;
    // Sub-field keys only need to be unique within this group, not across
    // the whole protocol - a different group (or a plain field) can reuse
    // the same key without any collision (each group is a separate
    // DynamicGroupRule, scoped independently in the kernel).
    const key = isNew
      ? slugifyFieldKey(data.label, new Set(itemFields.map((f: CustomFieldConfig) => f.key)))
      : (data.key as string);

    const newSubField: CustomFieldConfig = {
      key,
      type: data.type as CustomFieldType,
      label: data.label,
      description: data.description,
      required: data.required || false,
      options: data.options,
      min: data.min,
      max: data.max,
      unit: data.unit,
      default_value: data.default_value,
    };

    if (isNew) {
      onChange([...itemFields, newSubField]);
    } else {
      onChange(
        itemFields.map((f: CustomFieldConfig, i: number) => (i === subFieldEditIndex ? newSubField : f)),
      );
    }
    setSubFieldDialogVisible(false);
  };

  return (
    <>
      <ModalSheet
        visible={visible}
        title={t("protocol.manageItemFields")}
        onDismiss={onDismiss}
        footer={<ModalFooter variant="confirm" cancel={{ label: t("common.close"), onPress: onDismiss }} />}
      >
        {itemFields.length === 0 ? (
          <EmptyState message={t("protocol.noItemFieldsAdded")} />
        ) : (
          <View>
            {itemFields.map((field: CustomFieldConfig, index: number) => (
              <FieldRow
                key={field.key}
                field={field}
                fieldType={itemFieldTypes.find((ft: FieldTypeOption) => ft.value === field.type)}
                onEdit={() => openEditSubField(index)}
                onDelete={() => deleteSubField(index)}
                t={t}
              />
            ))}
          </View>
        )}
        <Button variant="link" icon="plus" label={t("protocol.addItemField")} onPress={openAddSubField} />
      </ModalSheet>

      {/* After the sheet above, so it opens on top of it. */}
      {subFieldDialogVisible && (
        <FieldFormDialog
          visible={subFieldDialogVisible}
          onDismiss={() => setSubFieldDialogVisible(false)}
          onSave={saveSubField}
          fieldData={subFieldFormData}
          onFieldDataChange={setSubFieldFormData}
          isEdit={subFieldEditIndex !== null}
          getFieldTypes={getItemFieldTypes}
          t={t}
        />
      )}
    </>
  );
});

// Validation popup of the field form. Not useAlertDialog()'s alert(): that one
// is mounted at the app root, and Paper stacks portals in mount order, so it
// would render behind the form's sheet. Mounted only while there is a message.
const FieldValidationAlert = memo(function FieldValidationAlert({
  message,
  onDismiss,
  t,
}: any) {
  return (
    <ModalSheet
      visible={!!message}
      title={t("common.error")}
      onDismiss={onDismiss}
      footer={<ModalFooter variant="confirm" confirm={{ label: "OK", onPress: onDismiss }} />}
    >
      <AppText color="textSecondary">{message}</AppText>
    </ModalSheet>
  );
});

// Field Form Dialog Component
function FieldFormDialog({
  visible,
  onDismiss,
  onSave,
  fieldData,
  onFieldDataChange,
  isEdit,
  getFieldTypes,
  t,
}: any) {
  const [typeDialogVisible, setTypeDialogVisible] = useState(false);
  const [validationMessage, setValidationMessage] = useState("");
  const [unitDialogVisible, setUnitDialogVisible] = useState(false);
  const [optionsDialogVisible, setOptionsDialogVisible] = useState(false);
  const [itemFieldsDialogVisible, setItemFieldsDialogVisible] = useState(false);
  const [unitIsCustom, setUnitIsCustom] = useState(
    () => !!fieldData.unit && !CURATED_UNITS.includes(fieldData.unit),
  );

  // Each text field owns its native value while focused (see
  // useStableTextInput) - resetKey resyncs them whenever a different field
  // is opened (add gets a fresh fieldData.key each time; edit reuses the
  // field's own key), replacing the old visible/fieldData.key useEffect.
  // Suffixed per field so adjacent siblings (min/max) never share a key.
  const labelInput = useStableTextInput(`${fieldData.key}-label`, fieldData.label || "");
  const descriptionInput = useStableTextInput(`${fieldData.key}-description`, fieldData.description || "");
  const minInput = useStableTextInput(`${fieldData.key}-min`, fieldData.min?.toString() || "");
  const maxInput = useStableTextInput(`${fieldData.key}-max`, fieldData.max?.toString() || "");
  const unitInput = useStableTextInput(
    `${fieldData.key}-unit`,
    unitIsCustom ? fieldData.unit || "" : "",
  );

  const needsOptions = ["radio", "checkbox"].includes(fieldData.type);
  const needsItemFields = fieldData.type === "repeatable_group";
  // Description doesn't make sense for media/list field types (they're not an input
  // where a filling hint helps).
  const needsDescription = !["photo_input", "notes_list", "audio_notes_input", "species_list"].includes(
    fieldData.type,
  );
  // Evaluation: only the max is configurable (min is always 0, fixed).
  // Number: min and max are independent and optional.
  const needsMin = fieldData.type === "number";
  const needsMax = ["number", "rating"].includes(fieldData.type);
  // Measurement unit: only the Number type has this option (Percentage and
  // Azimuth already have an implicit unit in the type itself).
  const needsUnit = fieldData.type === "number";
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const fieldTypes = useMemo(() => getFieldTypes(), [t]);

  // Dismiss any leftover validation popup when a different field is opened.
  useEffect(() => {
    if (visible) setValidationMessage("");
  }, [visible, fieldData.key]);

  // Resync the "Outra" unit toggle whenever a different field is opened
  // (mirrors resetKey resync in useStableTextInput, which only covers text).
  useEffect(() => {
    setUnitIsCustom(!!fieldData.unit && !CURATED_UNITS.includes(fieldData.unit));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fieldData.key]);

  // Merges the dialog's locally-typed text fields into fieldData (the
  // parent's state), used when saving.
  const buildFieldDataWithLocalState = () => ({
    ...fieldData,
    label: labelInput.value,
    description: needsDescription ? descriptionInput.value.trim() || undefined : undefined,
    min: minInput.value ? Number(minInput.value) : undefined,
    max: maxInput.value ? Number(maxInput.value) : undefined,
    unit: needsUnit
      ? unitIsCustom
        ? unitInput.value.trim() || undefined
        : fieldData.unit
      : undefined,
  });

  const validateAndSave = () => {
    if (!labelInput.value.trim()) {
      setValidationMessage(t("protocol.fillRequiredFields"));
      return;
    }

    if (!fieldData.type) {
      setValidationMessage(t("protocol.selectType"));
      return;
    }

    if (needsOptions && (!fieldData.options || fieldData.options.length === 0)) {
      setValidationMessage(t("protocol.addAtLeastOneOption"));
      return;
    }

    if (needsItemFields && (!fieldData.itemFields || fieldData.itemFields.length === 0)) {
      setValidationMessage(t("protocol.addAtLeastOneItemField"));
      return;
    }

    if (fieldData.type === "rating" && !maxInput.value.trim()) {
      setValidationMessage(t("protocol.maximumRequired"));
      return;
    }

    const mergedFieldData = buildFieldDataWithLocalState();
    onFieldDataChange(mergedFieldData);
    // Pass the merged data directly instead of letting the parent read its
    // own `fieldFormData` state: onFieldDataChange above only *schedules*
    // that update, so the parent would still see the stale (pre-label)
    // value if it read its own state synchronously here.
    onSave(mergedFieldData);
  };

  const handleTypeSelect = useCallback(
    (type: CustomFieldType) => {
      onFieldDataChange((prev: any) => ({ ...prev, type }));
      setTypeDialogVisible(false);
    },
    [onFieldDataChange],
  );

  const handleOptionsChange = useCallback(
    (options: CustomFieldOption[]) => {
      onFieldDataChange((prev: any) => ({ ...prev, options }));
    },
    [onFieldDataChange],
  );

  const handleItemFieldsChange = useCallback(
    (itemFields: CustomFieldConfig[]) => {
      onFieldDataChange((prev: any) => ({ ...prev, itemFields }));
    },
    [onFieldDataChange],
  );

  const handleUnitSelect = useCallback(
    (unit: string | undefined) => {
      setUnitIsCustom(false);
      onFieldDataChange((prev: any) => ({ ...prev, unit }));
      setUnitDialogVisible(false);
    },
    [onFieldDataChange],
  );

  const handleCustomUnitSelect = useCallback(() => {
    setUnitIsCustom(true);
    setUnitDialogVisible(false);
  }, []);

  const typeOption = fieldTypes.find((ft: FieldTypeOption) => ft.value === fieldData.type);

  // The nested pickers come after the form's sheet, mounted only while open,
  // so each one opens on top and the form never closes while picking.
  return (
    <>
      <ModalSheet
        visible={visible}
        title={isEdit ? t("protocol.editField") : t("protocol.newField")}
        onDismiss={onDismiss}
        footer={
          <ModalFooter
            variant="form"
            confirm={{ label: t("common.save"), onPress: validateAndSave }}
            cancel={{ label: t("common.cancel"), onPress: onDismiss }}
          />
        }
      >
        <TextField
          key={labelInput.resetKey}
          label={t("protocol.fieldLabel") + " *"}
          value={labelInput.value}
          onChangeText={labelInput.inputProps.onChangeText}
          placeholder={t("protocol.fieldLabelPlaceholder")}
          autoCorrect={false}
          spellCheck={false}
          autoComplete="off"
          importantForAutofill="no"
        />

        <Button
          variant="secondary"
          icon={(fieldData.type ? typeOption?.icon : "format-list-bulleted-type") as IconName}
          label={fieldData.type ? (typeOption?.label ?? fieldData.type) : t("protocol.selectType")}
          onPress={() => setTypeDialogVisible(true)}
        />

        {needsDescription && (
          <TextField
            key={descriptionInput.resetKey}
            label={t("protocol.fieldDescription")}
            value={descriptionInput.value}
            onChangeText={descriptionInput.inputProps.onChangeText}
            placeholder={t("protocol.fieldDescriptionPlaceholder")}
            multiline
            autoCorrect={false}
            spellCheck={false}
            autoComplete="off"
            importantForAutofill="no"
          />
        )}

        {needsOptions && (
          <View style={styles.group}>
            <AppText variant="small">{t("protocol.options") + " *"}</AppText>
            <Button
              variant="secondary"
              icon="format-list-bulleted"
              label={`${t("protocol.manageOptions")} (${fieldData.options?.length || 0})`}
              onPress={() => setOptionsDialogVisible(true)}
            />
            <AppText variant="small" color="textSecondary" numberOfLines={1}>
              {fieldData.options?.length
                ? fieldData.options.map((o: CustomFieldOption) => o.value).join(", ")
                : t("protocol.noOptionsAdded")}
            </AppText>
          </View>
        )}

        {needsItemFields && (
          <View style={styles.group}>
            <AppText variant="small">{t("protocol.itemFields") + " *"}</AppText>
            <Button
              variant="secondary"
              icon="format-list-group"
              label={`${t("protocol.manageItemFields")} (${fieldData.itemFields?.length || 0})`}
              onPress={() => setItemFieldsDialogVisible(true)}
            />
            <AppText variant="small" color="textSecondary" numberOfLines={1}>
              {fieldData.itemFields?.length
                ? fieldData.itemFields.map((f: CustomFieldConfig) => f.label).join(", ")
                : t("protocol.noItemFieldsAdded")}
            </AppText>
          </View>
        )}

        {(needsMin || needsMax) && (
          <View style={styles.limits}>
            {needsMin && (
              <View style={styles.flex}>
                <TextField
                  key={minInput.resetKey}
                  label={t("protocol.minimum")}
                  value={minInput.value}
                  onChangeText={minInput.inputProps.onChangeText}
                  keyboardType="numbers-and-punctuation"
                  autoComplete="off"
                  importantForAutofill="no"
                />
              </View>
            )}
            {needsMax && (
              <View style={styles.flex}>
                <TextField
                  key={maxInput.resetKey}
                  label={
                    fieldData.type === "rating"
                      ? t("protocol.maximum") + " *"
                      : t("protocol.maximum")
                  }
                  value={maxInput.value}
                  onChangeText={maxInput.inputProps.onChangeText}
                  keyboardType="numeric"
                  autoComplete="off"
                  importantForAutofill="no"
                />
              </View>
            )}
          </View>
        )}

        {needsUnit && (
          <>
            <Button
              variant="secondary"
              label={
                unitIsCustom
                  ? t("protocol.customUnit")
                  : fieldData.unit
                    ? fieldData.unit
                    : t("protocol.selectUnit")
              }
              onPress={() => setUnitDialogVisible(true)}
            />
            {unitIsCustom && (
              <TextField
                key={unitInput.resetKey}
                label={t("protocol.customUnit")}
                value={unitInput.value}
                onChangeText={unitInput.inputProps.onChangeText}
                placeholder={t("protocol.customUnitPlaceholder")}
                autoCorrect={false}
                spellCheck={false}
                autoComplete="off"
                importantForAutofill="no"
              />
            )}
          </>
        )}

        <View style={styles.group}>
          <AppText variant="small">{t("protocol.requiredField")}</AppText>
          <ChipGroup
            options={[
              { value: "no", label: t("common.no") },
              { value: "yes", label: t("common.yes") },
            ]}
            value={fieldData.required ? "yes" : "no"}
            onChange={(value) => onFieldDataChange({ ...fieldData, required: value === "yes" })}
          />
        </View>
      </ModalSheet>

      {typeDialogVisible && (
        <TypeSelectionDialog
          visible={typeDialogVisible}
          onDismiss={() => setTypeDialogVisible(false)}
          fieldTypes={fieldTypes}
          selectedType={fieldData.type}
          onSelect={handleTypeSelect}
          t={t}
        />
      )}
      {needsOptions && optionsDialogVisible && (
        <OptionsManagerDialog
          visible={optionsDialogVisible}
          onDismiss={() => setOptionsDialogVisible(false)}
          options={fieldData.options || EMPTY_OPTIONS}
          onChange={handleOptionsChange}
          placeholder={t("protocol.optionsPlaceholder")}
          t={t}
        />
      )}
      {needsItemFields && itemFieldsDialogVisible && (
        <ItemFieldsManagerDialog
          visible={itemFieldsDialogVisible}
          onDismiss={() => setItemFieldsDialogVisible(false)}
          itemFields={fieldData.itemFields || EMPTY_ITEM_FIELDS}
          onChange={handleItemFieldsChange}
          t={t}
        />
      )}
      {needsUnit && unitDialogVisible && (
        <UnitSelectionDialog
          visible={unitDialogVisible}
          onDismiss={() => setUnitDialogVisible(false)}
          onSelectUnit={handleUnitSelect}
          onSelectCustom={handleCustomUnitSelect}
          selectedUnit={fieldData.unit}
          isCustom={unitIsCustom}
          t={t}
        />
      )}
      {!!validationMessage && (
        <FieldValidationAlert
          message={validationMessage}
          onDismiss={() => setValidationMessage("")}
          t={t}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  guidanceTitle: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.two,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.two,
  },
  badge: {
    alignItems: "flex-start",
  },
  fieldActions: {
    flexDirection: "row",
  },
  group: {
    gap: spacing.two,
  },
  limits: {
    flexDirection: "row",
    gap: spacing.two,
  },
});
