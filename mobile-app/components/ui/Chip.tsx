import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { ReadingDensityContext } from "@/components/ui/ReadingDensityContext";
import { opacity, radius, size, spacing } from "@/constants/tokens";
import { toggleChoice, toggleValue, type ChoiceOption } from "@/core/ui/selection";
import { useTokens } from "@/hooks/use-tokens";

export interface ChipProps {
  label: string;
  selected?: boolean;
  /** Without it the chip only shows its label. */
  onPress?: () => void;
  /** A choice that is not possible right now. */
  disabled?: boolean;
}

export function Chip({ label, selected = false, onPress, disabled = false }: ChipProps) {
  const tokens = useTokens();
  const colors = {
    backgroundColor: selected ? tokens.primary : tokens.surfaceRaised,
    borderColor: selected ? tokens.primary : tokens.border,
  };
  // A chip is a control: like a button, it keeps its size where the screen is denser.
  const content = (
    <ReadingDensityContext.Provider value={false}>
      <AppText variant="small" color={selected ? "onPrimary" : "text"} style={styles.label}>
        {label}
      </AppText>
    </ReadingDensityContext.Provider>
  );

  if (!onPress) {
    return <View style={[styles.chip, colors]}>{content}</View>;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        colors,
        { opacity: disabled ? opacity.disabled : pressed ? opacity.pressed : 1 },
      ]}
    >
      {content}
    </Pressable>
  );
}

/** A typed item, with a button that takes it away. */
export function RemovableChip({
  label,
  onRemove,
  removeLabel,
}: {
  label: string;
  onRemove: () => void;
  /** Read aloud for the button, for example "Remove: granite". */
  removeLabel: string;
}) {
  const tokens = useTokens();

  return (
    <View
      style={[
        styles.chip,
        styles.removable,
        { backgroundColor: tokens.surfaceRaised, borderColor: tokens.border },
      ]}
    >
      <ReadingDensityContext.Provider value={false}>
        <AppText variant="small" style={styles.removableLabel}>
          {label}
        </AppText>
      </ReadingDensityContext.Provider>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={removeLabel}
        onPress={onRemove}
        hitSlop={spacing.two}
        style={({ pressed }) => [styles.remove, pressed && { opacity: opacity.pressed }]}
      >
        <MaterialCommunityIcons name="close" size={16} color={tokens.textSecondary} />
      </Pressable>
    </View>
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
          disabled={option.disabled}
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
          disabled={option.disabled}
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
  removable: {
    flexDirection: "row",
    paddingRight: spacing.one,
    gap: spacing.one,
  },
  removableLabel: {
    flexShrink: 1,
  },
  remove: {
    width: spacing.five,
    height: spacing.five,
    alignItems: "center",
    justifyContent: "center",
  },
  group: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.two,
  },
});
