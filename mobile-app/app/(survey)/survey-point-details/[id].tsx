// src/app/survey-point-details/[id].tsx
// Tela unificada de detalhes de ponto (oficial e personalizado)
import React, { useState, useCallback, useMemo, useRef, useEffect } from "react";
import { View, StyleSheet, Image, Pressable, useWindowDimensions } from "react-native";
import { ActivityIndicator, FAB, Portal, Modal } from "react-native-paper";
import {
  useRouter,
  Stack,
  useLocalSearchParams,
  useFocusEffect,
} from "expo-router";
import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
import type { AudioPlayer } from "expo-audio";
import { useAlertDialog } from "@/hooks/use-dialog";
import { useExclusiveOperation } from "@/hooks/use-exclusive-operation";
import { OperationProgressBanner } from "@/components/ui/OperationProgressBanner";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { IconAction } from "@/components/ui/IconAction";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { ReadingDensityContext } from "@/components/ui/ReadingDensityContext";
import { Screen } from "@/components/ui/Screen";
import { StatRow } from "@/components/ui/StatRow";
import { maxWidth, radius, readingDensity, spacing } from "@/constants/tokens";
import { gridCardWidth, gridRowStyle } from "@/core/ui/grid";
import { thumbnailSize } from "@/core/ui/thumbnail-size";
import { useColumns } from "@/hooks/use-window-class";
import { useTokens } from "@/hooks/use-tokens";
import { useTheme } from "@/contexts/theme-context";
import { RejectPointDialog } from "@/components/project-sharing/RejectPointDialog";
import { closeModalThenShow } from "@/core/ui/close-then-show";
import { waitForModalClose } from "@/core/ui/wait-for-modal-close";
import { useBottomContentPadding } from "@/hooks/use-bottom-content-padding";
import { useI18n } from "@/contexts/i18n-context";
import { useMapData } from "@/contexts/map-data-context";
import {
  resolveManifestId,
  useProtocolRegistry,
  useReadOnlyRendererRegistry,
} from "@/contexts/protocol-registry-context";

// DB imports
import { getPoint, updatePointApprovalStatus } from "@/db/queries/points";
import { deletePointPermanently } from "@/core/points/delete-point-media";
import { getProjectById } from "@/db/queries/projects";
import { getCustomProtocolById } from "@/db/queries/custom-protocols";
import { getSpeciesByPoint } from "@/db/queries/species";
import { Point, PointModule, Project, CustomProtocol, Species } from "@/types/database";
import { parseJsonText, parsePhotoUris } from "@/db/mappers/json-utils";
import { formatAzimuthDisplay } from "@/utils/azimuth";
import SpeciesInput from "@/components/survey/SpeciesInput";

import { buildCustomModuleDescriptor } from "@/modules/custom/manifest";
import type { ModuleDescriptor, FieldSchema, LanguageCode } from "@/protocol-kernel/types";
import {
  exportPointsPackage,
  CollectorCodeRequiredError,
} from "@/core/project-sharing/export-points";
import { gateAction } from "@/core/platform/gate-action";
import { zipAvailable } from "@/core/platform/native-features";
import { getProjectActionVisibility } from "@/core/project-sharing/action-visibility";
import { getPointDetailsMode } from "@/core/project-sharing/point-details-mode";
import { CollectorCodeModal } from "@/components/local-identity/CollectorCodeModal";

// Photo cards show at most 2 rows of 3 thumbnails; the rest sit behind a "view all" gallery.
const PHOTO_GRID_LIMIT = 6;
const THUMBNAIL_GRID = { columns: 3, gap: spacing.two, max: 160 };
// Custom-protocol values short enough to sit beside their label.
const SHORT_VALUE_TYPES = ["number", "percentage", "azimuth", "rating", "yes_no", "date", "time"];

// --- Helper Functions ---

const safeJsonParse = (jsonString: string | null | undefined) => {
  return parseJsonText<unknown | null>(jsonString, null);
};

const parseNoteList = (rawNotes: string | undefined | null) => {
  const parsed = parseJsonText<string[] | string | null>(rawNotes, null);
  if (Array.isArray(parsed)) return parsed.filter(Boolean);
  if (typeof parsed === "string" && parsed.trim()) return [parsed.trim()];
  if (typeof rawNotes === "string" && rawNotes.trim()) return [rawNotes.trim()];
  return [] as string[];
};

const parseAudioNoteList = (rawAudioNotes: string | undefined | null) => {
  return parseJsonText<{ uri: string; duration: number; timestamp: number }[]>(
    rawAudioNotes,
    [],
    (value): value is { uri: string; duration: number; timestamp: number }[] =>
      Array.isArray(value) &&
      value.every(
        (item) =>
          typeof item === "object" &&
          item !== null &&
          typeof (item as { uri?: unknown }).uri === "string",
      ),
  );
};

const formatDuration = (seconds: number): string => {
  if (!seconds || isNaN(seconds)) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
};

