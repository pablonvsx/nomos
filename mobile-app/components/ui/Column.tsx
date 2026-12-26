import React from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";

import { maxWidth } from "@/constants/tokens";

/**
 * The single centered column of wide windows; on a phone it is the whole width.
 * Also used as the content style of the lists that build their own column.
 */
export const columnStyle = {
  width: "100%",
  maxWidth: maxWidth.screen,
  alignSelf: "center",
} as const;

export function Column({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[columnStyle, style]}>{children}</View>;
}
