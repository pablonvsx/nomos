import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import type { IconName } from "@/components/ui/Button";
import { IconAction } from "@/components/ui/IconAction";
import { opacity, radius, size, spacing, type ThemeTokens } from "@/constants/tokens";
import { useTokens } from "@/hooks/use-tokens";

export interface IconBlockProps {
  icon: IconName;
  title: string;
  /** Small line under the title. */
  state: string;
  /** Keeps the state on one line, cut with an ellipsis, without widening the block. */
  stateOneLine?: boolean;
  /** Border and state in primarySoft, for what is there. A checked block has them too. */
  highlighted?: boolean;
  /** Makes the block one option of a single choice, with its mark at the end. */
  checked?: boolean;
  /** Icon at the end of the block, such as "plus". */
  endIcon?: IconName;
  /** A button of its own at the end, for a block that does not take a press as a whole. */
  action?: { icon: IconName; color?: keyof ThemeTokens; accessibilityLabel: string; onPress: () => void };
  /** Without it the block only shows information, and its action. */
  onPress?: () => void;
  disabled?: boolean;
  /** Read instead of the title and the state. */
  accessibilityLabel?: string;
}

/** A small block with an icon, a name over its state, and one thing at the end. */
export function IconBlock({
  icon,
  title,
  state,
  stateOneLine = false,
  highlighted = false,
  checked,
  endIcon,
  action,
  onPress,
  disabled = false,
  accessibilityLabel,
}: IconBlockProps) {
  const tokens = useTokens();
  const option = checked !== undefined;
  const lit = highlighted || checked === true;
  const mark = option ? (checked ? "radiobox-marked" : "radiobox-blank") : endIcon;
  const look = [
    styles.block,
    { backgroundColor: tokens.surfaceRaised },
    lit && { borderColor: tokens.primarySoft },
    disabled && { opacity: opacity.disabled },
  ];

  const content = (
    <>
      <MaterialCommunityIcons name={icon} size={18} color={tokens.textSecondary} />
      <View style={styles.texts}>
        <AppText variant="smallBold">{title}</AppText>
        <AppText
          variant="micro"
          color={lit ? "primarySoft" : "textSecondary"}
          numberOfLines={stateOneLine ? 1 : undefined}
          style={stateOneLine && styles.oneLine}
        >
          {state}
        </AppText>
      </View>
      {action ? (
        <IconAction {...action} iconSize={18} style={styles.action} />
      ) : mark ? (
        <MaterialCommunityIcons
          name={mark}
          size={18}
          color={option && !checked ? tokens.textSecondary : tokens.primarySoft}
        />
      ) : null}
    </>
  );

  if (!onPress) return <View style={look}>{content}</View>;

  return (
    <Pressable
      accessibilityRole={option ? "radio" : "button"}
      accessibilityState={option ? { checked, disabled } : { disabled }}
      // The whole text, also where the state is cut.
      accessibilityLabel={accessibilityLabel ?? `${title}, ${state}`}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [look, pressed && { opacity: opacity.pressed }]}
    >
      {content}
    </Pressable>
  );
}

/**
 * Blocks side by side: where room is short, the texts wrap and the blocks grow. No
 * wrapping row, which can leave empty space under the blocks.
 */
export function IconBlocks({
  children,
  accessibilityLabel,
}: {
  children: React.ReactNode;
  /** Names the group, when the blocks are the options of one choice. */
  accessibilityLabel?: string;
}) {
  return (
    <View
      accessibilityRole={accessibilityLabel ? "radiogroup" : undefined}
      accessibilityLabel={accessibilityLabel}
      style={styles.row}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: spacing.two },
  // The border is always there, so a block keeps its size when it is highlighted.
  block: {
    flexGrow: 1,
    flexShrink: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.one,
    minHeight: size.control,
    borderRadius: radius.small,
    borderWidth: 1,
    borderColor: "transparent",
    paddingHorizontal: 10,
  },
  texts: { flexGrow: 1, flexShrink: 1 },
  // No width of its own, then all of its column: a long text does not widen the block.
  oneLine: { width: 0, minWidth: "100%" },
  // The 48 of touch of the action takes the margin and the border of the block.
  action: { marginRight: -10, marginVertical: -1 },
});
