// src/app/project-details/[id].tsx
// Paisageo / official protocol project details screen
import { loadMediaLabelIndex } from "@/core/project-sharing/module-media";
import { ModalBody, ModalTitle } from "@/components/ui/ModalBody";
import { MODAL_SHAPE_STYLE } from "@/constants/shape";
import { MODAL_TITLE_STYLE } from "@/constants/modal-title";
import { ModalActions } from "@/components/ui/ModalActions";
import React, { useState, useCallback, useEffect, useRef } from "react";
import { View, ScrollView, StyleSheet, FlatList } from "react-native";
import {
  Text,
  Card,
  ActivityIndicator,
  Divider,
  useTheme as usePaperTheme,
  IconButton,
  FAB,
  Dialog,
  Portal,
  TextInput,
  List,
  Chip,
  Icon,
} from "react-native-paper";
import {
  useRouter,
  useLocalSearchParams,
  useFocusEffect,
  Stack,
} from "expo-router";
import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import { useAlertDialog, useDialog, withDialogScope } from "@/hooks/use-dialog";
import { useExclusiveOperation } from "@/hooks/use-exclusive-operation";
import { OperationProgressBanner } from "@/components/ui/OperationProgressBanner";
import { closeModalThenShow } from "@/core/ui/close-then-show";
import { makeEmailBreakable } from "@/core/ui/dialog-layout";
import { isBackupEligibleStatus } from "@/core/drive-sync/backup-eligibility";
import { waitForModalClose } from "@/core/ui/wait-for-modal-close";
import { CardHeaderIconButton } from "@/components/ui/CardHeaderIconButton";
import { useStableTextInput } from "@/hooks/use-stable-text-input";
import { useBottomContentPadding } from "@/hooks/use-bottom-content-padding";

// Internal imports
import {
  getProjectById,
  updateProject,
  deleteProject,
  updateProjectGeoJSON,
} from "@/db/queries/projects";
import {
  getPointsByProject,
  classifyProjectPoints,
  getPointsWithModulesByProject,
  getPendingPointsByProject,
  getRejectedPointsByProject
} from "@/db/queries/points";
import { buildPointEnvelope } from "@/db/mappers/point.mapper";
import {
  getActiveVegetationClassificationConfig,
  getVegetationClassificationById,
  setActiveVegetationClassification,
  getVegetationClassificationsByProject,
} from "@/db/queries/vegetation-classifications";
import { Project, Point, VegetationClassification, CustomProtocol } from "@/types/database";
import type { PointEnvelope, ProjectRef, LanguageCode } from "@/protocol-kernel/types";
import { useI18n } from "@/contexts/i18n-context";
import { exportMedia } from "@/core/export/file-writer";
import { useMapData } from "@/contexts/map-data-context";
import VegetationClassificationPicker from "@/modules/paisageo/components/VegetationClassificationPicker";
import VegetationClassificationsManagementModal from "@/modules/paisageo/components/VegetationClassificationsManagementModal";
import { getProjectSpeciesCatalogByProject } from "@/db/queries/project-species";
import { getCustomProtocolById } from "@/db/queries/custom-protocols";
import { exportProjectConfigPackage } from "@/core/project-sharing/project-config-package";
import { getProjectActionVisibility } from "@/core/project-sharing/action-visibility";
import { refreshAfterImport } from "@/core/project-sharing/refresh-after-import";
import {
  createDuplicatesSession,
  isSessionResolved,
  resolveDuplicate,
  type DuplicateAction,
  type DuplicatesSession,
} from "@/core/project-sharing/duplicates-session";
import {
  exportAllPointsPackage,
  CollectorCodeRequiredError,
} from "@/core/project-sharing/export-points";
import {
  importPointsPackage,
  ProjectMismatchError,
} from "@/core/project-sharing/import-points";
import {
  NotAZipFileError,
  OutdatedPackageVersionError,
  UnsupportedPackageVersionError,
} from "@/core/project-sharing/package-errors";
import { CollectorCodeModal } from "@/components/local-identity/CollectorCodeModal";
import { PointDuplicatesModal } from "@/components/project-sharing/PointDuplicatesModal";
import { GoogleConnectionModal } from "@/components/google-account/GoogleConnectionModal";
import { getCurrentGoogleAccount, signOutFromGoogle } from "@/core/google-auth/google-auth-service";
import { gateAction } from "@/core/platform/gate-action";
import { driveAvailable, zipAvailable } from "@/core/platform/native-features";
import { runActivation } from "@/core/drive-sync/activation-service";
import {
  preflightBackup,
  runPointsBackup,
  runProjectDataBackup,
  runSinglePointBackup,
} from "@/core/drive-sync/backup-runners";
import { pointItemKey } from "@/core/drive-sync/backup-items";
import { formatPointName } from "@/core/points/point-label";
import { computeBackupStatus } from "@/core/drive-sync/backup-status-service";
import { decideExportGate, type ExportGateReason } from "@/core/project-sharing/export-gate";
import { useBackupStatus } from "@/hooks/use-backup-status";
import { BackupCollaborationCard } from "@/components/project-sharing/BackupCollaborationCard";
import { ExportWarningDialog } from "@/components/drive-sync/ExportWarningDialog";
import { isOnline } from "@/core/net/connectivity";
import { parseFeatureCollection } from "@/core/utils/geojson";
import {
  isBackupBusy,
  startBackupWithPreflight,
  type BackupFailure,
  type StartBackupOptions,
} from "@/core/drive-sync/backup-session";
import { discardMissingMedia } from "@/core/points/discard-missing-media";
import {
  useProtocolRegistry,
  useCapabilityBus,
  resolveManifestId,
} from "@/contexts/protocol-registry-context";

// --- Helper Functions ---


function buildProjectRef(project: Project): ProjectRef {
  return {
    id: project.id.toString(),
    name: project.name,
    protocolId: project.protocol_id,
  };
}

