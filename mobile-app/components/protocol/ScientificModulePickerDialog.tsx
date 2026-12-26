import React, { useMemo } from "react";
import { View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { AppText } from "@/components/ui/AppText";
import { EmptyState } from "@/components/ui/EmptyState";
import { ListRow } from "@/components/ui/ListRow";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { NATIVE_PROTOCOLS_CATALOG } from "@/constants/native-protocols-catalog";
import { useTokens } from "@/hooks/use-tokens";
import type { SharedModuleCatalogEntry } from "@/modules/registry";

interface ScientificModulePickerDialogProps {
  visible: boolean;
  onDismiss: () => void;
  modules: SharedModuleCatalogEntry[];
  lang: string;
  onSelect: (entry: SharedModuleCatalogEntry) => void;
  t: (key: string) => string;
}

/**
 * Picker for attaching a prefab scientific module (modules/registry.ts) to a
 * custom protocol: one row per module, grouped by the protocol it comes from.
 */
export function ScientificModulePickerDialog({
  visible,
  onDismiss,
  modules,
  lang,
  onSelect,
  t,
}: ScientificModulePickerDialogProps) {
  const tokens = useTokens();

  // Grouped by protocolId (in first-seen order) so the picker scales cleanly
  // once modules from more than one native protocol are attachable - today
  // that's just "paisageo", so there's a single group, but the structure
  // already supports more.
  const groups = useMemo(() => {
    const byProtocol = new Map<string, { protocolName: string; entries: SharedModuleCatalogEntry[] }>();
    for (const entry of modules) {
      const existing = byProtocol.get(entry.protocolId);
      if (existing) {
        existing.entries.push(entry);
      } else {
        byProtocol.set(entry.protocolId, {
          protocolName: entry.protocolName[lang] ?? entry.protocolName.pt ?? entry.protocolId,
          entries: [entry],
        });
      }
    }
    return Array.from(byProtocol.values());
  }, [modules, lang]);

  return (
    <ModalSheet
      visible={visible}
      title={t("protocol.selectScientificModule")}
      onDismiss={onDismiss}
      footer={<ModalFooter variant="confirm" cancel={{ label: t("common.close"), onPress: onDismiss }} />}
    >
      {modules.length === 0 ? (
        <EmptyState message={t("protocol.noScientificModulesAvailable")} />
      ) : (
        groups.map((group) => (
          <View key={group.protocolName}>
            <AppText variant="smallBold" color="primarySoft" accessibilityRole="header">
              {group.protocolName}
            </AppText>
            {group.entries.map((entry) => {
              const title = entry.descriptor.title[lang] ?? entry.descriptor.title.pt ?? entry.descriptor.id;
              const descriptionText = NATIVE_PROTOCOLS_CATALOG[entry.protocolId]?.modules.find(
                (m) => m.id === entry.descriptor.id,
              )?.description;
              const description = descriptionText ? (descriptionText[lang] ?? descriptionText.pt) : undefined;
              return (
                <ListRow
                  key={entry.descriptor.id}
                  icon="flask-outline"
                  title={title}
                  description={description}
                  right={<MaterialCommunityIcons name="plus" size={20} color={tokens.primarySoft} />}
                  onPress={() => onSelect(entry)}
                />
              );
            })}
          </View>
        ))
      )}
    </ModalSheet>
  );
}
