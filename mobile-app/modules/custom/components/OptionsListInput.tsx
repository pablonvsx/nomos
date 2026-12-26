import React, { useState, useEffect, memo } from "react";
import { View, StyleSheet } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { IconAction } from "@/components/ui/IconAction";
import { TextField } from "@/components/ui/TextField";
import { spacing } from "@/constants/tokens";
import { useI18n } from "@/contexts/i18n-context";
import { CustomFieldOption } from "@/types/database";

interface Props {
  value?: CustomFieldOption[];
  onChange: (value: CustomFieldOption[]) => void;
  placeholder?: string;
  label?: string;
}

function OptionsListInput({ value, onChange, placeholder, label }: Props) {
  const { t } = useI18n();
  const [options, setOptions] = useState<CustomFieldOption[]>([]);
  const [errorText, setErrorText] = useState("");
  // The next option being typed.
  const [inputText, setInputText] = useState("");

  // Load initial data
  useEffect(() => {
    if (value && Array.isArray(value)) {
      setOptions(value);
    } else {
      setOptions([]);
    }
  }, [value]);

  const handleAdd = () => {
    const trimmed = inputText.trim();
    if (!trimmed) return;

    const isDuplicate = options.some(
      (o) => o.value.toLowerCase() === trimmed.toLowerCase()
    );
    if (isDuplicate) {
      setErrorText(t("protocol.duplicateOption"));
      return;
    }

    const newOptions = [...options, { value: trimmed }];
    setOptions(newOptions);
    onChange(newOptions);
    setErrorText("");
    setInputText("");
  };

  const handleRemove = (indexToRemove: number) => {
    const newOptions = options.filter((_, idx) => idx !== indexToRemove);
    setOptions(newOptions);
    onChange(newOptions);
  };

  const handleDescriptionChange = (indexToChange: number, description: string) => {
    const newOptions = options.map((o, idx) =>
      idx === indexToChange ? { ...o, description: description || undefined } : o,
    );
    setOptions(newOptions);
    onChange(newOptions);
  };

  return (
    <View style={styles.container}>
      <TextField
        label={label}
        accessibilityLabel={label ?? placeholder}
        placeholder={placeholder}
        value={inputText}
        onChangeText={(text) => {
          setInputText(text);
          if (errorText) setErrorText("");
        }}
        error={errorText || undefined}
        action={{ icon: "plus", accessibilityLabel: t("common.add"), onPress: handleAdd }}
        onSubmitEditing={handleAdd}
        autoCorrect={false}
        spellCheck={false}
        autoComplete="off"
        importantForAutofill="no"
      />

      {options.map((option, index) => (
        <View key={index}>
          <View style={styles.optionHeader}>
            <AppText style={styles.optionValue}>{option.value}</AppText>
            <IconAction
              icon="close"
              color="textSecondary"
              accessibilityLabel={t("common.close")}
              onPress={() => handleRemove(index)}
            />
          </View>
          <TextField
            accessibilityLabel={t("protocol.optionDescriptionPlaceholder")}
            placeholder={t("protocol.optionDescriptionPlaceholder")}
            value={option.description || ""}
            onChangeText={(text) => handleDescriptionChange(index, text)}
            autoCorrect={false}
            spellCheck={false}
            autoComplete="off"
            importantForAutofill="no"
          />
        </View>
      ))}
    </View>
  );
}

export default memo(OptionsListInput);

const styles = StyleSheet.create({
  container: { gap: spacing.three },
  optionHeader: { flexDirection: "row", alignItems: "center" },
  optionValue: { flex: 1 },
});