function UnifiedProjectDetailsScreen() {
  const router = useRouter();
  const paperTheme = usePaperTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { confirm, alert } = useAlertDialog();
  const { showDialog } = useDialog();
  const { t, currentLanguage } = useI18n();
  // One long operation at a time (backup, export, import...): shows a banner and ignores re-taps.
  const { operation, busy, run } = useExclusiveOperation();
  // How an action that needs a missing native module is drawn (Expo Go).
  const unavailable = {
    note: t("common.unavailableInExpoGo"),
    iconColor: paperTheme.colors.onSurfaceDisabled,
    labelColor: paperTheme.colors.outline,
  };

  // Drive calls can time out on a slow connection: show the friendly localized
  // message instead of the technical one.
  const registry = useProtocolRegistry();
  const bus = useCapabilityBus();
  const { clearMapData } = useMapData();

  // State Management
  const [project, setProject] = useState<Project | null>(null);
  // Which collaboration actions this project's role may see (section 10.0 table).
  const visibility = getProjectActionVisibility(project?.collaboration_role);
  // The Drive backup status (what changed since the last backup) only exists for an owner with the backup active.
  const driveLinkedOwner = project?.collaboration_role === "owner" && Boolean(project?.drive_folder_id);
  const projectDataBackup = useBackupStatus(project?.id, "project", driveLinkedOwner);
  const pointsBackup = useBackupStatus(project?.id, "points", driveLinkedOwner);
  // Anything that changes what the backup would send (classifications, name, description, the active
  // classification) calls this so the card updates on the spot instead of on the next focus. A ref,
  // so loadProjectData and the modal callbacks do not depend on the hooks' changing identities.
  const refreshBackupStatusRef = useRef<() => void>(() => {});
  refreshBackupStatusRef.current = () => {
    projectDataBackup.refresh();
    pointsBackup.refresh();
  };
  const [protocolLabel, setProtocolLabel] = useState<string>("");
  const [surveyPoints, setSurveyPoints] = useState<Point[]>([]);
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState(0);
  const [rejectedPointsCount, setRejectedPointsCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isNavigating, setIsNavigating] = useState(false);

  // Vegetation Classification States
  const [vegClassificationSelectorVisible, setVegClassificationSelectorVisible] = useState(false);
  const [vegClassesModalVisible, setVegClassesModalVisible] = useState(false);
  const [vegClassificationType, setVegClassificationType] = useState<"standard" | "custom">("standard");
  const [activeVegClassification, setActiveVegClassification] = useState<VegetationClassification | null>(null);
  const [customVegClassifications, setCustomVegClassifications] = useState<VegetationClassification[]>([]);
  // Whether the project's active modules include "vegetation" - drives the
  // classification card below. Part of the vegetation module itself (custom
  // per-project classes vs. standard Küchler naming), not a PAISAGEO-only
  // extra, so any protocol (native or custom) with the module attached gets it.
  const [hasVegetationModule, setHasVegetationModule] = useState(false);

  // Species Management States
  const [projectSpeciesCount, setProjectSpeciesCount] = useState(0);
  const [topFamilies, setTopFamilies] = useState<{ family: string; count: number }[]>([]);
  const [hasSpeciesField, setHasSpeciesField] = useState(false);

  // FAB and Edit Dialog states
  const [fabOpen, setFabOpen] = useState(false);
  // Fold the speed-dial away as soon as an operation starts (its actions are hidden while busy).
  useEffect(() => {
    if (busy) setFabOpen(false);
  }, [busy]);
  const [editDialogVisible, setEditDialogVisible] = useState(false);

  // Points package export/import states (Fase 2)
  const [collectorCodeModalVisible, setCollectorCodeModalVisible] = useState(false);
  const [pendingExportIntent, setPendingExportIntent] = useState<(() => void) | null>(null);
  // The duplicates pass lives here, not in the modal: every decision reloads
  // this screen, and state kept inside the modal came back whole on remount.
  // The ref mirrors it so two quick decisions both build on the latest session.
  const [duplicatesSession, setDuplicatesSession] = useState<DuplicatesSession | null>(null);
  const duplicatesSessionRef = useRef<DuplicatesSession | null>(null);
  const updateDuplicatesSession = (next: DuplicatesSession | null) => {
    duplicatesSessionRef.current = next;
    setDuplicatesSession(next);
  };

  // Drive backup activation states (Fase 5)
  const [driveConnectionModalVisible, setDriveConnectionModalVisible] = useState(false);
  const [exportWarning, setExportWarning] = useState<{ reason: ExportGateReason; canBackup: boolean } | null>(null);
  const [driveForceAccountChooser, setDriveForceAccountChooser] = useState(false);
  const [pendingDriveIntent, setPendingDriveIntent] = useState<(() => void) | null>(null);

  // Drive backup upload states (Fase 6)
  const bottomPadding = useBottomContentPadding(64);

  // resetKey includes editDialogVisible: this screen never unmounts while
  // open, so it's the false->true toggle (opening the dialog) that must
  // resync these fields to the current project name/description - see
  // useStableTextInput's own resetKey-driven resync mechanism.
  const nameInput = useStableTextInput(`${id}-name-${editDialogVisible}`, project?.name ?? "");
  const descriptionInput = useStableTextInput(`${id}-description-${editDialogVisible}`, project?.description ?? "");


  // Load project data
  // `silent` reloads underneath the current UI. The default swaps the whole
  // screen for a spinner, which unmounts any open modal.
  const loadProjectData = useCallback(async (options?: { silent?: boolean }) => {
    if (!id) return;

    if (!options?.silent) setIsLoading(true);
    try {
      const projectData = await getProjectById(parseInt(id));

      if (!projectData) {
        console.error("Project not found:", id);
        alert(t("common.error"), t("projectView.projectNotFound"));
        router.back();
        return;
      }

      setProject(projectData);

      // Resolve manifest from kernel (not from DB)
      const manifestId = resolveManifestId(projectData);
      const manifest = registry.getProtocol(manifestId);
      const lang = (currentLanguage as string) ?? "pt";
      const baseProtocolLabel = manifest?.name[lang] ?? manifest?.name["pt"] ?? manifestId;

      const isCustom = manifest?.kind === "custom";

      // For custom protocols, we load the protocol here (once) to show its
      // own name alongside the generic "Custom" label, and reuse the same
      // result below to detect the floristic record field.
      let customProtocol: CustomProtocol | null = null;
      if (isCustom) {
        try {
          customProtocol = await getCustomProtocolById(parseInt(projectData.protocol_id));
        } catch (customProtocolError) {
          console.error("Error loading custom protocol:", customProtocolError);
        }
      }
      setProtocolLabel(
        isCustom && customProtocol?.name
          ? `${baseProtocolLabel} - ${customProtocol.name}`
          : baseProtocolLabel,
      );

      // Vegetation classification config (standard Küchler naming vs. a
      // custom per-project classes list) is part of the vegetation module
      // itself - load it for any protocol whose active modules include it.
      const vegetationModulePresent = isCustom
        ? (customProtocol?.schema.sections.some((section) => section.moduleRef === "vegetation") ?? false)
        : (manifest?.modules.some((module) => module.id === "vegetation") ?? false);
      setHasVegetationModule(vegetationModulePresent);

      if (vegetationModulePresent) {
        try {
          const vegConfig = await getActiveVegetationClassificationConfig(parseInt(id));
          if (vegConfig) {
            setVegClassificationType(vegConfig.type);
            if (vegConfig.type === "custom" && vegConfig.classificationId) {
              const vegClassification = await getVegetationClassificationById(vegConfig.classificationId);
              if (vegClassification) {
                setActiveVegClassification(vegClassification);
              }
            }
          }
          const customClassifications = await getVegetationClassificationsByProject(parseInt(id));
          setCustomVegClassifications(customClassifications);
        } catch (vegError) {
          console.error("Error loading vegetation classification config:", vegError);
        }
      }

      // Custom protocols may still have a species field (e.g. "Floristic Record")
      const projectHasSpeciesField = isCustom
        ? (customProtocol?.schema.sections.some(section =>
            section.fields.some(field => field.type === "species_list"),
          ) ?? false)
        : true;
      setHasSpeciesField(projectHasSpeciesField);

      // Load species catalog count only for protocols that have species fields
      if (projectHasSpeciesField) {
        try {
          const speciesCatalog = await getProjectSpeciesCatalogByProject(parseInt(id));
          setProjectSpeciesCount(speciesCatalog.length);

          const familyCounts = new Map<string, number>();
          for (const sp of speciesCatalog) {
            if (!sp.family) continue;
            familyCounts.set(sp.family, (familyCounts.get(sp.family) ?? 0) + 1);
          }
          setTopFamilies(
            Array.from(familyCounts.entries())
              .map(([family, count]) => ({ family, count }))
              .sort((a, b) => b.count - a.count)
              .slice(0, 3),
          );
        } catch (speciesError) {
          console.error("Error loading species catalog:", speciesError);
          setProjectSpeciesCount(0);
          setTopFamilies([]);
        }
      } else {
        setProjectSpeciesCount(0);
        setTopFamilies([]);
      }

      try {
        const points = await getPointsByProject(parseInt(id));
        setSurveyPoints(points || []);
      } catch (pointsError) {
        console.error("Error loading survey points:", pointsError);
        setSurveyPoints([]);
      }

      try {
        const [pending, rejected] = await Promise.all([
          getPendingPointsByProject(parseInt(id)),
          getRejectedPointsByProject(parseInt(id)),
        ]);
        setPendingApprovalsCount(pending.length);
        setRejectedPointsCount(rejected.length);
      } catch (approvalError) {
        console.error("Error loading approval counts:", approvalError);
        setPendingApprovalsCount(0);
        setRejectedPointsCount(0);
      }
    } catch (error) {
      console.error("Error loading project:", error);
      alert(t("common.error"), t("projectView.loadError"));
    } finally {
      refreshBackupStatusRef.current();
      if (!options?.silent) setIsLoading(false);
    }
  }, [id, router, t]);

  useFocusEffect(
    useCallback(() => {
      loadProjectData();
    }, [loadProjectData]),
  );

  // Handle edit dialog save. Takes the new name/description as arguments
  // instead of reading them off state: the Save button used to call
  // setEditName(localEditName) and then this function in the same
  // handler, but setState is async, so this function would still see the
  // pre-edit value from its own render's closure - the update silently
  // wrote back the unchanged name/description every time.
  const handleSaveEdit = async (name: string, description: string) => {
    if (!project || !name.trim()) {
      alert(t("common.error"), t("projectView.nameRequired"));
      return;
    }

    try {
      const success = await updateProject(project.id, name, description);
      if (success) {
        setEditDialogVisible(false);
        loadProjectData();
        alert(t("common.success"), t("projectView.updateSuccess"));
      } else {
        alert(t("common.error"), t("projectView.updateError"));
      }
    } catch (error) {
      console.error("Error updating project:", error);
      alert(t("common.error"), t("projectView.updateError"));
    }
  };

  // Handle delete project
  const handleDeleteProject = () => {
    if (!project) return;

    confirm(
      t("projectView.deleteProject"),
      t("projectView.deleteProjectConfirm"),
      async () => {
        try {
          const success = await deleteProject(project.id);
          if (success) {
            router.back();
          } else {
            alert(t("common.error"), t("projectView.deleteError"));
          }
        } catch (error) {
          console.error("Error deleting project:", error);
          alert(t("common.error"), t("projectView.deleteError"));
        }
      },
      () => {},
      t("common.delete"),
      t("common.cancel"),
      true,
    );
  };

  // [File Upload Handlers - Mapping and Route]
  const handleAddLayer = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/json", "application/geo+json", "text/plain", "*/*"],
        copyToCacheDirectory: true,
      });

      if (result.assets && result.assets.length > 0) {
        const fileAsset = result.assets[0];
        const response = await fetch(fileAsset.uri);
        const content = await response.text();

        if (!parseFeatureCollection(content)) {
          alert(t("common.error"), t("projectView.invalidGeoJSON"));
          return;
        }

        const filename = `layer_${Date.now()}.geojson`;
        const destFile = new File(Paths.document, filename);
        await destFile.create();
        await destFile.write(content);

        const success = await updateProjectGeoJSON(
          parseInt(id!),
          destFile.uri,
          undefined,
        );

        if (success) {
          clearMapData(parseInt(id!));
          alert(t("common.success"), t("projectView.mappingAdded"));
          loadProjectData();
        } else {
          alert(t("common.error"), t("projectView.errorSavingMapping"));
        }
      }
    } catch (error) {
      console.error("Error adding layer:", error);
      alert(t("common.error"), t("projectView.errorProcessingFile"));
    }
  };

  const handleAddFieldRoute = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/json", "application/geo+json", "text/plain", "*/*"],
        copyToCacheDirectory: true,
      });

      if (result.assets && result.assets.length > 0) {
        const fileAsset = result.assets[0];
        const response = await fetch(fileAsset.uri);
        const content = await response.text();

        if (!parseFeatureCollection(content)) {
          alert(t("common.error"), t("projectView.invalidGeoJSON"));
          return;
        }

        const filename = `route_${Date.now()}.geojson`;
        const destFile = new File(Paths.document, filename);
        await destFile.create();
        await destFile.write(content);

        const success = await updateProjectGeoJSON(
          parseInt(id!),
          undefined,
          destFile.uri,
        );

        if (success) {
          clearMapData(parseInt(id!));
          alert(t("common.success"), t("projectView.routeAdded"));
          loadProjectData();
        } else {
          alert(t("common.error"), t("projectView.errorSavingRoute"));
        }
      }
    } catch (error) {
      console.error("Error adding field route:", error);
      alert(t("common.error"), t("projectView.errorProcessingFile"));
    }
  };

  const handleRemoveLayer = async () => {
    confirm(
      t("projectView.removeMapping"),
      t("projectView.removeMappingConfirm"),
      async () => {
        try {
          await updateProjectGeoJSON(parseInt(id!), "", undefined);
          clearMapData(parseInt(id!));
          loadProjectData();
        } catch {
          alert(t("common.error"), t("projectView.errorRemovingFile"));
        }
      },
      () => {},
      t("common.remove"),
      t("common.cancel"),
    );
  };

  const handleRemoveFieldRoute = async () => {
    confirm(
      t("projectView.removeRoute"),
      t("projectView.removeRouteConfirm"),
      async () => {
        try {
          await updateProjectGeoJSON(parseInt(id!), undefined, "");
          clearMapData(parseInt(id!));
          loadProjectData();
        } catch {
          alert(t("common.error"), t("projectView.errorRemovingFile"));
        }
      },
      () => {},
      t("common.remove"),
      t("common.cancel"),
    );
  };

  const handleViewMap = () => {
    const hasMapData =
      project?.geojson_layer ||
      project?.geojson_field_route ||
      surveyPoints.length > 0;

    if (!hasMapData) {
      alert(t("projectView.noMapData"), t("projectView.noMapDataMessage"));
      return;
    }
    
    if (isNavigating) return;
    setIsNavigating(true);
    router.push(`/view-map?projectId=${id}` as any);
    setTimeout(() => setIsNavigating(false), 1000);
  };

  // --- NEW: CLASSIFY PROJECT ---
  const handleClassifyProject = async () => {
    if (!project || !id || surveyPoints.length === 0) return;
    
    confirm(
      t("projectView.classifyDialogTitle") || "Classify Collection Points",
      t("projectView.classifyDialogMessage") || "This will classify collection points in field order based on Landscape Name. Point 1 defines Landscape Type 1. Continue?",
      () =>
        run(t("common.processing"), async () => {
          try {
            const success = await classifyProjectPoints(parseInt(id));
            if (success) {
              await loadProjectData(); // Reload to show new classes if UI displayed them
              alert(t("common.success"), t("projectView.classificationSuccess") || "Points classified successfully.");
            } else {
              alert(t("common.error"), t("common.error"));
            }
          } catch (e) {
            console.error(e);
            alert(t("common.error"), t("common.error"));
          }
        }),
      () => {},
      t("survey.classify") || "Classify",
      t("common.cancel")
    );
  };

  // --- EXPORT FUNCTIONS ---

  const handleExportGeoJSON = async () => {
    if (!project || !id || surveyPoints.length === 0) {
      alert(t("projectView.noData"), t("projectView.noDataToExport"));
      return;
    }
    const mf = registry.getProtocol(resolveManifestId(project));
    if (!mf) return;
    await run(t("common.exporting"), async () => {
      try {
        const pointsWithMods = await getPointsWithModulesByProject(parseInt(id), registry);
        const envelopes = pointsWithMods.map(buildPointEnvelope);
        await mf.exporter({ bus }).exportGeoJSON(envelopes, buildProjectRef(project), currentLanguage as LanguageCode);
      } catch (error) {
        console.error("Error exporting GeoJSON:", error);
        alert(t("common.error"), t("projectView.errorExporting"));
      }
    });
  };

  const handleExportCSV = async () => {
    if (!project || !id || surveyPoints.length === 0) {
      alert(t("projectView.noData"), t("projectView.noDataToExport"));
      return;
    }
    const mf = registry.getProtocol(resolveManifestId(project));
    if (!mf) return;
    await run(t("common.exporting"), async () => {
      try {
        const pointsWithMods = await getPointsWithModulesByProject(parseInt(id), registry);
        const envelopes = pointsWithMods.map(buildPointEnvelope);
        await mf.exporter({ bus }).exportCSV(envelopes, buildProjectRef(project), currentLanguage as LanguageCode);
      } catch (error) {
        console.error("Error exporting CSV:", error);
        alert(t("common.error"), t("projectView.errorExportingCSV"));
      }
    });
  };

  const handleExportMedia = async () => {
    if (!project || !id || surveyPoints.length === 0) return;
    const mf = registry.getProtocol(resolveManifestId(project));
    if (!mf) return;
    await run(t("common.exporting"), async () => {
      try {
        const pointsWithMods = await getPointsWithModulesByProject(parseInt(id), registry);
        const envelopes = pointsWithMods.map(buildPointEnvelope);
        const exporter = mf.exporter({ bus });
        const projectRef = buildProjectRef(project);
        // Section titles and field labels name the folders of a custom protocol's media.
        const labels = await loadMediaLabelIndex(project.protocol_id, project.protocol_source);
        const hasMedia = await exportMedia(
          envelopes,
          (p: PointEnvelope) => exporter.extractMedia(p, projectRef),
          project.name,
          labels,
        );
        if (!hasMedia) {
          alert(t("common.info"), t("projectView.noMediaToExport") || "No media available to export.");
        }
      } catch (e) {
        console.error(e);
        alert(t("common.error"), t("projectView.errorExportingMedia") || "Error exporting media.");
      }
    });
  };

  const runConfigPackageExport = async () => {
    if (!project) return;
    await run(t("common.exporting"), async () => {
      try {
        await exportProjectConfigPackage(project.id);
        alert(t("common.success"), t("projectView.configPackageExported"));
      } catch (error) {
        console.error("Error exporting project config package:", error);
        alert(t("common.error"), t("projectView.errorExportingConfigPackage"));
      }
    });
  };

  // The owner of a Drive-linked project is warned when the package is ahead of the backup (or
  // that cannot be checked); anyone else exports straight away. The warning never blocks.
  const handleExportConfigPackage = async () => {
    if (!project) return;
    if (!driveLinkedOwner) {
      await runConfigPackageExport();
      return;
    }
    const status = await computeBackupStatus(project.id, "project");
    const gate = decideExportGate({
      role: project.collaboration_role,
      driveFolderId: project.drive_folder_id,
      status: status.kind,
      online: await isOnline(),
    });
    if (gate.kind === "direct") {
      await runConfigPackageExport();
      return;
    }
    setExportWarning({ reason: gate.reason, canBackup: gate.canBackup });
  };

  const handleExportWarningBackup = () => {
    const warning = exportWarning;
    setExportWarning(null);
    if (!ensureOwnerAccount(handleExportWarningBackup)) return;
    // The export resumes by itself only if the backup ends with nothing left pending. If the
    // pre-flight blocks the start (no connection...), OK on its dialog brings the warning back.
    beginProjectDataBackup(
      () => {
        runConfigPackageExport();
      },
      () => setExportWarning(warning),
    );
  };

  const handleExportAllPoints = async () => {
    if (!project) return;
    await run(t("common.exporting"), async () => {
      try {
        const report = await exportAllPointsPackage(project.id);
        if (report.skippedMedia.length > 0) {
          alert(
            t("common.info"),
            t("projectView.mediaSkippedWarning", { count: report.skippedMedia.length.toString() }),
          );
        } else {
          alert(t("common.success"), t("projectView.pointsPackageExported"));
        }
      } catch (error) {
        if (error instanceof CollectorCodeRequiredError) {
          setPendingExportIntent(() => handleExportAllPoints);
          setCollectorCodeModalVisible(true);
          return;
        }
        console.error("Error exporting points package:", error);
        alert(t("common.error"), t("projectView.errorExportingPointsPackage"));
      }
    });
  };

  const handleDuplicateResolved = (pointId: string, action: DuplicateAction) => {
    const current = duplicatesSessionRef.current;
    if (!current || !project) return;
    const next = resolveDuplicate(current, pointId, action);
    updateDuplicatesSession(next);

    // Silent: a full-screen reload would unmount the modal mid-decision.
    refreshAfterImport({
      clearMapData: () => clearMapData(project.id),
      reload: () => loadProjectData({ silent: true }),
    }).catch((error) => console.error("Error refreshing after duplicate decision:", error));

    if (isSessionResolved(next)) {
      // List empty: close the modal, then show the consolidated summary
      // (a dialog shown while the modal is still closing renders behind it).
      closeModalThenShow({
        close: () => updateDuplicatesSession(null),
        wait: waitForModalClose,
        show: () =>
          alert(
            t("common.success"),
            t("pointDuplicates.summary", {
              imported: next.result.imported.toString(),
              replaced: next.replaced.toString(),
              discarded: next.discarded.toString(),
            }),
          ),
      });
    }
  };

  const handleImportPoints = async () => {
    if (!project) return;
    await run(t("common.importing"), async () => {
      try {
        const result = await importPointsPackage(project.id);
        if (!result) return;

        // Refetch immediately: the screen stays focused after the file picker,
        // so nothing else would trigger a reload of the list and pending count.
        await refreshAfterImport({
          clearMapData: () => clearMapData(project.id),
          reload: loadProjectData,
        });

        // One alert, not one per warning: showDialog replaces the current
        // dialog, so consecutive alerts would hide each other.
        const warnings: string[] = [];
        if (result.ownerEmailWarning) {
          warnings.push(t("projectView.pointsImportOwnerEmailWarning"));
        }
        if (result.missingMedia > 0) {
          warnings.push(
            t("projectView.pointsImportMissingMedia", { count: result.missingMedia.toString() }),
          );
        }

        if (result.duplicates.length > 0) {
          // The duplicates modal is mounted conditionally, so its Portal would
          // stack above an alert shown now: open it from the alert's OK instead.
          if (warnings.length > 0) {
            alert(t("common.info"), warnings.join("\n\n"), () =>
              updateDuplicatesSession(createDuplicatesSession(result)),
            );
          } else {
            updateDuplicatesSession(createDuplicatesSession(result));
          }
        } else {
          const imported = t("projectView.pointsImported", { count: result.imported.toString() });
          alert(
            warnings.length > 0 ? t("common.info") : t("common.success"),
            [...warnings, imported].join("\n\n"),
          );
        }
      } catch (error) {
        console.error("Error importing points package:", error);
        if (error instanceof ProjectMismatchError) {
          alert(
            t("common.error"),
            t(error.reason === "project" ? "projectView.importPointsWrongProject" : "projectView.importPointsWrongProtocol"),
          );
        } else if (error instanceof NotAZipFileError) {
          alert(t("common.error"), t("projectView.importPointsNotZip"));
        } else if (error instanceof OutdatedPackageVersionError) {
          alert(t("common.error"), t("projectView.importPointsOutdated"));
        } else if (error instanceof UnsupportedPackageVersionError) {
          alert(t("common.error"), t("projectsList.configPackageFormatMismatch"));
        } else {
          alert(t("common.error"), t("projectView.errorImportingPointsPackage"));
        }
      }
    });
  };

  // The activation runs in the same backup session as the other backups: the pre-flight first, then
  // the modal that holds the person (progress, cancel, result). The project only becomes an owner
  // project at the very end, when everything was sent.
  const runDriveBackupActivation = async () => {
    if (!project) return;
    const projectId = project.id;
    await launchBackup({
      scope: "activation",
      projectId,
      run: (context) => runActivation(projectId, context),
      onFinished: () => loadProjectData({ silent: true }),
    });
  };

  // Signs the current account out and reopens the connection modal with the
  // chooser forced, then resumes `intent` (which shows the confirmation again
  // with the newly picked account).
  const switchGoogleAccount = async (intent: () => void) => {
    try {
      await signOutFromGoogle();
    } catch (error) {
      console.error("Error signing out of Google:", error);
    }
    setPendingDriveIntent(() => intent);
    setDriveForceAccountChooser(true);
    setDriveConnectionModalVisible(true);
  };

  const handleActivateDriveBackup = async () => {
    if (!project || busy) return;

    const account = getCurrentGoogleAccount();
    if (!account) {
      setPendingDriveIntent(() => handleActivateDriveBackup);
      setDriveForceAccountChooser(false);
      setDriveConnectionModalVisible(true);
      return;
    }

    // owner_email is written once and never changes: make the person see which
    // account the project will be bound to before the (long) activation starts.
    showDialog({
      title: t("driveBackup.confirmAccountLinkTitle"),
      message: t("driveBackup.confirmAccountLink", { email: makeEmailBreakable(account.email) }),
      dismissable: false,
      // Three actions with long labels do not fit side by side on a phone.
      actionsLayout: "stacked",
      buttons: [
        { label: t("common.cancel"), onPress: () => {}, role: "cancel" },
        {
          label: t("driveBackup.useOtherAccount"),
          onPress: () => {
            switchGoogleAccount(handleActivateDriveBackup);
          },
        },
        { label: t("common.continue"), onPress: runDriveBackupActivation, role: "primary" },
      ],
    });
  };

  // Backup is blocked by photos/audio that no longer exist on this device.
  // Offer to drop those references (never the files that exist) and retry,
  // after an explicit confirmation since the references are lost for good.
  const offerDiscardMissingMedia = (failed: BackupFailure[]) => {
    const withMissing = failed.filter((f) => (f.missingMediaCount ?? 0) > 0 && f.pointId !== undefined);
    if (withMissing.length === 0 || !project) return;
    const total = withMissing.reduce((sum, f) => sum + (f.missingMediaCount ?? 0), 0);

    confirm(
      t("driveBackup.discardMissingMediaTitle"),
      t("driveBackup.discardMissingMediaMessage", {
        count: total.toString(),
        points: withMissing.length.toString(),
      }),
      () =>
        beginPointsBackup(async () => {
          for (const failure of withMissing) {
            await discardMissingMedia(failure.pointId!);
          }
        }),
      () => {},
      t("driveBackup.discardMissingMediaConfirm"),
      t("common.cancel"),
      true,
    );
  };

  // One entry for every points backup: the global session owns the lock, the
  // progress and the result modal, so this screen only starts it and reacts
  // to the end (reload, then offer to discard missing media).
  // The one way a backup is started from this screen. The pre-flight (connection, token, one light Drive
  // request) runs first, while holding the single-flight lock; if it fails no progress modal opens, nothing
  // is touched, and a plain dialog says why. `onBlockedOk` runs when that dialog is dismissed (the export
  // warning uses it to come back, so "Exportar mesmo assim" is still there).
  const launchBackup = async (options: StartBackupOptions, onBlockedOk?: () => void) => {
    const started = await startBackupWithPreflight({
      ...options,
      preflight: () => preflightBackup(options.projectId),
      onBlocked: (failure) =>
        alert(
          t(`driveBackup.preflight.${failure}.title`),
          t(`driveBackup.preflight.${failure}.message`),
          onBlockedOk,
        ),
    });
    // The running backup's modal is global and already on screen; this only covers a race.
    if (started.status === "already-running") {
      alert(t("common.info"), t("driveBackup.alreadyRunning"));
    }
  };

  // One entry for every points backup: the global session owns the lock, the
  // progress and the result modal, so this screen only starts it and reacts
  // to the end (reload, then offer to discard missing media).
  const beginPointsBackup = (prepare?: () => Promise<void>) => {
    if (!project) return;
    const projectId = project.id;
    return launchBackup({
      scope: "points",
      projectId,
      run: async (context) => {
        await prepare?.();
        return runPointsBackup(projectId, context);
      },
      onFinished: () => loadProjectData({ silent: true }),
      onDismissed: (result) => offerDiscardMissingMedia(result.failures),
    });
  };

  // A backup needs the OWNER's Google account. Returns true when it is connected and is the owner's;
  // otherwise it opens the connection modal (resuming `resume`) or explains the mismatch.
  const ensureOwnerAccount = (resume: () => void): boolean => {
    const account = getCurrentGoogleAccount();
    if (!account) {
      setPendingDriveIntent(() => resume);
      setDriveForceAccountChooser(false);
      setDriveConnectionModalVisible(true);
      return false;
    }
    const owner = project?.owner_email?.trim().toLowerCase();
    if (owner && account.email.trim().toLowerCase() !== owner) {
      alert(t("common.error"), t("driveBackup.accountMismatch"));
      return false;
    }
    return true;
  };

  const handleBackupAllPoints = async () => {
    if (!project) return;
    if (!ensureOwnerAccount(handleBackupAllPoints)) return;

    if (isBackupBusy()) {
      alert(t("common.info"), t("driveBackup.alreadyRunning"));
      return;
    }
    const status = await computeBackupStatus(project.id, "points");
    if (status.kind === "upToDate") {
      alert(t("common.info"), t("driveBackup.nothingToBackup"));
      return;
    }
    beginPointsBackup();
  };

  // Backup of the project's own data (protocol, classifications, species catalog, manifest).
  const beginProjectDataBackup = (onCompleted?: () => void, onBlockedOk?: () => void) => {
    if (!project) return;
    const projectId = project.id;
    return launchBackup(
      {
        scope: "project",
        projectId,
        run: (context) => runProjectDataBackup(projectId, context),
        onFinished: () => loadProjectData({ silent: true }),
        onDismissed: (result) => {
          if (result.outcome === "completed") onCompleted?.();
        },
      },
      onBlockedOk,
    );
  };

  const handleBackupProjectData = async () => {
    if (!project) return;
    if (!ensureOwnerAccount(handleBackupProjectData)) return;

    if (isBackupBusy()) {
      alert(t("common.info"), t("driveBackup.alreadyRunning"));
      return;
    }
    const status = await computeBackupStatus(project.id, "project");
    if (status.kind === "upToDate") {
      alert(t("common.info"), t("driveBackup.nothingToBackup"));
      return;
    }
    beginProjectDataBackup();
  };

  const handleBackupSinglePoint = async (pointId: number) => {
    if (!project) return;
    if (!ensureOwnerAccount(() => handleBackupSinglePoint(pointId))) return;

    const projectId = project.id;
    await launchBackup({
      scope: "points",
      projectId,
      run: (context) => runSinglePointBackup(pointId, context),
      onFinished: () => loadProjectData({ silent: true }),
      onDismissed: (result) => offerDiscardMissingMedia(result.failures),
    });
  };

  const renderSurveyPoint = ({ item }: { item: Point }) => {
    const surveyRoute = `/survey-point-details/${item.id}?projectId=${project?.id}`;
    const pointLabel = t("surveyView.point");

    const handleNavigateToPoint = () => {
      if (isNavigating) return;
      setIsNavigating(true);
      router.push(surveyRoute as any);
      setTimeout(() => setIsNavigating(false), 1000);
    };

    return (
      <Card
        style={[styles.pointCard, { backgroundColor: paperTheme.colors.surface }]}
        onPress={handleNavigateToPoint}
        mode="elevated"
      >
        <Card.Content>
          <View style={styles.pointHeader}>
            <View style={{ flex: 1, paddingLeft: 40 }}>
              <Text variant="titleMedium" style={{ fontWeight: "bold" }}>
                {formatPointName(pointLabel, item)}
              </Text>
              
              {item.landscape_class_id && (
                <Text variant="labelSmall" style={{ color: paperTheme.colors.primary, fontWeight: 'bold' }}>
                  {t("survey.class") || "Class"}: {item.landscape_class_id}
                </Text>
              )}

              <Text variant="bodySmall" style={{ color: paperTheme.colors.secondary }}>
                {item.lat.toFixed(6)}, {item.lon.toFixed(6)}
              </Text>
            </View>
            {visibility.backup && isBackupEligibleStatus(item.approval_status) && (
              <IconButton
                accessibilityLabel={t("driveBackup.exportWarning.backup")}
                icon={item.drive_synced_at ? "cloud-check" : "cloud-outline"}
                size={22}
                disabled={!driveAvailable || busy || (Boolean(item.drive_synced_at) && !pointsBackup.status?.pendingKeys.has(pointItemKey(item.id)))}
                onPress={() => handleBackupSinglePoint(item.id)}
              />
            )}
            <IconButton icon="chevron-right" size={24} style={{ marginRight: -8 }} />
          </View>
        </Card.Content>
      </Card>
    );
  };

  if (isLoading) {
    return (
      <View style={[styles.container, { backgroundColor: paperTheme.colors.background }]}>
        <Stack.Screen options={{ title: t("projectView.title"), headerBackTitle: "" }} />
        <ActivityIndicator animating={true} size="large" style={{ marginTop: 50 }} />
      </View>
    );
  }

  if (!project) {
    return (
      <View style={[styles.container, { backgroundColor: paperTheme.colors.background }]}>
        <Stack.Screen options={{ title: t("projectView.title"), headerBackTitle: "" }} />
        <Text>{t("projectView.projectNotFound")}</Text>
      </View>
    );
  }

  const manifestId = resolveManifestId(project);
  const manifest = registry.getProtocol(manifestId);

  return (
    <View style={[styles.container, { backgroundColor: paperTheme.colors.background }]}>
      <Stack.Screen
        options={{
          title: project.name,
          headerBackTitle: "",
        }}
      />

      <OperationProgressBanner operation={operation} />

      <ScrollView style={styles.content} contentContainerStyle={{ paddingBottom: bottomPadding }}>
        {/* Info Card */}
        <Card style={[styles.card, { backgroundColor: paperTheme.colors.surface }]}>
          <Card.Content>
            <View style={styles.cardHeader}>
              <Text variant="titleMedium" style={styles.cardTitle}>{t("projectView.projectInfo")}</Text>
            </View>
            <Divider style={{ marginVertical: 12 }} />
            <View style={styles.infoGrid}>
              <View style={styles.infoGridItem}>
                <Text variant="bodySmall" style={{ color: paperTheme.colors.secondary }}>{t("projectView.name")}</Text>
                <Text variant="bodyMedium" style={{ fontWeight: "bold" }}>{project.name}</Text>
              </View>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", marginTop: 8, gap: 6 }}>
              <Text variant="bodySmall" style={{ color: paperTheme.colors.secondary }}>{t("projectView.protocol")}:</Text>
              <Text variant="bodyMedium" style={{ flex: 1 }}>
                {protocolLabel}
              </Text>
            </View>
            {project.description && <Text variant="bodyMedium" style={{ marginTop: 8, textAlign: "justify" }}>{project.description}</Text>}
          </Card.Content>
        </Card>

        {/* Backup and collaboration (owner only, section 10.0): Drive backup block + point queue, collapsed by default */}
        {visibility.backup && (
          <BackupCollaborationCard
            projectStatus={projectDataBackup.status}
            pointsStatus={pointsBackup.status}
            busy={busy || isBackupBusy()}
            onBackupProject={handleBackupProjectData}
            onBackupPoints={handleBackupAllPoints}
            pendingCount={pendingApprovalsCount}
            rejectedCount={rejectedPointsCount}
            showPendingApprovals={visibility.pendingApprovals}
            showRejectedPoints={visibility.rejectedPoints}
            onOpenPendingApprovals={() => router.push(`/project-pending-approvals/${id}` as any)}
            onOpenRejectedPoints={() => router.push(`/project-rejected/${id}` as any)}
          />
        )}

        {/* Map Visualization */}
        <Card style={[styles.card, { backgroundColor: paperTheme.colors.surface }]}>
          <Card.Content>
            <View style={styles.cardHeader}>
              <Text variant="titleMedium" style={styles.cardTitle}>{t("projectView.visualization")}</Text>
              <CardHeaderIconButton
                accessibilityLabel={t("common.map")}
                icon="map"
                onPress={handleViewMap}
                disabled={!project?.geojson_layer && !project?.geojson_field_route && surveyPoints.length === 0}
              />
            </View>
            <Divider style={{ marginVertical: 12 }} />
            <View style={styles.vizRow}>
              <View style={[styles.vizItem, { backgroundColor: paperTheme.colors.surfaceVariant }]}>
                <View style={styles.vizItemHeader}>
                  <Icon source="map-outline" size={16} color={paperTheme.colors.onSurfaceVariant} />
                  <Text variant="labelMedium" style={styles.vizItemTitle}>{t("projectView.previousMapping")}</Text>
                  <IconButton
                    accessibilityLabel={t(project.geojson_layer ? "common.remove" : "common.add")}
                    icon={project.geojson_layer ? "delete" : "plus"}
                    size={16}
                    iconColor={project.geojson_layer ? paperTheme.colors.error : paperTheme.colors.primary}
                    onPress={project.geojson_layer ? handleRemoveLayer : handleAddLayer}
                    style={styles.vizItemButton}
                  />
                </View>
                <Text variant="labelSmall" style={{ color: project.geojson_layer ? paperTheme.colors.primary : paperTheme.colors.outline, marginTop: 2 }}>
                  {project.geojson_layer ? t("projectView.added") : t("projectView.notAdded")}
                </Text>
              </View>
              <View style={[styles.vizItem, { backgroundColor: paperTheme.colors.surfaceVariant }]}>
                <View style={styles.vizItemHeader}>
                  <Icon source="routes" size={16} color={paperTheme.colors.onSurfaceVariant} />
                  <Text variant="labelMedium" style={styles.vizItemTitle}>{t("projectView.fieldRoute")}</Text>
                  <IconButton
                    accessibilityLabel={t(project.geojson_field_route ? "common.remove" : "common.add")}
                    icon={project.geojson_field_route ? "delete" : "plus"}
                    size={16}
                    iconColor={project.geojson_field_route ? paperTheme.colors.error : paperTheme.colors.primary}
                    onPress={project.geojson_field_route ? handleRemoveFieldRoute : handleAddFieldRoute}
                    style={styles.vizItemButton}
                  />
                </View>
                <Text variant="labelSmall" style={{ color: project.geojson_field_route ? paperTheme.colors.primary : paperTheme.colors.outline, marginTop: 2 }}>
                  {project.geojson_field_route ? t("projectView.added") : t("projectView.notAdded")}
                </Text>
              </View>
            </View>
          </Card.Content>
        </Card>

        {/* Vegetation Classification — shown whenever the project's active modules include "vegetation" */}
        {hasVegetationModule && <Card style={[styles.card, { backgroundColor: paperTheme.colors.surface }]}>
          <Card.Content>
            <View style={styles.cardHeader}>
              <Text variant="titleMedium" style={styles.cardTitle}>{t("vegetationClassification.vegetationData")}</Text>
              <CardHeaderIconButton
                accessibilityLabel={t("common.edit")}
                icon="pencil"
                onPress={() => setVegClassesModalVisible(true)}
              />
            </View>
            <Divider style={{ marginVertical: 12 }} />

            {/* Vegetation Classification Section */}
            <View>
              <Text variant="bodySmall" style={{ color: paperTheme.colors.secondary, marginBottom: 12, fontWeight: "bold" }}>{t("vegetationClassification.classificationTypes")}</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 16 }}>
                <Chip
                  selected={vegClassificationType === "standard"}
                  onPress={() => {
                    setVegClassificationType("standard");
                    // Save the selection
                    if (project) {
                      const projectId = project.id;
                      setActiveVegetationClassification(projectId, null, "standard")
                        .then(() => refreshBackupStatusRef.current())
                        .catch(err => {
                          console.error("Error saving vegetation classification type:", err);
                        });
                    }
                  }}
                  icon={vegClassificationType === "standard" ? "check" : undefined}
                  style={{ backgroundColor: vegClassificationType === "standard" ? paperTheme.colors.primaryContainer : paperTheme.colors.surfaceVariant }}
                >
                  {t("vegetationClassification.standardClassification")}
                </Chip>
                <Chip
                  selected={vegClassificationType === "custom"}
                  disabled={customVegClassifications.length === 0}
                  onPress={() => {
                    if (customVegClassifications.length > 0) {
                      setVegClassificationType("custom");
                      setVegClassificationSelectorVisible(true);
                    }
                  }}
                  icon={vegClassificationType === "custom" ? "check" : undefined}
                  style={{ backgroundColor: vegClassificationType === "custom" ? paperTheme.colors.primaryContainer : paperTheme.colors.surfaceVariant, opacity: customVegClassifications.length === 0 ? 0.5 : 1 }}
                >
                  {t("vegetationClassification.customClassification")}
                </Chip>
              </View>

              {/* Show active custom classification if applied */}
              {vegClassificationType === "custom" && activeVegClassification && (
                <View style={{ marginBottom: 16, padding: 12, backgroundColor: paperTheme.colors.surfaceVariant, borderRadius: 8 }}>
                  <Text variant="bodySmall" style={{ color: paperTheme.colors.secondary }}>{t("vegetationClassification.activeClassification")}</Text>
                  <Text variant="bodyMedium" style={{ fontWeight: "bold", marginTop: 4 }}>{activeVegClassification.name}</Text>
                  <Text variant="labelSmall" style={{ color: paperTheme.colors.onSurfaceVariant, marginTop: 4 }}>
                    {activeVegClassification.classes.length} {t("vegetationClassification.classes")}
                  </Text>
                </View>
              )}
            </View>
          </Card.Content>
        </Card>}

        {/* Species Catalog — Paisageo, or any custom protocol with a "Floristic Record" field */}
        {hasSpeciesField && <Card style={[styles.card, { backgroundColor: paperTheme.colors.surface }]}>
          <Card.Content>
            <View style={styles.cardHeader}>
              <Text variant="titleMedium" style={styles.cardTitle}>{t("species.speciesCatalog")}</Text>
              <CardHeaderIconButton
                accessibilityLabel={t("common.edit")}
                icon="pencil"
                onPress={() => {
                  const lat = surveyPoints.length > 0 ? surveyPoints[0].lat || 0 : 0;
                  const lng = surveyPoints.length > 0 ? surveyPoints[0].lon || 0 : 0;
                  router.push(`/species-catalog/${id}?lat=${lat}&lng=${lng}` as any);
                }}
              />
            </View>
            <Divider style={{ marginVertical: 12 }} />

            {projectSpeciesCount > 0 ? (
              <View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Icon source="leaf" size={18} color={paperTheme.colors.primary} />
                  <Text variant="bodyMedium">
                    {projectSpeciesCount}{" "}
                    {t(projectSpeciesCount === 1 ? "species.speciesCountSingular" : "species.speciesCountPlural")}
                  </Text>
                </View>

                {topFamilies.length > 0 && (
                  <View style={{ marginTop: 8 }}>
                    <Text variant="bodySmall" style={{ color: paperTheme.colors.secondary, fontWeight: "bold" }}>
                      {t("species.topFamilies")}
                    </Text>
                    <Text variant="bodySmall" style={{ color: paperTheme.colors.secondary, marginTop: 2 }}>
                      {topFamilies.map(({ family, count }) => `${family}: ${count}`).join("; ")}
                    </Text>
                  </View>
                )}
              </View>
            ) : (
              <View>
                <Text variant="bodyMedium" style={{ color: paperTheme.colors.secondary }}>
                  {t("species.noCatalog")}
                </Text>
                <Text variant="bodySmall" style={{ color: paperTheme.colors.secondary, marginTop: 4, textAlign: "justify" }}>
                  {t("species.addSpeciesSuggestion")}
                </Text>
              </View>
            )}
          </Card.Content>
        </Card>}

        {/* Survey Points */}
        <Card style={[styles.card, { backgroundColor: paperTheme.colors.surface }]}>
          <Card.Content>
            <View style={styles.cardHeader}>
              <Text variant="titleMedium" style={styles.cardTitle}>{t("projectView.surveyPoints")} ({surveyPoints.length})</Text>
              <CardHeaderIconButton
                accessibilityLabel={t("common.add")}
                icon="plus"
                onPress={() => {
                  if (isNavigating) return;
                  setIsNavigating(true);
                  router.push(`/insert-location?projectId=${id}` as any);
                  setTimeout(() => setIsNavigating(false), 1000);
                }}
              />
            </View>
            <Divider style={{ marginVertical: 12 }} />

            <FlatList data={surveyPoints} keyExtractor={item => item.id.toString()} renderItem={renderSurveyPoint} scrollEnabled={false} />
          </Card.Content>
        </Card>
      </ScrollView>

      <FAB.Group
        open={fabOpen}
        visible
        icon={fabOpen ? "close" : "dots-vertical"}
        color={paperTheme.colors.onPrimary}
        fabStyle={{ backgroundColor: paperTheme.colors.primary }}
        // While an operation runs the FAB offers nothing (it is the only trigger for
        // most of them), which is what disables re-taps; the banner shows progress.
        actions={busy ? [] : [
          {
            icon: "pencil",
            label: t("common.edit"),
            onPress: () => setEditDialogVisible(true),
            color: paperTheme.dark
              ? paperTheme.colors.onSurface
              : paperTheme.colors.primary,
          },
          {
            icon: "delete",
            label: t("common.delete"),
            onPress: handleDeleteProject,
            color: paperTheme.dark
              ? paperTheme.colors.onSurface
              : paperTheme.colors.primary,
          },
          ...(surveyPoints.length > 0 && manifest?.provides?.some(c => c.id === "kuchler.classifyVegetation")
            ? [
                {
                  icon: "format-list-numbered",
                  label: t("projectView.classifyProject") || "Classify Collection Points",
                  onPress: handleClassifyProject,
                  color: paperTheme.dark
                    ? paperTheme.colors.onSurface
                    : paperTheme.colors.primary,
                },
              ]
            : []),
          {
            icon: "file-delimited",
            label: t("projectView.exportCSV"),
            onPress: surveyPoints.length === 0 ? () => {} : handleExportCSV,
            color: paperTheme.dark
              ? paperTheme.colors.onSurface
              : paperTheme.colors.primary,
          },
          {
            icon: "map",
            label: t("projectView.exportGeoJSON"),
            onPress: surveyPoints.length === 0 ? () => {} : handleExportGeoJSON,
            color: paperTheme.dark
              ? paperTheme.colors.onSurface
              : paperTheme.colors.primary,
          },
          gateAction(
            {
              icon: "folder-image",
              label: t("projectView.exportMedia"),
              onPress: surveyPoints.length === 0 ? () => {} : handleExportMedia,
              color: paperTheme.dark
                ? paperTheme.colors.onSurface
                : paperTheme.colors.primary,
            },
            zipAvailable,
            unavailable,
          ),
          ...(visibility.exportConfigPackage
            ? [
                {
                  icon: "package-variant",
                  label: t("projectView.exportConfigPackage"),
                  onPress: handleExportConfigPackage,
                  color: paperTheme.dark
                    ? paperTheme.colors.onSurface
                    : paperTheme.colors.primary,
                },
              ]
            : []),
          ...(visibility.exportPointsToOwner
            ? [
                gateAction(
                  {
                    icon: "database-export",
                    label: t("projectView.exportAllPoints"),
                    onPress: surveyPoints.length === 0 ? () => {} : handleExportAllPoints,
                    color: paperTheme.dark
                      ? paperTheme.colors.onSurface
                      : paperTheme.colors.primary,
                  },
                  zipAvailable,
                  unavailable,
                ),
              ]
            : []),
          ...(visibility.importPoints
            ? [
                gateAction(
                  {
                    icon: "database-import",
                    label: t("projectView.importPoints"),
                    onPress: handleImportPoints,
                    color: paperTheme.dark
                      ? paperTheme.colors.onSurface
                      : paperTheme.colors.primary,
                  },
                  zipAvailable,
                  unavailable,
                ),
              ]
            : []),
          ...(visibility.activateDriveBackup
            ? [
                gateAction(
                  {
                    icon: "backup-restore",
                    label: t("driveBackup.activateAction"),
                    onPress: handleActivateDriveBackup,
                    color: paperTheme.dark
                      ? paperTheme.colors.onSurface
                      : paperTheme.colors.primary,
                  },
                  driveAvailable,
                  unavailable,
                ),
              ]
            : []),
          ...(visibility.backup
            ? [
                gateAction(
                  {
                    icon: "cloud-upload",
                    label: t("driveBackup.backupAction"),
                    onPress: handleBackupAllPoints,
                    color: paperTheme.dark
                      ? paperTheme.colors.onSurface
                      : paperTheme.colors.primary,
                  },
                  driveAvailable,
                  unavailable,
                ),
              ]
            : []),
        ]}
        onStateChange={({ open }) => setFabOpen(open && !busy)}
        theme={{
          colors: {
            primary: paperTheme.colors.primary,
            onPrimary: paperTheme.colors.onPrimary,
          },
        }}
      />

      <Portal>
        <Dialog style={MODAL_SHAPE_STYLE} visible={editDialogVisible} onDismiss={() => setEditDialogVisible(false)}>
          <ModalTitle style={MODAL_TITLE_STYLE}>{t("projectView.editProject")}</ModalTitle>
          <ModalBody>
            <TextInput key={nameInput.resetKey} label={t("projectView.name")} mode="outlined" {...nameInput.inputProps} />
            <TextInput key={descriptionInput.resetKey} label={t("projectView.description")} mode="outlined" multiline numberOfLines={3} style={{ marginTop: 12 }} {...descriptionInput.inputProps} />
          </ModalBody>
          <ModalActions
            cancelLabel={t("common.cancel")}
            onCancel={() => setEditDialogVisible(false)}
            confirmLabel={t("common.save")}
            onConfirm={() => handleSaveEdit(nameInput.value, descriptionInput.value)}
          />
        </Dialog>
      </Portal>

      {/* Collector Code Modal (Fase 2) - triggered when exporting points without a code set yet */}
      <CollectorCodeModal
        visible={collectorCodeModalVisible}
        onDismiss={() => {
          setCollectorCodeModalVisible(false);
          setPendingExportIntent(null);
        }}
        onSaved={() => {
          // Capture before clearing: the intent may show a dialog, which must
          // wait for this modal's exit animation or it renders behind it.
          const intent = pendingExportIntent;
          setPendingExportIntent(null);
          closeModalThenShow({
            close: () => setCollectorCodeModalVisible(false),
            wait: waitForModalClose,
            show: () => intent?.(),
          });
        }}
      />

      {/* Points import duplicates resolution modal (Fase 2) */}
      {duplicatesSession && (
        <PointDuplicatesModal
          visible
          duplicates={duplicatesSession.result.duplicates}
          onDismiss={() => updateDuplicatesSession(null)}
          onResolved={handleDuplicateResolved}
        />
      )}

      <ExportWarningDialog
        warning={exportWarning}
        onDismiss={() => setExportWarning(null)}
        onExportAnyway={() => {
          setExportWarning(null);
          runConfigPackageExport();
        }}
        onBackup={handleExportWarningBackup}
      />

      {/* Google Connection Modal (Fase 5/6) - triggered when a Drive action needs an account that isn't connected yet */}
      <GoogleConnectionModal
        visible={driveConnectionModalVisible}
        onDismiss={() => {
          setDriveConnectionModalVisible(false);
          setPendingDriveIntent(null);
          setDriveForceAccountChooser(false);
        }}
        forceAccountChooser={driveForceAccountChooser}
        onConnected={() => {
          // The resumed action shows dialogs: wait for this modal to be gone first.
          const intent = pendingDriveIntent;
          setPendingDriveIntent(null);
          setDriveForceAccountChooser(false);
          closeModalThenShow({
            close: () => setDriveConnectionModalVisible(false),
            wait: waitForModalClose,
            show: () => intent?.(),
          });
        }}
      />

      {/* Vegetation Classifications Management Modal */}
      {project && (
        <VegetationClassificationsManagementModal
          projectId={project.id}
          visible={vegClassesModalVisible}
          onClose={() => {
            setVegClassesModalVisible(false);
            // Reload classifications list after closing
            getVegetationClassificationsByProject(project.id).then(classifications => {
              setCustomVegClassifications(classifications);
            });
            refreshBackupStatusRef.current();
          }}
          onClassificationsChanged={() => {
            // Reload classifications list when changed
            getVegetationClassificationsByProject(project.id).then(classifications => {
              setCustomVegClassifications(classifications);
            });
            refreshBackupStatusRef.current();
          }}
        />
      )}

      {/* Vegetation Classification Picker Modal - Opens when selecting custom type */}
      {project && customVegClassifications.length > 0 && (
        <VegetationClassificationPicker
          projectId={project.id}
          visible={vegClassificationSelectorVisible}
          onClose={() => {
            setVegClassificationSelectorVisible(false);
            refreshBackupStatusRef.current();
            // Reload the configuration after closing
            if (project.id) {
              getActiveVegetationClassificationConfig(project.id).then(config => {
                if (config) {
                  setVegClassificationType(config.type);
                  if (config.type === "custom" && config.classificationId) {
                    getVegetationClassificationById(config.classificationId).then(classification => {
                      if (classification) {
                        setActiveVegClassification(classification);
                      }
                    });
                  } else {
                    setActiveVegClassification(null);
                  }
                }
              });
            }
          }}
          onConfigChange={() => {
            refreshBackupStatusRef.current();
            // Reload configuration when it changes
            if (project && project.id) {
              getActiveVegetationClassificationConfig(project.id).then(config => {
                if (config) {
                  setVegClassificationType(config.type);
                  if (config.type === "custom" && config.classificationId) {
                    getVegetationClassificationById(config.classificationId).then(classification => {
                      if (classification) {
                        setActiveVegClassification(classification);
                      }
                    });
                  } else {
                    setActiveVegClassification(null);
                  }
                }
              });
            }
          }}
        />
      )}


    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flex: 1, padding: 16 },
  card: { marginBottom: 16 },
  cardTitle: { fontWeight: "bold" },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  infoGrid: { flexDirection: "row", justifyContent: "space-between", marginBottom: 12, gap: 12 },
  infoGridItem: { flex: 1 },
  pointCard: { marginBottom: 8 },
  pointHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  emptyState: { padding: 20, alignItems: "center" },
  vizRow: { flexDirection: "row", gap: 8 },
  vizItem: { flex: 1, borderRadius: 8, padding: 10 },
  vizItemHeader: { flexDirection: "row", alignItems: "center", gap: 4 },
  vizItemTitle: { flex: 1, fontWeight: "600" },
  vizItemButton: { margin: -6 },
});

// Scoped provider: alerts triggered while this screen's Portal dialogs/modals are open (edit project, etc.) must render above them.
export default withDialogScope(UnifiedProjectDetailsScreen);
