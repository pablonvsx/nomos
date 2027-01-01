import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, type StyleProp, type ViewStyle } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { ReadingDensityContext } from "@/components/ui/ReadingDensityContext";
import { opacity, radius, size, spacing, type ThemeTokens } from "@/constants/tokens";
import { useTokens } from "@/hooks/use-tokens";

export type ButtonVariant = "primary" | "secondary" | "link" | "destructive";

export type IconName = React.ComponentProps<typeof MaterialCommunityIcons>["name"];

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  /** Shows a spinner and ignores presses until the work ends. */
  busy?: boolean;
  /** Label while busy, for example "Saving…". */
  busyLabel?: string;
  disabled?: boolean;
  /** Read aloud instead of the label, when the label alone is not enough. */
  accessibilityLabel?: string;
  /** Smaller text and icon, for several links that share a line. The touch height stays. */
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

const LOOK: Record<
  ButtonVariant,
  { fill?: keyof ThemeTokens; border?: keyof ThemeTokens; text: keyof ThemeTokens }
> = {
  primary: { fill: "primary", text: "onPrimary" },
  secondary: { fill: "surfaceRaised", border: "border", text: "text" },
  link: { text: "primarySoft" },
  destructive: { fill: "danger", text: "onStatus" },
};

export function Button({
  label,
  onPress,
  variant = "primary",
  icon,
  busy = false,
  busyLabel,
  disabled = false,
  accessibilityLabel,
  compact = false,
  style,
}: ButtonProps) {
  const tokens = useTokens();
  const look = LOOK[variant];
  const color = tokens[look.text];
  const blocked = busy || disabled;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: blocked, busy }}
      disabled={blocked}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        compact && styles.compact,
        {
          backgroundColor: look.fill ? tokens[look.fill] : "transparent",
          borderColor: look.border ? tokens[look.border] : "transparent",
          // A busy button keeps full opacity, so its label stays readable.
          opacity: disabled && !busy ? opacity.disabled : pressed ? opacity.pressed : 1,
        },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator size="small" color={color} />
      ) : icon ? (
        <MaterialCommunityIcons name={icon} size={compact ? 16 : 20} color={color} />
      ) : null}
      {/* A button keeps its size where the screen is denser. */}
      <ReadingDensityContext.Provider value={false}>
        <AppText variant={compact ? "caption" : "smallBold"} color={look.text} style={styles.label}>
          {busy ? (busyLabel ?? label) : label}
        </AppText>
      </ReadingDensityContext.Provider>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: size.control,
    borderRadius: radius.button,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.three,
    paddingVertical: spacing.two,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.two,
  },
  compact: {
    gap: spacing.one,
  },
  label: {
    flexShrink: 1,
    textAlign: "center",
  },
});
