import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import type { IconName } from "@/components/ui/Button";
import { opacity, size, spacing } from "@/constants/tokens";
import { useTokens } from "@/hooks/use-tokens";

export interface ListRowProps {
  title: string;
  icon?: IconName;
  /** Text under the title. May contain AppText spans, for a colored part. */
  description?: React.ReactNode;
  /** Shown at the end of the row, such as the current value. */
  right?: React.ReactNode;
  /** Makes the row one option of a single choice, marked when true. */
  checked?: boolean;
  /** Mutes the icon and the title. The description stays readable, to say why. */
  disabled?: boolean;
  /** Without it the row only shows information. */
  onPress?: () => void;
}

export function ListRow({
  title,
  icon,
  description,
  right,
  checked,
  disabled = false,
  onPress,
}: ListRowProps) {
  const tokens = useTokens();
  const option = checked !== undefined;
  const pressable = onPress !== undefined && !disabled;
  const muted = disabled ? { opacity: opacity.disabled } : null;

  return (
    <Pressable
      // An information row is read as plain text, not as a control.
      accessibilityRole={option ? "radio" : onPress || disabled ? "button" : undefined}
      accessibilityState={{ disabled, ...(option ? { checked } : null) }}
      disabled={!pressable}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { opacity: opacity.pressed }]}
    >
      {icon ? (
        <MaterialCommunityIcons name={icon} size={24} color={tokens.textSecondary} style={muted} />
      ) : null}
      <View style={styles.texts}>
        <AppText style={muted}>{title}</AppText>
        {description ? (
          <AppText variant="small" color="textSecondary">
            {description}
          </AppText>
        ) : null}
      </View>
      {right}
      {checked ? <MaterialCommunityIcons name="check" size={20} color={tokens.primarySoft} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: size.control,
    paddingVertical: spacing.two,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.three,
  },
  texts: {
    flex: 1,
  },
});
