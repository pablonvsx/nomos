import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from "react-native";

import type { IconName } from "@/components/ui/Button";
import { opacity, radius, size, spacing } from "@/constants/tokens";
import { useTokens } from "@/hooks/use-tokens";
import { MAP_OVERLAY_SHADOW } from "./map-overlay-styles";

export interface MapButtonProps {
  icon: IconName;
  onPress: () => void;
  accessibilityLabel: string;
  /** Position over the map (top, left, right). */
  style?: StyleProp<ViewStyle>;
}

/** A round button floating over a map. The shadow keeps it visible on any tile. */
export function MapButton({ icon, onPress, accessibilityLabel, style }: MapButtonProps) {
  const tokens = useTokens();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: tokens.surface, opacity: pressed ? opacity.pressed : 1 },
        style,
      ]}
    >
      <MaterialCommunityIcons name={icon} size={24} color={tokens.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    position: "absolute",
    width: size.control,
    height: size.control,
    // With the margin it takes the same room as the icon button it replaced.
    margin: spacing.half,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    ...MAP_OVERLAY_SHADOW,
  },
});
