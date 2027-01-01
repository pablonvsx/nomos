import React from "react";
import { View, StyleSheet } from "react-native";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { StatRow } from "@/components/ui/StatRow";
import { radius, readingDensity, spacing } from "@/constants/tokens";
import { useTokens } from "@/hooks/use-tokens";
import { useI18n } from "@/contexts/i18n-context";
import type { ModuleReadOnlyRendererProps } from "@/modules/generic/module-read-only-renderer-registry";
import type { VegetationModuleData } from "./serde";

const SUBSTITUTED_STATUS = "substituida";

// Relocated as-is from app/(survey)/survey-point-details/[id].tsx (Fase 5 of
// the plugin-architecture migration) - content unchanged, only the host
// (a registry-dispatched component instead of inline JSX) and the data
// source (props instead of a useMemo over pointModules) changed.
export function VegetationModuleReadOnlyRenderer({ value }: ModuleReadOnlyRendererProps) {
  const tokens = useTokens();
  const { t } = useI18n();
  const vegData = (value ?? {}) as VegetationModuleData;
  const conservationStatus = (vegData as any).conservation_status as string | undefined;
  const isSubstituted = conservationStatus === SUBSTITUTED_STATUS;

  const conservationLabels: Record<string, string> = {
    conservada:                 t("surveyView.conservationStatus.conservada"),
    em_regeneracao_nativas:     t("surveyView.conservationStatus.em_regeneracao_nativas"),
    em_regeneracao_consorciada: t("surveyView.conservationStatus.em_regeneracao_consorciada"),
    substituida:                t("surveyView.conservationStatus.substituida"),
  };
  const landUseLabels: Record<string, string> = {
    cultivo_temporario: t("surveyView.landUse.cultivo_temporario"),
    cultivo_permanente: t("surveyView.landUse.cultivo_permanente"),
    pasto_plantado:     t("surveyView.landUse.pasto_plantado"),
    agrofloresta:       t("surveyView.landUse.agrofloresta"),
    silvicultura:       t("surveyView.landUse.silvicultura"),
    construcoes:        t("surveyView.landUse.construcoes"),
    solo_exposto:       t("surveyView.landUse.solo_exposto"),
  };
  const landUse = (vegData as any).land_use as string | undefined;

  const usedCustomClassification = !!(vegData as any).veg_custom_class_id;
  const classificationGroup = vegData.classification_group ?? null;
  const classificationType = vegData.classification_type ?? null;
  const physiognomyComplement = (vegData as any).physiognomy_complement ?? null;
  const userPhysiognomyName = vegData.physiognomy_name || t("surveyView.notDefined");

  return (
    <Card title={t("surveyView.vegetation")}>
      {/* Estado de conservação */}
      {conservationStatus ? (
        <>
          <StatRow
            label={t("surveyView.vegConservationStatus")}
            value={conservationLabels[conservationStatus] ?? conservationStatus}
          />
          {landUse ? (
            <StatRow label={t("surveyView.vegLandUse")} value={landUseLabels[landUse] ?? landUse} />
          ) : null}
        </>
      ) : null}

      {!isSubstituted && (
        <>
          <View>
            <AppText variant="caption" color="textSecondary">
              {t("surveyView.physiognomyName")}
            </AppText>
            <AppText variant="subtitle">{userPhysiognomyName}</AppText>
          </View>

          {physiognomyComplement ? (
            <View>
              <AppText variant="small" color="textSecondary">
                {t("surveyView.physiognomyComplement")}
              </AppText>
              <AppText>{physiognomyComplement}</AppText>
            </View>
          ) : null}

          {usedCustomClassification ? (
            <View style={[styles.box, { backgroundColor: tokens.surfaceRaised }]}>
              <StatRow
                label={t("vegetationClassification.classificationMode")}
                value={t("vegetationClassification.customClassification")}
              />
            </View>
          ) : (
            (classificationGroup || classificationType) && (
              <View style={[styles.box, { backgroundColor: tokens.surfaceRaised }]}>
                {classificationGroup ? (
                  <StatRow label={t("surveyView.vegGroup")} value={classificationGroup} />
                ) : null}
                {classificationType ? (
                  <StatRow label={t("surveyView.classificationType")} value={classificationType} />
                ) : null}
              </View>
            )
          )}

          <StatRow label={t("surveyView.kuchlerFormula")} value={vegData.kuchler_formula || "-"} />
          <StatRow label={t("surveyView.numberOfStrata")} value={String(vegData.total_strata ?? 0)} />
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.small, padding: spacing.two, gap: readingDensity.gap },
});
