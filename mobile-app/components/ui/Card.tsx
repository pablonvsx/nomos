import React, { useContext } from "react";
import { Pressable, StyleSheet, View, type ViewProps } from "react-native";

import { AppText } from "@/components/ui/AppText";
import type { IconName } from "@/components/ui/Button";
import { GridCellContext } from "@/components/ui/GridCellContext";
import { ReadingDensityContext } from "@/components/ui/ReadingDensityContext";
import { IconAction } from "@/components/ui/IconAction";
import {
  borderWidth,
  opacity,
  radius,
  readingDensity,
  size,
  spacing,
  typography,
} from "@/constants/tokens";
import { useTokens } from "@/hooks/use-tokens";

export type CardProps = ViewProps & {
  title?: string;
  /** An information button at the end of the title. */
  info?: { onPress: () => void; accessibilityLabel: string };
  /** An icon button at the end of the title, such as edit or add. */
  action?: { icon: IconName; onPress: () => void; accessibilityLabel: string; disabled?: boolean };
  /** Makes the whole card a button. */
  onPress?: () => void;
  /** Makes a pressable card one option of a single choice, outlined when chosen. */
  selected?: boolean;
};

export function Card({ title, info, action, onPress, selected, style, children, ...rest }: CardProps) {
  const tokens = useTokens();
  const cell = useContext(GridCellContext);
  const reading = useContext(ReadingDensityContext);
  const option = selected !== undefined;
  const titleButton = info ? { icon: "information-outline" as const, ...info } : action;

  const look = [
    styles.card,
    reading && styles.reading,
    { backgroundColor: tokens.surface, borderColor: selected ? tokens.primary : tokens.border },
    selected && styles.selected,
    cell,
    style,
  ];
  const content = (
    // What is inside a cell is not a cell itself.
    <GridCellContext.Provider value={null}>
      {title && titleButton ? (
        <View style={styles.titleRow}>
          <AppText variant="subtitle" style={styles.title}>
            {title}
          </AppText>
          <IconAction {...titleButton} style={styles.titleButton} />
        </View>
      ) : title ? (
        <AppText variant="subtitle">{title}</AppText>
      ) : null}
      {children}
    </GridCellContext.Provider>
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
  reading: {
    padding: readingDensity.cardPadding,
    gap: readingDensity.gap,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.two,
  },
  title: {
    flex: 1,
  },
  titleButton: {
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
