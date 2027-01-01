import React, { useState, useEffect } from "react";
import { View, StyleSheet } from "react-native";
import { AppText } from "@/components/ui/AppText";
import { ChipGroup } from "@/components/ui/Chip";
import { spacing } from "@/constants/tokens";
import { useProtocolTranslations } from "@/hooks/use-protocol-translations";

interface Props {
  field: any; // O objeto do JSON (classes, items)
  value?: string; // JSON string salvo no banco
  onChange: (value: string) => void;
}

export default function SurfaceCoverInput({ field, value, onChange }: Props) {
  const { translateField } = useProtocolTranslations();

  // Estado: { "litter_layer": "5-25%", "rockiness": "absent" }
  const [answers, setAnswers] = useState<Record<string, string>>({});

  useEffect(() => {
    if (value) {
      try {
        setAnswers(JSON.parse(value));
      } catch {
        /* ignore */
      }
    }
  }, [value]);

  const handleSelect = (itemKey: string, percentClass: string) => {
    const newAnswers = { ...answers, [itemKey]: percentClass };
    setAnswers(newAnswers);
    onChange(JSON.stringify(newAnswers));
  };

  const classOptions = field.classes.map((cls: { value: string; label: unknown }) => ({
    value: cls.value,
    label: translateField(cls.label),
  }));

  return (
    <View style={styles.list}>
      {field.items.map((item: any) => (
        <View key={item.key} style={styles.item}>
          <View>
            <AppText variant="smallBold">{translateField(item.label)}</AppText>
            {/* Renders the field description if present in the protocol */}
            {item.desc && (
              <AppText justified variant="small" color="textSecondary">
                {translateField(item.desc)}
              </AppText>
            )}
          </View>

          <ChipGroup<string>
            options={classOptions}
            value={answers[item.key] ?? null}
            onChange={(percentClass) => handleSelect(item.key, percentClass)}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.three },
  item: { gap: spacing.two },
});
