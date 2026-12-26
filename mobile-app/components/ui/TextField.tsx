import React, { useContext, useEffect, useImperativeHandle, useRef, useState } from "react";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, StyleSheet, TextInput as NativeTextInput, View, type TextInputProps } from "react-native";
import { TextInput } from "react-native-paper";

import { AppText } from "@/components/ui/AppText";
import type { IconName } from "@/components/ui/Button";
import { FieldFocusContext } from "@/components/ui/FieldFocusContext";
import { FieldFrame } from "@/components/ui/FieldFrame";
import { opacity, radius, size, spacing, typography } from "@/constants/tokens";
import { useTokens } from "@/hooks/use-tokens";

export interface TextFieldProps
  extends Pick<
    TextInputProps,
    | "keyboardType"
    | "autoCapitalize"
    | "autoCorrect"
    | "spellCheck"
    | "autoComplete"
    | "importantForAutofill"
    | "secureTextEntry"
    | "autoFocus"
    | "editable"
    | "maxLength"
    | "returnKeyType"
    | "onSubmitEditing"
    | "submitBehavior"
  > {
  /** Left out where the caller already shows the name of the field. */
  label?: string;
  /** Read aloud. Needed when there is no label. */
  accessibilityLabel?: string;
  value: string;
  onChangeText: (text: string) => void;
  hint?: string;
  /** Shown at the end of the box, for example "m²". */
  unit?: string;
  error?: string;
  /** The error look without a message, when the caller shows one for a group of fields. */
  invalid?: boolean;
  placeholder?: string;
  /** A taller box that wraps long text, for notes. */
  multiline?: boolean;
  /**
   * Feeds `value` back on every keystroke, for fields that reject or rewrite
   * what is typed. Meant for numeric keyboards, which have no word suggestions.
   */
  controlled?: boolean;
  /** An icon button at the end of the box. It does not take the focus. */
  action?: { icon: IconName; onPress: () => void; accessibilityLabel: string };
  onBlur?: () => void;
  /** To move the focus here from the code. */
  focusRef?: React.Ref<{ focus: () => void }>;
}

export function TextField({
  label,
  value,
  onChangeText,
  hint,
  unit,
  error,
  invalid = false,
  placeholder,
  multiline = false,
  controlled = false,
  action,
  accessibilityLabel,
  focusRef,
  onBlur,
  ...inputProps
}: TextFieldProps) {
  const tokens = useTokens();
  const onFieldFocus = useContext(FieldFocusContext);
  // The text the input had when it got focus, or null while it has none.
  const [focusedText, setFocusedText] = useState<string | null>(null);
  // Width taken by the unit and the action, which sit over the end of the box.
  const [trailingWidth, setTrailingWidth] = useState(0);
  // Paper does not export the type of its input handle.
  const inputRef = useRef<any>(null);
  const typedRef = useRef(value);
  const focused = focusedText !== null;
  useImperativeHandle(focusRef, () => ({ focus: () => inputRef.current?.focus() }), []);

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
          accessibilityLabel={accessibilityLabel ?? label}
          value={value}
          // Paper stays controlled; only the native input is released while focused.
          render={(props) => (
            <NativeTextInput
              // Paper's ref type does not match the one of React Native 0.88.
              {...(props as TextInputProps)}
              value={focused && !controlled ? undefined : value}
              defaultValue={controlled ? undefined : (focusedText ?? undefined)}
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
          onBlur={() => {
            setFocusedText(null);
            onBlur?.();
          }}
          error={invalid || Boolean(error)}
          placeholder={placeholder}
          placeholderTextColor={tokens.textSecondary}
          textColor={tokens.text}
          multiline={multiline}
          outlineColor={tokens.borderStrong}
          activeOutlineColor={tokens.primary}
          outlineStyle={styles.outline}
          style={[{ backgroundColor: tokens.surfaceRaised }, multiline && styles.multiline]}
          contentStyle={[
            styles.content,
            unit || action ? { paddingRight: trailingWidth + (action ? spacing.two : spacing.four) } : null,
          ]}
        />
        {unit || action ? (
          <View
            pointerEvents="box-none"
            onLayout={(event) => setTrailingWidth(event.nativeEvent.layout.width)}
            style={[styles.trailing, !action && styles.trailingText, multiline && styles.trailingTop]}
          >
            {unit ? (
              <View pointerEvents="none">
                <AppText variant="small" color="textSecondary">
                  {unit}
                </AppText>
              </View>
            ) : null}
            {action ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={action.accessibilityLabel}
                onPress={action.onPress}
                style={({ pressed }) => [styles.action, pressed && { opacity: opacity.pressed }]}
              >
                <MaterialCommunityIcons name={action.icon} size={20} color={tokens.textSecondary} />
              </Pressable>
            ) : null}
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
  trailing: {
    position: "absolute",
    top: 0,
    bottom: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.one,
  },
  trailingText: {
    right: spacing.three,
  },
  trailingTop: {
    alignItems: "flex-start",
    paddingTop: spacing.two,
  },
  action: {
    width: size.control,
    height: size.control,
    alignItems: "center",
    justifyContent: "center",
  },
});
