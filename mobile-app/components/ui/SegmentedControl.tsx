import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import type { IconName } from "@/components/ui/Button";
import { opacity, radius, size, spacing } from "@/constants/tokens";
import { useTokens } from "@/hooks/use-tokens";

export interface SegmentedControlProps<T extends string> {
  options: { value: T; label: string; icon: IconName }[];
  value: T;
  onChange: (value: T) => void;
  /** Names the group for a screen reader. */
  accessibilityLabel: string;
}

/** A single choice among a few options, in equal parts of one row, all in sight. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: SegmentedControlProps<T>) {
  const tokens = useTokens();

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={[styles.track, { backgroundColor: tokens.surfaceRaised }]}
    >
      {options.map((option) => {
        const checked = option.value === value;
        const color = checked ? "onPrimary" : "text";

        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked }}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.segment,
              checked && { backgroundColor: tokens.primary },
              pressed && { opacity: opacity.pressed },
            ]}
          >
            <MaterialCommunityIcons name={option.icon} size={18} color={tokens[color]} />
            <AppText variant="small" color={color} style={styles.label}>
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: "row",
    minHeight: size.segmented,
    padding: spacing.half,
    borderRadius: radius.button,
  },
  segment: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.small,
    paddingHorizontal: spacing.one,
  },
  label: {
    textAlign: "center",
  },
});
