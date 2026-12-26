import React, { useEffect, useRef } from "react";
import { View, StyleSheet, Animated } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { AppText } from "@/components/ui/AppText";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { StatRow } from "@/components/ui/StatRow";
import { spacing } from "@/constants/tokens";
import { useI18n } from "@/contexts/i18n-context";
import { useTokens } from "@/hooks/use-tokens";
import type { SpeciesSearchProgress } from "@/core/species-catalog/search-progress";

export type SearchProgress = SpeciesSearchProgress;
export type SearchDialogPhase = "idle" | "counting" | "counted" | "searching";

interface SpeciesSearchProgressDialogProps {
  visible: boolean;
  source: "gbif" | "specieslink";
  phase: SearchDialogPhase;
  progress: SearchProgress | null;
  occurrenceCount?: number | null;
  onCancel: () => void;
  onConfirmCount: () => void;
}

export default function SpeciesSearchProgressDialog({
  visible,
  source,
  phase,
  progress,
  occurrenceCount,
  onCancel,
  onConfirmCount,
}: SpeciesSearchProgressDialogProps) {
  const tokens = useTokens();
  const { t } = useI18n();
  const pulseAnim = useRef(new Animated.Value(0.5)).current;
  const pulseRef = useRef<Animated.CompositeAnimation | null>(null);

  const SOURCE_CONFIG = {
    gbif: {
      label: "GBIF",
      subtitle: t("species.gbifNetwork"),
      icon: "earth",
    },
    specieslink: {
      label: "SpeciesLink",
      subtitle: t("species.speciesLinkNetwork"),
      icon: "link-variant",
    },
  } as const;

  const config = SOURCE_CONFIG[source];

  const isProcessing = progress?.status === "processing";
  const currentPage = progress?.currentPage ?? 0;
  const totalPages = progress?.totalPages ?? 0;
  const pageProgressValue = totalPages > 0 ? Math.min(currentPage / totalPages, 1) : 0;

  const processedSpecies = progress?.processedSpecies ?? 0;
  const totalSpeciesToProcess = progress?.totalSpeciesToProcess ?? 0;
  const processingProgressValue =
    totalSpeciesToProcess > 0 ? Math.min(processedSpecies / totalSpeciesToProcess, 1) : 0;

  const progressValue = isProcessing ? processingProgressValue : pageProgressValue;
  const percent = Math.round(progressValue * 100);
  const isAnimating = phase === "counting" || (phase === "searching" && progress?.status !== "complete");

  useEffect(() => {
    if (visible && isAnimating) {
      pulseRef.current = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 900,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 0.4,
            duration: 900,
            useNativeDriver: true,
          }),
        ])
      );
      pulseRef.current.start();
    } else {
      pulseRef.current?.stop();
      pulseAnim.setValue(1);
    }
    return () => {
      pulseRef.current?.stop();
    };
  }, [visible, isAnimating]);

  const statusLabel = isProcessing ? t("species.processingData") : t("species.searchingData");
  const cancel = { label: t("species.cancel"), onPress: onCancel };

  return (
    <ModalSheet
      visible={visible}
      title={t("species.searchingSpecies")}
      onDismiss={() => {}}
      dismissable={false}
      footer={
        <ModalFooter
          variant="confirm"
          confirm={
            phase === "counted"
              ? { label: t("species.startSpeciesCount"), onPress: onConfirmCount }
              : undefined
          }
          cancel={cancel}
        />
      }
    >
      <View>
        <View style={styles.source}>
          <MaterialCommunityIcons name={config.icon} size={20} color={tokens.primarySoft} />
          <AppText variant="smallBold" color="primarySoft">
            {config.label}
          </AppText>
        </View>
        <AppText variant="small" color="textSecondary">
          {config.subtitle}
        </AppText>
      </View>

      {phase === "counting" && (
        <Animated.View style={{ opacity: pulseAnim }}>
          <AppText color="textSecondary" style={styles.status}>
            {t("species.countingOccurrences")}
          </AppText>
        </Animated.View>
      )}

      {phase === "counted" && (
        <View style={styles.counted}>
          <AppText variant="title" color="primarySoft" style={styles.centered}>
            {(occurrenceCount ?? 0).toLocaleString()}
          </AppText>
          <AppText style={styles.centered}>
            {t("species.occurrencesFoundTitle", { count: (occurrenceCount ?? 0).toLocaleString() })}
          </AppText>
          <AppText variant="small" color="textSecondary" style={styles.centered}>
            {t("species.occurrencesFoundSubtitle")}
          </AppText>
        </View>
      )}

      {phase === "searching" && (
        <>
          <View style={styles.progressSection}>
            <View style={styles.progressHeader}>
              <AppText variant="small" color="textSecondary" style={styles.progressLabel}>
                {isProcessing
                  ? t("species.processingSpeciesProgress", {
                      current: processedSpecies,
                      total: totalSpeciesToProcess,
                    })
                  : t("species.pageProgress", { current: currentPage, total: totalPages || currentPage })}
              </AppText>
              <AppText variant="smallBold" color="primarySoft">
                {percent}%
              </AppText>
            </View>
            <ProgressBar fraction={progressValue} accessibilityLabel={t("species.searchingSpecies")} />
          </View>

          <View>
            <StatRow
              label={t("species.pageLabel")}
              value={totalPages > 0 ? `${currentPage}/${totalPages}` : String(currentPage)}
            />
            <StatRow label={t("species.speciesFoundSoFar")} value={String(progress?.uniqueSpecies ?? 0)} />
          </View>

          <Animated.View style={{ opacity: pulseAnim }}>
            <AppText variant="small" color="textSecondary" style={styles.status}>
              {statusLabel}
            </AppText>
          </Animated.View>
        </>
      )}
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  source: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.two,
  },
  status: {
    textAlign: "center",
    fontStyle: "italic",
  },
  counted: {
    gap: spacing.two,
  },
  centered: {
    textAlign: "center",
  },
  progressSection: {
    gap: spacing.two,
  },
  progressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.two,
  },
  progressLabel: {
    flexShrink: 1,
  },
});
