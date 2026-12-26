/**
 * Species Management Modal/Screen
 * Manages project species catalog with GBIF integration
 * Allows searching, adding, editing, and removing species
 */

import React, { useState, useCallback, useRef } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { Modal, Portal } from "react-native-paper";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Column, columnStyle } from "@/components/ui/Column";
import { ResponsiveList } from "@/components/ui/ResponsiveList";
import { ChipGroup } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconAction } from "@/components/ui/IconAction";
import { ListRow } from "@/components/ui/ListRow";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { TextField } from "@/components/ui/TextField";
import { maxWidth, radius, spacing } from "@/constants/tokens";
import { useTokens } from "@/hooks/use-tokens";
import { useColumns } from "@/hooks/use-window-class";
import { gridWidthStyle, type Columns } from "@/core/ui/grid";
import SpeciesSearchProgressDialog, { SearchDialogPhase } from "./SpeciesSearchProgressDialog";
import FamilyGenusCollapsibleTree from "./FamilyGenusCollapsibleTree";
import SpeciesResultCard from "./SpeciesResultCard";
import { groupByFamilyAndGenus } from "@/core/species-catalog/group-by-taxonomy";
import { useI18n } from "@/contexts/i18n-context";
import { useAlertDialog, withDialogScope } from "@/hooks/use-dialog";
import {
  searchPlantsNearby,
  getGBIFOccurrenceCount,
} from "@/core/species-catalog/gbif";
import {
  searchPlantsNearbySpeciesLink,
  getSpeciesLinkOccurrenceCount,
} from "@/core/species-catalog/specieslink";
import { SpeciesSearchProgress, SearchCancelledError } from "@/core/species-catalog/search-progress";
import {
  getProjectSpeciesCatalogByProject,
  createProjectSpecies,
  deleteProjectSpecies,
  updateProjectSpecies,
  updateProjectSpeciesWithCommonNames,
  importSpeciesFromGBIF,
  deleteAllProjectSpeciesByProject,
  importSpeciesFromSpeciesLink,
} from "@/db/queries/project-species";
import { ProjectSpeciesCatalog } from "@/types/database";
import type { SpeciesLinkSearchResult } from "@/core/species-catalog/specieslink";
import { LocationPickerModal } from "@/components/survey/InsertLocationModal";
import { APIKeyManager } from "@/core/species-catalog/api-key-manager";
import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system/next";
import * as Sharing from "expo-sharing";
import {
  exportCatalogToJson,
  parseCatalogJson,
  CatalogParseError,
} from "@/core/species-catalog/species-catalog-sharing";
import { importSpeciesFromCatalog } from "@/db/queries/project-species";

interface SpeciesManagementModalProps {
  visible: boolean;
  projectId: number;
  latitude?: number;
  longitude?: number;
  onDismiss: () => void;
  onSpeciesImported?: (count: number) => void;
  mode?: "modal" | "screen";
}

const RADIUS_OPTIONS = [1, 5, 10, 20, 50] as const;
const RADIUS_CHOICES = RADIUS_OPTIONS.map((km) => ({ value: String(km), label: `${km} km` }));

interface ManualSpeciesInput {
  scientificName: string;
  family?: string;
  genus?: string;
  commonNames: Array<{
    name: string;
    language: string;
  }>;
}

