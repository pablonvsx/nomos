import React from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { opacity, radius, size, spacing } from "@/constants/tokens";
import { toggleChoice, toggleValue, type ChoiceOption } from "@/core/ui/selection";
import { useTokens } from "@/hooks/use-tokens";

export interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
}

export function Chip({ label, selected, onPress }: ChipProps) {
  const tokens = useTokens();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? tokens.primary : tokens.surfaceRaised,
          borderColor: selected ? tokens.primary : tokens.border,
          opacity: pressed ? opacity.pressed : 1,
        },
      ]}
    >
      <AppText variant="small" color={selected ? "onPrimary" : "text"} style={styles.label}>
        {label}
      </AppText>
    </Pressable>
  );
}

export type ChipGroupProps<T extends string> = {
  options: readonly ChoiceOption<T>[];
  value: T | null;
} & (
  | { optional?: false; onChange: (value: T) => void }
  /** Tapping the selected chip again clears it. */
  | { optional: true; onChange: (value: T | null) => void }
);

/** One choice out of several. */
export function ChipGroup<T extends string>(props: ChipGroupProps<T>) {
  const { options, value, optional = false } = props;
  // Only an optional group can produce null (see toggleChoice).
  const onChange = props.onChange as (next: T | null) => void;

  return (
    <View style={styles.group}>
      {options.map((option) => (
        <Chip
          key={option.value}
          label={option.label}
          selected={option.value === value}
          onPress={() => onChange(toggleChoice(value, option.value, optional))}
        />
      ))}
    </View>
  );
}

/** Any number of choices. */
export function MultiChipGroup<T extends string>({
  options,
  values,
  onChange,
}: {
  options: readonly ChoiceOption<T>[];
  values: readonly T[];
  onChange: (values: T[]) => void;
}) {
  return (
    <View style={styles.group}>
      {options.map((option) => (
        <Chip
          key={option.value}
          label={option.label}
          selected={values.includes(option.value)}
          onPress={() => onChange(toggleValue(values, option.value))}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: size.chip,
    maxWidth: "100%",
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.three,
    paddingVertical: spacing.one,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    textAlign: "center",
  },
  group: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.two,
  },
});
