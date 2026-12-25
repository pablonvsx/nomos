import React from "react";
import { Text, type TextProps } from "react-native";

import { typography, type ThemeTokens } from "@/constants/tokens";
import { useTokens } from "@/hooks/use-tokens";

export type AppTextProps = TextProps & {
  variant?: keyof typeof typography;
  /** Name of a color token. */
  color?: keyof ThemeTokens;
};

/** Every text style of the app comes from here. */
export function AppText({ variant = "default", color = "text", style, ...rest }: AppTextProps) {
  const tokens = useTokens();

  return <Text {...rest} style={[typography[variant], { color: tokens[color] }, style]} />;
}
