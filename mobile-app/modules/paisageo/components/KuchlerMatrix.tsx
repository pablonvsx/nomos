// src/components/inputs/KuchlerMatrix.tsx

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { View, ScrollView, StyleSheet, TouchableOpacity, Pressable } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { AppText, type AppTextProps } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { borderWidth, fixedColors, spacing } from "@/constants/tokens";
import { useI18n } from "@/contexts/i18n-context";
import { useProtocolTranslations } from "@/hooks/use-protocol-translations";
import { useTokens } from "@/hooks/use-tokens";
import { compactHeightRange } from "@/modules/paisageo/services/height-range-label";
import { processKuchlerMatrix, LangCode, KuchlerResult } from "@/modules/paisageo/services/kuchler-formula";
import type { ContextFlag } from "@/modules/paisageo/services/vegetation_classifier";
import { VegetationClass } from "@/types/database";
import VegetationPhysiognomyCard from "./VegetationPhysiognomyCard";

// --- CONSTANTS & UTILS ---

// Define the "weight" of each cover class for validation (must not exceed 100%)
const COVER_WEIGHTS: Record<string, number> = {
  c: 76, // > 75%
  i: 51, // 50-75%
  p: 26, // 25-50%
  r: 6,  // 5-25%
  b: 1,  // 1-5%
};

// The grid has fixed measures, so that the sticky height column stays aligned
// with the data rows. Long life form names are hyphenated to fit.
const CELL_WIDTH = 62;
const ROW_HEIGHT = 44;
// Fits the letter and three lines of the name at the largest font scale.
const HEADER_HEIGHT = 62;
const STICKY_WIDTH = 40;
// How far the system font size may grow the text inside the fixed cells.
const GRID_FONT_SCALE = 1.2;
// Lower for the height title, so that "Hauteur" does not break in the middle.
const STICKY_TITLE_FONT_SCALE = 1.05;

function GridText(props: AppTextProps) {
  return <AppText variant="caption" maxFontSizeMultiplier={GRID_FONT_SCALE} {...props} />;
}

// --- INTERFACES ---

export interface StrataDescription {
  height_id: string;
  height_range: string;
  life_forms: {
    id: string;
    name: string;
    cover_id: string;
    cover_range: string;
    leaf_adaptation?: string;
  }[];
}

export interface KuchlerData {
  raw_formula: string;
  kuchler_formula: string;
  total_strata: number;
  physiognomy_name: string;
  description_text: string;
  strata_descriptions: StrataDescription[];
  matrix: Record<string, Record<string, string>>;
  leaf_matrix: Record<string, string>;
}

interface Props {
  config: any; // The JSON config object
  value?: string; // The saved JSON string from database
  onChange: (value: string) => void;
  // Optional callback to save extra classification columns (group/type) to the DB
  onClassificationChange?: (group: string, type: string) => void;
  onInfoPress?: (text: string) => void;
  // Vegetation classification (Nomos standard or custom), rendered as part of
  // this component via VegetationPhysiognomyCard - see form.tsx for how these
  // are threaded from the project's active vegetation classification.
  classificationType?: "standard" | "custom";
  customClasses?: VegetationClass[];
  selectedClassId?: string;
  onClassIdChange?: (classId: string) => void;
  physiognomyComplement?: string;
  onPhysiognomyComplementChange?: (complement: string) => void;
  // Context flags (mangrove/spiny/semi-lignified) that aren't derivable from
  // the matrix alone - edited outside this component (see form.tsx, a plain
  // generic field like conservation_status/land_use), but must feed back
  // into classification here since they change classifyVegetation's result.
  contextFlags?: ContextFlag[];
}

// One data cell of the matrix (a height class x life form combination). The
// grid is 8 height classes x 15 life forms = 120 of these + 8 leaf cells, all
// previously inlined directly in KuchlerMatrix's JSX with no memo boundary,
// so a single tap (even just opening the selection modal) reconciled all of
// them. Memoized here so a tap only re-renders the ONE cell whose own props
// actually changed. Relocated as-is from KuchlerMatrix's render loop, just
// parametrized - visual output unchanged.
interface MatrixCellProps {
  heightId: string;
  lifeFormId: string;
  cellData: string | null;
  getCoverLabel: (coverId: string) => any;
  translateField: (field: any) => string;
  onPress: (heightId: string, lifeFormId: string) => void;
  onLongPress: (heightId: string, lifeFormId: string) => void;
}

