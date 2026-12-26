/**
 * Advanced Species Input Component with Autocomplete
 * Manages species records with scientific names, common names, and abundance
 * Provides autocomplete suggestions from project's existing species database
 */

import React, { useState, useEffect, useRef } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  FlatList,
  Keyboard,
  Pressable,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { IconAction } from "@/components/ui/IconAction";
import { ListRow } from "@/components/ui/ListRow";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { TextField } from "@/components/ui/TextField";
import { fixedColors, radius, size, spacing } from "@/constants/tokens";
import { Species, ProjectSpeciesCatalog } from "@/types/database";
import { searchSpeciesAutocomplete } from "@/db/queries/species";
import {
  getProjectSpeciesCatalogByProject,
  createProjectSpecies,
  getProjectSpeciesById,
} from "@/db/queries/project-species";
import { useI18n } from "@/contexts/i18n-context";
import { useAlertDialog, withDialogScope } from "@/hooks/use-dialog";
import { useTokens } from "@/hooks/use-tokens";

interface Props {
  projectId: number;
  surveyPointId: number;
  value?: Species[]; // Current species list
  onChange: (species: Species[]) => void;
  editable?: boolean;
}

// Read-only cards show only the most abundant species up front; the rest are behind "view all".
const SPECIES_CARD_LIMIT = 5;

