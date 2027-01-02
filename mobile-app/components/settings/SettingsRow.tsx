import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, View } from "react-native";

import type { IconName } from "@/components/ui/Button";
import { ListRow } from "@/components/ui/ListRow";
import { opacity, radius, size } from "@/constants/tokens";
import { useTokens } from "@/hooks/use-tokens";

const ARROW = { forward: "chevron-right", external: "open-in-new" } as const;

export interface SettingsRowProps {
  icon: IconName;
  title: string;
  description?: string;
  /** Short value at the end of the row. */
  value?: string;
  /** "forward" for what opens in the app, "external" for a link that leaves it. */
  arrow?: keyof typeof ARROW;
  disabled?: boolean;
  onPress?: () => void;
}

/** A compact row of the Settings screen, with its icon on a small square. */
export function SettingsRow({
  icon,
  title,
  description,
  value,
  arrow,
  disabled = false,
  onPress,
}: SettingsRowProps) {
  const tokens = useTokens();

  return (
    <ListRow
      leading={
        <View
          style={[
            styles.iconBox,
            { backgroundColor: tokens.surfaceRaised },
            disabled && { opacity: opacity.disabled },
          ]}
        >
          <MaterialCommunityIcons name={icon} size={20} color={tokens.textSecondary} />
        </View>
      }
      title={title}
      meta={value}
      description={description}
      descriptionVariant="caption"
      right={
        arrow ? <MaterialCommunityIcons name={ARROW[arrow]} size={20} color={tokens.textSecondary} /> : null
      }
      disabled={disabled}
      onPress={onPress}
    />
  );
}

/** Rows one under the other, with a line between them. */
export function SettingsRows({ children }: { children: React.ReactNode }) {
  const tokens = useTokens();

  return (
    <View>
      {React.Children.toArray(children).map((row, index) => (
        <React.Fragment key={index}>
          {index > 0 ? <View style={[styles.separator, { backgroundColor: tokens.border }]} /> : null}
          {row}
        </React.Fragment>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  iconBox: {
    width: size.iconBox,
    height: size.iconBox,
    borderRadius: radius.iconBox,
    alignItems: "center",
    justifyContent: "center",
  },
  separator: {
    height: StyleSheet.hairlineWidth,
  },
});
