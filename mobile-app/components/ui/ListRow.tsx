import { MaterialCommunityIcons } from "@expo/vector-icons";
import React, { useContext } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import type { IconName } from "@/components/ui/Button";
import { ReadingDensityContext } from "@/components/ui/ReadingDensityContext";
import { opacity, readingDensity, size, spacing } from "@/constants/tokens";
import { useTokens } from "@/hooks/use-tokens";

export interface ListRowProps {
  title: string;
  /** For titles that are read as italic, such as a scientific name. */
  italicTitle?: boolean;
  icon?: IconName;
  /** An element of the screen's own at the start of the row, in place of the icon. */
  leading?: React.ReactNode;
  /** Small text at the end of the title line, such as a date. */
  meta?: string;
  /** Text under the title. May contain AppText spans, for a colored part. */
  description?: React.ReactNode;
  /** "caption" for a description smaller than the usual one. */
  descriptionVariant?: "small" | "caption";
  /** Justifies the description, when it is a paragraph rather than a value. */
  justified?: boolean;
  /** Shown at the end of the row, such as the current value. */
  right?: React.ReactNode;
  /** Makes the row one option of a single choice, marked when true. */
  checked?: boolean;
  /**
   * Marks the start of the row also while unchecked, for the options of a form.
   * "checkbox" is for choosing any number of them.
   */
  indicator?: "radio" | "checkbox";
  /** Mutes the icon and the title. The description stays readable, to say why. */
  disabled?: boolean;
  /** Without it the row only shows information. */
  onPress?: () => void;
}

const INDICATOR = {
  radio: { on: "radiobox-marked", off: "radiobox-blank" },
  checkbox: { on: "checkbox-marked", off: "checkbox-blank-outline" },
} as const;

export function ListRow({
  title,
  italicTitle = false,
  icon,
  leading,
  meta,
  description,
  descriptionVariant = "small",
  justified = false,
  right,
  checked,
  indicator,
  disabled = false,
  onPress,
}: ListRowProps) {
  const tokens = useTokens();
  const reading = useContext(ReadingDensityContext);
  const option = checked !== undefined || indicator !== undefined;
  const pressable = onPress !== undefined && !disabled;
  const muted = disabled ? { opacity: opacity.disabled } : null;
  const titleText = (
    <AppText style={[meta ? styles.title : null, italicTitle && styles.italic, muted]}>{title}</AppText>
  );

  return (
    <Pressable
      // An information row is read as plain text, not as a control.
      accessibilityRole={
        indicator ?? (option ? "radio" : onPress || disabled ? "button" : undefined)
      }
      accessibilityState={{ disabled, ...(option ? { checked: checked === true } : null) }}
      disabled={!pressable}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        reading && styles.reading,
        pressed && { opacity: opacity.pressed },
      ]}
    >
      {indicator ? (
        <MaterialCommunityIcons
          name={INDICATOR[indicator][checked ? "on" : "off"]}
          size={24}
          color={checked ? tokens.primarySoft : tokens.textSecondary}
          style={muted}
        />
      ) : null}
      {leading ??
        (icon ? (
          <MaterialCommunityIcons name={icon} size={24} color={tokens.textSecondary} style={muted} />
        ) : null)}
      <View style={styles.texts}>
        {meta ? (
          <View style={styles.titleLine}>
            {titleText}
            <AppText variant="caption" color="textSecondary">
              {meta}
            </AppText>
          </View>
        ) : (
          titleText
        )}
        {description ? (
          <AppText justified={justified} variant={descriptionVariant} color="textSecondary">
            {description}
          </AppText>
        ) : null}
      </View>
      {right}
      {checked && !indicator ? <MaterialCommunityIcons name="check" size={20} color={tokens.primarySoft} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: size.control,
    paddingVertical: spacing.two,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.three,
  },
  reading: {
    paddingVertical: readingDensity.gap,
  },
  texts: {
    flex: 1,
  },
  // Where both do not fit, the small text goes to the next line.
  titleLine: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "baseline",
    columnGap: spacing.two,
  },
  title: {
    flexGrow: 1,
    flexShrink: 1,
  },
  italic: {
    fontStyle: "italic",
  },
});