function SpeciesInput({
  projectId,
  surveyPointId,
  value = [],
  onChange,
  editable = true,
}: Props) {
  const tokens = useTokens();
  const { t } = useI18n();
  const { alert, confirm } = useAlertDialog();
  const [speciesList, setSpeciesList] = useState<Species[]>(value);
  const [scientificNameInput, setScientificNameInput] = useState("");
  const [commonNameInput, setCommonNameInput] = useState("");
  const [familyInput, setFamilyInput] = useState("");
  const [genusInput, setGenusInput] = useState("");
  const [abundanceInput, setAbundanceInput] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestions, setSuggestions] = useState<Species[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const abundanceInputRef = useRef<{ focus: () => void }>(null);
  // Measured field heights, used to anchor the floating suggestions dropdown
  // right below whichever field is active. Percentage-based `top` isn't
  // reliable here: the wrapper's height is itself derived from this same
  // child, so an absolutely positioned sibling can't resolve "100%" against it.
  const [scientificFieldHeight, setScientificFieldHeight] = useState(56);
  const [commonFieldHeight, setCommonFieldHeight] = useState(56);

  // New states for modals
  const [showRegisteredModal, setShowRegisteredModal] = useState(false);
  const [showCatalogModal, setShowCatalogModal] = useState(false);
  const [catalogSpecies, setCatalogSpecies] = useState<ProjectSpeciesCatalog[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [selectedCatalogSpecies, setSelectedCatalogSpecies] = useState<ProjectSpeciesCatalog | null>(null);
  const [catalogAbundanceInput, setCatalogAbundanceInput] = useState("");
  const [catalogSearchText, setCatalogSearchText] = useState("");
  const [isUpdatingSpecies, setIsUpdatingSpecies] = useState(false);
  // "Species added" confirmation, shown inside the catalog modal, where the
  // result of the tap can be seen without closing it.
  const [catalogMessage, setCatalogMessage] = useState<string | null>(null);
  const [expandedFamilies, setExpandedFamilies] = useState<Set<string>>(new Set());
  const [showAllSpeciesModal, setShowAllSpeciesModal] = useState(false);



  // Load initial species
  useEffect(() => {
    setSpeciesList(value);
  }, [value]);

  // Load catalog when modal opens
  useEffect(() => {
    if (showCatalogModal && catalogSpecies.length === 0) {
      loadCatalog();
    }
  }, [showCatalogModal]);

  // The confirmation of the catalog modal goes away by itself.
  useEffect(() => {
    if (!catalogMessage) return;
    const timer = setTimeout(() => setCatalogMessage(null), 3000);
    return () => clearTimeout(timer);
  }, [catalogMessage]);

  const toggleFamilyExpanded = (family: string) => {
    const newExpanded = new Set(expandedFamilies);
    if (newExpanded.has(family)) {
      newExpanded.delete(family);
    } else {
      newExpanded.add(family);
    }
    setExpandedFamilies(newExpanded);
  };

  const groupCatalogByFamily = () => {
    const grouped: { [key: string]: ProjectSpeciesCatalog[] } = {};

    catalogSpecies.forEach(species => {
      const family = species.family || t("species.noFamily");

      if (!grouped[family]) {
        grouped[family] = [];
      }
      grouped[family].push(species);
    });

    return Object.keys(grouped)
      .sort()
      .map(family => ({
        family,
        species: grouped[family].sort((a, b) =>
          (a.scientific_name || "").localeCompare(b.scientific_name || "")
        ),
      }));
  };

  const loadCatalog = async () => {
    try {
      setCatalogLoading(true);
      const catalog = await getProjectSpeciesCatalogByProject(projectId);
      setCatalogSpecies(catalog);
    } catch (error) {
      console.error("Error loading catalog:", error);
      setCatalogSpecies([]);
    } finally {
      setCatalogLoading(false);
    }
  };



  const performSearch = async (searchText: string) => {
    try {
      setLoading(true);
      const results = await searchSpeciesAutocomplete(projectId, searchText, 10);
      setSuggestions(results);
      setShowSuggestions(true);
    } catch (error) {
      console.error("Error searching species:", error);
      setSuggestions([]);
    } finally {
      setLoading(false);
    }
  };

  // Search is triggered directly from onChangeText (real typing only), never
  // from an effect watching the input state — otherwise programmatically
  // filling the fields after picking a suggestion would re-trigger a search
  // against the value we just selected and pop the dropdown back open.
  const triggerSearch = (searchTerm: string) => {
    if (searchTerm.trim().length > 1) {
      performSearch(searchTerm);
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }
  };

  const handleScientificNameChange = (text: string) => {
    setScientificNameInput(text);
    triggerSearch(text || commonNameInput);
  };

  const handleCommonNameChange = (text: string) => {
    setCommonNameInput(text);
    triggerSearch(scientificNameInput || text);
  };

  const handleSelectSuggestion = (species: Species) => {
    setScientificNameInput(species.scientific_name || "");
    setCommonNameInput(joinCommonNames(species.common_names));
    setFamilyInput(species.family || "");
    setGenusInput(species.genus || "");
    setShowSuggestions(false);
    setSuggestions([]);

    // Advance straight to abundance instead of leaving focus on the name
    // field, speeding up entry and avoiding an extra tap.
    abundanceInputRef.current?.focus();
  };

  // Which field the floating suggestions dropdown should anchor to, mirroring
  // the same precedence used to pick the search term below.
  const activeSuggestionField: "scientific" | "common" = scientificNameInput.trim()
    ? "scientific"
    : "common";

  // Abundance is optional: display a "not recorded" indicator instead of a number when absent.
  const formatAbundance = (value?: number | null): string =>
    value != null ? value.toString() : t("species.notRecorded");

  // Common names are entered/displayed as a single semicolon-separated text field.
  const splitCommonNames = (text: string): string[] =>
    text.split(";").map((name) => name.trim()).filter(Boolean);
  const joinCommonNames = (names?: string[]): string => (names ?? []).join("; ");

  // Check if a species is already in the list by scientific name. excludeId
  // lets an edit-in-progress ignore its own entry when checking for collisions.
  const findExistingSpecies = (scientificName: string, excludeId?: number): Species | undefined => {
    return speciesList.find(
      (s) => s.id !== excludeId && s.scientific_name?.toLowerCase() === scientificName.toLowerCase()
    );
  };

  // Filter catalog species based on search text
  const filteredCatalogSpecies = catalogSpecies.filter((species) => {
    const searchLower = catalogSearchText.toLowerCase();
    const matchesScientific = species.scientific_name.toLowerCase().includes(searchLower);
    const matchesFamily = species.family?.toLowerCase().includes(searchLower);
    const matchesGenus = species.genus?.toLowerCase().includes(searchLower);
    const matchesCommon = species.common_names?.some((cn) =>
      cn.common_name.toLowerCase().includes(searchLower)
    );
    return matchesScientific || matchesFamily || matchesGenus || matchesCommon;
  });

  const handleAddSpecies = async () => {
    const commonNames = splitCommonNames(commonNameInput);

    // Validate that at least one name is provided
    if (!scientificNameInput.trim() && commonNames.length === 0) {
      alert(t("common.error"), t("species.enterSpeciesName"));
      return;
    }

    // Abundance is optional: an empty field means "not recorded" (null),
    // anything typed is treated as a count of at least 1 individual.
    const trimmedAbundance = abundanceInput.trim();
    const abundance = trimmedAbundance ? Math.max(parseInt(trimmedAbundance) || 1, 1) : null;
    const scientificName = scientificNameInput.trim();
    const family = familyInput.trim();
    const genus = genusInput.trim();
    const isNewEntry = !editingId;

    if (scientificName && findExistingSpecies(scientificName, editingId ?? undefined)) {
      alert(t("common.error"), t("species.duplicateSpecies"));
      return;
    }

    // Create new species object (without ID for now, will be assigned by database)
    const newSpecies: Species = {
      id: editingId ?? Date.now(), // Temporary ID
      project_id: projectId,
      point_id: surveyPointId,
      scientific_name: scientificName || undefined,
      common_names: commonNames,
      family: family || undefined,
      genus: genus || undefined,
      abundance,
      created_at: new Date().toISOString(),
      last_updated: new Date().toISOString(),
    };

    let updatedList: Species[];

    if (editingId) {
      // Update existing species
      updatedList = speciesList.map((s) => (s.id === editingId ? newSpecies : s));
      setEditingId(null);
    } else {
      // Add new species
      updatedList = [...speciesList, newSpecies];
    }

    setSpeciesList(updatedList);
    onChange(updatedList);

    // Reset input fields
    setScientificNameInput("");
    setCommonNameInput("");
    setFamilyInput("");
    setGenusInput("");
    setAbundanceInput("");
    setShowSuggestions(false);
    setSuggestions([]);

    // A manually typed new species also joins the project catalog, the same
    // way species imported from GBIF/SpeciesLink do, so it becomes reusable
    // for future points (and for users who never do online lookups at all).
    if (isNewEntry && scientificName) {
      // createProjectSpecies refuses a name the project catalog already has
      // ("duplicate"): then there is simply nothing to add - the point's own
      // species entry above is saved either way.
      const catalogResult = await createProjectSpecies({
        project_id: projectId,
        scientific_name: scientificName,
        family: family || undefined,
        genus: genus || undefined,
        source: "manual",
        common_names: commonNames.map((name) => ({
          common_name: name,
          language: "pt",
          source: "manual" as const,
        })),
      });

      if (catalogResult.status === "inserted") {
        if (catalogSpecies.length > 0) {
          const created = await getProjectSpeciesById(catalogResult.id);
          if (created) {
            setCatalogSpecies((prev) => [...prev, created]);
          }
        }
      }
    }
  };

  const handleAddFromCatalog = () => {
    if (!selectedCatalogSpecies) {
      alert(t("common.error"), t("species.selectSpecies"));
      return;
    }

    const trimmedCatalogAbundance = catalogAbundanceInput.trim();
    const abundance = trimmedCatalogAbundance
      ? Math.max(parseInt(trimmedCatalogAbundance) || 1, 1)
      : null;
    const abundanceSuffix =
      abundance != null
        ? ` ${t("species.speciesWithAbundance")} ${abundance}`
        : ` (${t("species.notRecorded")})`;
    const existingSpecies = findExistingSpecies(selectedCatalogSpecies.scientific_name);

    let updatedList: Species[];
    let actionMessage: string;

    if (existingSpecies) {
      // Species is already in the list (regardless of how the UI got here) -
      // always update it in place instead of creating a duplicate entry.
      updatedList = speciesList.map((s) =>
        s.id === existingSpecies.id
          ? { ...s, abundance, last_updated: new Date().toISOString() }
          : s
      );
      actionMessage = `${selectedCatalogSpecies.scientific_name}${abundanceSuffix}`;
      setIsUpdatingSpecies(false);
    } else {
      // Add new species
      const newSpecies: Species = {
        id: Date.now(),
        project_id: projectId,
        point_id: surveyPointId,
        scientific_name: selectedCatalogSpecies.scientific_name,
        common_names: selectedCatalogSpecies.common_names?.map((cn) => cn.common_name) ?? [],
        abundance,
        created_at: new Date().toISOString(),
        last_updated: new Date().toISOString(),
      };
      updatedList = [...speciesList, newSpecies];
      actionMessage = `${selectedCatalogSpecies.scientific_name}${abundanceSuffix}`;
    }

    setSpeciesList(updatedList);
    onChange(updatedList);

    // Show confirmation message inside the catalog modal
    setCatalogMessage(actionMessage);

    // Reset selection but keep modal open
    setSelectedCatalogSpecies(null);
    setCatalogAbundanceInput("");
  };

  const handleEditSpecies = (species: Species) => {
    setScientificNameInput(species.scientific_name || "");
    setCommonNameInput(joinCommonNames(species.common_names));
    setFamilyInput(species.family || "");
    setGenusInput(species.genus || "");
    setAbundanceInput(species.abundance != null ? species.abundance.toString() : "");
    setEditingId(species.id);
    setShowRegisteredModal(false);
  };

  const handleRemoveSpecies = (id: number) => {
    const updatedList = speciesList.filter((s) => s.id !== id);
    setSpeciesList(updatedList);
    onChange(updatedList);
  };

  const handleClearInputs = () => {
    setScientificNameInput("");
    setCommonNameInput("");
    setFamilyInput("");
    setGenusInput("");
    setAbundanceInput("");
    setEditingId(null);
    setShowSuggestions(false);
    setSuggestions([]);
  };

  const confirmRemoveSpecies = (species: Species) => {
    const name = species.scientific_name || joinCommonNames(species.common_names);
    confirm(
      t("species.removeTitle"),
      t("species.removeConfirm", { name }),
      () => handleRemoveSpecies(species.id),
      undefined,
      t("common.remove"),
      undefined,
      true,
    );
  };

  const selectCatalogSpecies = (item: ProjectSpeciesCatalog) => {
    const existingSpecies = findExistingSpecies(item.scientific_name);
    setSelectedCatalogSpecies(item);
    if (existingSpecies) {
      setCatalogAbundanceInput(
        existingSpecies.abundance != null ? existingSpecies.abundance.toString() : "",
      );
      setIsUpdatingSpecies(true);
    } else {
      setCatalogAbundanceInput("");
      setIsUpdatingSpecies(false);
    }
  };

  const closeCatalog = () => {
    setShowCatalogModal(false);
    setSelectedCatalogSpecies(null);
    setCatalogAbundanceInput("");
    setCatalogMessage(null);
  };

  const renderCloseFooter = (onClose: () => void) => (
    <ModalFooter variant="form" cancel={{ label: t("common.close"), onPress: onClose }} />
  );

  // The list floating right below the name field being typed in.
  const renderSuggestions = (field: "scientific" | "common", fieldHeight: number) => {
    if (activeSuggestionField !== field) return null;
    const open = showSuggestions && suggestions.length > 0;
    if (!open && !(loading && suggestions.length === 0)) return null;

    return (
      <View
        style={[
          styles.dropdown,
          {
            top: fieldHeight + spacing.one,
            backgroundColor: tokens.surface,
            borderColor: tokens.borderStrong,
          },
        ]}
      >
        {open ? (
          <ScrollView
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            style={styles.dropdownScroll}
          >
            {suggestions.map((item, index) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                onPress={() => handleSelectSuggestion(item)}
                style={({ pressed }) => [
                  styles.suggestion,
                  index > 0 && [styles.suggestionDivider, { borderTopColor: tokens.border }],
                  pressed && { backgroundColor: tokens.surfaceRaised },
                ]}
              >
                {item.scientific_name && (
                  <AppText variant="small" color="primarySoft" style={styles.scientific}>
                    {item.scientific_name}
                  </AppText>
                )}
                {item.common_names && item.common_names.length > 0 && (
                  <AppText variant="small">{joinCommonNames(item.common_names)}</AppText>
                )}
              </Pressable>
            ))}
          </ScrollView>
        ) : (
          <ActivityIndicator size="small" color={tokens.primary} style={styles.dropdownLoading} />
        )}
      </View>
    );
  };

  // Shared visual identity for a species record: scientific name (italic, the highlight of
  // the card) on top, leading with the abundance badge on the same line; popular name(s),
  // when present, in a plain line below. A scientific name too long to fit used to wrap into
  // an ugly second line; instead it now stays on a single line inside a horizontal
  // ScrollView, which only becomes scrollable when the name actually overflows.
  const renderSpeciesCardBody = (species: Species) => (
    <>
      <View style={styles.nameRow}>
        {species.abundance != null && (
          <View style={[styles.badge, { backgroundColor: tokens.primaryContainer }]}>
            <AppText variant="caption" color="onPrimaryContainer">
              {species.abundance}
            </AppText>
          </View>
        )}
        {species.scientific_name && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.shrink}>
            <AppText variant="small" color="primarySoft" numberOfLines={1} style={styles.scientific}>
              {species.scientific_name}
            </AppText>
          </ScrollView>
        )}
      </View>
      {species.common_names && species.common_names.length > 0 && (
        <AppText variant="small" color="textSecondary">
          {joinCommonNames(species.common_names)}
        </AppText>
      )}
    </>
  );

  const renderRegisteredSpeciesItem = ({ item }: { item: Species }) => (
    <Card>
      <View style={styles.cardRow}>
        <View style={styles.flex}>
          {renderSpeciesCardBody(item)}
          {(item.family || item.genus) && (
            <AppText variant="caption" color="textSecondary">
              {item.family && `${t("species.family")}: ${item.family}`}
              {item.family && item.genus && " • "}
              {item.genus && `${t("species.genus")}: ${item.genus}`}
            </AppText>
          )}
        </View>
        <IconAction
          icon="pencil"
          accessibilityLabel={t("common.edit")}
          onPress={() => handleEditSpecies(item)}
        />
        <IconAction
          icon="delete"
          color="danger"
          accessibilityLabel={t("common.remove")}
          onPress={() => confirmRemoveSpecies(item)}
        />
      </View>
    </Card>
  );

  const renderCatalogSpeciesItem = (item: ProjectSpeciesCatalog) => {
    const existingSpecies = findExistingSpecies(item.scientific_name);
    const isSelected = selectedCatalogSpecies?.id === item.id;

    return (
      <Card
        key={item.id}
        selected={isSelected}
        onPress={() => selectCatalogSpecies(item)}
        style={existingSpecies && !isSelected ? { borderColor: tokens.success } : undefined}
      >
        <View style={styles.cardRow}>
          <View style={styles.catalogContent}>
            <AppText variant="small" color="primarySoft" style={styles.scientific}>
              {item.scientific_name}
            </AppText>
            {existingSpecies && (
              <View style={styles.nameRow}>
                <MaterialCommunityIcons name="check-circle" size={16} color={tokens.success} />
                <AppText variant="caption" color="success" style={styles.shrink}>
                  {t("species.alreadyAdded")} · {t("species.abundance")}:{" "}
                  {formatAbundance(existingSpecies.abundance)}
                </AppText>
              </View>
            )}
            {item.common_names && item.common_names.length > 0 && (
              <View style={styles.chips}>
                {item.common_names.slice(0, 2).map((cn, idx) => (
                  <Chip key={idx} label={cn.common_name} />
                ))}
              </View>
            )}
          </View>
          <IconAction
            icon="plus"
            iconSize={24}
            accessibilityLabel={t("common.add")}
            onPress={() => selectCatalogSpecies(item)}
          />
        </View>
      </Card>
    );
  };

  const renderCatalogFamilies = () => {
    const matchesSearch = (s: ProjectSpeciesCatalog) =>
      s.scientific_name.toLowerCase().includes(catalogSearchText.toLowerCase()) ||
      !!s.common_names?.some(cn => cn.common_name.toLowerCase().includes(catalogSearchText.toLowerCase()));

    const filteredFamilyGroups = groupCatalogByFamily()
      .map(familyGroup => ({
        family: familyGroup.family,
        species: familyGroup.species.filter(matchesSearch),
      }))
      .filter(familyGroup => familyGroup.species.length > 0);

    if (filteredFamilyGroups.length === 0) {
      return (
        <AppText color="textSecondary" style={styles.empty}>
          {t("species.noSpeciesFound")}
        </AppText>
      );
    }

    return filteredFamilyGroups.map((familyGroup) => {
      const expanded = expandedFamilies.has(familyGroup.family);
      const count = familyGroup.species.length;
      return (
        <View key={familyGroup.family} style={styles.list}>
          <ListRow
            icon={expanded ? "chevron-down" : "chevron-right"}
            title={familyGroup.family}
            description={
              count === 1 ? t("species.speciesCountOne") : t("species.speciesCountMeta", { count })
            }
            onPress={() => toggleFamilyExpanded(familyGroup.family)}
          />
          {expanded && (
            <View style={[styles.familySpecies, { borderLeftColor: tokens.border }]}>
              {familyGroup.species.map(renderCatalogSpeciesItem)}
            </View>
          )}
        </View>
      );
    });
  };

  if (!editable) {
    // Highest abundance first (species without a recorded abundance sort last); ties keep
    // their original order.
    const sortedSpecies = speciesList
      .map((species, index) => ({ species, index }))
      .sort((a, b) => (b.species.abundance ?? -1) - (a.species.abundance ?? -1) || a.index - b.index)
      .map(({ species }) => species);
    const topSpecies = sortedSpecies.slice(0, SPECIES_CARD_LIMIT);
    const hasMoreSpecies = speciesList.length > SPECIES_CARD_LIMIT;

    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.list}>
        {speciesList.length > 0 ? (
          <>
            {topSpecies.map((species) => (
              <Card key={species.id}>{renderSpeciesCardBody(species)}</Card>
            ))}
            {hasMoreSpecies && (
              <Button
                variant="link"
                label={t("common.viewAllCount", { count: speciesList.length })}
                onPress={() => setShowAllSpeciesModal(true)}
              />
            )}
          </>
        ) : (
          <AppText variant="small" color="textSecondary" style={styles.empty}>
            {t("species.noRegisteredSpecies")}
          </AppText>
        )}

        <ModalSheet
          visible={showAllSpeciesModal}
          title={`${t("species.registeredSpecies")} (${speciesList.length})`}
          onDismiss={() => setShowAllSpeciesModal(false)}
          scrollable={false}
          footer={renderCloseFooter(() => setShowAllSpeciesModal(false))}
        >
          <FlatList
            data={sortedSpecies}
            renderItem={({ item }) => <Card>{renderSpeciesCardBody(item)}</Card>}
            keyExtractor={(item) => item.id.toString()}
            style={styles.scroll}
            contentContainerStyle={styles.list}
          />
        </ModalSheet>
      </ScrollView>
    );
  }

  return (
    <View style={[styles.container, styles.form]}>
      {/* Header Buttons */}
      <View style={styles.buttonRow}>
        <Button
          variant="secondary"
          label={t("species.speciesButton", { count: speciesList.length })}
          disabled={speciesList.length === 0}
          onPress={() => setShowRegisteredModal(true)}
          style={styles.flex}
        />
        <Button
          variant="secondary"
          label={t("species.catalogButton")}
          onPress={() => setShowCatalogModal(true)}
          style={styles.flex}
        />
      </View>

      {/* Input Fields */}
      <View style={styles.form}>
        {/* Scientific Name with Floating Suggestions */}
        <View
          style={styles.scientificNameWrapper}
          onLayout={(e) => setScientificFieldHeight(e.nativeEvent.layout.height)}
        >
          <TextField
            label={t("species.scientificName")}
            value={scientificNameInput}
            onChangeText={handleScientificNameChange}
            placeholder={t("species.placeholderScientificName")}
          />
          {renderSuggestions("scientific", scientificFieldHeight)}
        </View>

        {/* Common Name with Floating Suggestions */}
        <View
          style={styles.commonNameWrapper}
          onLayout={(e) => setCommonFieldHeight(e.nativeEvent.layout.height)}
        >
          <TextField
            label={t("species.commonNames")}
            value={commonNameInput}
            onChangeText={handleCommonNameChange}
            placeholder={t("species.placeholderCommonName")}
          />
          {renderSuggestions("common", commonFieldHeight)}
        </View>

        <View style={styles.familyGenusRow}>
          <View style={styles.flex}>
            <TextField label={t("species.family")} value={familyInput} onChangeText={setFamilyInput} />
          </View>
          <View style={styles.flex}>
            <TextField label={t("species.genus")} value={genusInput} onChangeText={setGenusInput} />
          </View>
        </View>

        <TextField
          focusRef={abundanceInputRef}
          label={t("species.abundance")}
          value={abundanceInput}
          onChangeText={setAbundanceInput}
          placeholder={t("common.optional")}
          unit={t("surveyView.individuals")}
          keyboardType="number-pad"
          controlled
        />

        {/* Action Buttons */}
        <View style={styles.buttonRow}>
          <Button
            icon={editingId ? "pencil" : "plus"}
            label={editingId ? t("common.save") : t("common.add")}
            onPress={handleAddSpecies}
            style={styles.flex}
          />
          <Button
            variant="secondary"
            icon="close"
            label={editingId ? t("common.cancel") : t("common.clear")}
            onPress={handleClearInputs}
            style={styles.flex}
          />
        </View>
      </View>

      {/* Modal - Registered Species */}
      <ModalSheet
        visible={showRegisteredModal}
        title={`${t("species.registeredSpecies")} (${speciesList.length})`}
        onDismiss={() => setShowRegisteredModal(false)}
        scrollable={false}
        footer={renderCloseFooter(() => setShowRegisteredModal(false))}
      >
        <FlatList
          data={speciesList}
          renderItem={renderRegisteredSpeciesItem}
          keyExtractor={(item) => item.id.toString()}
          style={styles.scroll}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <AppText color="textSecondary" style={styles.empty}>
              {t("species.noSpeciesAdded")}
            </AppText>
          }
        />
      </ModalSheet>

      {/* Modal - Catalog */}
      <ModalSheet
        visible={showCatalogModal}
        title={t("species.speciesCatalog")}
        onDismiss={closeCatalog}
        scrollable={false}
        footer={
          <View style={styles.list}>
            {catalogMessage ? (
              <AppText variant="small" color="success" accessibilityLiveRegion="polite">
                {catalogMessage}
              </AppText>
            ) : null}
            {selectedCatalogSpecies ? (
              <>
                <TextField
                  label={t("species.abundance")}
                  value={catalogAbundanceInput}
                  onChangeText={setCatalogAbundanceInput}
                  placeholder={t("common.optional")}
                  unit={t("surveyView.individuals")}
                  keyboardType="number-pad"
                  controlled
                />
                <ModalFooter
                  variant="confirm"
                  cancel={{
                    label: t("common.cancel"),
                    onPress: () => {
                      setSelectedCatalogSpecies(null);
                      setCatalogAbundanceInput("");
                      setIsUpdatingSpecies(false);
                    },
                  }}
                  confirm={{
                    label: isUpdatingSpecies ? t("species.modifyRecord") : t("species.addToCollection"),
                    onPress: handleAddFromCatalog,
                  }}
                />
              </>
            ) : (
              renderCloseFooter(closeCatalog)
            )}
          </View>
        }
      >
        {catalogLoading ? (
          <ActivityIndicator size="large" color={tokens.primary} />
        ) : catalogSpecies.length > 0 ? (
          <>
            <TextField
              accessibilityLabel={t("species.searchSpecies")}
              placeholder={t("species.searchSpecies")}
              value={catalogSearchText}
              onChangeText={setCatalogSearchText}
              action={
                catalogSearchText
                  ? {
                      icon: "close",
                      accessibilityLabel: t("common.clear"),
                      onPress: () => setCatalogSearchText(""),
                    }
                  : {
                      icon: "magnify",
                      accessibilityLabel: t("species.searchSpecies"),
                      onPress: Keyboard.dismiss,
                    }
              }
            />
            <AppText variant="caption" color="textSecondary">
              {t("species.filteredCount", {
                shown: filteredCatalogSpecies.length,
                total: catalogSpecies.length,
              })}
            </AppText>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              style={styles.scroll}
              contentContainerStyle={styles.list}
            >
              {renderCatalogFamilies()}
            </ScrollView>
          </>
        ) : (
          <AppText color="textSecondary" style={styles.empty}>
            {t("species.noCatalogSpecies")}
          </AppText>
        )}
      </ModalSheet>
    </View>
  );
}

