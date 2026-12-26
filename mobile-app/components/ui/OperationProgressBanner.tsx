import React from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Column } from "@/components/ui/Column";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { radius, spacing } from "@/constants/tokens";
import { useTokens } from "@/hooks/use-tokens";
import type { OperationState } from "@/hooks/use-exclusive-operation";

interface Props {
  operation: OperationState | null;
}

/** Loading banner for a long operation; renders nothing when idle. */
export function OperationProgressBanner({ operation }: Props) {
  const tokens = useTokens();
  if (!operation) return null;

  const hasProgress = operation.total !== undefined && operation.total > 0 && operation.current !== undefined;

  return (
    <Column>
      <View
        style={[styles.container, { backgroundColor: tokens.surface, borderColor: tokens.border }]}
        accessibilityLiveRegion="polite"
      >
        <View style={styles.row}>
          <ActivityIndicator color={tokens.primary} />
          <AppText variant="small" style={styles.label}>
            {operation.label}
          </AppText>
        </View>
        {hasProgress && (
          <ProgressBar fraction={operation.current! / operation.total!} accessibilityLabel={operation.label} />
        )}
      </View>
    </Column>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: spacing.three,
    marginVertical: spacing.two,
    padding: spacing.three,
    gap: spacing.two,
    borderRadius: radius.button,
    borderWidth: StyleSheet.hairlineWidth,
  },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.three },
  label: { flex: 1 },
});
