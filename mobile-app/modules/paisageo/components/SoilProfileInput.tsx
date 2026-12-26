import React, { useState, useEffect } from "react";
import { View, StyleSheet } from "react-native";
import { useI18n } from "@/contexts/i18n-context";
import { useProtocolTranslations } from "@/hooks/use-protocol-translations";
import { useAlertDialog } from "@/hooks/use-dialog";
import { useTokens } from "@/hooks/use-tokens";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ChipGroup } from "@/components/ui/Chip";
import { IconAction } from "@/components/ui/IconAction";
import InfoBubble from "@/components/ui/InfoBubble";
import { ListRow, type ListRowProps } from "@/components/ui/ListRow";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { TextField } from "@/components/ui/TextField";
import { spacing } from "@/constants/tokens";
import SoilOptionPicker from "./SoilOptionPicker";
import {
  SoilLayer,
  SoilProfileData,
  SoilColorPattern,
  SoilColorTerm,
  SoilTexture,
  SoilStructure,
  SoilCrackWidth,
} from "../types/soil";

// --- DEFAULT FALLBACK OPTIONS ---

const DEFAULT_COLOR_PATTERN_OPTIONS = [
  { value: "homogeneous", pt: "Homogênea", en: "Homogeneous", es: "Homogénea", fr: "Homogène" },
  { value: "variegated",  pt: "Variegada",  en: "Variegated",  es: "Variegada",  fr: "Variégée" },
];

const DEFAULT_COLOR_TERM_OPTIONS = [
  { value: "red",             pt: "Vermelho",         en: "Red",             es: "Rojo",            fr: "Rouge" },
  { value: "reddish_brown",   pt: "Bruno-avermelhado", en: "Reddish brown",  es: "Pardo rojizo",    fr: "Brun rougeâtre" },
  { value: "yellowish_red",   pt: "Vermelho-amarelado", en: "Yellowish red", es: "Rojo amarillento", fr: "Rouge jaunâtre" },
  { value: "strong_brown",    pt: "Bruno-forte",       en: "Strong brown",   es: "Pardo fuerte",    fr: "Brun fort" },
  { value: "yellowish_brown", pt: "Bruno-amarelado",   en: "Yellowish brown", es: "Pardo amarillento", fr: "Brun jaunâtre" },
  { value: "brownish_yellow", pt: "Amarelo-brunado",   en: "Brownish yellow", es: "Amarillo parduzco", fr: "Jaune brunâtre" },
  { value: "yellow",          pt: "Amarelo",           en: "Yellow",          es: "Amarillo",        fr: "Jaune" },
  { value: "brown",           pt: "Bruno",             en: "Brown",           es: "Pardo",           fr: "Brun" },
  { value: "dark_brown",      pt: "Bruno-escuro",      en: "Dark brown",      es: "Pardo oscuro",    fr: "Brun foncé" },
  { value: "grayish_brown",   pt: "Bruno-acinzentado", en: "Grayish brown",  es: "Pardo grisáceo",  fr: "Brun grisâtre" },
  { value: "gray",            pt: "Cinzento",          en: "Gray",            es: "Gris",            fr: "Gris" },
  { value: "dark_gray",       pt: "Cinzento-escuro",   en: "Dark gray",       es: "Gris oscuro",     fr: "Gris foncé" },
  { value: "black",           pt: "Preto",             en: "Black",           es: "Negro",           fr: "Noir" },
];

const DEFAULT_TEXTURE_OPTIONS = [
  { value: "sand",            pt: "Areia",               en: "Sand" },
  { value: "loamy_sand",      pt: "Areia franca",        en: "Loamy sand" },
  { value: "sandy_loam",      pt: "Franco-arenoso",      en: "Sandy loam" },
  { value: "loam",            pt: "Franco",              en: "Loam" },
  { value: "silt_loam",       pt: "Franco-siltoso",      en: "Silt loam" },
  { value: "silt",            pt: "Silte",               en: "Silt" },
  { value: "clay_loam",       pt: "Franco-argiloso",     en: "Clay loam" },
  { value: "sandy_clay_loam", pt: "Franco-argilo-arenoso", en: "Sandy clay loam" },
  { value: "silty_clay_loam", pt: "Franco-argilo-siltoso", en: "Silty clay loam" },
  { value: "sandy_clay",      pt: "Argilo-arenoso",      en: "Sandy clay" },
  { value: "silty_clay",      pt: "Argilo-siltoso",      en: "Silty clay" },
  { value: "clay",            pt: "Argila",              en: "Clay" },
];

