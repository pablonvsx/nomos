import React, { useState, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Slider from "@react-native-community/slider";

import { AppText } from "@/components/ui/AppText";
import { ChipGroup, RemovableChip } from "@/components/ui/Chip";
import { FieldFrame } from "@/components/ui/FieldFrame";
import { IconAction } from "@/components/ui/IconAction";
import { ListRow } from "@/components/ui/ListRow";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { TextField } from "@/components/ui/TextField";
import { radius, spacing } from "@/constants/tokens";
import { useI18n } from "@/contexts/i18n-context";
import { useTokens } from "@/hooks/use-tokens";
import { Species } from "@/types/database";
import {
  CARDINAL_POINTS,
  CardinalPoint,
  cardinalToDegrees,
  degreesToCardinal,
  formatAzimuthDisplay,
} from "@/utils/azimuth";
import { formatDateDigits, formatTimeDigits, isValidDateInput } from "@/utils/date-time-input";

import SpeciesInput from "@/components/survey/SpeciesInput";
import SurveySelect from "@/components/survey/SurveySelect";
import PhotoInput from "@/components/media/PhotoInput";
import NotesListInput from "./NotesListInput";
import AudioNotesInput from "@/components/media/AudioNotesInput";

interface FieldRendererProps {
  field: any;
  value: any;
  onChange: (value: any) => void;
  onInfoPress?: (text: string) => void;
  projectId?: number;
  surveyPointId?: number;
}

function TagsInput({
  value,
  onChange,
  placeholder,
  label,
}: {
  value?: string;
  onChange: (v: string) => void;
  placeholder?: string;
  label: string;
}) {
  const { t } = useI18n();
  const [items, setItems] = useState<string[]>(() => {
    if (!value) return [];
    try {
      return JSON.parse(value);
    } catch {
      return [];
    }
  });
  const [input, setInput] = useState("");

  const add = () => {
    if (!input.trim()) return;
    const next = [...items, input.trim()];
    setItems(next);
    onChange(JSON.stringify(next));
    setInput("");
  };

  const remove = (i: number) => {
    const next = items.filter((_, idx) => idx !== i);
    setItems(next);
    onChange(JSON.stringify(next));
  };

  return (
    <View style={styles.stack}>
      <TextField
        accessibilityLabel={label}
        value={input}
        onChangeText={setInput}
        placeholder={placeholder}
        onSubmitEditing={add}
        submitBehavior="submit"
        action={{ icon: "plus", onPress: add, accessibilityLabel: t("common.add") }}
      />
      {items.length > 0 && (
        <View style={styles.tags}>
          {items.map((item, i) => (
            <RemovableChip
              key={i}
              label={item}
              onRemove={() => remove(i)}
              removeLabel={`${t("common.remove")}: ${item}`}
            />
          ))}
        </View>
      )}
    </View>
  );
}

// Cardinal-point selection sheet, mounted only while visible, so its Portal is
// added after the one of a modal the field may be in and stays on top of it.
function CardinalPointSheet({
  onDismiss,
  selectedCardinal,
  onSelect,
}: {
  onDismiss: () => void;
  selectedCardinal?: CardinalPoint;
  onSelect: (cardinal: CardinalPoint) => void;
}) {
  const { t } = useI18n();

  return (
    <ModalSheet
      visible
      title={t("survey.selectCardinalPoint")}
      onDismiss={onDismiss}
      footer={<ModalFooter variant="form" cancel={{ label: t("common.close"), onPress: onDismiss }} />}
    >
      <View>
        {CARDINAL_POINTS.map((cardinal) => (
          <ListRow
            key={cardinal}
            title={`${cardinal}: ${t(`survey.azimuthCardinalPoints.${cardinal}`)}`}
            checked={cardinal === selectedCardinal}
            onPress={() => onSelect(cardinal)}
          />
        ))}
      </View>
    </ModalSheet>
  );
}

// Azimuth field (0-360 degrees typed by hand, or picked via the cardinal
// point sheet). The button only records multiples of 45°.
function AzimuthInput({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: unknown;
  onChange: (v: number | undefined) => void;
  placeholder?: string;
}) {
  const { t } = useI18n();
  const [pickerVisible, setPickerVisible] = useState(false);

  const handleAzimuthChange = (text: string) => {
    if (text === "") {
      onChange(undefined);
      return;
    }
    const parsed = Number(text);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 360) return;
    onChange(parsed);
  };

  const handleSelectCardinal = (cardinal: CardinalPoint) => {
    onChange(cardinalToDegrees(cardinal));
    setPickerVisible(false);
  };

  const azimuthValue = typeof value === "number" ? value : undefined;

  return (
    <View style={styles.stack}>
      <TextField
        controlled
        label={label}
        placeholder={placeholder}
        keyboardType="numbers-and-punctuation"
        value={azimuthValue !== undefined ? String(azimuthValue) : ""}
        onChangeText={handleAzimuthChange}
        unit="°"
        action={{
          icon: "compass-outline",
          onPress: () => setPickerVisible(true),
          accessibilityLabel: t("protocol.fieldTypes.azimuth"),
        }}
      />
      {azimuthValue !== undefined && (
        <AppText variant="small" color="textSecondary">
          {formatAzimuthDisplay(azimuthValue, t)}
        </AppText>
      )}
      {pickerVisible && (
        <CardinalPointSheet
          onDismiss={() => setPickerVisible(false)}
          selectedCardinal={azimuthValue !== undefined ? degreesToCardinal(azimuthValue) : undefined}
          onSelect={handleSelectCardinal}
        />
      )}
    </View>
  );
}