const MatrixCell = React.memo(function MatrixCell({
  heightId,
  lifeFormId,
  cellData,
  getCoverLabel,
  translateField,
  onPress,
  onLongPress,
}: MatrixCellProps) {
  const tokens = useTokens();
  const hasValue = cellData !== null;
  return (
    <TouchableOpacity
      style={[styles.dataCell, { backgroundColor: tokens.surface, borderRightColor: tokens.border }]}
      onPress={() => onPress(heightId, lifeFormId)}
      onLongPress={() => hasValue && onLongPress(heightId, lifeFormId)}
    >
      {hasValue ? (
        <View
          style={[
            styles.filledCell,
            { backgroundColor: tokens.primaryContainer, borderColor: tokens.primarySoft },
          ]}
        >
          <GridText variant="default" color="onPrimaryContainer" style={styles.cellValue}>
            {cellData}
          </GridText>
          <GridText color="onPrimaryContainer" numberOfLines={1} style={styles.tiny}>
            {translateField(getCoverLabel(cellData as string))}
          </GridText>
        </View>
      ) : (
        <GridText variant="default" color="textSecondary">–</GridText>
      )}
    </TouchableOpacity>
  );
});

// The leaf-adaptation cell at the end of each height row. Same memoization
// reasoning as MatrixCell above; the "clear if present" guard that used to
// live in the inline onLongPress now lives in handleLeafClear itself (see
// KuchlerMatrix), so this always calls onLongPress unconditionally.
interface LeafCellProps {
  heightId: string;
  leafData: string | null;
  disabled: boolean;
  leafAdaptations: any[];
  translateField: (field: any) => string;
  onPress: (heightId: string) => void;
  onLongPress: (heightId: string) => void;
}

const LeafCell = React.memo(function LeafCell({
  heightId,
  leafData,
  disabled,
  leafAdaptations,
  translateField,
  onPress,
  onLongPress,
}: LeafCellProps) {
  const tokens = useTokens();
  return (
    <TouchableOpacity
      style={[styles.dataCell, { backgroundColor: tokens.surfaceRaised, borderRightColor: tokens.border }]}
      onPress={() => onPress(heightId)}
      onLongPress={() => onLongPress(heightId)}
      disabled={disabled}
    >
      {leafData ? (
        <View
          style={[
            styles.filledCell,
            { backgroundColor: tokens.primaryContainer, borderColor: tokens.primarySoft },
          ]}
        >
          <GridText variant="default" color="onPrimaryContainer" style={styles.cellValue}>
            {leafData}
          </GridText>
          <GridText color="onPrimaryContainer" numberOfLines={1} style={styles.tiny}>
            {translateField(leafAdaptations.find((l: any) => l.id === leafData)?.name)}
          </GridText>
        </View>
      ) : (
        <GridText variant="default" color="textSecondary">–</GridText>
      )}
    </TouchableOpacity>
  );
});

