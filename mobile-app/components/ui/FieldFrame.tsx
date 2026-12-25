import React from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { spacing } from "@/constants/tokens";

export interface FieldFrameProps {
  /** Left out where the caller already shows the name of the field. */
  label?: string;
  /** Shown on the label row. */
  hint?: string;
  error?: string;
  children: React.ReactNode;
}

/** Label, box and error message of a form field. */
export function FieldFrame({ label, hint, error, children }: FieldFrameProps) {
  return (
    <View style={styles.field}>
      {label ? (
        <View style={styles.labelRow}>
          <AppText variant="small" style={styles.text}>
            {label}
          </AppText>
          {hint ? (
            <AppText variant="small" color="textSecondary" style={styles.text}>
              {hint}
            </AppText>
          ) : null}
        </View>
      ) : null}
      {children}
      {error ? (
        <AppText variant="small" color="danger" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: spacing.one,
  },
  labelRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    columnGap: spacing.two,
  },
  text: {
    flexShrink: 1,
  },
});