const DEFAULT_STRUCTURE_OPTIONS = [
  { value: "single_grain",      pt: "Grãos simples",     en: "Single grain" },
  { value: "massive",           pt: "Maciça",            en: "Massive" },
  { value: "granular",          pt: "Granular",          en: "Granular" },
  { value: "angular_blocky",    pt: "Blocos angulares",  en: "Angular blocky" },
  { value: "subangular_blocky", pt: "Blocos subangulares", en: "Subangular blocky" },
  { value: "prismatic",         pt: "Prismática",        en: "Prismatic" },
  { value: "columnar",          pt: "Colunar",           en: "Columnar" },
];

const DEFAULT_CRACK_OPTIONS = [
  { value: "absent", pt: "Ausente",        en: "Absent",         es: "Ausente",        fr: "Absent" },
  { value: "narrow", pt: "Estreita (< 1 cm)", en: "Narrow (< 1 cm)", es: "Estrecha (< 1 cm)", fr: "Étroite (< 1 cm)" },
  { value: "wide",   pt: "Larga (> 1 cm)", en: "Wide (> 1 cm)",  es: "Ancha (> 1 cm)", fr: "Large (> 1 cm)" },
];

// ---

interface Props {
  field?: any;
  value?: string;
  onChange: (value: string) => void;
}

function getOptValue(opt: any): string {
  if (typeof opt === "string") return opt;
  return opt.value ?? opt["pt"] ?? "";
}

const DEFAULT_COLOR_PATTERN: SoilColorPattern = "homogeneous";
const DEFAULT_CRACK = "absent";