function SpeciesManagementModal({
  visible,
  projectId,
  latitude,
  longitude,
  onDismiss,
  onSpeciesImported,
  mode = "modal",
}: SpeciesManagementModalProps) {
  const tokens = useTokens();
  const windowColumns = useColumns();
  // Two columns only as a screen: the modal is narrow.
  const columns: Columns = mode === "screen" ? windowColumns : 1;
  const { t, currentLanguage } = useI18n();
  const { alert } = useAlertDialog();

  // States
  const [activeTab, setActiveTab] = useState<"search" | "manage">("search");
  const [searchSource, setSearchSource] = useState<"gbif" | "specieslink">("gbif");
  
  // Search by location
  const [radiusKm, setRadiusKm] = useState(5);
  const [selectedLocation, setSelectedLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(latitude && longitude ? { latitude, longitude } : null);
  const [locationPickerVisible, setLocationPickerVisible] = useState(false);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // SpeciesLink search
  const [speciesLinkResults, setSpeciesLinkResults] = useState<SpeciesLinkSearchResult[]>([]);
  const [isSpeciesLinkSearching, setIsSpeciesLinkSearching] = useState(false);
  const [speciesLinkSearchText, setSpeciesLinkSearchText] = useState("");
  const [isSpeciesLinkConfigured, setIsSpeciesLinkConfigured] = useState(false);
  const [speciesLinkApiKey, setSpeciesLinkApiKey] = useState<string | null>(null);

  // Manual entry
  const [manualSpecies, setManualSpecies] = useState<ManualSpeciesInput>({
    scientificName: "",
    family: "",
    genus: "",
    commonNames: [{ name: "", language: currentLanguage }],
  });

  // Project species list
  const [projectSpecies, setProjectSpecies] = useState<ProjectSpeciesCatalog[]>([]);
  const [isLoadingSpecies, setIsLoadingSpecies] = useState(true);
  const [expandedFamilies, setExpandedFamilies] = useState<Set<string>>(new Set());
  const [expandedGenera, setExpandedGenera] = useState<Set<string>>(new Set());
  const [catalogSearchText, setCatalogSearchText] = useState("");
  const [gbifSearchText, setGbifSearchText] = useState("");

  // Dialog states
  const [selectedSpecies, setSelectedSpecies] = useState<any>(null);
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const [speciesToDelete, setSpeciestoDelete] = useState<number | null>(null);
  const [resetCatalogConfirmVisible, setResetCatalogConfirmVisible] = useState(false);
  
  // Search progress states
  const [searchProgress, setSearchProgress] = useState<SpeciesSearchProgress | null>(null);
  const [gbifSearchPhase, setGbifSearchPhase] = useState<SearchDialogPhase>("idle");
  const [gbifOccurrenceCount, setGbifOccurrenceCount] = useState<number | null>(null);
  const gbifAbortRef = useRef<AbortController | null>(null);

  // SpeciesLink search progress states
  const [speciesLinkSearchProgress, setSpeciesLinkSearchProgress] = useState<SpeciesSearchProgress | null>(null);
  const [speciesLinkSearchPhase, setSpeciesLinkSearchPhase] = useState<SearchDialogPhase>("idle");
  const [speciesLinkOccurrenceCount, setSpeciesLinkOccurrenceCount] = useState<number | null>(null);
  const speciesLinkAbortRef = useRef<AbortController | null>(null);

  // Results view mode ("records" = flat list sorted by occurrence count, "taxonomy" = grouped by family/genus)
  const [resultSortMode, setResultSortMode] = useState<"records" | "taxonomy">("records");
  const [expandedResultFamilies, setExpandedResultFamilies] = useState<Set<string>>(new Set());
  const [expandedResultGenera, setExpandedResultGenera] = useState<Set<string>>(new Set());

  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editingSpecies, setEditingSpecies] = useState<ProjectSpeciesCatalog | null>(null);
  const [editedSpeciesData, setEditedSpeciesData] = useState<ManualSpeciesInput>({
    scientificName: "",
    family: "",
    genus: "",
    commonNames: [{ name: "", language: currentLanguage }],
  });

  // Catalog share states
  const [isExportingCatalog, setIsExportingCatalog] = useState(false);
  const [isImportingCatalog, setIsImportingCatalog] = useState(false);

  const handleExportCatalog = async () => {
    if (isExportingCatalog || projectSpecies.length === 0) return;
    setIsExportingCatalog(true);
    try {
      const { json, filename } = exportCatalogToJson(projectSpecies);
      const tmpFile = new File(Paths.cache, filename);
      await tmpFile.create();
      await tmpFile.write(json);

      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        alert(t("common.error"), t("species.sharingNotAvailable"));
        return;
      }
      await Sharing.shareAsync(tmpFile.uri, {
        mimeType: "application/json",
        dialogTitle: t("species.shareCatalogTitle"),
      });
    } catch (error) {
      console.error("Error exporting catalog:", error);
      alert(t("common.error"), t("species.exportCatalogFailed"));
    } finally {
      setIsExportingCatalog(false);
    }
  };

  const handleImportCatalog = async () => {
    if (isImportingCatalog) return;
    setIsImportingCatalog(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/json", "text/plain", "*/*"],
        copyToCacheDirectory: true,
      });

      if (!result.assets || result.assets.length === 0) return;

      const fileAsset = result.assets[0];
      const response = await fetch(fileAsset.uri);
      const json = await response.text();

      const { entries, meta } = parseCatalogJson(json);
      const importResult = await importSpeciesFromCatalog(projectId, entries);

      await loadProjectSpecies();
      if (importResult.inserted > 0) {
      }

      const lines = [
        t("species.catalogImportInserted", { count: importResult.inserted }),
      ];
      if (importResult.merged > 0)
        lines.push(t("species.catalogImportMerged", { count: importResult.merged }));
      if (importResult.duplicates > 0)
        lines.push(t("species.importDuplicatesIgnored", { count: importResult.duplicates }));
      if (importResult.failed > 0)
        lines.push(t("species.importFailed", { count: importResult.failed }));
      if (meta.exported_at)
        lines.push(t("species.catalogImportDate", { date: new Date(meta.exported_at).toLocaleDateString() }));

      alert(t("species.catalogImported"), lines.join("\n"));
      onSpeciesImported?.(importResult.inserted);
    } catch (error: unknown) {
      const msg =
        error instanceof CatalogParseError
          ? t(`species.catalogParseError.${error.code}`)
          : error instanceof Error
            ? error.message
            : t("species.exportCatalogFailed");
      alert(t("species.catalogImportError"), msg);
    } finally {
      setIsImportingCatalog(false);
    }
  };

  // Load project species on mount
  React.useEffect(() => {
    if (visible || mode === "screen") {
      loadProjectSpecies();
      checkSpeciesLinkConfiguration();
    }
  }, [visible, projectId, mode]);

  const checkSpeciesLinkConfiguration = async () => {
    const hasKey = await APIKeyManager.hasSpeciesLinkApiKey();
    const key = hasKey ? await APIKeyManager.getSpeciesLinkApiKey() : null;
    setIsSpeciesLinkConfigured(hasKey);
    setSpeciesLinkApiKey(key);
  };

  const loadProjectSpecies = async () => {
    setIsLoadingSpecies(true);
    try {
      const species = await getProjectSpeciesCatalogByProject(projectId);
      setProjectSpecies(species);
      // Families start collapsed by default
      setExpandedFamilies(new Set());
    } catch (error) {
      console.error("Error loading species:", error);
    } finally {
      setIsLoadingSpecies(false);
    }
  };

  const toggleFamilyExpanded = (family: string) => {
    const newExpanded = new Set(expandedFamilies);
    if (newExpanded.has(family)) {
      newExpanded.delete(family);
    } else {
      newExpanded.add(family);
    }
    setExpandedFamilies(newExpanded);
  };

  const toggleGenusExpanded = (genusFamilyKey: string) => {
    const newExpanded = new Set(expandedGenera);
    if (newExpanded.has(genusFamilyKey)) {
      newExpanded.delete(genusFamilyKey);
    } else {
      newExpanded.add(genusFamilyKey);
    }
    setExpandedGenera(newExpanded);
  };

  const handleOpenLocationPicker = () => {
    setLocationPickerVisible(true);
  };

  const handleConfirmLocation = (coords: { latitude: number; longitude: number }) => {
    setSelectedLocation(coords);
    setLocationPickerVisible(false);
  };

  const isSearchCancelled = (error: unknown): boolean =>
    error instanceof SearchCancelledError || (error instanceof Error && error.name === "AbortError");

  // Step 1: count how many occurrences exist in the area before committing to the
  // (potentially slow) full species count. Stops in the "counted" phase and waits
  // for the user to confirm via the progress dialog's "Count species" button.
  const handleSearchByLocation = async () => {
    if (!selectedLocation) {
      alert(t("common.error"), t("species.selectLocation"));
      return;
    }

    const controller = new AbortController();
    gbifAbortRef.current = controller;
    setGbifSearchPhase("counting");
    setGbifOccurrenceCount(null);
    setSearchProgress(null);
    setIsSearching(true);

    try {
      const { totalCount } = await getGBIFOccurrenceCount({
        latitude: selectedLocation.latitude,
        longitude: selectedLocation.longitude,
        radiusKm,
        signal: controller.signal,
      });

      if (totalCount === 0) {
        setIsSearching(false);
        setGbifSearchPhase("idle");
        alert(t("common.warning"), t("species.noSpeciesFound"));
        return;
      }

      setGbifOccurrenceCount(totalCount);
      setGbifSearchPhase("counted");
    } catch (error) {
      setIsSearching(false);
      setGbifSearchPhase("idle");
      if (isSearchCancelled(error)) return;
      console.error("Error counting GBIF occurrences:", error);
      alert(
        t("common.error"),
        `${t("species.searchError")}: ${error instanceof Error ? error.message : t("common.error")}`
      );
    }
  };

  // Step 2: user confirmed the occurrence count, now run the full paginated search + species dedup.
  const handleConfirmGbifSearch = async () => {
    if (!selectedLocation) return;
    setGbifSearchPhase("searching");

    try {
      const results = await searchPlantsNearby({
        latitude: selectedLocation.latitude,
        longitude: selectedLocation.longitude,
        radiusKm,
        language: currentLanguage,
        signal: gbifAbortRef.current?.signal,
        onProgress: (progress) => {
          setSearchProgress(progress);
        },
      });

      setSearchResults(results);

      if (results.length === 0) {
        alert(t("common.warning"), t("species.noSpeciesFound"));
      }
    } catch (error) {
      if (isSearchCancelled(error)) return;
      console.error("Error searching plants:", error);
      alert(
        t("common.error"),
        `${t("species.searchError")}: ${error instanceof Error ? error.message : t("common.error")}`
      );
    } finally {
      setIsSearching(false);
      setSearchProgress(null);
      setGbifOccurrenceCount(null);
      setGbifSearchPhase("idle");
    }
  };

  const handleCancelGbifSearch = () => {
    gbifAbortRef.current?.abort();
    setIsSearching(false);
    setSearchProgress(null);
    setGbifOccurrenceCount(null);
    setGbifSearchPhase("idle");
  };

  const handleSearchSpeciesLink = async () => {
    if (!selectedLocation) {
      alert(t("common.error"), t("species.selectLocation"));
      return;
    }

    if (!isSpeciesLinkConfigured) {
      alert(t("species.speciesLinkNotConfigured"), t("species.configureSpeciesLink"));
      return;
    }

    const controller = new AbortController();
    speciesLinkAbortRef.current = controller;
    setSpeciesLinkSearchPhase("counting");
    setSpeciesLinkOccurrenceCount(null);
    setSpeciesLinkSearchProgress(null);
    setIsSpeciesLinkSearching(true);

    try {
      const { totalCount } = await getSpeciesLinkOccurrenceCount({
        latitude: selectedLocation.latitude,
        longitude: selectedLocation.longitude,
        radiusKm,
        apiKey: speciesLinkApiKey || "",
        signal: controller.signal,
      });

      if (totalCount === 0) {
        setIsSpeciesLinkSearching(false);
        setSpeciesLinkSearchPhase("idle");
        alert(t("common.warning"), t("species.noSpeciesFound"));
        return;
      }

      setSpeciesLinkOccurrenceCount(totalCount);
      setSpeciesLinkSearchPhase("counted");
    } catch (error) {
      setIsSpeciesLinkSearching(false);
      setSpeciesLinkSearchPhase("idle");
      if (isSearchCancelled(error)) return;
      console.error("Error counting SpeciesLink occurrences:", error);
      alert(
        t("common.error"),
        `${t("species.searchError")}: ${error instanceof Error ? error.message : t("common.error")}`
      );
    }
  };

  const handleConfirmSpeciesLinkSearch = async () => {
    if (!selectedLocation) return;
    setSpeciesLinkSearchPhase("searching");

    try {
      const results = await searchPlantsNearbySpeciesLink({
        latitude: selectedLocation.latitude,
        longitude: selectedLocation.longitude,
        radiusKm,
        language: currentLanguage,
        apiKey: speciesLinkApiKey || "",
        limit: undefined,
        signal: speciesLinkAbortRef.current?.signal,
        onProgress: (progress) => {
          setSpeciesLinkSearchProgress(progress);
        },
      });

      setSpeciesLinkResults(results);

      if (results.length === 0) {
        alert(t("common.warning"), t("species.noSpeciesFound"));
      }
    } catch (error) {
      if (isSearchCancelled(error)) return;
      console.error("Error searching SpeciesLink:", error);
      alert(
        t("common.error"),
        `${t("species.searchError")}: ${error instanceof Error ? error.message : t("common.error")}`
      );
    } finally {
      setIsSpeciesLinkSearching(false);
      setSpeciesLinkSearchProgress(null);
      setSpeciesLinkOccurrenceCount(null);
      setSpeciesLinkSearchPhase("idle");
    }
  };

  const handleCancelSpeciesLinkSearch = () => {
    speciesLinkAbortRef.current?.abort();
    setIsSpeciesLinkSearching(false);
    setSpeciesLinkSearchProgress(null);
    setSpeciesLinkOccurrenceCount(null);
    setSpeciesLinkSearchPhase("idle");
  };

  const handleImportSpeciesLink = async (speciesData: SpeciesLinkSearchResult) => {
    try {
      const { inserted, failed } = await importSpeciesFromSpeciesLink(projectId, [speciesData]);
      if (inserted > 0) {
        alert(t("common.success"), t("species.imported"));
        await loadProjectSpecies();
        onSpeciesImported?.(inserted);
      } else if (failed > 0) {
        alert(t("common.error"), t("species.addFailed"));
      } else {
        alert(t("common.warning"), t("species.alreadyExists"));
      }
    } catch (error) {
      console.error("Error importing species:", error);
    }
  };

  const showBatchImportSummary = (summary: { inserted: number; duplicates: number; failed: number }) => {
    const lines: string[] = [];
    if (summary.inserted > 0) {
      lines.push(`${summary.inserted} ${t("species.results")} ${t("species.speciesAdded")}`);
    }
    if (summary.duplicates > 0) {
      lines.push(t("species.importDuplicatesIgnored", { count: summary.duplicates }));
    }
    if (summary.failed > 0) {
      lines.push(t("species.importFailed", { count: summary.failed }));
    }
    if (lines.length === 0) lines.push(t("species.allSpeciesExist"));

    const title =
      summary.inserted > 0
        ? t("common.success")
        : summary.failed > 0
          ? t("common.error")
          : t("common.warning");
    alert(title, lines.join("\n"));
  };

  const handleImportAllSpeciesLink = async () => {
    if (speciesLinkResults.length === 0) {
      alert(t("common.warning"), t("species.noSpeciesToImport"));
      return;
    }

    setIsSpeciesLinkSearching(true);
    try {
      const summary = await importSpeciesFromSpeciesLink(projectId, speciesLinkResults);
      await loadProjectSpecies();
      if (summary.inserted > 0) {
      }
      onSpeciesImported?.(summary.inserted);
      showBatchImportSummary(summary);
      setSpeciesLinkResults([]);
    } catch (error) {
      console.error("Error importing all species:", error);
      alert(
        t("common.error"),
        `${t("species.searchError")}: ${error instanceof Error ? error.message : t("common.error")}`
      );
    } finally {
      setIsSpeciesLinkSearching(false);
    }
  };

  const handleImportSpecies = async (speciesData: any) => {
    try {
      const { inserted, failed } = await importSpeciesFromGBIF(projectId, [speciesData]);
      if (inserted > 0) {
        alert(t("common.success"), t("species.imported"));
        await loadProjectSpecies();
        onSpeciesImported?.(inserted);
      } else if (failed > 0) {
        alert(t("common.error"), t("species.addFailed"));
      } else {
        alert(t("common.warning"), t("species.alreadyExists"));
      }
    } catch (error) {
      console.error("Error importing species:", error);
    }
  };

  const handleImportAllSpecies = async () => {
    if (searchResults.length === 0) {
      alert(t("common.warning"), t("species.noSpeciesToImport"));
      return;
    }

    setIsSearching(true);
    try {
      const summary = await importSpeciesFromGBIF(projectId, searchResults);
      await loadProjectSpecies();
      if (summary.inserted > 0) {
      }
      onSpeciesImported?.(summary.inserted);
      showBatchImportSummary(summary);
      setSearchResults([]);
    } catch (error) {
      console.error("Error importing all species:", error);
      alert(
        t("common.error"),
        `${t("species.searchError")}: ${error instanceof Error ? error.message : t("common.error")}`
      );
    } finally {
      setIsSearching(false);
    }
  };

  const handleAddManualSpecies = async () => {
    if (!manualSpecies.scientificName.trim()) {
      alert(t("common.error"), t("species.scientificNameRequired"));
      return;
    }

    try {
      const scientificName = manualSpecies.scientificName.trim();
      const created = await createProjectSpecies({
        project_id: projectId,
        scientific_name: scientificName,
        family: manualSpecies.family,
        genus: manualSpecies.genus,
        source: "manual",
        common_names: manualSpecies.commonNames
          .filter(cn => cn.name.trim())
          .map(cn => ({
            common_name: cn.name,
            language: cn.language,
            source: "manual" as const,
          })),
      });

      // Not saved: keep the form as it is so the name can be corrected.
      if (created.status === "duplicate") {
        alert(t("common.error"), t("species.duplicateInCatalog", { name: scientificName }));
        return;
      }
      if (created.status === "error") {
        alert(t("common.error"), t("species.addFailed"));
        return;
      }

      alert(t("common.success"), t("species.speciesAdded"));
      setManualSpecies({
        scientificName: "",
        family: "",
        genus: "",
        commonNames: [{ name: "", language: currentLanguage }],
      });
      await loadProjectSpecies();
    } catch (error) {
      console.error("Error adding species:", error);
    }
  };

  const handleDeleteSpecies = async (speciesId: number) => {
    try {
      await deleteProjectSpecies(speciesId);
      await loadProjectSpecies();
      setDeleteConfirmVisible(false);
      setSpeciestoDelete(null);
    } catch (error) {
      console.error("Error deleting species:", error);
    }
  };

  const handleResetCatalog = async () => {
    try {
      await deleteAllProjectSpeciesByProject(projectId);
      await loadProjectSpecies();
      setResetCatalogConfirmVisible(false);
    } catch (error) {
      console.error("Error resetting catalog:", error);
    }
  };

  const handleOpenEditModal = (species: ProjectSpeciesCatalog) => {
    setEditingSpecies(species);
    setEditedSpeciesData({
      scientificName: species.scientific_name,
      family: species.family || "",
      genus: species.genus || "",
      commonNames: species.common_names && species.common_names.length > 0
        ? species.common_names.map(cn => ({
            name: cn.common_name,
            language: cn.language,
          }))
        : [{ name: "", language: currentLanguage }],
    });
    setEditModalVisible(true);
  };

  const handleCloseEditModal = () => {
    setEditModalVisible(false);
    setEditingSpecies(null);
    setEditedSpeciesData({
      scientificName: "",
      family: "",
      genus: "",
      commonNames: [{ name: "", language: currentLanguage }],
    });
  };

  const handleSaveEdit = async () => {
    if (!editingSpecies || !editedSpeciesData.scientificName.trim()) {
      alert(t("common.error"), t("species.scientificNameRequired"));
      return;
    }

    try {
      const scientificName = editedSpeciesData.scientificName.trim();
      const outcome = await updateProjectSpeciesWithCommonNames(editingSpecies.id, {
        scientific_name: scientificName,
        family: editedSpeciesData.family || undefined,
        genus: editedSpeciesData.genus || undefined,
        common_names: editedSpeciesData.commonNames
          .filter(cn => cn.name.trim())
          .map(cn => ({
            common_name: cn.name,
            language: cn.language,
            source: "manual" as const,
          })),
      });

      if (outcome.status === "updated") {
        alert(t("common.success"), t("species.speciesUpdated"));
        await loadProjectSpecies();
        handleCloseEditModal();
      } else if (outcome.status === "duplicate") {
        // Keep the edit modal open so the name can be corrected.
        alert(t("common.error"), t("species.duplicateInCatalog", { name: scientificName }));
      } else {
        alert(t("common.error"), t("species.updateFailed"));
      }
    } catch (error) {
      console.error("Error updating species:", error);
      alert(
        t("common.error"),
        `${t("species.updateFailed")}: ${error instanceof Error ? error.message : t("common.error")}`
      );
    }
  };

  const toggleResultFamilyExpanded = (family: string) => {
    const next = new Set(expandedResultFamilies);
    next.has(family) ? next.delete(family) : next.add(family);
    setExpandedResultFamilies(next);
  };

  const toggleResultGenusExpanded = (genusFamilyKey: string) => {
    const next = new Set(expandedResultGenera);
    next.has(genusFamilyKey) ? next.delete(genusFamilyKey) : next.add(genusFamilyKey);
    setExpandedResultGenera(next);
  };

  const renderGroupedResults = <T extends { scientificName: string; family?: string; genus?: string; occurrenceCount: number }>(
    items: T[],
    onImport: (item: T) => void,
  ) => {
    const groups = groupByFamilyAndGenus(items, {
      noFamilyLabel: t("species.noFamily"),
      noGenusLabel: t("species.noGenus"),
      weightOf: (item) => item.occurrenceCount,
    });

    return (
      <FamilyGenusCollapsibleTree
        columns={columns}
        groups={groups}
        expandedFamilies={expandedResultFamilies}
        expandedGenera={expandedResultGenera}
        onToggleFamily={toggleResultFamilyExpanded}
        onToggleGenus={toggleResultGenusExpanded}
        keyOf={(item) => item.scientificName}
        renderItem={(item) => <SpeciesResultCard item={item} onImport={() => onImport(item)} />}
        familyMeta={(group) => t("species.speciesRecordsMeta", { count: group.genera.reduce((n, g) => n + g.items.length, 0), records: group.weight })}
        genusMeta={(group) => t("species.speciesRecordsMeta", { count: group.items.length, records: group.weight })}
      />
    );
  };

  // What differs between the two sources in the search tab.
  const source: {
    locationLabel: string;
    searching: boolean;
    onSearch: () => void;
    total: number;
    filtered: any[];
    filterText: string;
    setFilterText: (text: string) => void;
    onImport: (item: any) => void;
    onImportAll: () => void;
  } =
    searchSource === "gbif"
      ? {
          locationLabel: t("species.selectLocationButton"),
          searching: isSearching,
          onSearch: handleSearchByLocation,
          total: searchResults.length,
          filtered: searchResults.filter(s =>
            s.scientificName.toLowerCase().includes(gbifSearchText.toLowerCase()) ||
            s.family?.toLowerCase().includes(gbifSearchText.toLowerCase()) ||
            s.commonNames?.some((cn: { name: string; language: string }) => cn.name.toLowerCase().includes(gbifSearchText.toLowerCase()))
          ),
          filterText: gbifSearchText,
          setFilterText: setGbifSearchText,
          onImport: handleImportSpecies,
          onImportAll: handleImportAllSpecies,
        }
      : {
          locationLabel: t("species.selectLocation"),
          searching: isSpeciesLinkSearching,
          onSearch: handleSearchSpeciesLink,
          total: speciesLinkResults.length,
          filtered: speciesLinkResults.filter(s =>
            s.scientificName.toLowerCase().includes(speciesLinkSearchText.toLowerCase()) ||
            s.family?.toLowerCase().includes(speciesLinkSearchText.toLowerCase()) ||
            s.genus?.toLowerCase().includes(speciesLinkSearchText.toLowerCase())
          ),
          filterText: speciesLinkSearchText,
          setFilterText: setSpeciesLinkSearchText,
          onImport: handleImportSpeciesLink,
          onImportAll: handleImportAllSpeciesLink,
        };

  const needsSpeciesLinkKey = searchSource === "specieslink" && !isSpeciesLinkConfigured;
  const showResults = !needsSpeciesLinkKey && source.total > 0;

  const clearAction = (text: string, onClear: () => void) =>
    text ? { icon: "close" as const, accessibilityLabel: t("common.clear"), onPress: onClear } : undefined;

  const searchControls = (
    <Column style={styles.group}>
      <ChipGroup
        options={[
          { value: "gbif", label: "GBIF" },
          { value: "specieslink", label: "SpeciesLink" },
        ]}
        value={searchSource}
        onChange={setSearchSource}
      />

      {needsSpeciesLinkKey ? (
        <Card>
          <AppText variant="smallBold">{t("species.speciesLinkNotConfigured")}</AppText>
          <AppText variant="small">{t("species.configureSpeciesLink")}</AppText>
        </Card>
      ) : (
        <>
          <Button
            variant="secondary"
            icon="map-marker"
            label={
              selectedLocation
                ? `${selectedLocation.latitude.toFixed(4)}, ${selectedLocation.longitude.toFixed(4)}`
                : source.locationLabel
            }
            onPress={handleOpenLocationPicker}
          />

          <AppText variant="small" color="textSecondary">
            {t("species.searchRadius")}
          </AppText>
          <ChipGroup
            options={RADIUS_CHOICES}
            value={String(radiusKm)}
            onChange={(value) => setRadiusKm(Number(value))}
          />

          <Button
            icon="magnify"
            label={t("species.searchNearby")}
            onPress={source.onSearch}
            busy={source.searching}
            disabled={!selectedLocation}
          />

          {showResults ? (
            <>
              <TextField
                key={searchSource}
                accessibilityLabel={t("species.filterResults")}
                placeholder={t("species.filterResults")}
                value={source.filterText}
                onChangeText={source.setFilterText}
                action={clearAction(source.filterText, () => source.setFilterText(""))}
              />
              <View style={styles.resultsHeader}>
                <AppText variant="smallBold" style={styles.flex}>
                  {t("species.resultsCount", { count: source.filtered.length })}
                </AppText>
                <Button
                  icon="check-all"
                  label={t("species.addAll")}
                  onPress={source.onImportAll}
                  busy={source.searching}
                />
              </View>
              <ChipGroup
                options={[
                  { value: "records", label: t("species.sortByRecords") },
                  { value: "taxonomy", label: t("species.sortByTaxonomy") },
                ]}
                value={resultSortMode}
                onChange={setResultSortMode}
              />
            </>
          ) : null}
        </>
      )}
    </Column>
  );

  const renderCatalogSpecies = (item: ProjectSpeciesCatalog) => (
    <ListRow
      title={item.scientific_name}
      italicTitle
      description={
        item.common_names && item.common_names.length > 0
          ? item.common_names.map((cn, idx) => (
              <React.Fragment key={idx}>
                {idx > 0 ? "\n" : ""}
                {cn.common_name}
                {cn.language ? (
                  <AppText variant="caption" color="textSecondary">
                    {` (${cn.language})`}
                  </AppText>
                ) : null}
              </React.Fragment>
            ))
          : undefined
      }
      right={
        <View style={styles.actions}>
          <IconAction
            icon="pencil"
            accessibilityLabel={t("common.edit")}
            onPress={() => handleOpenEditModal(item)}
          />
          <IconAction
            icon="delete"
            color="danger"
            accessibilityLabel={t("common.delete")}
            onPress={() => {
              setSpeciestoDelete(item.id);
              setDeleteConfirmVisible(true);
            }}
          />
        </View>
      }
    />
  );

  const renderCatalog = () => {
    const filteredCatalogSpecies = projectSpecies.filter(s =>
      s.scientific_name.toLowerCase().includes(catalogSearchText.toLowerCase()) ||
      s.common_names?.some(cn => cn.common_name.toLowerCase().includes(catalogSearchText.toLowerCase()))
    );
    const catalogGroups = groupByFamilyAndGenus(filteredCatalogSpecies, {
      noFamilyLabel: t("species.noFamily"),
      noGenusLabel: t("species.noGenus"),
      labelOf: (s) => s.scientific_name,
    });

    return (
      <FamilyGenusCollapsibleTree
        columns={columns}
        groups={catalogGroups}
        expandedFamilies={expandedFamilies}
        expandedGenera={expandedGenera}
        onToggleFamily={toggleFamilyExpanded}
        onToggleGenus={toggleGenusExpanded}
        keyOf={(item) => item.id}
        familyMeta={(group) => {
          const count = group.genera.reduce((total, g) => total + g.items.length, 0);
          return t("species.speciesCountMeta", { count });
        }}
        genusMeta={(group) => t("species.speciesCountMeta", { count: group.items.length })}
        renderItem={renderCatalogSpecies}
      />
    );
  };

  const isScreen = mode === "screen";
  const bodyStyle = isScreen ? styles.screenBody : styles.modalBody;

  const inner = (
    <>
      {!isScreen && (
        <View style={styles.header}>
          <AppText variant="title" style={styles.flex}>
            {t("species.manageSpecies")}
          </AppText>
          <IconAction icon="close" color="text" accessibilityLabel={t("common.close")} onPress={onDismiss} />
        </View>
      )}

      <View style={styles.tabs}>
        <ChipGroup
          options={[
            { value: "search", label: t("species.search") },
            { value: "manage", label: t("species.mySpecies") },
          ]}
          value={activeTab}
          onChange={setActiveTab}
        />
      </View>

      {activeTab === "search" ? (
        // The list is the scrolling body itself, so long results render little by little.
        <ResponsiveList
          columns={columns}
          style={bodyStyle}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          data={showResults && resultSortMode === "records" ? source.filtered : []}
          keyExtractor={(item) => item.scientificName}
          renderItem={({ item }) => (
            <SpeciesResultCard item={item} onImport={() => source.onImport(item)} />
          )}
          ListHeaderComponent={searchControls}
          ListFooterComponent={
            showResults && resultSortMode === "taxonomy"
              ? renderGroupedResults(source.filtered, source.onImport)
              : undefined
          }
        />
      ) : (
        <ScrollView
          style={bodyStyle}
          contentContainerStyle={[styles.content, columns === 2 && gridWidthStyle]}
          keyboardShouldPersistTaps="handled"
        >
          <Card title={t("species.addManually")} style={columnStyle}>
            <TextField
              label={`${t("species.scientificName")} *`}
              value={manualSpecies.scientificName}
              onChangeText={(text) => setManualSpecies({ ...manualSpecies, scientificName: text })}
            />
            <TextField
              label={t("species.family")}
              value={manualSpecies.family ?? ""}
              onChangeText={(text) => setManualSpecies({ ...manualSpecies, family: text })}
            />
            <TextField
              label={t("species.genus")}
              value={manualSpecies.genus ?? ""}
              onChangeText={(text) => setManualSpecies({ ...manualSpecies, genus: text })}
            />
            {manualSpecies.commonNames.map((cn, idx) => (
              <TextField
                key={`manual-cn-${idx}`}
                label={`${t("species.commonName")} ${idx + 1}`}
                value={cn.name}
                onChangeText={(text) => {
                  const updated = [...manualSpecies.commonNames];
                  updated[idx].name = text;
                  setManualSpecies({ ...manualSpecies, commonNames: updated });
                }}
              />
            ))}
            <Button variant="secondary" label={t("species.addSpecies")} onPress={handleAddManualSpecies} />
          </Card>

          <View style={styles.catalogHeader}>
            <AppText variant="subtitle" style={styles.flex}>
              {t("species.mySpecies")}
            </AppText>
            <IconAction
              icon="upload-outline"
              iconSize={24}
              accessibilityLabel={t("species.importCatalog")}
              onPress={handleImportCatalog}
              disabled={isImportingCatalog}
            />
            {projectSpecies.length > 0 && (
              <>
                <IconAction
                  icon="share-variant-outline"
                  iconSize={24}
                  accessibilityLabel={t("common.export")}
                  onPress={handleExportCatalog}
                  disabled={isExportingCatalog}
                />
                <IconAction
                  icon="trash-can"
                  iconSize={24}
                  color="danger"
                  accessibilityLabel={t("common.delete")}
                  onPress={() => setResetCatalogConfirmVisible(true)}
                />
              </>
            )}
          </View>

          {projectSpecies.length > 0 && (
            <TextField
              accessibilityLabel={t("species.searchCatalogPlaceholder")}
              placeholder={t("species.searchCatalogPlaceholder")}
              value={catalogSearchText}
              onChangeText={setCatalogSearchText}
              action={clearAction(catalogSearchText, () => setCatalogSearchText(""))}
            />
          )}

          {isLoadingSpecies ? (
            <ActivityIndicator size="large" color={tokens.primary} />
          ) : projectSpecies.length > 0 ? (
            renderCatalog()
          ) : (
            <EmptyState message={t("species.noRegisteredSpecies")} />
          )}
        </ScrollView>
      )}

      {/* Edit Species Modal */}
      <ModalSheet
        visible={editModalVisible}
        title={t("species.editSpecies")}
        onDismiss={handleCloseEditModal}
        close={{ onPress: handleCloseEditModal }}
        footer={
          <ModalFooter
            variant="form"
            confirm={{ label: t("common.save"), onPress: handleSaveEdit }}
          />
        }
      >
        <TextField
          label={`${t("species.scientificName")} *`}
          value={editedSpeciesData.scientificName}
          onChangeText={(text) => setEditedSpeciesData({ ...editedSpeciesData, scientificName: text })}
        />
        <TextField
          label={t("species.family")}
          value={editedSpeciesData.family ?? ""}
          onChangeText={(text) => setEditedSpeciesData({ ...editedSpeciesData, family: text })}
        />
        <TextField
          label={t("species.genus")}
          value={editedSpeciesData.genus ?? ""}
          onChangeText={(text) => setEditedSpeciesData({ ...editedSpeciesData, genus: text })}
        />

        <AppText variant="smallBold">{t("species.commonNames")}</AppText>

        {editedSpeciesData.commonNames.map((cn, idx) => (
          <TextField
            key={`edit-cn-${idx}`}
            label={`${t("species.commonName")} ${idx + 1}`}
            value={cn.name}
            onChangeText={(text) => {
              const updated = [...editedSpeciesData.commonNames];
              updated[idx].name = text;
              setEditedSpeciesData({ ...editedSpeciesData, commonNames: updated });
            }}
            action={
              editedSpeciesData.commonNames.length > 1
                ? {
                    icon: "close",
                    accessibilityLabel: t("common.close"),
                    onPress: () => {
                      const updated = editedSpeciesData.commonNames.filter((_, i) => i !== idx);
                      setEditedSpeciesData({ ...editedSpeciesData, commonNames: updated });
                    },
                  }
                : undefined
            }
          />
        ))}

        <Button
          variant="secondary"
          icon="plus"
          label={t("species.addCommonName")}
          onPress={() => {
            setEditedSpeciesData({
              ...editedSpeciesData,
              commonNames: [
                ...editedSpeciesData.commonNames,
                { name: "", language: currentLanguage },
              ],
            });
          }}
        />
      </ModalSheet>

      {/* Delete Confirmation Dialog */}
      <ModalSheet
        visible={deleteConfirmVisible}
        title={t("species.confirmDelete")}
        onDismiss={() => setDeleteConfirmVisible(false)}
        footer={
          <ModalFooter
            variant="confirm"
            confirm={{
              label: t("common.remove"),
              destructive: true,
              onPress: () => {
                if (speciesToDelete) {
                  handleDeleteSpecies(speciesToDelete);
                }
              },
            }}
            cancel={{ label: t("species.cancel"), onPress: () => setDeleteConfirmVisible(false) }}
          />
        }
      >
        <AppText>{t("species.deleteMessage")}</AppText>
      </ModalSheet>

      {/* Reset Catalog Confirmation Dialog */}
      <ModalSheet
        visible={resetCatalogConfirmVisible}
        title={t("species.resetCatalogTitle")}
        onDismiss={() => setResetCatalogConfirmVisible(false)}
        footer={
          <ModalFooter
            variant="confirm"
            confirm={{ label: t("species.removeAll"), destructive: true, onPress: handleResetCatalog }}
            cancel={{ label: t("species.cancel"), onPress: () => setResetCatalogConfirmVisible(false) }}
          />
        }
      >
        <AppText>{t("species.resetCatalogMessage")}</AppText>
      </ModalSheet>

      {/* Location Picker Modal */}
      <LocationPickerModal
        visible={locationPickerVisible}
        onDismiss={() => setLocationPickerVisible(false)}
        onConfirm={handleConfirmLocation}
        initialCoordinate={selectedLocation || undefined}
        mapData={{
          layerData: null,
          routeData: null,
          surveyPoints: [],
        }}
      />

      <SpeciesSearchProgressDialog
        visible={isSearching && gbifSearchPhase !== "idle"}
        source="gbif"
        phase={gbifSearchPhase}
        progress={searchProgress}
        occurrenceCount={gbifOccurrenceCount}
        onCancel={handleCancelGbifSearch}
        onConfirmCount={handleConfirmGbifSearch}
      />

      <SpeciesSearchProgressDialog
        visible={isSpeciesLinkSearching && speciesLinkSearchPhase !== "idle"}
        source="specieslink"
        phase={speciesLinkSearchPhase}
        progress={speciesLinkSearchProgress}
        occurrenceCount={speciesLinkOccurrenceCount}
        onCancel={handleCancelSpeciesLinkSearch}
        onConfirmCount={handleConfirmSpeciesLinkSearch}
      />
    </>
  );

  if (isScreen) {
    return (
      <View style={[styles.screenBody, { backgroundColor: tokens.background }]}>
        {inner}
      </View>
    );
  }

  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={onDismiss}
        contentContainerStyle={[styles.modal, { backgroundColor: tokens.background }]}
      >
        {inner}
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: {
    margin: spacing.three,
    borderRadius: radius.card,
    maxHeight: "90%",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.two,
    paddingHorizontal: spacing.three,
    paddingTop: spacing.three,
  },
  tabs: {
    width: "100%",
    maxWidth: maxWidth.screen,
    alignSelf: "center",
    paddingHorizontal: spacing.three,
    paddingVertical: spacing.two,
  },
  screenBody: {
    flex: 1,
  },
  modalBody: {
    maxHeight: "80%",
  },
  content: {
    width: "100%",
    maxWidth: maxWidth.screen,
    alignSelf: "center",
    padding: spacing.three,
    paddingTop: spacing.two,
    gap: spacing.three,
  },
  group: {
    gap: spacing.three,
  },
  resultsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.two,
  },
  catalogHeader: {
    flexDirection: "row",
    alignItems: "center",
  },
  actions: {
    flexDirection: "row",
  },
  flex: {
    flex: 1,
  },
});

// Scoped dialog provider: this component opens Portal dialogs (edit species,
// search progress) and raises alerts while they are open; a provider outside
// its Portals makes those alerts render on top instead of behind them. It
// also keeps useAlertDialog() valid when mode="modal" wraps everything in a Portal.
export default withDialogScope(SpeciesManagementModal);