function KuchlerMatrix({
  config,
  value,
  onChange,
  onClassificationChange,
  onInfoPress,
  classificationType,
  customClasses,
  selectedClassId,
  onClassIdChange,
  physiognomyComplement,
  onPhysiognomyComplementChange,
  contextFlags,
}: Props) {
  const tokens = useTokens();
  const { t, currentLanguage } = useI18n();
  const { translateField } = useProtocolTranslations();
  const hasHydratedInitialValue = useRef(false);

  const currentLang = (currentLanguage || "pt") as LangCode;

  // --- MATRIX STATE ---
  const [matrix, setMatrix] = useState<Record<string, Record<string, string>>>({});
  const [leafMatrix, setLeafMatrix] = useState<Record<string, string>>({});

  // Mirror the latest matrix/leafMatrix into refs so cell-tap handlers below
  // can be defined once (useRef(fn).current, stable identity forever) instead
  // of via useCallback with [matrix]/[leafMatrix] deps - which would give
  // every cell a NEW handler on every single tap (since tapping a cell is
  // exactly what changes matrix/leafMatrix), defeating the MatrixCell/LeafCell
  // memoization below for every cell, not just the one that changed.
  const matrixRef = useRef(matrix);
  matrixRef.current = matrix;
  const leafMatrixRef = useRef(leafMatrix);
  leafMatrixRef.current = leafMatrix;

  // Mirrors the contextFlags prop into a ref for the same reason as above -
  // updateParent/handleAutoClassify below always read the latest value
  // without needing to be redefined (and re-passed to every cell) whenever
  // the prop changes.
  const contextFlagsRef = useRef<ContextFlag[]>(contextFlags ?? []);
  contextFlagsRef.current = contextFlags ?? [];

  // --- CLASSIFICATION STATE ---
  const [userPhysiognomyName, setUserPhysiognomyName] = useState("");
  const [classificationGroup, setClassificationGroup] = useState("");

  // --- UI STATE (Modals) ---
  const [modalVisible, setModalVisible] = useState(false);
  const [leafModalVisible, setLeafModalVisible] = useState(false);
  const [selectedCell, setSelectedCell] = useState<{
    height: string;
    lifeForm?: string;
  } | null>(null);

  // Load initial data
  useEffect(() => {
    if (hasHydratedInitialValue.current) return;
    hasHydratedInitialValue.current = true;

    if (value) {
      try {
        const parsed: KuchlerResult = JSON.parse(value);
        if (parsed.matrix) setMatrix(parsed.matrix);
        if (parsed.leaf_matrix) setLeafMatrix(parsed.leaf_matrix);
        
        // Load the saved final name
        if (parsed.physiognomy_name) setUserPhysiognomyName(parsed.physiognomy_name);
        
        // Load group info if available
        if (parsed.classification_group) setClassificationGroup(parsed.classification_group);

      } catch (e) {
        console.error("Error parsing Kuchler data", e);
      }
    }
  }, [value]);

  // --- HELPER FUNCTIONS (Memoized) ---

  // Memoized: getAllLifeForms is only recalculated when config changes
  const allLifeForms = useMemo(() => {
    const { woody = [], herbaceous = [], special = [] } = config.life_forms;
    return [...woody, ...herbaceous, ...special];
  }, [config.life_forms]);

  const getCellData = useCallback((heightId: string, lifeFormId: string): string | null => {
    return matrix[heightId]?.[lifeFormId] || null;
  }, [matrix]);

  const getLeafData = useCallback((heightId: string): string | null => {
    return leafMatrix[heightId] || null;
  }, [leafMatrix]);

  const getCoverLabel = useCallback((coverId: string) => {
    const coverClass = config.cover_classes.find((c: any) => c.id === coverId);
    return coverClass ? coverClass.label : coverId;
  }, [config.cover_classes]);

  // Memoized: calculateStratumUsage is optimized to avoid unnecessary recalculation
  const calculateStratumUsage = useCallback((heightId: string, excludeLifeFormId?: string): number => {
    const row = matrix[heightId] || {};
    let total = 0;
    
    Object.entries(row).forEach(([lifeForm, coverId]) => {
      if (lifeForm !== excludeLifeFormId) {
        total += COVER_WEIGHTS[coverId] || 0;
      }
    });
    
    return total;
  }, [matrix]);

  // --- CORE UPDATE LOGIC ---

  const updateParent = (
    newMatrix: typeof matrix,
    newLeafMatrix: typeof leafMatrix,
    forcedName?: string // If provided, we force this name (used by text edit or classify button)
  ) => {
    const tempInput = JSON.stringify({
      matrix: newMatrix,
      leaf_matrix: newLeafMatrix,
    });

    // Only an explicitly forced name (manual title edit) overrides the
    // classification - falling back to the previous userPhysiognomyName
    // state here would "lock" the name to whatever it was after the first
    // edit, since that state is itself set from the previous result below.
    const result = processKuchlerMatrix(
      tempInput,
      config.height_classes,
      config.cover_classes,
      config.life_forms,
      translateField,
      currentLang,
      forcedName === "" ? undefined : forcedName,
      contextFlagsRef.current
    );

    // Always reflect the freshly computed classification, not just when a
    // name is explicitly forced - the physiognomy name/group must update
    // live as the user fills in each cell, not only at specific triggers.
    setUserPhysiognomyName(result.physiognomy_name);
    setClassificationGroup(result.classification_group);

    if (onClassificationChange) {
      onClassificationChange(result.classification_group, result.classification_type);
    }

    onChange(JSON.stringify(result));
  };

  // updateParent itself is redefined every render (it closes over config/
  // translateField/currentLang/onChange, cheap to recreate) - mirrored into a
  // ref so the stable cell handlers below always call the latest version.
  const updateParentRef = useRef(updateParent);
  updateParentRef.current = updateParent;

  // Re-run classification when contextFlags changes on its own (e.g. the
  // user marks "mangrove" without touching the matrix afterward) - skips
  // its own first invocation (mount), so it never fires before the matrix
  // has been hydrated from `value` and never clobbers a freshly loaded
  // point with a premature reclassification.
  const isFirstFlagsEffect = useRef(true);
  useEffect(() => {
    if (isFirstFlagsEffect.current) {
      isFirstFlagsEffect.current = false;
      return;
    }
    updateParentRef.current(matrixRef.current, leafMatrixRef.current);
  }, [contextFlags]);

  // --- HANDLERS (Memoized) ---

  const handleAutoClassify = useCallback(() => {
    const tempInput = JSON.stringify({ matrix, leaf_matrix: leafMatrix });
    const result = processKuchlerMatrix(
        tempInput,
        config.height_classes,
        config.cover_classes,
        config.life_forms,
        translateField,
        currentLang,
        undefined,
        contextFlagsRef.current
    );

    setUserPhysiognomyName(result.auto_physiognomy_name);
    setClassificationGroup(result.classification_group);
    
    if (onClassificationChange) {
        onClassificationChange(result.classification_group, result.classification_type);
    }
    
    onChange(JSON.stringify(result));
  }, [matrix, leafMatrix, config, translateField, currentLang, onChange, onClassificationChange]);

  const handleTextChange = useCallback((text: string) => {
    setUserPhysiognomyName(text);
    updateParent(matrix, leafMatrix, text);
  }, [matrix, leafMatrix]);

  const handleCellPress = useCallback((heightId: string, lifeFormId: string) => {
    setSelectedCell({ height: heightId, lifeForm: lifeFormId });
    setModalVisible(true);
  }, []);

  const handleCoverSelect = useCallback((coverId: string) => {
    if (!selectedCell || !selectedCell.height || !selectedCell.lifeForm) return;

    const newMatrix = { ...matrix };
    const heightId = selectedCell.height;
    const lifeFormId = selectedCell.lifeForm;

    if (!newMatrix[heightId]) {
      newMatrix[heightId] = {};
    }

    newMatrix[heightId][lifeFormId] = coverId;

    setMatrix(newMatrix);
    updateParent(newMatrix, leafMatrix);
    setModalVisible(false);
    setSelectedCell(null);
  }, [selectedCell, matrix, leafMatrix]);

  const handleLeafSelect = useCallback((heightId: string, leafId: string | null) => {
    const newLeafMatrix = { ...leafMatrix };
    if (leafId) {
      newLeafMatrix[heightId] = leafId;
    } else {
      delete newLeafMatrix[heightId];
    }
    setLeafMatrix(newLeafMatrix);
    updateParent(matrix, newLeafMatrix);
    setLeafModalVisible(false);
    setSelectedCell(null);
  }, [matrix, leafMatrix]);

  const handleOpenLeafModal = useRef((heightId: string) => {
    if (matrixRef.current[heightId] && Object.keys(matrixRef.current[heightId]).length > 0) {
      setSelectedCell({ height: heightId, lifeForm: "" });
      setLeafModalVisible(true);
    }
  }).current;

  const handleCellClear = useRef((heightId: string, lifeFormId: string) => {
    const newMatrix = { ...matrixRef.current };
    if (newMatrix[heightId]) {
      delete newMatrix[heightId][lifeFormId];
      if (Object.keys(newMatrix[heightId]).length === 0) {
        delete newMatrix[heightId];
        const newLeafMatrix = { ...leafMatrixRef.current };
        delete newLeafMatrix[heightId];
        setLeafMatrix(newLeafMatrix);
        setMatrix(newMatrix);
        updateParentRef.current(newMatrix, newLeafMatrix);
        return;
      }
    }
    setMatrix(newMatrix);
    updateParentRef.current(newMatrix, leafMatrixRef.current);
  }).current;

  // Extracted from what used to be an inline onLongPress on the leaf cell -
  // same stabilization reason as handleCellClear above.
  const handleLeafClear = useRef((heightId: string) => {
    if (leafMatrixRef.current[heightId]) {
      const newLeafMatrix = { ...leafMatrixRef.current };
      delete newLeafMatrix[heightId];
      setLeafMatrix(newLeafMatrix);
      updateParentRef.current(matrixRef.current, newLeafMatrix);
    }
  }).current;

  const currentUsage = selectedCell && selectedCell.lifeForm 
    ? calculateStratumUsage(selectedCell.height, selectedCell.lifeForm) 
    : 0;
  
  const usagePercent = useMemo(() => currentUsage / 100, [currentUsage]);
  const usageColor = usagePercent > 0.9 ? "danger" : usagePercent > 0.7 ? "warning" : "primary";

  // What the tapped cell holds now, marked in its modal.
  const currentCover = selectedCell?.lifeForm ? matrix[selectedCell.height]?.[selectedCell.lifeForm] : undefined;
  const currentLeaf = selectedCell ? leafMatrix[selectedCell.height] : undefined;

  const closeCoverModal = () => setModalVisible(false);
  const closeLeafModal = () => setLeafModalVisible(false);

  const headerCellColors = { backgroundColor: tokens.surfaceRaised, borderRightColor: tokens.border };
  const rowColors = { borderBottomColor: tokens.border };

  return (
    <View style={styles.container}>

      {/* 1. TOP: MATRIX STATUS CARD (Raw Formula) */}
      <Card style={[styles.formulaCard, { backgroundColor: tokens.surfaceRaised }]}>
        <View style={styles.formulaRow}>
          <AppText variant="small" color="textSecondary">
            {t("survey.matrixFilling")}:
          </AppText>
          <AppText color="primarySoft" style={styles.formula}>
            {(() => {
              if (!value) return `(${t("survey.empty")})`;
              try {
                const parsed = JSON.parse(value);
                return parsed.raw_formula || `(${t("survey.empty")})`;
              } catch {
                return `(${t("survey.empty")})`;
              }
            })()}
          </AppText>
        </View>
      </Card>

      <AppText justified variant="small" color="textSecondary">
        {translateField(config.helper_text) || t("survey.tapToDefine")}
      </AppText>

      {/* 2. MIDDLE: SCROLLABLE MATRIX TABLE */}
      <View style={styles.tableWrapper}>
        {/* Sticky column: height class code over its range, stays visible while the rest scrolls */}
        <View
          style={[
            styles.stickyColumn,
            { backgroundColor: tokens.surfaceRaised, shadowColor: fixedColors.shadow },
          ]}
        >
          <View style={[styles.tableRow, rowColors]}>
            <View style={[styles.heightCell, styles.headerRowCell, headerCellColors]}>
              <GridText
                style={[styles.tiny, styles.heightTitle]}
                maxFontSizeMultiplier={STICKY_TITLE_FONT_SCALE}
              >
                {t("survey.heightColumn")}
              </GridText>
            </View>
          </View>

          {config.height_classes.map((height: any) => (
            <View key={height.id} style={[styles.tableRow, rowColors]}>
              <View style={[styles.heightCell, headerCellColors]}>
                <GridText style={styles.code}>{height.id}</GridText>
                <GridText
                  color="textSecondary"
                  style={styles.tiny}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {compactHeightRange(translateField(height.label), currentLang)}
                </GridText>
              </View>
            </View>
          ))}
        </View>

        {/* Scrollable columns: life forms + leaf adaptation */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={true}
          style={styles.tableScroll}
        >
          <View>
            {/* Header Row */}
            <View style={[styles.tableRow, rowColors]}>
              {allLifeForms.map((lifeForm: any) => {
                const name = translateField(lifeForm.name);
                const canExplain = Boolean(lifeForm.desc && onInfoPress);
                return (
                  // The whole header opens the explanation; the icon alone would be too small to tap.
                  <Pressable
                    key={lifeForm.id}
                    disabled={!canExplain}
                    accessibilityRole={canExplain ? "button" : undefined}
                    accessibilityLabel={canExplain ? `${t("common.info")}: ${lifeForm.id}, ${name}` : undefined}
                    onPress={() => onInfoPress?.(`${lifeForm.id} (${name}): ${translateField(lifeForm.desc)}`)}
                    style={[styles.headerCell, styles.headerRowCell, headerCellColors]}
                  >
                    <View style={styles.headerTop}>
                      <GridText style={styles.code}>{lifeForm.id}</GridText>
                      {canExplain ? (
                        <MaterialCommunityIcons name="information-outline" size={12} color={tokens.primarySoft} />
                      ) : null}
                    </View>
                    <GridText
                      color="textSecondary"
                      style={[styles.tiny, styles.centered]}
                      numberOfLines={3}
                      android_hyphenationFrequency="normal"
                    >
                      {name}
                    </GridText>
                  </Pressable>
                );
              })}
              <Pressable
                disabled={!onInfoPress}
                accessibilityRole={onInfoPress ? "button" : undefined}
                accessibilityLabel={
                  onInfoPress ? `${t("common.info")}: ${t("survey.leafAdaptation")}` : undefined
                }
                onPress={() => onInfoPress?.(t("survey.leafAdaptationInfo"))}
                style={[styles.headerCell, styles.headerRowCell, headerCellColors]}
              >
                {onInfoPress ? (
                  <View style={styles.headerTop}>
                    <MaterialCommunityIcons name="information-outline" size={12} color={tokens.primarySoft} />
                  </View>
                ) : null}
                <GridText
                  color="textSecondary"
                  style={[styles.tiny, styles.centered]}
                  numberOfLines={3}
                  android_hyphenationFrequency="normal"
                >
                  {t("survey.leafAdaptation")}
                </GridText>
              </Pressable>
            </View>

            {/* Data Rows */}
            {config.height_classes.map((height: any) => (
              <View key={height.id} style={[styles.tableRow, rowColors]}>
                {allLifeForms.map((lifeForm: any) => (
                  <MatrixCell
                    key={`${height.id}-${lifeForm.id}`}
                    heightId={height.id}
                    lifeFormId={lifeForm.id}
                    cellData={getCellData(height.id, lifeForm.id)}
                    getCoverLabel={getCoverLabel}
                    translateField={translateField}
                    onPress={handleCellPress}
                    onLongPress={handleCellClear}
                  />
                ))}

                <LeafCell
                  heightId={height.id}
                  leafData={getLeafData(height.id)}
                  disabled={!matrix[height.id] || Object.keys(matrix[height.id]).length === 0}
                  leafAdaptations={config.leaf_adaptations}
                  translateField={translateField}
                  onPress={handleOpenLeafModal}
                  onLongPress={handleLeafClear}
                />
              </View>
            ))}
          </View>
        </ScrollView>
      </View>

      <AppText variant="small" color="textSecondary" style={styles.centered}>
        <AppText variant="smallBold" color="textSecondary">
          {t("survey.tipLabel")}
        </AppText>{" "}
        {t("survey.longPressToClear")} | {t("survey.tapLeafColumn")}
      </AppText>

      {/* Vegetation classification (Nomos standard or custom) - part of this
          component, not a separate sibling card. */}
      <VegetationPhysiognomyCard
        physiognomyName={userPhysiognomyName}
        classificationGroup={classificationGroup}
        physiognomyComplement={physiognomyComplement}
        onPhysiognomyComplementChange={onPhysiognomyComplementChange}
        onInfoPress={onInfoPress}
        classificationType={classificationType}
        customClasses={customClasses}
        selectedClassId={selectedClassId}
        onClassIdChange={onClassIdChange}
      />

      {/* MODALS */}
      {/* Cover Selection Modal */}
      <ModalSheet
        visible={modalVisible}
        title={t("survey.selectCoverClass")}
        onDismiss={closeCoverModal}
        close={{ onPress: closeCoverModal }}
      >
        {/* Validation Feedback */}
        <View style={styles.usage}>
          <View style={styles.usageRow}>
            <AppText variant="small" color="textSecondary">
              {t("survey.stratumOccupancy")}:
            </AppText>
            <AppText variant="smallBold" color={usageColor}>
              {currentUsage}%
            </AppText>
          </View>
          <ProgressBar
            fraction={usagePercent}
            color={usageColor}
            accessibilityLabel={t("survey.stratumOccupancy")}
          />
          {currentUsage >= 100 && (
            <AppText variant="small" color="danger">
              {t("survey.stratumFull")}
            </AppText>
          )}
        </View>

        <View style={styles.choices}>
          {config.cover_classes.map((cover: any) => {
            const labelText = translateField(cover.label);
            const percentMatch = labelText.match(/\(([^)]+)\)/);
            const percent = percentMatch ? percentMatch[1] : "";

            // Validation Check
            const coverWeight = COVER_WEIGHTS[cover.id] || 0;
            const isOverLimit = (currentUsage + coverWeight) > 100;

            return (
              <Chip
                key={cover.id}
                label={`${cover.id} - ${translateField(cover.name)} (${percent})`}
                selected={currentCover === cover.id}
                disabled={isOverLimit}
                onPress={() => handleCoverSelect(cover.id)}
              />
            );
          })}
        </View>
      </ModalSheet>

      {/* Leaf Adaptation Modal */}
      <ModalSheet
        visible={leafModalVisible}
        title={t("survey.leafAdaptationTitle")}
        onDismiss={closeLeafModal}
        close={{ onPress: closeLeafModal }}
      >
        <AppText variant="small" color="textSecondary">
          {t("survey.leafAdaptationSubtitle")}
        </AppText>
        <View style={styles.choices}>
          {config.leaf_adaptations.map((leaf: any) => (
            <Chip
              key={leaf.id}
              label={`${leaf.label} - ${translateField(leaf.name)} | ${translateField(leaf.desc)}`}
              selected={currentLeaf === leaf.id}
              onPress={() => selectedCell && handleLeafSelect(selectedCell.height, leaf.id)}
            />
          ))}
        </View>
      </ModalSheet>
    </View>
  );
}