export default function SoilProfileInput({ field, value, onChange }: Props) {
  const tokens = useTokens();
  const { t } = useI18n();
  const { confirm } = useAlertDialog();
  const { translateField } = useProtocolTranslations();

  const colorPatternOptions: any[] = field?.config?.color_pattern_options || DEFAULT_COLOR_PATTERN_OPTIONS;
  const colorTermOptions: any[]    = field?.config?.color_term_options    || DEFAULT_COLOR_TERM_OPTIONS;
  const textureOptions: any[]      = field?.config?.texture_options       || DEFAULT_TEXTURE_OPTIONS;
  const structureOptions: any[]    = field?.config?.structure_options     || DEFAULT_STRUCTURE_OPTIONS;
  const crackOptions: any[]        = field?.config?.crack_options         || DEFAULT_CRACK_OPTIONS;
  const characteristicsOptions: any[] = field?.config?.characteristics_options || [
    { key: "has_gravel",      value: "gravel",      pt: "Cascalhos/Pedregosidade", en: "Gravel/Stoniness" },
    { key: "has_roots",       value: "roots",       pt: "Raízes",                  en: "Roots" },
    { key: "has_nodules",     value: "nodules",     pt: "Nódulos/Concreções",      en: "Nodules/Concretions" },
    { key: "has_dispersive",  value: "dispersive",  pt: "Dispersivo",              en: "Dispersive" },
    { key: "has_hardened",    value: "hardened",    pt: "Endurecido/Coeso",        en: "Hardened/Cohesive" },
    { key: "has_water_table", value: "water_table", pt: "Lençol Freático",           en: "Water Table" },
  ];

  const [infoText, setInfoText] = useState<string | null>(null);

  const initialData: SoilProfileData = {
    mode: "simple",
    simple_color_pattern: DEFAULT_COLOR_PATTERN,
    simple_color_secondary: null,
    simple_has_gravel: false,
    simple_has_roots: false,
    simple_has_nodules: false,
    simple_has_dispersive: false,
    simple_has_hardened: false,
    simple_has_water_table: false,
    simple_cracks: DEFAULT_CRACK as SoilCrackWidth,
    layers: [],
  };

  const [data, setData] = useState<SoilProfileData>(initialData);

  // Modal state
  const [isModalVisible, setModalVisible] = useState(false);
  const [currentLayer, setCurrentLayer] = useState<SoilLayer | null>(null);
  // "layer": editing/adding a detailed-mode layer (with depth). "simple": editing
  // the single simple-mode description (no depth). Both share the same modal.
  const [modalMode, setModalMode] = useState<"layer" | "simple">("layer");

  // Depth is typed into its own buffer, filled when a layer is opened and read
  // on save. Color, texture, structure, characteristics and cracks write
  // directly into currentLayer on selection.
  const [localDepthStart, setLocalDepthStart] = useState("");
  const [localDepthEnd, setLocalDepthEnd] = useState("");
  const [depthError, setDepthError] = useState<string | null>(null);

  // Parse incoming value
  useEffect(() => {
    if (value) {
      try {
        const parsed = JSON.parse(value);
        setData({ ...initialData, ...parsed });
      } catch (e) {
        console.error("Error parsing soil data", e);
      }
    }
  }, [value]);

  const updateParent = (newData: SoilProfileData) => {
    setData(newData);
    onChange(JSON.stringify(newData));
  };

  // --- HELPERS ---

  const getDisplayColor = (layer: SoilLayer) => {
    const primaryOpt = colorTermOptions.find((o: any) => getOptValue(o) === layer.color_primary);
    const primary = primaryOpt ? translateField(primaryOpt) : (layer.color_primary || t("survey.selectOption"));
    if (layer.color_pattern === "variegated" && layer.color_secondary) {
      const secondaryOpt = colorTermOptions.find((o: any) => getOptValue(o) === layer.color_secondary);
      const secondary = secondaryOpt ? translateField(secondaryOpt) : layer.color_secondary;
      return `${primary} / ${secondary}`;
    }
    return primary;
  };

  // Compact single-line summary of everything registered for this layer
  // (or the simple-mode description), shown in the layer/description cards
  // without needing to open the edit modal. Every value is resolved through
  // its own options list (like getDisplayColor already did for color) rather
  // than shown raw - texture/structure/cracks are stored as option VALUES
  // (e.g. "sandy_loam"), not translated labels, so displaying them directly
  // leaked the untranslated raw value regardless of the app's language.
  const renderLayerSummary = (layer: SoilLayer) => {
    const colorPatternOpt = colorPatternOptions.find((o: any) => getOptValue(o) === layer.color_pattern);
    const colorTypeLabel = colorPatternOpt ? translateField(colorPatternOpt) : t("survey.selectOption");

    const textureOpt = textureOptions.find((o: any) => getOptValue(o) === layer.texture);
    const textureLabel = textureOpt ? translateField(textureOpt) : t("survey.selectOption");

    const structureOpt = structureOptions.find((o: any) => getOptValue(o) === layer.structure);
    const structureLabel = structureOpt ? translateField(structureOpt) : t("survey.selectOption");

    const cracksOpt = crackOptions.find((o: any) => getOptValue(o) === layer.cracks);
    const cracksLabel = cracksOpt ? translateField(cracksOpt) : t("survey.selectOption");

    const activeCharacteristics = characteristicsOptions
      .filter((char: any) => !!(layer as any)[char.key])
      .map((char: any) => translateField(char))
      .join(", ");

    const parts = [
      `${t("survey.colorType")}: ${colorTypeLabel}`,
      `${t("survey.colorPrimary")}: ${getDisplayColor(layer)}`,
      `${t("survey.texture")}: ${textureLabel}`,
      `${t("survey.structure")}: ${structureLabel}`,
      `${t("survey.cracks")}: ${cracksLabel}`,
      activeCharacteristics ? `${t("survey.otherCharacteristics")}: ${activeCharacteristics}` : null,
    ].filter(Boolean);

    return (
      <AppText variant="small" color="textSecondary">
        {parts.join("; ")}
      </AppText>
    );
  };

  // --- LAYER MODAL HANDLERS ---

  const addNewLayer = () => {
    const newLayer: SoilLayer = {
      id: Date.now().toString(),
      depth_start: "",
      depth_end: "",
      color_pattern: DEFAULT_COLOR_PATTERN,
      color_primary: undefined,
      color_secondary: null,
      texture: undefined,
      structure: undefined,
      has_gravel: false,
      has_roots: false,
      has_nodules: false,
      has_dispersive: false,
      has_hardened: false,
      has_water_table: false,
      cracks: DEFAULT_CRACK as SoilCrackWidth,
    };
    setDepthError(null);
    setModalMode("layer");
    setLocalDepthStart(newLayer.depth_start);
    setLocalDepthEnd(newLayer.depth_end);
    setCurrentLayer(newLayer);
    setModalVisible(true);
  };

  const editLayer = (layer: SoilLayer) => {
    setDepthError(null);
    setModalMode("layer");
    setLocalDepthStart(layer.depth_start);
    setLocalDepthEnd(layer.depth_end);
    setCurrentLayer({ ...layer });
    setModalVisible(true);
  };

  const openSimpleDescription = () => {
    const draft: SoilLayer = {
      id: "simple",
      depth_start: "",
      depth_end: "",
      color_pattern: data.simple_color_pattern || DEFAULT_COLOR_PATTERN,
      color_primary: data.simple_color_primary,
      color_secondary: data.simple_color_secondary || null,
      texture: data.simple_texture,
      structure: data.simple_structure,
      has_gravel: !!data.simple_has_gravel,
      has_roots: !!data.simple_has_roots,
      has_nodules: !!data.simple_has_nodules,
      has_dispersive: !!data.simple_has_dispersive,
      has_hardened: !!data.simple_has_hardened,
      has_water_table: !!data.simple_has_water_table,
      cracks: data.simple_cracks || (DEFAULT_CRACK as SoilCrackWidth),
    };
    setDepthError(null);
    setModalMode("simple");
    setCurrentLayer(draft);
    setModalVisible(true);
  };

  const deleteSimpleDescription = () => {
    confirm(
      t("survey.deleteDescription"),
      t("survey.deleteDescriptionConfirm"),
      () => updateParent({ ...data, simple_registered: false }),
      undefined,
      t("common.delete"),
      undefined,
      true,
    );
  };

  const saveLayer = () => {
    if (!currentLayer) return;

    if (modalMode === "simple") {
      updateParent({
        ...data,
        simple_color_pattern: currentLayer.color_pattern,
        simple_color_primary: currentLayer.color_primary,
        simple_color_secondary: currentLayer.color_pattern === "variegated" ? currentLayer.color_secondary : null,
        simple_texture: currentLayer.texture,
        simple_structure: currentLayer.structure,
        simple_has_gravel: currentLayer.has_gravel,
        simple_has_roots: currentLayer.has_roots,
        simple_has_nodules: currentLayer.has_nodules,
        simple_has_dispersive: currentLayer.has_dispersive,
        simple_has_hardened: currentLayer.has_hardened,
        simple_has_water_table: currentLayer.has_water_table,
        simple_cracks: currentLayer.cracks,
        simple_registered: true,
      });
      setModalVisible(false);
      setCurrentLayer(null);
      return;
    }

    const normalizedDepthStart = localDepthStart.trim().replace(",", ".");
    const normalizedDepthEnd = localDepthEnd.trim().replace(",", ".");

    if (!normalizedDepthStart || !normalizedDepthEnd) {
      setDepthError(t("survey.depthValidationRequired"));
      return;
    }

    const depthStart = Number(normalizedDepthStart);
    const depthEnd = Number(normalizedDepthEnd);

    if (!Number.isFinite(depthStart) || !Number.isFinite(depthEnd)) {
      setDepthError(t("survey.depthValidationNumeric"));
      return;
    }

    if (depthStart < 0 || depthEnd < 0) {
      setDepthError(t("survey.depthValidationNonNegative"));
      return;
    }

    if (depthEnd <= depthStart) {
      setDepthError(t("survey.depthValidationEndGreater"));
      return;
    }

    const existingLayers = (data.layers || []).filter((l) => l.id !== currentLayer.id);
    const deepestLayerEnd = existingLayers.reduce((max, l) => {
      const end = Number(l.depth_end);
      return Number.isFinite(end) && end > max ? end : max;
    }, 0);

    const isNewLayer = !(data.layers || []).some((l) => l.id === currentLayer.id);
    if (isNewLayer && existingLayers.length > 0 && depthStart < deepestLayerEnd) {
      setDepthError(`${t("survey.depthValidationStartAtOrAfterDeepest")} (${deepestLayerEnd} cm).`);
      return;
    }

    const hasOverlap = existingLayers.some((l) => {
      const s = Number(l.depth_start);
      const e = Number(l.depth_end);
      if (!Number.isFinite(s) || !Number.isFinite(e)) return false;
      return depthStart < e && depthEnd > s;
    });

    if (hasOverlap) {
      setDepthError(t("survey.depthValidationOverlap"));
      return;
    }

    setDepthError(null);

    const updatedLayer: SoilLayer = {
      ...currentLayer,
      depth_start: normalizedDepthStart,
      depth_end: normalizedDepthEnd,
      color_secondary: currentLayer.color_pattern === "variegated" ? currentLayer.color_secondary : null,
    };

    const newLayers = [...(data.layers || [])];
    const index = newLayers.findIndex((l) => l.id === updatedLayer.id);
    if (index >= 0) {
      newLayers[index] = updatedLayer;
    } else {
      newLayers.push(updatedLayer);
    }
    newLayers.sort((a, b) => Number(a.depth_start) - Number(b.depth_start));

    updateParent({ ...data, layers: newLayers });
    setModalVisible(false);
    setCurrentLayer(null);
    setDepthError(null);
  };

  const deleteLayer = (id: string) => {
    confirm(
      t("survey.deleteLayer"),
      t("survey.deleteLayerConfirm"),
      () => updateParent({ ...data, layers: (data.layers || []).filter((l) => l.id !== id) }),
      undefined,
      t("common.delete"),
      undefined,
      true,
    );
  };

  // --- RENDER HELPERS ---

  // One option of a list in the form, with its information button.
  const renderOptionRow = (
    key: string,
    desc: string | null,
    row: Pick<ListRowProps, "title" | "indicator" | "checked" | "onPress">,
  ) => (
    <View key={key} style={styles.optionRow}>
      <View style={styles.flex}>
        <ListRow {...row} />
      </View>
      {desc ? (
        <IconAction
          icon="information-outline"
          accessibilityLabel={t("common.info")}
          onPress={() => setInfoText(desc)}
        />
      ) : null}
    </View>
  );

  const renderColorPatternOptions = (
    currentPattern: SoilColorPattern,
    onChange: (v: SoilColorPattern) => void,
  ) => (
    <View>
      <AppText variant="small">{t("survey.colorPattern")}</AppText>
      {colorPatternOptions.map((opt: any) => {
        const optValue = getOptValue(opt) as SoilColorPattern;
        return renderOptionRow(optValue, opt?.desc ? translateField(opt.desc) : null, {
          title: translateField(opt),
          indicator: "radio",
          checked: currentPattern === optValue,
          onPress: () => onChange(optValue),
        });
      })}
    </View>
  );

  const renderColorTermSelector = (
    label: string,
    currentValue: SoilColorTerm | null | undefined,
    onSelect: (v: SoilColorTerm | null) => void,
  ) => (
    <SoilOptionPicker
      label={label}
      options={colorTermOptions}
      value={currentValue}
      onSelect={(v) => onSelect(v as SoilColorTerm | null)}
      onInfoPress={setInfoText}
    />
  );

  const renderColorFields = (
    colorPattern: SoilColorPattern,
    onPatternChange: (v: SoilColorPattern) => void,
    colorPrimary: SoilColorTerm | null | undefined,
    onPrimaryChange: (v: SoilColorTerm | null) => void,
    colorSecondary: SoilColorTerm | null,
    onSecondaryChange: (v: SoilColorTerm | null) => void,
  ) => (
    <>
      {renderColorPatternOptions(colorPattern, onPatternChange)}
      {renderColorTermSelector(t("survey.colorPrimary"), colorPrimary, onPrimaryChange)}
      {colorPattern === "variegated" &&
        renderColorTermSelector(t("survey.colorSecondary"), colorSecondary, onSecondaryChange)}
    </>
  );

  const renderTextureSelector = (
    currentValue: string | undefined,
    onSelect: (v: SoilTexture | null) => void,
  ) => (
    <SoilOptionPicker
      label={t("survey.texture")}
      options={textureOptions}
      value={currentValue}
      onSelect={(v) => onSelect(v as SoilTexture | null)}
      onInfoPress={setInfoText}
    />
  );

  const renderStructureSelector = (
    currentValue: string | undefined,
    onSelect: (v: SoilStructure | null) => void,
  ) => (
    <SoilOptionPicker
      label={t("survey.structure")}
      options={structureOptions}
      value={currentValue}
      onSelect={(v) => onSelect(v as SoilStructure | null)}
      onInfoPress={setInfoText}
    />
  );

  const renderCharacteristics = (
    getValue: (key: string) => boolean,
    onToggle: (key: string, current: boolean) => void,
  ) => (
    <View>
      <AppText variant="small">{t("survey.otherCharacteristics")}</AppText>
      {characteristicsOptions.map((char: any) => {
        const isChecked = getValue(char.key);
        return renderOptionRow(char.key, char.desc ? translateField(char.desc) : null, {
          title: translateField(char),
          indicator: "checkbox",
          checked: isChecked,
          onPress: () => onToggle(char.key, isChecked),
        });
      })}
    </View>
  );

  // Only 3 options, so a simple single-select list (full text visible, one
  // option per row) is clearer than the picker used for the longer
  // color/texture/structure lists.
  const renderCracksSelector = (
    currentValue: SoilCrackWidth,
    onSelect: (v: SoilCrackWidth) => void,
  ) => (
    <View>
      <AppText variant="small">{t("survey.cracks")}</AppText>
      {crackOptions.map((opt: any) => {
        const optValue = getOptValue(opt) as SoilCrackWidth;
        return renderOptionRow(optValue, opt?.desc ? translateField(opt.desc) : null, {
          title: translateField(opt),
          indicator: "radio",
          checked: currentValue === optValue,
          onPress: () => onSelect(optValue),
        });
      })}
    </View>
  );

  const renderDepthFields = () => {
    const onDepthChange = (setDepth: (text: string) => void) => (text: string) => {
      setDepth(text);
      if (depthError) setDepthError(null);
    };
    return (
      <View style={styles.depth}>
        <View style={styles.depthRow}>
          <View style={styles.flex}>
            <TextField
              label={t("survey.depthStart")}
              value={localDepthStart}
              onChangeText={onDepthChange(setLocalDepthStart)}
              keyboardType="numeric"
              invalid={Boolean(depthError)}
            />
          </View>
          <View style={styles.flex}>
            <TextField
              label={t("survey.depthEnd")}
              value={localDepthEnd}
              onChangeText={onDepthChange(setLocalDepthEnd)}
              keyboardType="numeric"
              invalid={Boolean(depthError)}
            />
          </View>
        </View>
        {depthError ? (
          <AppText variant="small" color="danger" accessibilityLiveRegion="polite">
            {depthError}
          </AppText>
        ) : null}
      </View>
    );
  };

  const renderSavedCard = (
    title: string,
    layer: SoilLayer,
    onEdit: () => void,
    onDelete: () => void,
    key?: string,
  ) => (
    <Card key={key}>
      <View style={styles.cardHeader}>
        <AppText variant="smallBold" style={styles.flex}>
          {title}
        </AppText>
        <IconAction icon="pencil" accessibilityLabel={t("common.edit")} onPress={onEdit} />
        <IconAction icon="delete" color="danger" accessibilityLabel={t("common.delete")} onPress={onDelete} />
      </View>
      <View style={[styles.summary, { borderTopColor: tokens.border }]}>
        {renderLayerSummary(layer)}
      </View>
    </Card>
  );

  // --- MAIN RENDER ---

  return (
    <View style={styles.container}>
      {/* 1. Mode Selection */}
      <ChipGroup<"simple" | "detailed">
        options={[
          { value: "simple", label: t("survey.simplified") },
          { value: "detailed", label: t("survey.detailed") },
        ]}
        value={data.mode}
        onChange={(mode) => updateParent({ ...data, mode })}
      />

      {/* 2. Simple Mode */}
      {data.mode === "simple" &&
        (!data.simple_registered ? (
          <Button
            variant="secondary"
            icon="plus"
            label={t("survey.registerDescription")}
            onPress={openSimpleDescription}
          />
        ) : (
          renderSavedCard(
            t("survey.generalSoilDescription"),
            {
              color_pattern: data.simple_color_pattern,
              color_primary: data.simple_color_primary,
              color_secondary: data.simple_color_secondary,
              texture: data.simple_texture,
              structure: data.simple_structure,
            } as SoilLayer,
            openSimpleDescription,
            deleteSimpleDescription,
          )
        ))}

      {/* 3. Detailed Mode */}
      {data.mode === "detailed" && (
        <View style={styles.list}>
          {(data.layers || []).map((layer, index) =>
            renderSavedCard(
              `${t("survey.layer")} ${index + 1}: ${layer.depth_start}-${layer.depth_end} cm`,
              layer,
              () => editLayer(layer),
              () => deleteLayer(layer.id),
              layer.id,
            ),
          )}

          <Button variant="secondary" icon="plus" label={t("survey.addLayer")} onPress={addNewLayer} />
        </View>
      )}

      {/* Info Bubble */}
      <InfoBubble text={infoText} onDismiss={() => setInfoText(null)} />

      {/* 4. Layer Modal (Detailed Mode) */}
      <ModalSheet
        visible={isModalVisible}
        title={modalMode === "simple" ? t("survey.generalSoilDescription") : t("survey.editLayer")}
        onDismiss={() => setModalVisible(false)}
        footer={
          <ModalFooter
            variant="form"
            confirm={{
              label: modalMode === "simple" ? t("common.save") : t("survey.saveLayer"),
              onPress: saveLayer,
            }}
            cancel={{
              label: t("common.cancel"),
              onPress: () => { setDepthError(null); setModalVisible(false); },
            }}
          />
        }
      >
        {/* Depth (detailed mode only — the simple description has no depth range) */}
        {modalMode === "layer" && renderDepthFields()}
        {/* Color */}
        {renderColorFields(
          currentLayer?.color_pattern || DEFAULT_COLOR_PATTERN,
          (v) => setCurrentLayer((prev) => prev
            ? { ...prev, color_pattern: v, color_secondary: v === "homogeneous" ? null : prev.color_secondary }
            : null),
          currentLayer?.color_primary,
          (v) => setCurrentLayer((prev) => prev ? { ...prev, color_primary: v ?? undefined } : null),
          currentLayer?.color_secondary || null,
          (v) => setCurrentLayer((prev) => prev ? { ...prev, color_secondary: v } : null),
        )}

        {/* Texture */}
        {renderTextureSelector(
          currentLayer?.texture,
          (v) => setCurrentLayer((prev) => prev ? { ...prev, texture: v ?? undefined } : null),
        )}

        {/* Structure */}
        {renderStructureSelector(
          currentLayer?.structure,
          (v) => setCurrentLayer((prev) => prev ? { ...prev, structure: v ?? undefined } : null),
        )}

        {/* Characteristics */}
        {renderCharacteristics(
          (key) => !!(currentLayer as any)?.[key],
          (key, current) => setCurrentLayer((prev) => prev ? { ...prev, [key]: !current } : null),
        )}

        {/* Cracks */}
        {renderCracksSelector(
          currentLayer?.cracks || DEFAULT_CRACK,
          (v) => setCurrentLayer((prev) => prev ? { ...prev, cracks: v } : null),
        )}
      </ModalSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.three, marginVertical: spacing.one },
  list: { gap: spacing.two },
  flex: { flex: 1 },
  optionRow: { flexDirection: "row", alignItems: "center", gap: spacing.two },
  cardHeader: { flexDirection: "row", alignItems: "center" },
  summary: {
    paddingTop: spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  depth: { gap: spacing.one },
  // Aligned by the box, in case one label takes two lines.
  depthRow: { flexDirection: "row", alignItems: "flex-end", gap: spacing.two },
});
