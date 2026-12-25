import React from "react";
import { Pressable, StyleSheet, View, type ViewProps } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { borderWidth, opacity, radius, spacing } from "@/constants/tokens";
import { useTokens } from "@/hooks/use-tokens";

export type CardProps = ViewProps & {
  title?: string;
  /** Makes the whole card a button. */
  onPress?: () => void;
  /** Makes a pressable card one option of a single choice, outlined when chosen. */
  selected?: boolean;
};

export function Card({ title, onPress, selected, style, children, ...rest }: CardProps) {
  const tokens = useTokens();
  const option = selected !== undefined;

  const look = [
    styles.card,
    { backgroundColor: tokens.surface, borderColor: selected ? tokens.primary : tokens.border },
    selected && styles.selected,
    style,
  ];
  const content = (
    <>
      {title ? <AppText variant="subtitle">{title}</AppText> : null}
      {children}
    </>
  );

  if (!onPress) {
    return (
      <View {...rest} style={look}>
        {content}
      </View>
    );
  }

  return (
    <Pressable
      {...rest}
      accessibilityRole={option ? "radio" : "button"}
      accessibilityState={option ? { checked: selected } : undefined}
      onPress={onPress}
      style={({ pressed }) => [look, pressed && { opacity: opacity.pressed }]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.three,
    gap: spacing.two,
  },
  selected: {
    borderWidth: borderWidth.selected,
    // Gives back the extra border, so the content does not move.
    padding: spacing.three - (borderWidth.selected - StyleSheet.hairlineWidth),
  },
});
