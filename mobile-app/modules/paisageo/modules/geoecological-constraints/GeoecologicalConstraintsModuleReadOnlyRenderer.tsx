import React from "react";
import { View, StyleSheet } from "react-native";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { StatRow } from "@/components/ui/StatRow";
import { radius, readingDensity, spacing } from "@/constants/tokens";
import { useTokens } from "@/hooks/use-tokens";
import { useI18n } from "@/contexts/i18n-context";
import { useProtocolTranslations } from "@/hooks/use-protocol-translations";
import { displayValue, optionLabel } from "@/modules/generic/read-only-display";
import type { ModuleReadOnlyRendererProps } from "@/modules/generic/module-read-only-renderer-registry";
import type { GeoecologicalConstraintsModuleData } from "./serde";
import {
  geoecologicalConstraintsSchema,
  colorPatternOptions,
  colorTermOptions,
  textureOptions,
  structureOptions,
  crackOptions,
  coverClassOptions,
} from "./schema";

// Merge of the old GeomorphologyModuleReadOnlyRenderer and
// SoilModuleReadOnlyRenderer into a single card, aligned with the
// dissertation's theoretical chapter that treats geomorphology/relief and
// cover/surface/soil as a single geoecological constraint.
export function GeoecologicalConstraintsModuleReadOnlyRenderer({ value }: ModuleReadOnlyRendererProps) {
  const tokens = useTokens();
  const { t } = useI18n();
  const { translateField } = useProtocolTranslations();
  const data = (value ?? { mode: "simple" }) as GeoecologicalConstraintsModuleData;

  const geomOptionLabel = (fieldId: string, val: unknown): string => {
    const field = geoecologicalConstraintsSchema.fields.find((f) => f.id === fieldId);
    return optionLabel(field?.options, val, translateField);
  };

  const soilOptionLabel = (options: typeof coverClassOptions, val: unknown): string =>
    optionLabel(options, val, translateField);

  const geomRow = (label: string, fieldId: keyof GeoecologicalConstraintsModuleData) => (
    <StatRow label={label} value={geomOptionLabel(fieldId, data[fieldId])} />
  );

  const coverRow = (label: string, val: unknown) => (
    <StatRow label={label} value={soilOptionLabel(coverClassOptions, val)} />
  );

  const subtitle = (title: string) => (
    <AppText variant="caption" color="primarySoft" style={styles.subtitle}>
      {title}
    </AppText>
  );

  // The description of one layer, or the single one of the simplified mode.
  const soilRows = (layer: any, colorDisplay: string, characteristics: string) => (
    <>
      <StatRow
        label={t("surveyView.colorPattern")}
        value={soilOptionLabel(colorPatternOptions, layer.color_pattern)}
      />
      <StatRow label={t("surveyView.color")} value={colorDisplay} />
      <StatRow label={t("surveyView.structure")} value={soilOptionLabel(structureOptions, layer.structure)} />
      <StatRow label={t("surveyView.texture")} value={soilOptionLabel(textureOptions, layer.texture)} />
      <StatRow
        label={t("surveyView.cracks")}
        value={layer.cracks ? soilOptionLabel(crackOptions, layer.cracks) : "-"}
      />
      <StatRow
        label={t("surveyView.otherCharacteristics")}
        value={characteristics || t("surveyView.notRecorded")}
      />
    </>
  );

  return (
    <Card title={t("surveyView.geoecologicalConstraints")}>
      {/* Order: Cover and Surface (direct observation) → Geomorphology
          and Relief (more analytical reading) → Soil Description (the
          most operational, done last when the profile pit is opened) -
          ordering decision confirmed during design review. */}

      {/* COVER AND SURFACE */}
      {subtitle(t("surveyView.surfaceCover"))}
      {coverRow(t("surveyView.litter"), data.litter_layer)}
      {coverRow(t("surveyView.stoniness"), data.stoniness)}
      {coverRow(t("surveyView.rockiness"), data.rockiness)}
      {coverRow(t("surveyView.bareSoil"), data.bare_soil)}

      {/* GEOMORPHOLOGY AND RELIEF */}
      {subtitle(t("surveyView.geomorphology"))}
      {geomRow(t("surveyView.exposure"), "exposure")}
      {geomRow(t("surveyView.slope"), "slope")}
      {geomRow(t("surveyView.topoPosition"), "topographic_position")}
      {geomRow(t("surveyView.slopeShape"), "slope_shape")}
      {geomRow(t("surveyView.geomorphType"), "geomorphology_type")}

      {/* SOIL DESCRIPTION */}
      {subtitle(t("surveyView.soilProfile"))}
      {(() => {
        const soil = data as any;
        if (!soil || soil.mode === undefined) return <AppText>-</AppText>;

        const characteristicsLabel = (obj: any): string => [
          obj.has_gravel      && t("soil.other_characteristics.gravel"),
          obj.has_roots       && t("soil.other_characteristics.roots"),
          obj.has_nodules     && t("soil.other_characteristics.nodules"),
          obj.has_dispersive  && t("soil.other_characteristics.dispersive"),
          obj.has_hardened    && t("soil.other_characteristics.hardened"),
          obj.has_water_table && t("soil.other_characteristics.water_table"),
        ].filter(Boolean).join(", ");

        if (soil.mode === "simple") {
          if (!soil.simple_color_pattern && !soil.simple_texture && soil.simple_description) {
            return <AppText>{displayValue(soil.simple_description)}</AppText>;
          }
          const colorDisplay = soil.simple_color_pattern === "variegated"
            ? `${t("surveyView.variegated")}: ${soilOptionLabel(colorTermOptions, soil.simple_color_primary)} / ${soilOptionLabel(colorTermOptions, soil.simple_color_secondary)}`
            : soilOptionLabel(colorTermOptions, soil.simple_color_primary);

          const activeCharacteristics = characteristicsLabel({
            has_gravel: soil.simple_has_gravel,
            has_roots: soil.simple_has_roots,
            has_nodules: soil.simple_has_nodules,
            has_dispersive: soil.simple_has_dispersive,
            has_hardened: soil.simple_has_hardened,
            has_water_table: soil.simple_has_water_table,
          });

          return soilRows(
            {
              color_pattern: soil.simple_color_pattern,
              structure: soil.simple_structure,
              texture: soil.simple_texture,
              cracks: soil.simple_cracks,
            },
            colorDisplay,
            activeCharacteristics,
          );
        } else if (soil.mode === "detailed" && soil.soil_layers && soil.soil_layers.length > 0) {
          return (soil.soil_layers as any[]).map((layer: any, index: number) => {
            const layerColorDisplay = layer.color_pattern === "variegated"
              ? `${t("surveyView.variegated")}: ${soilOptionLabel(colorTermOptions, layer.color_primary)} / ${soilOptionLabel(colorTermOptions, layer.color_secondary)}`
              : soilOptionLabel(colorTermOptions, layer.color_primary);

            return (
              <View
                key={`soil-layer-${index}`}
                style={[styles.layer, { backgroundColor: tokens.surfaceRaised }]}
              >
                <AppText variant="smallBold">
                  {t("surveyView.layer")} {index + 1} ({layer.depth_start && layer.depth_end ? `${layer.depth_start}-${layer.depth_end} cm` : "-"})
                </AppText>
                {soilRows(layer, layerColorDisplay, characteristicsLabel(layer))}
              </View>
            );
          });
        }
        return <AppText>-</AppText>;
      })()}
    </Card>
  );
}

const styles = StyleSheet.create({
  subtitle: { marginTop: spacing.two, fontWeight: "700" },
  layer: { borderRadius: radius.small, padding: readingDensity.cardPadding, gap: readingDensity.gap },
});
