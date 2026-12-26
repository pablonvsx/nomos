import { MaterialCommunityIcons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { FieldFrame } from "@/components/ui/FieldFrame";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { borderWidth, opacity, radius, size, spacing } from "@/constants/tokens";
import { useI18n } from "@/contexts/i18n-context";
import { toggleChoice, type ChoiceOption } from "@/core/ui/selection";
import { useTokens } from "@/hooks/use-tokens";

export type SelectFieldProps<T extends string> = {
  label: string;
  options: readonly ChoiceOption<T>[];
  value: T | null;
  hint?: string;
  unit?: string;
  error?: string;
  /** Shown while nothing is chosen. */
  placeholder?: string;
  /** A taller box, for options with long text. */
  multiline?: boolean;
} & (
  | { optional?: false; onChange: (value: T) => void }
  /** Tapping the chosen option again clears it. */
  | { optional: true; onChange: (value: T | null) => void }
);

/** Looks like a TextField; the choice is made in a modal. */
export function SelectField<T extends string>(props: SelectFieldProps<T>) {
  const { label, options, value, hint, unit, error, placeholder, multiline, optional = false } = props;
  // Only an optional field can produce null (see toggleChoice).
  const onChange = props.onChange as (next: T | null) => void;
  const tokens = useTokens();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  const choose = (tapped: T) => {
    onChange(toggleChoice(value, tapped, optional));
    setOpen(false);
  };

  return (
    <FieldFrame label={label} hint={hint} error={error}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: selected?.label ?? placeholder }}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.box,
          multiline && styles.multiline,
          {
            backgroundColor: tokens.surfaceRaised,
            borderColor: error ? tokens.danger : tokens.borderStrong,
            borderWidth: error ? borderWidth.selected : 1,
            opacity: pressed ? opacity.pressed : 1,
          },
        ]}
      >
        <AppText color={selected ? "text" : "textSecondary"} style={styles.value}>
          {selected?.label ?? placeholder ?? ""}
        </AppText>
        {unit ? (
          <AppText variant="small" color="textSecondary">
            {unit}
          </AppText>
        ) : null}
        <MaterialCommunityIcons name="chevron-down" size={20} color={tokens.textSecondary} />
      </Pressable>

      <ModalSheet
        visible={open}
        title={label}
        onDismiss={() => setOpen(false)}
        footer={<ModalFooter variant="form" cancel={{ label: t("common.cancel"), onPress: () => setOpen(false) }} />}
      >
        <View>
          {options.map((option) => {
            const checked = option.value === value;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="radio"
                accessibilityState={{ checked }}
                onPress={() => choose(option.value)}
                style={({ pressed }) => [
                  styles.option,
                  { borderColor: tokens.border, opacity: pressed ? opacity.pressed : 1 },
                ]}
              >
                <AppText style={styles.value}>{option.label}</AppText>
                {checked ? (
                  <MaterialCommunityIcons name="check" size={20} color={tokens.primarySoft} />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </ModalSheet>
    </FieldFrame>
  );
}

const styles = StyleSheet.create({
  box: {
    minHeight: size.control,
    borderRadius: radius.small,
    paddingHorizontal: spacing.three,
    paddingVertical: spacing.two,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.two,
  },
  multiline: {
    minHeight: 96,
    alignItems: "flex-start",
  },
  value: {
    flex: 1,
  },
  option: {
    minHeight: size.control,
    paddingVertical: spacing.two,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
