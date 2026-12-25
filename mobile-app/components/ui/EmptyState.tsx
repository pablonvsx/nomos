import React from "react";
import { StyleSheet } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { spacing } from "@/constants/tokens";

/** One sentence saying what to do when there is nothing to show. */
export function EmptyState({ message }: { message: string }) {
  return (
    <AppText color="textSecondary" style={styles.message}>
      {message}
    </AppText>
  );
}

const styles = StyleSheet.create({
  message: {
    textAlign: "center",
    padding: spacing.four,
  },
});
