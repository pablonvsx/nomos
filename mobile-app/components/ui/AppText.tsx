import React, { useContext } from "react";
import { StyleSheet, Text, type TextProps } from "react-native";

import { ReadingDensityContext } from "@/components/ui/ReadingDensityContext";
import { type ThemeTokens, type typography } from "@/constants/tokens";
import { textStyle } from "@/core/ui/text-style";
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
  const reading = useContext(ReadingDensityContext);

  return (
    <Text
      android_hyphenationFrequency={justified ? "normal" : undefined}
      {...rest}
      style={[
        textStyle(variant, reading),
        { color: tokens[color] },
        justified && styles.justified,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  justified: {
    textAlign: "justify",
  },
});