type AudioNote = { uri: string; duration: number; timestamp: number };

// List of audio notes with playback, with its own playback state
// (not shared with the screen): allows multiple lists on the same screen
// (e.g. several audio_notes_input fields from a custom protocol) without
// one "stealing" the play icon from another.
function AudioNoteList({ audioNotes }: { audioNotes: AudioNote[] }) {
  const tokens = useTokens();
  const { t } = useI18n();
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const playerRef = useRef<AudioPlayer | null>(null);

  useEffect(() => {
    return () => {
      if (playerRef.current) {
        playerRef.current.remove();
        playerRef.current = null;
      }
    };
  }, []);

  const handlePlayPause = async (index: number, uri: string) => {
    if (playingIndex === index) {
      if (playerRef.current) {
        playerRef.current.remove();
        playerRef.current = null;
      }
      setPlayingIndex(null);
      setCurrentTime(0);
      setDuration(0);
      return;
    }
    if (playerRef.current) {
      playerRef.current.remove();
      playerRef.current = null;
    }
    setPlayingIndex(null);
    setCurrentTime(0);
    setDuration(0);
    try {
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      const player = createAudioPlayer({ uri });
      player.addListener("playbackStatusUpdate", (status) => {
        if (status.didJustFinish) {
          player.remove();
          if (playerRef.current === player) playerRef.current = null;
          setPlayingIndex(null);
          setCurrentTime(0);
          setDuration(0);
        } else {
          setCurrentTime(status.currentTime ?? 0);
          setDuration(status.duration ?? 0);
        }
      });
      playerRef.current = player;
      player.play();
      setPlayingIndex(index);
    } catch {
      setPlayingIndex(null);
    }
  };

  return (
    <View style={styles.stack}>
      {audioNotes.map((note, index) => (
        <View
          key={`audio-${note.timestamp ?? index}`}
          style={[styles.noteBox, { borderColor: tokens.border, backgroundColor: tokens.surfaceRaised }]}
        >
          <View style={styles.audioRow}>
            <IconAction
              icon={playingIndex === index ? "pause" : "play"}
              iconSize={24}
              accessibilityLabel={t(playingIndex === index ? "common.pause" : "common.play")}
              onPress={() => handlePlayPause(index, note.uri)}
            />
            <View style={styles.flex}>
              <AppText variant="smallBold">{`audio_note_${index + 1}`}</AppText>
              <AppText variant="caption" color="textSecondary" style={styles.digits}>
                {note.duration > 0 ? `${formatDuration(note.duration)} · ` : ""}
                {note.timestamp > 0
                  ? `${new Date(note.timestamp).toLocaleDateString([], { day: "2-digit", month: "2-digit", year: "2-digit" })} ${new Date(note.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
                  : ""}
              </AppText>
            </View>
          </View>
          {playingIndex === index && (
            <View style={styles.playback}>
              <AppText variant="caption" color="primarySoft" style={styles.digits}>
                {formatDuration(currentTime)}
              </AppText>
              <View style={styles.flex}>
                <ProgressBar fraction={duration > 0 ? currentTime / duration : 0} />
              </View>
              <AppText variant="caption" color="textSecondary" style={styles.digits}>
                {formatDuration(note.duration > 0 ? note.duration : duration)}
              </AppText>
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

export default function UnifiedSurveyPointViewScreen() {
  const router = useRouter();
  const tokens = useTokens();
  const { isDarkMode } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const columns = useColumns();
  const { id, projectId } = useLocalSearchParams<{ id: string; projectId?: string }>();
  const { confirm, alert } = useAlertDialog();
  const { t, currentLanguage } = useI18n();
  const { clearMapData } = useMapData();
  // One long operation at a time (send to owner, approve/reject): banner + no double taps.
  const { operation, busy, run } = useExclusiveOperation();
  const registry = useProtocolRegistry();
  const readOnlyRendererRegistry = useReadOnlyRendererRegistry();
  const bottomPadding = useBottomContentPadding(36); // extra clearance for the floating FAB.Group below the scroll

  const [point, setPoint] = useState<Point | null>(null);
  const [pointModules, setPointModules] = useState<PointModule[]>([]);
  const [project, setProject] = useState<Project | null>(null);
  // Which collaboration actions this project's role may see (section 10.0 table).
  const visibility = getProjectActionVisibility(project?.collaboration_role);
  const [customProtocol, setCustomProtocol] = useState<CustomProtocol | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [fabOpen, setFabOpen] = useState(false);
  const [isNavigating, setIsNavigating] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);
  const [galleryPhotos, setGalleryPhotos] = useState<string[] | null>(null);
  const [collectorCodeModalVisible, setCollectorCodeModalVisible] = useState(false);
  const [rejectDialogVisible, setRejectDialogVisible] = useState(false);
  const [speciesList, setSpeciesList] = useState<Species[]>([]);

  // "review" (owner + pending), "readonly" (owner + rejected) or "normal":
  // deduced from the point itself, not from a route param, so every way of
  // reaching this screen behaves the same.
  const mode = point && project ? getPointDetailsMode(point.approval_status, project.collaboration_role) : "normal";
  const isReviewMode = mode === "review";

  const resolvedId = project ? resolveManifestId(project) : null;
  const isCustom = resolvedId === "custom";
  const isOfficial = resolvedId !== null && !isCustom;

  // Load species for official protocols
  useEffect(() => {
    const loadSpecies = async () => {
      if (isOfficial && point) {
        try {
          const species = await getSpeciesByPoint(point.id);
          setSpeciesList(species || []);
        } catch (error) {
          console.error("Error loading species:", error);
          setSpeciesList([]);
        }
      }
    };
    loadSpecies();
  }, [point, isOfficial]);

  // Official-protocol (paisageo) modules, resolved the same way custom
  // modules already were below: through the manifest registered in the
  // kernel, not hardcoded per-module imports. Each module's own
  // `.deserialize()` is the single source of truth for its "no data yet"
  // shape (e.g. soil's `{ mode: "simple" }`), same fallback the collection
  // screen's loadData (form.tsx) already relies on for a missing point_module.
  const officialManifest = useMemo(() => {
    if (!isOfficial || !resolvedId) return null;
    return registry.getProtocol(resolvedId) ?? null;
  }, [isOfficial, resolvedId, registry]);

  const officialModuleData = useMemo<Record<string, unknown>>(() => {
    if (!officialManifest) return {};
    const result: Record<string, unknown> = {};
    for (const module of officialManifest.modules) {
      const mod = pointModules.find((m) => m.module_id === module.id);
      try {
        result[module.id] = mod ? module.deserialize(mod.data_json) : module.deserialize(JSON.stringify(null));
      } catch {
        result[module.id] = module.deserialize(JSON.stringify(null));
      }
    }
    return result;
  }, [officialManifest, pointModules]);

  // Renders one official module's read-only card via the registry-dispatched
  // component - mirrors renderModuleCard in form.tsx, but against the
  // separate read-only registry (Fase 5 of the plugin-architecture
  // migration), so the interactive collection renderers stay untouched.
  const renderOfficialModuleCard = (moduleId: string) => {
    const Renderer = readOnlyRendererRegistry.get(moduleId);
    if (!Renderer) return null;
    return <Renderer key={moduleId} value={officialModuleData[moduleId]} language={(currentLanguage as LanguageCode) ?? "pt"} />;
  };

  // Custom-protocol modules, resolved through the same kernel mechanism the
  // collection screen (form.tsx) uses - buildCustomModuleDescriptor turns
  // each section into a real ModuleDescriptor, so field iteration below reads
  // FieldSchema/DynamicGroupRule instead of raw CustomFieldConfig, and this
  // screen no longer needs its own bespoke JSON-merging logic.
  const customModules = useMemo<ModuleDescriptor[]>(() => {
    if (!isCustom || !customProtocol) return [];
    return customProtocol.schema.sections.map(buildCustomModuleDescriptor);
  }, [isCustom, customProtocol]);

  // Deserialized data per module id (kept separate per section, unlike the
  // old flat merge, since field ids are only guaranteed unique within their
  // own section).
  const customModuleData = useMemo<Record<string, Record<string, unknown>>>(() => {
    const result: Record<string, Record<string, unknown>> = {};
    for (const module of customModules) {
      const mod = pointModules.find((m) => m.module_id === module.id);
      if (!mod) {
        result[module.id] = {};
        continue;
      }
      try {
        result[module.id] = module.deserialize(mod.data_json) as Record<string, unknown>;
      } catch {
        result[module.id] = {};
      }
    }
    return result;
  }, [customModules, pointModules]);

  // Load point data
  const loadData = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const pointId = parseInt(id);
      const result = await getPoint(pointId);

      if (!result) {
        console.error(`Point not found. ID: ${id}`);
        alert(t("common.error"), t("surveyView.pointNotFound"));
        router.back();
        return;
      }

      const { point: p, modules } = result;

      // Verify project match if projectId is provided
      if (projectId && Number(p.project_id) !== Number(projectId)) {
        console.error(`Point project mismatch. Expected ${projectId}, got ${p.project_id}`);
        alert(t("common.error"), t("surveyView.pointNotFound"));
        router.back();
        return;
      }

      setPoint(p);
      setPointModules(modules);

      const proj = await getProjectById(p.project_id);
      if (!proj) {
        alert(t("common.error"), t("surveyView.pointNotFound"));
        router.back();
        return;
      }
      setProject(proj);

      if (resolveManifestId(proj) === "custom") {
        try {
          const prot = await getCustomProtocolById(Number(proj.protocol_id));
          setCustomProtocol(prot);
        } catch (e) {
          console.error("Error loading custom protocol def:", e);
        }
      }
    } catch (error) {
      console.error("Error loading survey point:", error);
      alert(t("common.error"), t("surveyView.loadError"));
    } finally {
      setIsLoading(false);
    }
  }, [id, projectId, alert, router, t]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const handleDelete = () => {
    if (!point) return;

    confirm(
      t("surveyView.deletePoint"),
      t("surveyView.deletePointConfirm"),
      async () => {
        try {
          await deletePointPermanently(point);
          clearMapData(point.project_id);
          router.back();
        } catch (error) {
          console.error("Error deleting point:", error);
          alert(t("common.error"), t("surveyView.deleteError"));
        }
      },
      () => {},
      t("common.delete"),
      t("common.cancel"),
      true,
    );
  };

  const handleExportSinglePoint = async () => {
    if (!point) return;
    await run(t("common.exporting"), async () => {
      try {
        const report = await exportPointsPackage([point.id.toString()]);
        if (report.skippedMedia.length > 0) {
          alert(
            t("common.info"),
            t("surveyView.mediaSkippedWarning", { count: report.skippedMedia.length.toString() }),
          );
        } else {
          alert(t("common.success"), t("surveyView.pointSentToOwner"));
        }
      } catch (error) {
        if (error instanceof CollectorCodeRequiredError) {
          setCollectorCodeModalVisible(true);
          return;
        }
        console.error("Error exporting point:", error);
        alert(t("common.error"), t("surveyView.errorSendingPoint"));
      }
    });
  };

  // --- REVIEW MODE (owner opening a pending point from the approvals queue) ---

  const handleApprove = async () => {
    if (!point || !project) return;
    await run(t("common.processing"), async () => {
      try {
        if (!(await updatePointApprovalStatus(point.id, "approved"))) {
          throw new Error("Could not save the approval.");
        }
        // Same cache cleanup the queue does: approval changes what the list/map show.
        clearMapData(project.id);
        // Back to the queue, which reloads on focus.
        router.back();
      } catch (error) {
        console.error("Error approving point:", error);
        alert(t("common.error"), t("pointApproval.errorApproving"));
      }
    });
  };

  const handleConfirmReject = async (reason: string) => {
    if (!point || !project) return;
    await run(t("common.processing"), async () => {
      try {
        if (!(await updatePointApprovalStatus(point.id, "rejected", reason))) {
          throw new Error("Could not save the rejection.");
        }
        clearMapData(project.id);
        setRejectDialogVisible(false);
        router.back();
      } catch (error) {
        console.error("Error rejecting point:", error);
        // The reject dialog has its own Portal: close it and let it leave the
        // screen before the alert, or the alert would render behind it.
        await closeModalThenShow({
          close: () => setRejectDialogVisible(false),
          wait: waitForModalClose,
          show: () => alert(t("common.error"), t("pointApproval.errorRejecting")),
        });
      }
    });
  };

  const handleEdit = () => {
    if (!point || !project || isNavigating) return;
    setIsNavigating(true);

    if (isOfficial) {
      router.push(
        `/survey/form?surveyPointId=${point.id}&projectId=${project.id}&protocolId=${point.protocol_id}` as any,
      );
    } else {
      router.push(
        `/survey/form?surveyPointId=${point.id}&projectId=${project.id}&protocolId=custom&customProtocolDbId=${project.protocol_id}` as any,
      );
    }

    setTimeout(() => setIsNavigating(false), 1000);
  };

  const handleEditLocation = () => {
    if (!point || !project || isNavigating) return;
    setIsNavigating(true);

    router.push(
      `/insert-location?projectId=${project.id}&surveyPointId=${point.id}&latitude=${point.lat}&longitude=${point.lon}&altitude=${point.altitude ?? ""}` as any,
    );

    setTimeout(() => setIsNavigating(false), 1000);
  };

  const handleViewMap = () => {
    if (!project || !point || isNavigating) return;
    setIsNavigating(true);
    router.push(
      `/view-map?projectId=${project.id}&highlightSurveyPointId=${point.id}` as any,
    );
    setTimeout(() => setIsNavigating(false), 1000);
  };

  // Deserializes field values whose editor writes a JSON string inside the
  // field's own value (the whole section is already a JSON blob; these types
  // re-serialize their own list/array within it). Switches on field.renderAs
  // (the original CustomFieldType, preserved by fieldToSchema in
  // modules/custom/manifest.ts), not field.type (the abstracted kernel type).
  const normalizeCustomFieldValue = (field: FieldSchema, rawValue: unknown): unknown => {
    switch (field.renderAs) {
      case "photo_input":
        return parsePhotoUris(rawValue);
      case "tags_input":
        return parseJsonText<any[]>(rawValue as any, [], Array.isArray);
      case "notes_list":
        return parseNoteList(rawValue as string | undefined | null);
      case "audio_notes_input":
        return parseAudioNoteList(rawValue as string | undefined | null);
      case "species_list":
        return parseJsonText<Species[]>(rawValue as any, [], Array.isArray);
      default:
        return rawValue;
    }
  };

  // Renders a custom-protocol field's value as plain text.
  const renderFieldValue = (field: FieldSchema, value: any): string => {
    if (value === null || value === undefined || value === "") return "-";
    switch (field.renderAs) {
      case "checkbox":
      case "tags_input":
        return Array.isArray(value) && value.length > 0 ? value.join(", ") : "-";
      case "yes_no":
        return value === true ? t("common.yes") : value === false ? t("common.no") : "-";
      case "number":
        return field.unit ? `${value} ${field.unit}` : `${value}`;
      case "percentage":
        return `${value}%`;
      case "azimuth": {
        const numValue = typeof value === "number" ? value : Number(value);
        return Number.isFinite(numValue) ? formatAzimuthDisplay(numValue, t) : "-";
      }
      case "rating":
        return value !== null && value !== undefined ? `${value}/${field.max}` : "-";
      default:
        return value?.toString() || "-";
    }
  };

  // Resolves how a field (fixed or a repeatable-group sub-field) should be
  // displayed, including the types that need a dedicated widget instead of
  // plain text (photo, notes, audio, species). Reused both by the top-level
  // field map and by each item of a repeatable group. Takes the
  // ALREADY-NORMALIZED value (normalizeCustomFieldValue is not idempotent for
  // some types - e.g. re-parsing an already-parsed array with parseJsonText
  // would wipe it to the fallback - so callers normalize exactly once).
  const renderCustomFieldDisplay = (field: FieldSchema, value: any, photoInset = 0) => {
    const empty = <AppText>-</AppText>;
    if (field.renderAs === "photo_input") {
      return value.length > 0 ? renderPhotoGrid(value, photoInset) : empty;
    }
    if (field.renderAs === "notes_list") {
      return value.length > 0 ? renderNoteRows(value) : empty;
    }
    if (field.renderAs === "audio_notes_input") {
      return value.length > 0 ? <AudioNoteList audioNotes={value} /> : empty;
    }
    if (field.renderAs === "species_list") {
      return (
        <SpeciesInput
          projectId={project!.id}
          surveyPointId={point!.id}
          value={value}
          onChange={() => {}}
          editable={false}
        />
      );
    }
    return <AppText>{renderFieldValue(field, value)}</AppText>;
  };

  // A field of a custom protocol: a short value sits beside its label, the rest below it.
  const renderCustomField = (field: FieldSchema, value: any, photoInset?: number) => {
    const label = field.label[currentLanguage] ?? field.label.pt;
    if (SHORT_VALUE_TYPES.includes(field.renderAs ?? "")) {
      return <StatRow label={label} value={renderFieldValue(field, value)} />;
    }
    return (
      <View style={styles.field}>
        <AppText variant="small" color="textSecondary">
          {label}
        </AppText>
        {renderCustomFieldDisplay(field, value, photoInset)}
      </View>
    );
  };

  const renderNoteRows = (notes: string[]) => (
    <View style={styles.stack}>
      {notes.map((note, index) => (
        <View
          key={`note-${index}`}
          style={[
            styles.noteBox,
            styles.noteRow,
            { borderColor: tokens.border, backgroundColor: tokens.surfaceRaised },
          ]}
        >
          <View style={[styles.noteBadge, { backgroundColor: tokens.primaryContainer }]}>
            <AppText variant="caption" color="onPrimaryContainer">
              {index + 1}
            </AppText>
          </View>
          <AppText style={styles.flex}>{note}</AppText>
        </View>
      ))}
    </View>
  );

  // Width of the row inside a card: the card minus its padding and border.
  const cardRowWidth =
    gridCardWidth(windowWidth, columns) - 2 * readingDensity.cardPadding - 2 * StyleSheet.hairlineWidth;
  // Width of the row inside the gallery sheet.
  const galleryRowWidth =
    Math.min(windowWidth - 2 * spacing.three, maxWidth.sheet) -
    2 * spacing.three -
    2 * StyleSheet.hairlineWidth;

  const renderThumbnail = (uri: string, index: number, side: number) => (
    <Pressable
      key={`photo-${index}`}
      accessibilityRole="imagebutton"
      accessibilityLabel={`${t("surveyView.photos")} ${index + 1}`}
      onPress={() => setSelectedPhoto(uri)}
    >
      <Image source={{ uri }} style={[styles.thumbnail, { width: side, height: side }]} resizeMode="cover" />
    </Pressable>
  );

  // Photo thumbnail grid, shared between PAISAGEO (point.photos,
  // already normalized in parsedPhotos) and Custom (photo_input field,
  // already normalized by normalizeCustomFieldValue) - both go through
  // parsePhotoUris before reaching here, so they always receive a plain string[].
  // `inset` is the padding of a box around the grid, inside its card.
  const renderPhotoGrid = (uris: string[], inset = 0) => {
    if (uris.length === 0) return null;
    const side = thumbnailSize(cardRowWidth - 2 * inset, THUMBNAIL_GRID);
    return (
      <View style={styles.stack}>
        <View style={styles.photoGrid}>
          {uris.slice(0, PHOTO_GRID_LIMIT).map((uri, index) => renderThumbnail(uri, index, side))}
        </View>
        {uris.length > PHOTO_GRID_LIMIT && (
          <Button
            variant="link"
            label={t("surveyView.viewAllPhotos", { count: uris.length })}
            onPress={() => setGalleryPhotos(uris)}
          />
        )}
      </View>
    );
  };

  if (isLoading) {
    return (
      <View style={[styles.centered, { backgroundColor: tokens.background }]}>
        <Stack.Screen options={{ title: t("common.loading"), headerBackTitle: "" }} />
        <ActivityIndicator size="large" color={tokens.primary} />
        <AppText>{t("common.loading")}</AppText>
      </View>
    );
  }

  if (!point || !project) {
    return (
      <View style={[styles.centered, { backgroundColor: tokens.background }]}>
        <Stack.Screen options={{ title: t("common.error"), headerBackTitle: "" }} />
        <AppText>{t("surveyView.pointNotFound")}</AppText>
      </View>
    );
  }

  const pointLabel = isOfficial ? t("surveyView.point") : t("surveyView.parcela");

  // Derived data for the PAISAGEO session
  const conservationStatus = (officialModuleData["vegetation"] as any)?.conservation_status as string | undefined;
  const isSubstituted = conservationStatus === "substituida";
  const parsedPhotos: string[] = parsePhotoUris(point.photos);
  const actionColor = isDarkMode ? tokens.text : tokens.primary;

  // Review mode: the point is shown read-only and the owner can only decide.
  // (Edit, edit location, delete and send-to-owner are not offered.)
  const reviewActions = [
    {
      icon: "check-circle-outline",
      label: t("pointApproval.approve"),
      onPress: handleApprove,
      color: actionColor,
    },
    {
      icon: "close-circle-outline",
      label: t("pointApproval.reject"),
      onPress: () => setRejectDialogVisible(true),
      color: actionColor,
    },
  ];

  return (
    <>
      <Stack.Screen
        options={{
          title: `${pointLabel} ${point.point_number}`,
          headerBackTitle: "",
        }}
      />
      <OperationProgressBanner operation={operation} />
      {/* This screen is only read: tighter texts and cards, the buttons aside. */}
      <ReadingDensityContext.Provider value>
        {/* The bottom padding clears the floating FAB.Group. */}
        <Screen grid contentStyle={{ paddingBottom: bottomPadding }}>

          {/* REVIEW / READ-ONLY HINT */}
          {mode !== "normal" && (
            <Card style={[gridRowStyle, { backgroundColor: tokens.surfaceRaised }]}>
              <AppText>
                {isReviewMode ? t("pointApproval.reviewHint") : t("pointApproval.readOnlyHint")}
              </AppText>
              {mode === "readonly" && !!point.rejection_reason && (
                <AppText>
                  {t("pointApproval.rejectionReasonShown", { reason: point.rejection_reason })}
                </AppText>
              )}
            </Card>
          )}

          {/* 1. PROJECT INFO CARD */}
          <Card title={project.name}>
            <StatRow label={t("surveyView.createdAt")} value={new Date(point.created_at).toLocaleString()} />
            <StatRow label={t("surveyView.lastUpdated")} value={new Date(point.updated_at).toLocaleString()} />
          </Card>

          {/* LANDSCAPE NAME CARD */}
          {isOfficial && point.generated_name ? (
            <Card style={{ backgroundColor: tokens.primaryContainer }}>
              <AppText variant="caption" color="onPrimaryContainer">
                {t("surveyView.landscapeName")}
              </AppText>
              <AppText variant="subtitle" color="onPrimaryContainer">
                {point.generated_name}
              </AppText>
            </Card>
          ) : null}

          {/* 2. LOCATION CARD */}
          <Card>
            <View style={styles.titleRow}>
              <AppText variant="subtitle" style={styles.flex}>
                {t("location.title")}
              </AppText>
              {/* The map only lists approved/own points, so it can't show a pending or rejected one. */}
              {mode === "normal" && (
                <IconAction
                  icon="map"
                  accessibilityLabel={t("common.map")}
                  onPress={handleViewMap}
                  style={styles.titleAction}
                />
              )}
            </View>
            <StatRow label={t("location.latitude")} value={point.lat.toFixed(6)} />
            <StatRow label={t("location.longitude")} value={point.lon.toFixed(6)} />
            <StatRow
              label={t("location.altitude")}
              value={point.altitude ? `${point.altitude.toFixed(1)} m` : "-"}
            />
            {isOfficial && (
              <StatRow
                label={t("surveyView.pointSize")}
                value={point.point_size ? `${point.point_size} m²` : "-"}
              />
            )}
          </Card>

          {/* ======================================================= */}
          {/* OFFICIAL PROTOCOL CONTENT SECTION                       */}
          {/* ======================================================= */}
          {isOfficial && (
            <>
              {/* 3. VEGETATION CARD */}
              {renderOfficialModuleCard("vegetation")}

              {/* FLORISTIC RECORD CARD */}
              {!isSubstituted && (
                <Card title={t("surveyView.vegSpecies")}>
                  <SpeciesInput
                    projectId={project.id}
                    surveyPointId={point.id}
                    value={speciesList}
                    onChange={() => {}}
                    editable={false}
                  />
                </Card>
              )}

              {/* 4. GEOECOLOGICAL CONSTRAINTS (Geomorphology + Surface Cover +
                  Soil Profile merged into one registry-dispatched card - see
                  GeoecologicalConstraintsModuleReadOnlyRenderer). */}
              {renderOfficialModuleCard("geoecological_constraints")}

              {/* 5. IMPACTS */}
              {renderOfficialModuleCard("impacts")}

              {/* 6. PHOTOS */}
              {parsedPhotos.length > 0 && (
                <Card title={t("surveyView.photos")}>{renderPhotoGrid(parsedPhotos)}</Card>
              )}

              {/* 7. NOTES */}
              {(() => {
                const notesList = parseNoteList(point.additional_notes);
                if (notesList.length === 0) return null;
                return <Card title={t("survey.noteCardTitle")}>{renderNoteRows(notesList)}</Card>;
              })()}

              {/* 8. AUDIO NOTES */}
              {(() => {
                const audioNotes = parseAudioNoteList(point.audio_notes);
                if (audioNotes.length === 0) return null;
                return (
                  <Card title={t("audio.sectionTitle")}>
                    <AudioNoteList audioNotes={audioNotes} />
                  </Card>
                );
              })()}
            </>
          )}

          {/* ======================================================= */}
          {/* CUSTOM PROTOCOL CONTENT SECTION                         */}
          {/* ======================================================= */}
          {isCustom && customModules.map((module, sectionIndex) => {
            const data = customModuleData[module.id] ?? {};

            // Prefab scientific modules attached via moduleRef (e.g.
            // "vegetation") have their own specialized read-only renderer,
            // registered the same way PAISAGEO's is - reuse it instead of
            // the generic per-field display below (which has nothing to
            // iterate anyway, since moduleRef sections have empty `fields`).
            const SharedReadOnlyRenderer = readOnlyRendererRegistry.get(module.id);
            if (SharedReadOnlyRenderer) {
              return (
                <SharedReadOnlyRenderer
                  key={module.id}
                  value={data}
                  language={(currentLanguage as LanguageCode) ?? "pt"}
                />
              );
            }

            const section = customProtocol!.schema.sections[sectionIndex];
            const dynamicGroups = module.schema.dynamic ?? [];
            // A line between the entries of the section.
            const separated = (index: number) =>
              index > 0 ? [styles.separated, { borderTopColor: tokens.border }] : undefined;
            return (
              <Card key={module.id} title={section.title}>
                {section.description && (
                  <AppText justified variant="small" color="textSecondary">
                    {section.description}
                  </AppText>
                )}
                {module.schema.fields.map((field, fieldIndex) => (
                  <View key={field.id} style={separated(fieldIndex)}>
                    {renderCustomField(field, normalizeCustomFieldValue(field, data[field.id]) as any)}
                  </View>
                ))}
                {dynamicGroups.map((group, groupIndex) => {
                  const items = (data[group.groupId] as Record<string, unknown>[] | undefined) ?? [];
                  const groupLabel = group.label?.[currentLanguage] ?? group.label?.pt ?? group.groupId;
                  return (
                    <View
                      key={group.groupId}
                      style={[styles.stack, separated(module.schema.fields.length + groupIndex)]}
                    >
                      <AppText variant="caption" color="textSecondary">
                        {groupLabel}
                      </AppText>
                      {items.length === 0 ? (
                        <AppText>-</AppText>
                      ) : (
                        items.map((item, itemIndex) => (
                          <View
                            key={itemIndex}
                            style={[styles.groupItem, { backgroundColor: tokens.surfaceRaised }]}
                          >
                            <AppText variant="smallBold" color="primarySoft">
                              {groupLabel} {itemIndex + 1}
                            </AppText>
                            {group.itemFields.map((subField) => (
                              <View key={subField.id}>
                                {renderCustomField(
                                  subField,
                                  normalizeCustomFieldValue(subField, item[subField.id]),
                                  readingDensity.cardPadding,
                                )}
                              </View>
                            ))}
                          </View>
                        ))
                      )}
                    </View>
                  );
                })}
              </Card>
            );
          })}
        </Screen>
      </ReadingDensityContext.Provider>

      {/* Rejected points are read-only: no actions at all. */}
      {mode !== "readonly" && (
        <FAB.Group
          open={fabOpen}
          visible
          icon={fabOpen ? "close" : "dots-vertical"}
          color={tokens.onPrimary}
          fabStyle={{ backgroundColor: tokens.primary }}
          actions={busy ? [] : isReviewMode ? reviewActions : [
            {
              icon: "pencil",
              label: t("common.edit"),
              onPress: () => { if (!isNavigating) handleEdit(); },
              color: actionColor,
            },
            {
              icon: "map-marker-radius",
              label: t("surveyView.editLocation"),
              onPress: () => { if (!isNavigating) handleEditLocation(); },
              color: actionColor,
            },
            {
              icon: "delete",
              label: t("common.delete"),
              onPress: handleDelete,
              color: actionColor,
            },
            ...(visibility.exportPointsToOwner
              ? [
                  gateAction(
                    {
                      icon: "send",
                      label: t("surveyView.sendToOwner"),
                      onPress: handleExportSinglePoint,
                      color: actionColor,
                    },
                    zipAvailable,
                    {
                      note: t("common.unavailableInExpoGo"),
                      iconColor: tokens.textSecondary,
                      labelColor: tokens.textSecondary,
                    },
                  ),
                ]
              : []),
          ]}
          onStateChange={({ open }) => setFabOpen(open)}
          theme={{
            colors: {
              primary: tokens.primary,
              onPrimary: tokens.onPrimary,
            },
          }}
        />
      )}

      <RejectPointDialog
        visible={rejectDialogVisible}
        busy={busy}
        onCancel={() => setRejectDialogVisible(false)}
        onConfirm={handleConfirmReject}
      />

      <CollectorCodeModal
        visible={collectorCodeModalVisible}
        onDismiss={() => setCollectorCodeModalVisible(false)}
        onSaved={() => {
          // The export shows alerts: let this modal leave the screen first.
          closeModalThenShow({
            close: () => setCollectorCodeModalVisible(false),
            wait: waitForModalClose,
            show: handleExportSinglePoint,
          });
        }}
      />

      <ModalSheet
        visible={!!galleryPhotos}
        title={`${t("surveyView.photos")} (${galleryPhotos?.length ?? 0})`}
        onDismiss={() => setGalleryPhotos(null)}
        close={{ onPress: () => setGalleryPhotos(null) }}
      >
        <View style={styles.photoGrid}>
          {(galleryPhotos ?? []).map((uri, index) =>
            renderThumbnail(uri, index, thumbnailSize(galleryRowWidth, THUMBNAIL_GRID)),
          )}
        </View>
      </ModalSheet>

      {/* The enlarged photo uses the whole screen. Mounted after the gallery, to open over it. */}
      <Portal>
        <Modal
          visible={!!selectedPhoto}
          onDismiss={() => setSelectedPhoto(null)}
          contentContainerStyle={[styles.viewer, { backgroundColor: tokens.background }]}
        >
          {/* The image covers the backdrop, so the tap that closes is handled here. */}
          <Pressable accessible={false} onPress={() => setSelectedPhoto(null)} style={styles.flex}>
            {selectedPhoto && (
              <Image source={{ uri: selectedPhoto }} style={styles.fullPhoto} resizeMode="contain" />
            )}
          </Pressable>
          <IconAction
            icon="close"
            color="text"
            iconSize={24}
            accessibilityLabel={t("common.close")}
            onPress={() => setSelectedPhoto(null)}
            style={[styles.viewerClose, { backgroundColor: tokens.surface }]}
          />
        </Modal>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, justifyContent: "center", alignItems: "center", gap: spacing.three },
  flex: { flex: 1 },
  stack: { gap: readingDensity.gap },
  field: { gap: spacing.one },
  titleRow: { flexDirection: "row", alignItems: "center" },
  // The touch area is taller than the title and must not stretch its row.
  titleAction: { marginVertical: -spacing.two, marginRight: -spacing.two },
  separated: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: readingDensity.gap },
  groupItem: { borderRadius: radius.small, padding: readingDensity.cardPadding, gap: readingDensity.gap },
  photoGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.two },
  thumbnail: { borderRadius: radius.small },
  viewer: { flex: 1, margin: 0 },
  fullPhoto: { width: "100%", height: "100%" },
  viewerClose: { position: "absolute", top: spacing.two, right: spacing.two, borderRadius: radius.full },
  noteBox: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.small, overflow: "hidden" },
  noteRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.two,
    padding: readingDensity.cardPadding,
  },
  noteBadge: {
    minWidth: spacing.four,
    borderRadius: radius.full,
    paddingHorizontal: spacing.one,
    paddingVertical: spacing.half,
    alignItems: "center",
  },
  audioRow: { flexDirection: "row", alignItems: "center", paddingRight: spacing.three },
  playback: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.two,
    paddingHorizontal: spacing.three,
    paddingBottom: spacing.two,
  },
  digits: { fontVariant: ["tabular-nums"] },
});