// Memoized: same treatment GeoecologicalConstraintsModuleRenderer/ImpactsModuleRenderer
// already get. Every prop this component receives is already either a
// primitive, a JSON string with a fixed key order (so byte-identical when
// the underlying data is unchanged, which compares equal by value), or a
// stable useRef-based callback (see VegetationModuleRenderer.tsx), so the
// default shallow comparator is correct here - no custom comparator needed.
// Note this alone does not fix in-grid tap latency: a component always
// re-renders on its own state change regardless of React.memo. See
// MatrixCell/LeafCell below for the part that actually limits per-tap
// reconciliation to the one cell that changed.
export default React.memo(KuchlerMatrix);

const styles = StyleSheet.create({
  container: { gap: spacing.two },
  formulaCard: { paddingVertical: spacing.two },
  formulaRow: { flexDirection: "row", alignItems: "baseline", gap: spacing.two },
  formula: { flex: 1, fontWeight: "700" },
  tableWrapper: { flexDirection: "row", marginHorizontal: -spacing.three },
  stickyColumn: {
    zIndex: 10,
    elevation: 4,
    shadowOffset: { width: 2, height: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
  },
  tableScroll: {},
  tableRow: { flexDirection: "row", borderBottomWidth: 1 },
  headerCell: {
    width: CELL_WIDTH,
    paddingHorizontal: spacing.half,
    borderRightWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  headerRowCell: { height: HEADER_HEIGHT },
  headerTop: { flexDirection: "row", alignItems: "center", gap: spacing.one },
  heightCell: {
    width: STICKY_WIDTH,
    height: ROW_HEIGHT,
    borderRightWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  dataCell: {
    width: CELL_WIDTH,
    height: ROW_HEIGHT,
    borderRightWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  // The border sets a filled cell apart from an empty one in both themes.
  filledCell: {
    alignSelf: "stretch",
    flex: 1,
    borderWidth: borderWidth.selected,
    justifyContent: "center",
    alignItems: "center",
  },
  // The line heights of the value and of the text under it fit a filled cell.
  cellValue: { fontWeight: "700", lineHeight: 18 },
  code: { fontWeight: "700", lineHeight: 14 },
  // 10 is an exception to the smallest size, for this matrix only.
  tiny: { fontSize: 10, lineHeight: 12 },
  heightTitle: { fontWeight: "700", textAlign: "center" },
  centered: { textAlign: "center" },
  usage: { gap: spacing.one },
  usageRow: { flexDirection: "row", justifyContent: "space-between" },
  choices: { gap: spacing.two },
});
