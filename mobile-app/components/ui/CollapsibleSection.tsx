import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { IconAction } from "@/components/ui/IconAction";
import { opacity, size, spacing } from "@/constants/tokens";
import { useTokens } from "@/hooks/use-tokens";

export interface CollapsibleSectionProps {
  title: string;
  /** Text under the title, shown open or closed, such as a count. */
  description?: string;
  expanded: boolean;
  onToggle: () => void;
  /** Shown while closed, to say there is something inside. */
  badge?: string;
  /** An information button at the end of the header. */
  info?: { onPress: () => void; accessibilityLabel: string };
  /** False when the section opens a card, where the top line would separate nothing. */
  bordered?: boolean;
  /** "subtitle" when the header is the title of its card. */
  titleVariant?: "smallBold" | "subtitle";
  children: React.ReactNode;
}

/** A part of a card that opens and closes, for optional content. */
export function CollapsibleSection({
  title,
  description,
  expanded,
  onToggle,
  badge,
  info,
  bordered = true,
  titleVariant = "smallBold",
  children,
}: CollapsibleSectionProps) {
  const tokens = useTokens();

  return (
    <View style={[styles.section, { borderTopColor: tokens.border }, !bordered && styles.unbordered]}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          onPress={onToggle}
          style={({ pressed }) => [styles.toggle, pressed && { opacity: opacity.pressed }]}
        >
          <MaterialCommunityIcons
            name={expanded ? "chevron-down" : "chevron-right"}
            size={20}
            color={tokens.primarySoft}
          />
          <View style={styles.title}>
            <AppText variant={titleVariant}>{title}</AppText>
            {description ? (
              <AppText variant="caption" color="textSecondary">
                {description}
              </AppText>
            ) : null}
          </View>
          {!expanded && badge ? (
            <AppText variant="smallBold" color="primarySoft">
              {badge}
            </AppText>
          ) : null}
        </Pressable>
        {info ? (
          <IconAction
            icon="information-outline"
            onPress={info.onPress}
            accessibilityLabel={info.accessibilityLabel}
          />
        ) : null}
      </View>
      {expanded ? children : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.one,
    gap: spacing.two,
  },
  unbordered: {
    borderTopWidth: 0,
    paddingTop: 0,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
  },
  toggle: {
    flex: 1,
    minHeight: size.control,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.two,
  },
  title: {
    flex: 1,
  },
});
