import React from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { spacing } from "@/constants/tokens";

export interface EmptyStateProps {
  title?: string;
  /** One sentence saying what to do. */
  message: string;
}

/** Shown when there is nothing to list. */
export function EmptyState({ title, message }: EmptyStateProps) {
  return (
    <View style={styles.empty}>
      {title ? (
        <AppText variant="subtitle" style={styles.text}>
          {title}
        </AppText>
      ) : null}
      <AppText color="textSecondary" style={styles.text}>
        {message}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: {
    padding: spacing.four,
    gap: spacing.two,
  },
  text: {
    textAlign: "center",
  },
});
