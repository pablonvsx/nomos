import React from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { spacing } from "@/constants/tokens";

export interface StatRowProps {
  label: string;
  value: string;
  /** Small text under the value, such as a date or a source. */
  detail?: string;
}

export function StatRow({ label, value, detail }: StatRowProps) {
  return (
    <View style={styles.row}>
      <AppText color="textSecondary" style={styles.label}>
        {label}
      </AppText>
      <View style={styles.value}>
        <AppText variant="smallBold" style={styles.right}>
          {value}
        </AppText>
        {detail ? (
          <AppText variant="caption" color="textSecondary" style={styles.right}>
            {detail}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

// Where label and value do not fit side by side, the value goes to the next line, so the
// label is never broken inside a word.
const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "flex-start",
    columnGap: spacing.three,
    rowGap: spacing.half,
  },
  label: {
    flexShrink: 1,
  },
  value: {
    flexGrow: 1,
    flexShrink: 1,
    alignItems: "flex-end",
  },
  right: {
    textAlign: "right",
  },
});