function FieldRenderer({
  field,
  value,
  onChange,
  onInfoPress,
  projectId,
  surveyPointId,
}: FieldRendererProps) {
  const tokens = useTokens();
  const { t } = useI18n();

  const parsedSpecies = useMemo<Species[]>(() => {
    if (!value) return [];
    try {
      const parsed = typeof value === "string" ? JSON.parse(value) : value;
      if (Array.isArray(parsed) && parsed.length > 0 && "abundance" in parsed[0]) {
        return parsed as Species[];
      }
      return [];
    } catch {
      return [];
    }
  }, [value]);

  switch (field.type) {
    case "species_list":
      if (projectId && surveyPointId) {
        return (
          <SpeciesInput
            projectId={projectId}
            surveyPointId={surveyPointId}
            value={parsedSpecies}
            onChange={(species: Species[]) => onChange(JSON.stringify(species))}
            editable={true}
          />
        );
      }
      return (
        <View style={[styles.dashedBox, { borderColor: tokens.borderStrong }]}>
          <AppText variant="small" color="textSecondary">
            {t("survey.speciesRequiresSavedPoint")}
          </AppText>
        </View>
      );

    // --- GEOMORPHOLOGY & GENERAL SELECTS ---
    case "select":
      return (
        <SurveySelect
          label={field.label}
          options={field.options}
          value={value}
          onChange={onChange}
          hideLabel={field.hideLabel === true}
          desc={field.desc}
          onInfoPress={onInfoPress}
        />
      );

    case "checkbox":
      return (
        <SurveySelect
          label={field.label}
          options={field.options}
          value={value}
          onChange={onChange}
          multiple={true}
          hideLabel={field.hideLabel === true}
          desc={field.desc}
          onInfoPress={onInfoPress}
          inlineDesc={field.optionDescMode === "inline"}
        />
      );

    // --- BASIC INPUTS ---
    case "number": {
      // Enforce min/max (when configured) at typing time, not just on save.
      // field.min undefined => negatives are allowed (no lower bound).
      const handleNumberChange = (text: string) => {
        if (text === "" || text === "-") {
          onChange(text);
          return;
        }
        const parsed = Number(text);
        if (!Number.isFinite(parsed)) return;
        if (field.min !== undefined && parsed < field.min) return;
        if (field.max !== undefined && parsed > field.max) return;
        onChange(text);
      };
      const rangeParts = [
        field.min !== undefined ? `${t("protocol.minimum")}: ${field.min}` : null,
        field.max !== undefined ? `${t("protocol.maximum")}: ${field.max}` : null,
      ].filter(Boolean);
      return (
        <TextField
          controlled
          label={field.label}
          hint={rangeParts.length > 0 && !field.hideRangeHint ? rangeParts.join("  •  ") : undefined}
          placeholder={field.placeholder}
          // A non-negative min (e.g. an area, which can't be negative)
          // means the minus sign is never needed - default to the plain
          // numeric keypad instead of the punctuation-capable one. Fields
          // with no min set (or a negative one) keep the wider keyboard,
          // since they may still need a minus sign.
          keyboardType={field.min !== undefined && field.min >= 0 ? "numeric" : "numbers-and-punctuation"}
          value={value ? String(value) : ""}
          onChangeText={handleNumberChange}
          unit={field.unit}
        />
      );
    }

    // --- PERCENTAGE (fixed 0-100, slider) ---
    case "percentage": {
      const percentValue = typeof value === "number" ? value : 0;
      return (
        <FieldFrame label={field.label}>
          <View style={styles.sliderRow}>
            <Slider
              style={styles.slider}
              minimumValue={0}
              maximumValue={100}
              step={1}
              value={percentValue}
              onValueChange={onChange}
              minimumTrackTintColor={tokens.primary}
              maximumTrackTintColor={tokens.borderStrong}
              thumbTintColor={tokens.primary}
            />
            <AppText variant="smallBold" style={styles.percent}>
              {`${percentValue}%`}
            </AppText>
          </View>
        </FieldFrame>
      );
    }

    // --- AZIMUTH (simple, fixed 0-360, cardinal point label + picker button) ---
    case "azimuth":
      return (
        <AzimuthInput
          label={field.label}
          value={value}
          onChange={onChange}
          placeholder={field.placeholder}
        />
      );

    case "textarea":
    case "text":
      return (
        <TextField
          label={field.label}
          placeholder={field.placeholder}
          multiline={field.type === "textarea"}
          value={value || ""}
          onChangeText={onChange}
        />
      );

    // --- PHOTOS SECTION ---
    case "photo_input":
      return <PhotoInput value={value} onChange={onChange} maxPhotos={10} />;

    // --- NOTES LIST SECTION ---
    case "notes_list":
      return <NotesListInput value={value} onChange={onChange} />;

    // --- AUDIO NOTES SECTION ---
    case "audio_notes_input":
      return <AudioNotesInput value={value} onChange={onChange} />;

    // --- RADIO BUTTONS ---
    case "radio":
      return (
        <SurveySelect
          label={field.label}
          options={field.options}
          value={value}
          onChange={onChange}
          hideLabel={field.hideLabel === true}
          desc={field.desc}
          onInfoPress={onInfoPress}
          inlineDesc={field.optionDescMode === "inline"}
        />
      );

    // --- YES/NO BOOLEAN ---
    case "yes_no":
      return (
        <FieldFrame label={field.label}>
          <ChipGroup
            options={[
              { value: "yes", label: t("common.yes") },
              { value: "no", label: t("common.no") },
            ]}
            value={value === undefined ? null : value ? "yes" : "no"}
            onChange={(v) => onChange(v === "yes")}
          />
        </FieldFrame>
      );

    // --- REQUIRED CONFIRMATION CHECKBOX (checking it surfaces its `desc` as a dialog) ---
    case "confirm_checkbox": {
      const isChecked = value === true;
      const handleToggle = () => {
        const next = !isChecked;
        onChange(next);
        if (next && field.desc && onInfoPress) {
          onInfoPress(field.desc);
        }
      };
      return (
        <View style={styles.confirmRow}>
          <View style={styles.flex}>
            <ListRow indicator="checkbox" checked={isChecked} title={field.label} onPress={handleToggle} />
          </View>
          {field.desc && (
            <IconAction
              icon="information-outline"
              accessibilityLabel={t("common.info")}
              onPress={() => onInfoPress?.(field.desc)}
            />
          )}
        </View>
      );
    }

    // --- RATING SCALE ---
    // Fixed range 0..field.max (no configurable minimum, never negative).
    case "rating": {
      const maxRating = field.max ?? 0;
      const handleRatingChange = (text: string) => {
        if (text === "") {
          onChange(undefined);
          return;
        }
        const parsed = Number(text);
        if (!Number.isFinite(parsed) || parsed < 0 || parsed > maxRating) return;
        onChange(parsed);
      };
      return (
        <TextField
          controlled
          label={field.label}
          keyboardType="numeric"
          value={value !== undefined && value !== null ? String(value) : ""}
          onChangeText={handleRatingChange}
          unit={`/ ${maxRating}`}
        />
      );
    }

    // --- DATE / TIME ---
    // The mask auto-inserts "/" or ":" and clamps each 2-digit group to its
    // valid range (day 1-31, month 1-12, hour 0-23, minute 0-59) as soon as
    // it's complete - same spirit as the clamp already used in
    // "number"/"azimuth" above, just with separators.
    case "date": {
      const dateInvalid = typeof value === "string" && value.length === 10 && !isValidDateInput(value);
      return (
        <TextField
          controlled
          label={field.label}
          placeholder={field.placeholder || "DD/MM/YYYY"}
          value={value || ""}
          onChangeText={(text: string) => onChange(formatDateDigits(text))}
          keyboardType="numeric"
          maxLength={10}
          error={dateInvalid ? t("survey.invalidDate") : undefined}
        />
      );
    }

    case "time":
      return (
        <TextField
          controlled
          label={field.label}
          placeholder={field.placeholder || "HH:MM"}
          value={value || ""}
          onChangeText={(text: string) => onChange(formatTimeDigits(text))}
          keyboardType="numeric"
          maxLength={5}
        />
      );

    // --- TAGS LIST ---
    case "tags_input":
      return (
        <TagsInput
          value={value}
          onChange={onChange}
          placeholder={field.placeholder}
          label={field.label}
        />
      );

    // --- FALLBACK ---
    default:
      return (
        <View style={[styles.dashedBox, { borderColor: tokens.danger }]}>
          <AppText variant="small" color="danger">
            {t("survey.unknownFieldType")}: {field.type}
          </AppText>
        </View>
      );
  }
}

export default React.memo(FieldRenderer, (prevProps, nextProps) => {
  return (
    prevProps.field === nextProps.field &&
    prevProps.value === nextProps.value &&
    prevProps.onChange === nextProps.onChange &&
    prevProps.onInfoPress === nextProps.onInfoPress &&
    prevProps.projectId === nextProps.projectId &&
    prevProps.surveyPointId === nextProps.surveyPointId
  );
});

const styles = StyleSheet.create({
  stack: { gap: spacing.one },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: spacing.two, marginTop: spacing.one },
  flex: { flex: 1 },
  confirmRow: { flexDirection: "row", alignItems: "center", gap: spacing.two },
  sliderRow: { flexDirection: "row", alignItems: "center", gap: spacing.three },
  slider: { flex: 1, height: 40 },
  percent: { minWidth: 48, textAlign: "right" },
  dashedBox: {
    padding: spacing.three,
    borderRadius: radius.small,
    borderWidth: 1,
    borderStyle: "dashed",
  },
});
