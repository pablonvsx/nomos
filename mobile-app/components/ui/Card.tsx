import React from "react";
import { Pressable, StyleSheet, View, type ViewProps } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { IconAction } from "@/components/ui/IconAction";
import { borderWidth, opacity, radius, size, spacing, typography } from "@/constants/tokens";
import { useTokens } from "@/hooks/use-tokens";

export type CardProps = ViewProps & {
  title?: string;
  /** An information button at the end of the title. */
  info?: { onPress: () => void; accessibilityLabel: string };
  /** Makes the whole card a button. */
  onPress?: () => void;
  /** Makes a pressable card one option of a single choice, outlined when chosen. */
  selected?: boolean;
};

export function Card({ title, info, onPress, selected, style, children, ...rest }: CardProps) {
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
      {title && info ? (
        <View style={styles.titleRow}>
          <AppText variant="subtitle" style={styles.title}>
            {title}
          </AppText>
          <IconAction
            icon="information-outline"
            onPress={info.onPress}
            accessibilityLabel={info.accessibilityLabel}
            style={styles.info}
          />
        </View>
      ) : title ? (
        <AppText variant="subtitle">{title}</AppText>
      ) : null}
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
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.two,
  },
  title: {
    flex: 1,
  },
  info: {
    // The touch area is taller than the title and must not stretch its row.
    marginVertical: -(size.control - typography.subtitle.lineHeight) / 2,
    marginRight: -spacing.two,
  },
  selected: {
    borderWidth: borderWidth.selected,
    // Gives back the extra border, so the content does not move.
    padding: spacing.three - (borderWidth.selected - StyleSheet.hairlineWidth),
  },
});
