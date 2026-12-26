import React from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { EmptyState } from "@/components/ui/EmptyState";
import { ListRow } from "@/components/ui/ListRow";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { spacing } from "@/constants/tokens";
import { useI18n } from "@/contexts/i18n-context";
import { useTokens } from "@/hooks/use-tokens";

export interface RestorableItem {
  id: string;
  name: string;
}

export interface RestoreSheetsProps {
  visible: boolean;
  loading: boolean;
  items: RestorableItem[];
  /** The project waiting for confirmation; null hides the confirmation. */
  selected: RestorableItem | null;
  restoring: boolean;
  error: string | null;
  onSelect: (id: string) => void;
  onCancelSelection: () => void;
  onRestore: () => void;
  onDismiss: () => void;
}

/** The list of projects on Drive and the confirmation above it. It only presents. */
export function RestoreSheets({
  visible,
  loading,
  items,
  selected,
  restoring,
  error,
  onSelect,
  onCancelSelection,
  onRestore,
  onDismiss,
}: RestoreSheetsProps) {
  const tokens = useTokens();
  const { t } = useI18n();

  return (
    <>
      <ModalSheet
        visible={visible}
        title={t("driveRestore.modalTitle")}
        onDismiss={onDismiss}
        dismissable={!restoring}
        footer={
          <ModalFooter variant="form" cancel={{ label: t("common.close"), onPress: onDismiss, disabled: restoring }} />
        }
      >
        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color={tokens.primary} />
            <AppText color="textSecondary">{t("driveRestore.loadingProjects")}</AppText>
          </View>
        ) : error && items.length === 0 ? (
          <AppText color="danger">{error}</AppText>
        ) : items.length === 0 ? (
          <EmptyState message={t("driveRestore.noProjectsFound")} />
        ) : (
          <View>
            {items.map((item) => (
              <ListRow key={item.id} icon="folder-outline" title={item.name} onPress={() => onSelect(item.id)} />
            ))}
          </View>
        )}
      </ModalSheet>

      {/* Rendered after the list, so it opens above it. */}
      <ModalSheet
        visible={selected !== null}
        title={selected?.name ?? ""}
        onDismiss={onCancelSelection}
        dismissable={!restoring}
        footer={
          <ModalFooter
            variant="confirm"
            cancel={{ label: t("common.cancel"), onPress: onCancelSelection }}
            confirm={{ label: t("driveRestore.restoreButton"), onPress: onRestore, busy: restoring }}
          />
        }
      >
        <AppText color="textSecondary">{t("driveRestore.confirmRestore")}</AppText>
        {restoring && (
          <AppText variant="small" color="textSecondary">
            {t("driveRestore.restoring")}
          </AppText>
        )}
        {error && (
          <AppText variant="small" color="danger">
            {error}
          </AppText>
        )}
      </ModalSheet>
    </>
  );
}

const styles = StyleSheet.create({
  loading: {
    alignItems: "center",
    gap: spacing.three,
    paddingVertical: spacing.three,
  },
});
