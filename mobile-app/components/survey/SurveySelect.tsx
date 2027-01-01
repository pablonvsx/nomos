// src/components/survey/SurveySelect.tsx
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { ChipGroup, MultiChipGroup } from "@/components/ui/Chip";
import { IconAction } from "@/components/ui/IconAction";
import { ListRow } from "@/components/ui/ListRow";
import { size, spacing, typography } from "@/constants/tokens";
import { useI18n } from "@/contexts/i18n-context";
import { hasDescriptions, toggleValue } from "@/core/ui/selection";

type SelectOption = string | { label: string; value?: string; desc?: string };

interface Props {
  options: SelectOption[];
  value?: string | string[];
  onChange: (val: string | string[]) => void;
  label: string;
  multiple?: boolean;
  hideLabel?: boolean;
  desc?: string;
  onInfoPress?: (text: string) => void;
  /** When true, each option's description appears as always-visible text
   *  below the label, instead of the "i" icon + modal (used by the custom
   *  protocol; PAISAGEO never sets this, keeping the icon+modal). */
  inlineDesc?: boolean;
}

// Normalize option to { label, value, desc }
function resolveOption(opt: SelectOption): { label: string; value: string; desc?: string } {
  if (typeof opt === "string") return { label: opt, value: opt };
  return { label: opt.label, value: opt.value ?? opt.label, desc: opt.desc };
}

function SurveySelect({
  options,
  value,
  onChange,
  label,
  multiple = false,
  hideLabel = false,
  desc,
  onInfoPress,
  inlineDesc = false,
}: Props) {
  const { t } = useI18n();

  // Kept locally so the mark shows on the tap, before the form re-renders.
  const [localMultipleValue, setLocalMultipleValue] = useState<string[]>(
    Array.isArray(value) ? value : []
  );
  const [localSingleValue, setLocalSingleValue] = useState<string>(
    typeof value === "string" ? value : ""
  );

  useEffect(() => {
    if (multiple) {
      setLocalMultipleValue(Array.isArray(value) ? value : []);
      return;
    }
    setLocalSingleValue(typeof value === "string" ? value : "");
  }, [multiple, value]);

  const handleMultipleChange = useCallback((newValues: string[]) => {
    setLocalMultipleValue(newValues);
    onChange(newValues);
  }, [onChange]);

  const handleSingleChange = useCallback((optValue: string) => {
    setLocalSingleValue(optValue);
    onChange(optValue);
  }, [onChange]);

  const resolved = useMemo(() => options.map(resolveOption), [options]);

  const renderRows = () => (
    <View>
      {resolved.map((option) => {
        const checked = multiple
          ? localMultipleValue.includes(option.value)
          : localSingleValue === option.value;
        const optionDesc = option.desc;

        return (
          <View key={option.value} style={styles.optionRow}>
            <View style={styles.flex}>
              <ListRow
                title={option.label}
                description={inlineDesc ? optionDesc : undefined}
                indicator={multiple ? "checkbox" : "radio"}
                checked={checked}
                onPress={() =>
                  multiple
                    ? handleMultipleChange(toggleValue(localMultipleValue, option.value))
                    : handleSingleChange(option.value)
                }
              />
            </View>
            {!inlineDesc && optionDesc && onInfoPress ? (
              <IconAction
                icon="information-outline"
                accessibilityLabel={t("common.info")}
                onPress={() => onInfoPress(optionDesc)}
              />
            ) : null}
          </View>
        );
      })}
    </View>
  );

  const renderChips = () =>
    multiple ? (
      <MultiChipGroup options={resolved} values={localMultipleValue} onChange={handleMultipleChange} />
    ) : (
      <ChipGroup
        options={resolved}
        value={localSingleValue || null}
        onChange={handleSingleChange}
      />
    );

  return (
    <View style={styles.container}>
      {/* Label row with optional section-level info */}
      {!hideLabel && (
        <View style={styles.labelRow}>
          <AppText variant="small" style={styles.flex}>
            {label}
          </AppText>
          {desc && onInfoPress && !inlineDesc ? (
            <IconAction
              icon="information-outline"
              accessibilityLabel={t("common.info")}
              onPress={() => onInfoPress(desc)}
              style={styles.labelInfo}
            />
          ) : null}
        </View>
      )}
      {inlineDesc && desc && (
        <AppText justified variant="small" color="textSecondary">
          {desc}
        </AppText>
      )}

      {hasDescriptions(resolved) ? renderRows() : renderChips()}
    </View>
  );
}

export default React.memo(SurveySelect, (prevProps, nextProps) => {
  return (
    prevProps.options === nextProps.options &&
    prevProps.value === nextProps.value &&
    prevProps.onChange === nextProps.onChange &&
    prevProps.label === nextProps.label &&
    prevProps.multiple === nextProps.multiple &&
    prevProps.hideLabel === nextProps.hideLabel &&
    prevProps.desc === nextProps.desc &&
    prevProps.onInfoPress === nextProps.onInfoPress &&
    prevProps.inlineDesc === nextProps.inlineDesc
  );
});

const styles = StyleSheet.create({
  container: { gap: spacing.two },
  labelRow: { flexDirection: "row", alignItems: "center" },
  // The touch area is taller than the label and must not stretch its row.
  labelInfo: { marginVertical: -(size.control - typography.small.lineHeight) / 2 },
  optionRow: { flexDirection: "row", alignItems: "center", gap: spacing.two },
  flex: { flex: 1 },
});
