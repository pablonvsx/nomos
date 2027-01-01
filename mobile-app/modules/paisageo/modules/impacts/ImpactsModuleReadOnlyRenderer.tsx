import React, { useState } from "react";
import { View, StyleSheet, Pressable } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { opacity, radius, readingDensity, size, spacing } from "@/constants/tokens";
import { useTokens } from "@/hooks/use-tokens";
import { useI18n } from "@/contexts/i18n-context";
import { useProtocolTranslations } from "@/hooks/use-protocol-translations";
import { displayValue } from "@/modules/generic/read-only-display";
import type { ModuleReadOnlyRendererProps } from "@/modules/generic/module-read-only-renderer-registry";
import type { ImpactsModuleData } from "./serde";
import { IMPACTS_FIELD_CONFIG } from "./impact-types-config";

// Thin 3-segment fill bar: filled segments use the primary color and empty
// ones the border color, so the level reads visually without introducing
// semantic red/yellow/green colors.
function ImpactLevelBar({ level }: { level: number }) {
  const tokens = useTokens();

  return (
    <View style={styles.levelBar}>
      {[1, 2, 3].map((segment) => (
        <View
          key={segment}
          style={[
            styles.levelSegment,
            { backgroundColor: segment <= level ? tokens.primary : tokens.border },
          ]}
        />
      ))}
    </View>
  );
}

// Relocated as-is from app/(survey)/survey-point-details/[id].tsx (Fase 5 of
// the plugin-architecture migration), then redesigned to be more visual:
// tapping an impact reveals its magnitude description, and a thin 3-level
// bar shows the magnitude at a glance next to the kept text label.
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
      level: magIndex >= 0 ? magIndex + 1 : 0,
    };
  };

  return (
    <Card title={t("surveyView.impacts")}>
      {impactsData.impacts.length === 0 ? (
        <AppText>-</AppText>
      ) : (
        <View style={styles.list}>
          {impactsData.impacts.map((impact, index) => {
            const { typeLabel, magnitudeLabel, magnitudeDesc, level } = resolveImpact(impact.type, impact.magnitude);
            const expanded = expandedIndices.has(index);
            const hasDescription = Boolean(magnitudeDesc);

            return (
              <View
                key={`impact-${index}`}
                style={index > 0 ? [styles.separated, { borderTopColor: tokens.border }] : undefined}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded }}
                  onPress={() => toggleExpanded(index)}
                  style={({ pressed }) => [styles.header, pressed && { opacity: opacity.pressed }]}
                >
                  <MaterialCommunityIcons
                    name={expanded ? "chevron-down" : "chevron-right"}
                    size={20}
                    color={tokens.primarySoft}
                  />
                  <View style={styles.flex}>
                    <AppText variant="smallBold">{typeLabel}</AppText>
                    <View style={styles.magnitudeRow}>
                      <AppText variant="small" color="textSecondary">
                        {t("surveyView.magnitude")}: {magnitudeLabel}
                      </AppText>
                      <ImpactLevelBar level={level} />
                    </View>
                  </View>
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
  flex: { flex: 1 },
  separated: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: readingDensity.gap },
  header: { minHeight: size.control, flexDirection: "row", alignItems: "center", gap: spacing.two },
  magnitudeRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: spacing.two },
  levelBar: { flexDirection: "row", gap: spacing.half },
  levelSegment: { width: spacing.three, height: spacing.one, borderRadius: radius.full },
  // Aligned with the text of the header, past the chevron.
  indented: { marginLeft: 20 + spacing.two },
});
