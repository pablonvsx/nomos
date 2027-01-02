import React, { useState } from "react";
import { View, StyleSheet, Pressable } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { AppText } from "@/components/ui/AppText";
import type { IconName } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { opacity, radius, readingDensity, size, spacing, type ThemeTokens } from "@/constants/tokens";
import { useTokens } from "@/hooks/use-tokens";
import { useI18n } from "@/contexts/i18n-context";
import { useProtocolTranslations } from "@/hooks/use-protocol-translations";
import { displayValue } from "@/modules/generic/read-only-display";
import type { ModuleReadOnlyRendererProps } from "@/modules/generic/module-read-only-renderer-registry";
import type { ImpactsModuleData } from "./serde";
import { IMPACTS_FIELD_CONFIG } from "./impact-types-config";

const TYPE_ICON: Record<string, IconName> = {
  pollution: "biohazard",
  erosion: "landslide",
  invasive_species: "sprout",
  fire: "fire",
  frost: "snowflake",
  mining: "pickaxe",
  drought: "water-off",
  overgrazing: "cow",
  burial: "layers-triple",
  vegetation_removal: "axe",
};

const MAGNITUDE_COLOR: Record<string, keyof ThemeTokens> = {
  occasional: "textSecondary",
  common: "warning",
  critical: "danger",
};

// Read-only view of the impacts of a point: one block per impact, with its magnitude in a
// colored tag. Tapping a block reveals the description of that magnitude; the observation
// typed in the field is always visible.
export function ImpactsModuleReadOnlyRenderer({ value }: ModuleReadOnlyRendererProps) {
  const tokens = useTokens();
  const { t } = useI18n();
  const { translateField } = useProtocolTranslations();
  const impactsData = (value ?? { impacts: [] }) as ImpactsModuleData;
  const [expandedIndices, setExpandedIndices] = useState<Set<number>>(new Set());

  const toggleExpanded = (index: number) => {
    setExpandedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  // Impact type/magnitude are stored as the canonical option key (see
  // ImpactList.tsx), not the pt/en label text - resolve them against
  // IMPACTS_FIELD_CONFIG's own option shape ({key,label,desc,magnitude_desc}
  // for types, {value,pt,en,es,fr} for magnitudes), matching how ImpactList
  // itself resolves the same values.
  const resolveImpact = (type: string, magnitude: string) => {
    const typeOption = IMPACTS_FIELD_CONFIG.options.find((o) => o.key === type);
    const magIndex = IMPACTS_FIELD_CONFIG.config.magnitude_options.findIndex((m) => m.value === magnitude);
    const magnitudeOption = magIndex >= 0 ? IMPACTS_FIELD_CONFIG.config.magnitude_options[magIndex] : undefined;

    return {
      typeLabel: typeOption ? translateField(typeOption.label) : type,
      magnitudeLabel: magnitudeOption ? translateField(magnitudeOption) : displayValue(magnitude),
      magnitudeDesc: typeOption?.magnitude_desc?.[magIndex] ? translateField(typeOption.magnitude_desc[magIndex]) : null,
    };
  };

  return (
    <Card title={t("surveyView.impacts")}>
      {impactsData.impacts.length === 0 ? (
        <AppText>-</AppText>
      ) : (
        <View style={styles.list}>
          {impactsData.impacts.map((impact, index) => {
            const { typeLabel, magnitudeLabel, magnitudeDesc } = resolveImpact(impact.type, impact.magnitude);
            const magnitudeColor = MAGNITUDE_COLOR[impact.magnitude] ?? "textSecondary";
            const expanded = expandedIndices.has(index);
            const hasDescription = Boolean(magnitudeDesc);
            const hasText = (expanded && hasDescription) || Boolean(impact.details);

            return (
              <View
                key={`impact-${index}`}
                style={[styles.block, hasText && styles.withText, { backgroundColor: tokens.surfaceRaised }]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${typeLabel}, ${t("surveyView.magnitude")}: ${magnitudeLabel}`}
                  accessibilityState={{ expanded }}
                  onPress={() => toggleExpanded(index)}
                  style={({ pressed }) => [styles.header, pressed && { opacity: opacity.pressed }]}
                >
                  <MaterialCommunityIcons
                    name={TYPE_ICON[impact.type] ?? "alert-circle-outline"}
                    size={20}
                    color={tokens.primarySoft}
                  />
                  <View style={styles.heading}>
                    <AppText variant="smallBold" style={styles.name}>
                      {typeLabel}
                    </AppText>
                    <View style={[styles.tag, { borderColor: tokens[magnitudeColor] }]}>
                      <AppText variant="caption" color={magnitudeColor}>
                        {magnitudeLabel}
                      </AppText>
                    </View>
                  </View>
                  <MaterialCommunityIcons
                    name={expanded ? "chevron-down" : "chevron-right"}
                    size={20}
                    color={tokens.textSecondary}
                  />
                </Pressable>

                {expanded && hasDescription && (
                  <AppText justified variant="small" color="textSecondary" style={styles.indented}>
                    {magnitudeDesc}
                  </AppText>
                )}

                {impact.details ? (
                  <AppText variant="small" style={styles.indented}>
                    {impact.details}
                  </AppText>
                ) : null}
              </View>
            );
          })}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  list: { gap: readingDensity.gap },
  // The header's 48 of touch height is already the margin above and below a closed block.
  block: { borderRadius: radius.small, paddingHorizontal: readingDensity.cardPadding },
  withText: { paddingBottom: readingDensity.cardPadding },
  header: { minHeight: size.control, flexDirection: "row", alignItems: "center", gap: spacing.two },
  // Where name and tag do not fit on one line, the tag goes below.
  heading: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: spacing.two,
    rowGap: spacing.half,
  },
  name: { flexGrow: 1, flexShrink: 1 },
  tag: { borderWidth: 1, borderRadius: radius.full, paddingHorizontal: spacing.two },
  // Aligned with the name, past the icon of the type.
  indented: { marginLeft: 20 + spacing.two },
});
