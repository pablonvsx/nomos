import React from "react";
import { StyleSheet, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { IconAction } from "@/components/ui/IconAction";
import { size, spacing } from "@/constants/tokens";
import { useI18n } from "@/contexts/i18n-context";
import { useTokens } from "@/hooks/use-tokens";

export interface SpeciesResultCardItem {
  scientificName: string;
  family?: string;
  genus?: string;
  commonNames?: Array<{ name: string; language: string }>;
  occurrenceCount?: number;
}

interface SpeciesResultCardProps {
  item: SpeciesResultCardItem;
  onImport: () => void;
}

export default function SpeciesResultCard({ item, onImport }: SpeciesResultCardProps) {
  const tokens = useTokens();
  const { t } = useI18n();

  return (
    <Card>
      <View style={styles.header}>
        <AppText variant="smallBold" style={styles.name}>
          {item.scientificName}
        </AppText>
        <IconAction
          icon="plus-circle"
          iconSize={24}
          accessibilityLabel={t("common.add")}
          onPress={onImport}
          style={styles.add}
        />
      </View>

      {item.commonNames && item.commonNames.length > 0 ? (
        <AppText variant="small">{item.commonNames.map((cn) => cn.name).join(" · ")}</AppText>
      ) : null}

      <View style={styles.footer}>
        <View style={styles.taxonomy}>
          <AppText variant="caption" color="textSecondary">
            {item.family || t("species.noFamily")}
          </AppText>
          <AppText variant="caption" color="textSecondary">
            {item.genus || t("species.noGenus")}
          </AppText>
        </View>
        {item.occurrenceCount ? (
          <View style={styles.records}>
            <MaterialCommunityIcons name="database" size={16} color={tokens.textSecondary} />
            <AppText variant="caption" color="textSecondary">
              {item.occurrenceCount}
            </AppText>
          </View>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.two,
  },
  name: {
    flex: 1,
    fontStyle: "italic",
  },
  add: {
    // The touch area is taller than the name and must not stretch its row.
    marginVertical: -(size.control - spacing.four) / 2,
    marginRight: -spacing.two,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.two,
  },
  taxonomy: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: spacing.two,
  },
  records: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.one,
  },
});
