import React, { useContext, useEffect, useRef, useState } from "react";
import { StyleSheet, TextInput as NativeTextInput, View, type TextInputProps } from "react-native";
import { TextInput } from "react-native-paper";

import { AppText } from "@/components/ui/AppText";
import { FieldFocusContext } from "@/components/ui/FieldFocusContext";
import { FieldFrame } from "@/components/ui/FieldFrame";
import { radius, spacing, typography } from "@/constants/tokens";
import { useTokens } from "@/hooks/use-tokens";

export interface TextFieldProps
  extends Pick<
    TextInputProps,
    "keyboardType" | "autoCapitalize" | "autoCorrect" | "maxLength" | "returnKeyType" | "onSubmitEditing"
  > {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  hint?: string;
  /** Shown at the end of the box, for example "m²". */
  unit?: string;
  error?: string;
  placeholder?: string;
  /** A taller box that wraps long text, for notes. */
  multiline?: boolean;
}

export function TextField({
  label,
  value,
  onChangeText,
  hint,
  unit,
  error,
  placeholder,
  multiline = false,
  ...inputProps
}: TextFieldProps) {
  const tokens = useTokens();
  const onFieldFocus = useContext(FieldFocusContext);
  // The text the input had when it got focus, or null while it has none.
  const [focusedText, setFocusedText] = useState<string | null>(null);
  const [unitWidth, setUnitWidth] = useState(0);
  // Paper does not export the type of its input handle.
  const inputRef = useRef<any>(null);
  const typedRef = useRef(value);
  const focused = focusedText !== null;

  // While focused the native input owns the text: feeding `value` back on every
  // keystroke duplicates characters on Android (see useStableTextInput). Only a
  // change that did not come from typing is pushed to the input.
  useEffect(() => {
    if (value === typedRef.current) return;
    typedRef.current = value;
    if (!focused) return;
    if (value === "") inputRef.current?.clear?.();
    setFocusedText(value);
  }, [value, focused]);

  return (
    <FieldFrame label={label} hint={hint} error={error}>
      <View>
        <TextInput
          {...inputProps}
          ref={inputRef}
          mode="outlined"
          dense
          accessibilityLabel={label}
          value={value}
          // Paper stays controlled; only the native input is released while focused.
          render={(props) => (
            <NativeTextInput
              // Paper's ref type does not match the one of React Native 0.88.
              {...(props as TextInputProps)}
              value={focused ? undefined : value}
              defaultValue={focusedText ?? undefined}
            />
          )}
          onChangeText={(text) => {
            typedRef.current = text;
            onChangeText(text);
          }}
          onFocus={(event: unknown) => {
            setFocusedText(value);
            onFieldFocus?.(event);
          }}
          onBlur={() => setFocusedText(null)}
          error={Boolean(error)}
          placeholder={placeholder}
          placeholderTextColor={tokens.textSecondary}
          textColor={tokens.text}
          multiline={multiline}
          outlineColor={tokens.borderStrong}
          activeOutlineColor={tokens.primary}
          outlineStyle={styles.outline}
          style={[{ backgroundColor: tokens.surfaceRaised }, multiline && styles.multiline]}
          contentStyle={[styles.content, unit ? { paddingRight: unitWidth + spacing.four } : null]}
        />
        {unit ? (
          <View pointerEvents="none" style={[styles.unit, multiline && styles.unitTop]}>
            <AppText
              variant="small"
              color="textSecondary"
              onLayout={(event) => setUnitWidth(event.nativeEvent.layout.width)}
            >
              {unit}
            </AppText>
          </View>
        ) : null}
      </View>
    </FieldFrame>
  );
}

const styles = StyleSheet.create({
  outline: {
    borderRadius: radius.small,
  },
  content: {
    fontSize: typography.default.fontSize,
    fontWeight: typography.default.fontWeight,
  },
  multiline: {
    minHeight: 96,
  },
  unit: {
    position: "absolute",
    top: 0,
    bottom: 0,
    right: spacing.three,
    justifyContent: "center",
  },
  unitTop: {
    justifyContent: "flex-start",
    paddingTop: spacing.two,
  },
});
