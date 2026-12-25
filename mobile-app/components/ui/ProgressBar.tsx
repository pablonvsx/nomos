import React from "react";
import { StyleSheet, View } from "react-native";

import { radius, spacing, type ThemeTokens } from "@/constants/tokens";
import { clampFraction } from "@/core/ui/progress";
import { useTokens } from "@/hooks/use-tokens";

export interface ProgressBarProps {
  /** From 0 to 1. Values outside are clamped. */
  fraction: number;
  accessibilityLabel?: string;
  /** Color token of the filled part, to warn as a limit gets close. */
  color?: keyof ThemeTokens;
}

export function ProgressBar({ fraction, accessibilityLabel, color = "primary" }: ProgressBarProps) {
  const tokens = useTokens();
  const percent = Math.round(clampFraction(fraction) * 100);

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      style={[styles.track, { backgroundColor: tokens.surfaceRaised }]}
    >
      <View style={[styles.fill, { width: `${percent}%`, backgroundColor: tokens[color] }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: spacing.two,
    borderRadius: radius.full,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: radius.full,
  },
});
