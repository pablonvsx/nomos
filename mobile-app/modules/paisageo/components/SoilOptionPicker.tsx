import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { AppText } from "@/components/ui/AppText";
import { IconAction } from "@/components/ui/IconAction";
import { ListRow } from "@/components/ui/ListRow";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { opacity, radius, size, spacing } from "@/constants/tokens";
import { useI18n } from "@/contexts/i18n-context";
import { useProtocolTranslations } from "@/hooks/use-protocol-translations";
import { useTokens } from "@/hooks/use-tokens";

function getOptValue(opt: any): string {
  if (typeof opt === "string") return opt;
  return opt.value ?? opt["pt"] ?? "";
}

interface Props {
  label: string;
  options: any[];
  value: string | null | undefined;
  onSelect: (value: string | null) => void;
  onInfoPress: (text: string) => void;
}

/**
 * Picker for soil profile select fields (color, texture, structure):
 * selection happens only through the box that opens the full option list as a
 * modal. The box is a read-only display of the current selection (not a text
 * input — there's no typing/search anymore), with an "i" button next to it
 * showing that selected option's description (or a default prompt when nothing
 * is selected yet — always rendered so the row doesn't change width as the
 * user selects/clears a value).
 */
export default function SoilOptionPicker({ label, options, value, onSelect, onInfoPress }: Props) {
  const tokens = useTokens();
  const { t } = useI18n();
  const { translateField } = useProtocolTranslations();
  const [isListModalVisible, setListModalVisible] = useState(false);

  const selectedOption = options.find((o) => getOptValue(o) === value);
  const selectedLabel = selectedOption ? translateField(selectedOption) : t("survey.selectOption");
  const selectedDesc = selectedOption?.desc ? translateField(selectedOption.desc) : null;
  const infoText = selectedDesc || t("survey.noSelectionInfo");

  const choose = (next: string | null) => {
    onSelect(next);
    setListModalVisible(false);
  };

  return (
    <View style={styles.field}>
      <AppText variant="small">{label}</AppText>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityValue={{ text: selectedLabel }}
          onPress={() => setListModalVisible(true)}
          style={({ pressed }) => [
            styles.box,
            {
              backgroundColor: tokens.surfaceRaised,
              borderColor: tokens.borderStrong,
              opacity: pressed ? opacity.pressed : 1,
            },
          ]}
        >
          <AppText color={selectedOption ? "text" : "textSecondary"} style={styles.flex}>
            {selectedLabel}
          </AppText>
          <MaterialCommunityIcons name="chevron-down" size={20} color={tokens.textSecondary} />
        </Pressable>

        <IconAction
          icon="information-outline"
          accessibilityLabel={t("common.info")}
          onPress={() => onInfoPress(infoText)}
        />
      </View>

      <ModalSheet
        visible={isListModalVisible}
        title={label}
        onDismiss={() => setListModalVisible(false)}
        close={{ onPress: () => setListModalVisible(false) }}
      >
        <View>
          <ListRow title={t("survey.selectOption")} onPress={() => choose(null)} />
          {options.map((option) => {
            const optValue = getOptValue(option);
            const desc = option?.desc ? translateField(option.desc) : null;
            return (
              <View key={optValue} style={[styles.row, styles.option, { borderTopColor: tokens.border }]}>
                <View style={styles.flex}>
                  <ListRow
                    title={translateField(option)}
                    checked={optValue === value}
                    onPress={() => choose(optValue)}
                  />
                </View>
                {desc ? (
                  <IconAction
                    icon="information-outline"
                    accessibilityLabel={t("common.info")}
                    onPress={() => onInfoPress(desc)}
                  />
                ) : null}
              </View>
            );
          })}
          {options.length === 0 ? (
            <AppText color="textSecondary" style={styles.empty}>
              {t("survey.noOptionsFound")}
            </AppText>
          ) : null}
        </View>
      </ModalSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.one },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.two },
  box: {
    flex: 1,
    minHeight: size.control,
    borderWidth: 1,
    borderRadius: radius.small,
    paddingHorizontal: spacing.three,
    paddingVertical: spacing.two,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.two,
  },
  flex: { flex: 1 },
  option: { borderTopWidth: StyleSheet.hairlineWidth },
  empty: { textAlign: "center", paddingVertical: spacing.three },
});
