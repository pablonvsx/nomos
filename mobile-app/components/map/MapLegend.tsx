import React from "react";
import { View, StyleSheet } from "react-native";
import { IconButton } from "react-native-paper";
import { AppText } from "@/components/ui/AppText";
import { fixedColors, radius, spacing } from "@/constants/tokens";
import { useTokens } from "@/hooks/use-tokens";
import { MAP_OVERLAY_MARGIN, MAP_OVERLAY_SHADOW } from "./map-overlay-styles";

interface MapLegendProps {
  visible: boolean;
  onClose: () => void;
  hasLayer: boolean;
  hasRoute: boolean;
  pointsCount: number;
  hasCurrentPoint: boolean;
  topOffset: number;
  t: (key: string) => string;
}

export function MapLegend({
  visible,
  onClose,
  hasLayer,
  hasRoute,
  pointsCount,
  hasCurrentPoint,
  topOffset,
  t,
}: MapLegendProps) {
  const tokens = useTokens();

  if (!visible) return null;

  return (
    <View
      style={[
        styles.legendContainer,
        { top: topOffset, backgroundColor: tokens.surface },
      ]}
    >
      <View style={styles.legendHeader}>
        <AppText variant="smallBold">{t("mapView.legend")}</AppText>
        <IconButton
          accessibilityLabel={t("common.close")}
          icon="close"
          size={16}
          iconColor={tokens.text}
          onPress={onClose}
          style={styles.legendClose}
        />
      </View>

      {hasLayer && (
        <View style={styles.legendItem}>
          <View style={[styles.legendLine, { backgroundColor: fixedColors.mapLayer }]} />
          <AppText variant="small">{t("mapView.map")}</AppText>
        </View>
      )}

      {hasRoute && (
        <View style={styles.legendItem}>
          <View style={[styles.legendLine, { backgroundColor: fixedColors.mapRoute }]} />
          <AppText variant="small">{t("mapView.route")}</AppText>
        </View>
      )}

      {hasCurrentPoint && (
        <View style={styles.legendItem}>
          <View style={[styles.legendMarker, { backgroundColor: fixedColors.mapCurrentPoint }]} />
          <AppText variant="small">{t("mapView.currentPoint")}</AppText>
        </View>
      )}

      {pointsCount > 0 && (
        <View style={styles.legendItem}>
          <View style={[styles.legendMarker, { backgroundColor: fixedColors.mapPoint }]} />
          <AppText variant="small">
            {t("mapView.points")} ({pointsCount})
          </AppText>
        </View>
      )}

      {!hasLayer && !hasRoute && pointsCount === 0 && (
        <AppText variant="small" color="textSecondary" style={styles.noDataText}>
          {t("mapView.noData")}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  legendContainer: {
    position: "absolute",
    left: MAP_OVERLAY_MARGIN,
    padding: spacing.three,
    borderRadius: radius.small,
    minWidth: 160,
    ...MAP_OVERLAY_SHADOW,
  },
  legendHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  legendClose: { margin: 0, width: 24, height: 24 },
  legendItem: { flexDirection: "row", alignItems: "center", marginVertical: 4 },
  legendLine: { width: 20, height: 3, borderRadius: 1.5, marginRight: 8 },
  legendMarker: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 8,
    marginLeft: 4,
  },
  noDataText: { fontStyle: "italic" },
});
