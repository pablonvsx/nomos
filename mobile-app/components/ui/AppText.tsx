import React from "react";
import { StyleSheet, Text, type TextProps } from "react-native";

import { typography, type ThemeTokens } from "@/constants/tokens";
import { useTokens } from "@/hooks/use-tokens";

export type AppTextProps = TextProps & {
  variant?: keyof typeof typography;
  /** Name of a color token. */
  color?: keyof ThemeTokens;
  /** For long paragraphs of explanation (design system, section 4). */
  justified?: boolean;
};

/** Every text style of the app comes from here. */
export function AppText({
  variant = "default",
  color = "text",
  justified = false,
  style,
  ...rest
}: AppTextProps) {
  const tokens = useTokens();

  return (
    <Text
      android_hyphenationFrequency={justified ? "normal" : undefined}
      {...rest}
      style={[typography[variant], { color: tokens[color] }, justified && styles.justified, style]}
    />
  );
}

const styles = StyleSheet.create({
  justified: {
    textAlign: "justify",
  },
});
