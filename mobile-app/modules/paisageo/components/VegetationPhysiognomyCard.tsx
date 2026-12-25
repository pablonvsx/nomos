import React, { useState } from "react";
import { View, StyleSheet } from "react-native";
import { AppText } from "@/components/ui/AppText";
import { CollapsibleSection } from "@/components/ui/CollapsibleSection";
import { TextField } from "@/components/ui/TextField";
import { radius, spacing } from "@/constants/tokens";
import { useI18n } from "@/contexts/i18n-context";
import { useTokens } from "@/hooks/use-tokens";
import { VegetationClass } from "@/types/database";
import SurveySelect from "@/components/survey/SurveySelect";
import { PHYSIOGNOMY_COMPLEMENT_DESC } from "@/modules/paisageo/modules/vegetation/section-titles";

interface VegetationPhysiognomyCardProps {
  // For Standard mode: physiognomyName/classificationGroup are computed and
  // owned by KuchlerMatrix itself (this component only displays them).
  physiognomyName?: string;
  classificationGroup?: string;
  physiognomyComplement?: string;
  onPhysiognomyComplementChange?: (complement: string) => void;
  onInfoPress?: (text: string) => void;

  // For Custom mode
  classificationType?: "standard" | "custom";
  customClasses?: VegetationClass[];
  selectedClassId?: string;
  onClassIdChange?: (classId: string) => void;
}

export default function VegetationPhysiognomyCard({
  physiognomyName = "",
  classificationGroup = "",
  physiognomyComplement = "",
  onPhysiognomyComplementChange,
  onInfoPress,
  classificationType = "standard",
  customClasses = [],
  selectedClassId,
  onClassIdChange,
}: VegetationPhysiognomyCardProps) {
  const tokens = useTokens();
  const { t, currentLanguage } = useI18n();

  // Same collapsible pattern as the context_flags section below the matrix
  // (VegetationModuleRenderer): expanded by default when the point being
  // edited already has a complement saved (this component hydrates from
  // `data` on mount, same as the rest of the Kuchler form), collapsed
  // otherwise so the free-text field doesn't compete with the matrix for
  // attention on the common case where it's left empty.
  const [complementExpanded, setComplementExpanded] = useState(!!physiognomyComplement);
  const complementDesc = PHYSIOGNOMY_COMPLEMENT_DESC[currentLanguage] ?? PHYSIOGNOMY_COMPLEMENT_DESC["pt"];

  const handleComplementChange = (text: string) => {
    onPhysiognomyComplementChange?.(text);
  };

  // STANDARD MODE
  if (classificationType === "standard") {
    return (
      <View style={styles.container}>
        <AppText variant="smallBold">{t("survey.physiognomy")}</AppText>

        {classificationGroup && physiognomyName ? (
          <AppText variant="small" color="textSecondary">
            {t("survey.group")}: {classificationGroup}
          </AppText>
        ) : null}

        <View style={[styles.result, { backgroundColor: tokens.surfaceRaised, borderColor: tokens.borderStrong }]}>
          <AppText variant="smallBold" color={physiognomyName ? "text" : "textSecondary"}>
            {physiognomyName || t("survey.physiognomyPlaceholder")}
          </AppText>
        </View>

        <CollapsibleSection
          title={t("survey.physiognomyComplement")}
          expanded={complementExpanded}
          onToggle={() => setComplementExpanded((e) => !e)}
          badge={physiognomyComplement ? "✓" : undefined}
          info={
            onInfoPress
              ? { accessibilityLabel: t("common.info"), onPress: () => onInfoPress(complementDesc) }
              : undefined
          }
        >
          <TextField
            accessibilityLabel={t("survey.physiognomyComplement")}
            value={physiognomyComplement}
            onChangeText={handleComplementChange}
            placeholder={t("survey.physiognomyComplementPlaceholder")}
            multiline
          />
        </CollapsibleSection>
      </View>
    );
  }

  // CUSTOM MODE
  return (
    <View style={styles.container}>
      <AppText variant="smallBold">{t("vegetationClassification.selectClass")}</AppText>
      {customClasses.length > 0 ? (
        <SurveySelect
          label={t("vegetationClassification.selectClass")}
          options={customClasses.map((cls) => ({
            label: cls.name,
            value: cls.id,
          }))}
          value={selectedClassId}
          onChange={(val) => onClassIdChange?.(val as string)}
          hideLabel={true}
        />
      ) : (
        <AppText color="textSecondary">{t("vegetationClassification.noCustomClassifications")}</AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.two, marginTop: spacing.two },
  result: { padding: spacing.three, borderRadius: radius.small, borderWidth: 1 },
});
