import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import type { IconName } from "@/components/ui/Button";
import { opacity, radius, readingDensity, spacing, type ThemeTokens } from "@/constants/tokens";
import { useI18n } from "@/contexts/i18n-context";
import type { FamilySlice, SpeciesSummary } from "@/core/species-catalog/catalog-summary";
import { isSingular } from "@/core/ui/count";
import { useTokens } from "@/hooks/use-tokens";

/** Colors of the three largest families, in order. */
const FAMILY_COLORS: (keyof ThemeTokens)[] = ["primarySoft", "primaryContainer", "warning"];
const REST_COLOR: keyof ThemeTokens = "borderStrong";

export interface SpeciesCatalogSummaryProps {
  summary: SpeciesSummary;
  /** Opens the catalog, from the block of an empty one. */
  onAdd: () => void;
}

/** The body of the species catalog card: three numbers and the main families. */
export function SpeciesCatalogSummary({ summary, onAdd }: SpeciesCatalogSummaryProps) {
  const tokens = useTokens();
  const { t, currentLanguage } = useI18n();

  if (summary.inCatalog === 0) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onAdd}
        style={({ pressed }) => [
          styles.empty,
          { borderColor: tokens.borderStrong },
          pressed && { opacity: opacity.pressed },
        ]}
      >
        <MaterialCommunityIcons name="leaf" size={20} color={tokens.textSecondary} />
        <View style={styles.emptyTexts}>
          <AppText variant="smallBold">{t("species.emptyCatalog")}</AppText>
          <AppText variant="caption" color="textSecondary">
            {t("species.emptyCatalogHint")}
          </AppText>
        </View>
        <MaterialCommunityIcons name="plus" size={20} color={tokens.primarySoft} />
      </Pressable>
    );
  }

  const figures: { icon: IconName; value: number; caption: string }[] = [
    { icon: "book-open-variant", value: summary.inCatalog, caption: t("species.inCatalog") },
    {
      icon: "family-tree",
      value: summary.families,
      caption: t(isSingular(summary.families, currentLanguage) ? "species.familySingular" : "species.familyPlural"),
    },
    { icon: "map-marker", value: summary.inPoints, caption: t("species.inPoints") },
  ];

  const slices = summary.slices.map((slice: FamilySlice, index) => ({
    name: slice.family ?? t("species.otherFamilies"),
    count: slice.count,
    color: tokens[slice.family === null ? REST_COLOR : FAMILY_COLORS[index]],
  }));
  // Two to a line, without a wrapping row.
  const legend = slices.flatMap((_, index) => (index % 2 === 0 ? [slices.slice(index, index + 2)] : []));

  return (
    <>
      <View style={styles.figures}>
        {figures.map((figure) => (
          <View
            key={figure.icon}
            accessible
            accessibilityLabel={`${figure.value} ${figure.caption}`}
            style={[styles.figure, { backgroundColor: tokens.surfaceRaised }]}
          >
            <MaterialCommunityIcons name={figure.icon} size={18} color={tokens.primarySoft} />
            <AppText variant="figure">{figure.value}</AppText>
            <AppText variant="micro" color="textSecondary" style={styles.centered}>
              {figure.caption}
            </AppText>
          </View>
        ))}
      </View>

      {slices.length > 0 ? (
        <>
          <AppText variant="caption" color="textSecondary">
            {t("species.topFamilies")}
          </AppText>
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={`${t("species.topFamilies")}: ${slices.map((s) => `${s.name} ${s.count}`).join(", ")}`}
            style={styles.bar}
          >
            {slices.map((slice) => (
              <View key={slice.name} style={{ flex: slice.count, backgroundColor: slice.color }} />
            ))}
          </View>
          {legend.map((line) => (
            <View key={line[0].name} style={styles.legendLine}>
              {line.map((slice) => (
                <View key={slice.name} style={styles.legendItem}>
                  <View style={[styles.dot, { backgroundColor: slice.color }]} />
                  <AppText variant="caption" numberOfLines={1} style={styles.legendName}>
                    {slice.name}
                  </AppText>
                  <AppText variant="caption" color="textSecondary">
                    {slice.count}
                  </AppText>
                </View>
              ))}
              {line.length === 1 ? <View style={styles.legendItem} /> : null}
            </View>
          ))}
        </>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  figures: { flexDirection: "row", gap: spacing.two },
  figure: {
    flex: 1,
    alignItems: "center",
    borderRadius: radius.small,
    paddingVertical: spacing.two,
    paddingHorizontal: spacing.one,
  },
  centered: { textAlign: "center" },
  bar: { flexDirection: "row", height: 10, borderRadius: radius.full, overflow: "hidden", gap: spacing.half },
  legendLine: { flexDirection: "row", gap: spacing.two },
  legendItem: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.one },
  dot: { width: 10, height: 10, borderRadius: radius.full },
  legendName: { flexShrink: 1 },
  empty: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.two,
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: radius.small,
    padding: readingDensity.cardPadding,
  },
  emptyTexts: { flex: 1 },
});
