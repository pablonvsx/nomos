import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from "react-native";

import type { IconName } from "@/components/ui/Button";
import { opacity, size, type ThemeTokens } from "@/constants/tokens";
import { useTokens } from "@/hooks/use-tokens";

export interface IconActionProps {
  icon: IconName;
  onPress: () => void;
  accessibilityLabel: string;
  /** Name of a color token. */
  color?: keyof ThemeTokens;
  iconSize?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** A bare icon button with a full touch area, for info, edit and delete. */
export function IconAction({
  icon,
  onPress,
  accessibilityLabel,
  color = "primarySoft",
  iconSize = 20,
  disabled = false,
  style,
}: IconActionProps) {
  const tokens = useTokens();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        pressed && { opacity: opacity.pressed },
        disabled && { opacity: opacity.disabled },
        style,
      ]}
    >
      <MaterialCommunityIcons name={icon} size={iconSize} color={tokens[color]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: size.control,
    height: size.control,
    alignItems: "center",
    justifyContent: "center",
  },
});
