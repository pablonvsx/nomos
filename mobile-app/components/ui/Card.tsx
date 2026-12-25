import React from "react";
import { StyleSheet, View, type ViewProps } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { radius, spacing } from "@/constants/tokens";
import { useTokens } from "@/hooks/use-tokens";

export type CardProps = ViewProps & { title?: string };

export function Card({ title, style, children, ...rest }: CardProps) {
  const tokens = useTokens();

  return (
    <View
      {...rest}
      style={[styles.card, { backgroundColor: tokens.surface, borderColor: tokens.border }, style]}
    >
      {title ? <AppText variant="subtitle">{title}</AppText> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.three,
    gap: spacing.two,
  },
});