export default withDialogScope(SpeciesInput);

const styles = StyleSheet.create({
  container: {
    marginVertical: spacing.two,
  },
  form: {
    gap: spacing.three,
  },
  list: {
    gap: spacing.two,
  },
  // Takes only the height of its content, and scrolls when the sheet is full.
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  flex: {
    flex: 1,
  },
  shrink: {
    flexShrink: 1,
  },
  buttonRow: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: spacing.two,
  },
  // The fields stay aligned by the box if one label takes two lines.
  familyGenusRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing.two,
  },
  scientificNameWrapper: {
    zIndex: 1000,
  },
  commonNameWrapper: {
    zIndex: 900,
  },
  dropdown: {
    position: "absolute",
    left: 0,
    right: 0,
    borderWidth: 1,
    borderRadius: radius.small,
    overflow: "hidden",
    elevation: 4,
    shadowColor: fixedColors.shadow,
  },
  dropdownScroll: {
    maxHeight: size.control * 5,
  },
  dropdownLoading: {
    height: size.control,
  },
  suggestion: {
    minHeight: size.control,
    justifyContent: "center",
    paddingHorizontal: spacing.three,
    paddingVertical: spacing.one,
  },
  suggestionDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  scientific: {
    fontStyle: "italic",
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.two,
  },
  badge: {
    minWidth: spacing.four,
    borderRadius: radius.full,
    paddingHorizontal: spacing.two,
    alignItems: "center",
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  catalogContent: {
    flex: 1,
    gap: spacing.one,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.one,
  },
  familySpecies: {
    gap: spacing.two,
    paddingLeft: spacing.two,
    borderLeftWidth: 2,
  },
  empty: {
    textAlign: "center",
    marginVertical: spacing.three,
  },
});
