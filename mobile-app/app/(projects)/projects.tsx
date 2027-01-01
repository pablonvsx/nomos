import React, { useState, useCallback } from "react";
import { View, StyleSheet, ActivityIndicator } from "react-native";
import { FAB, IconButton, useTheme as usePaperTheme } from "react-native-paper";
import { useRouter, useFocusEffect, Stack } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as DocumentPicker from "expo-document-picker";
import * as Sharing from "expo-sharing";
import { File, Paths } from "expo-file-system";
import { useAlertDialog } from "@/hooks/use-dialog";
import { useExclusiveOperation } from "@/hooks/use-exclusive-operation";
import { OperationProgressBanner } from "@/components/ui/OperationProgressBanner";
import { columnStyle } from "@/components/ui/Column";
import { ResponsiveList } from "@/components/ui/ResponsiveList";
import { gridWidthStyle } from "@/core/ui/grid";
import { useColumns } from "@/hooks/use-window-class";
import { closeModalThenShow } from "@/core/ui/close-then-show";
import { waitForModalClose } from "@/core/ui/wait-for-modal-close";
import { useI18n } from "@/contexts/i18n-context";
import { Card } from "@/components/ui/Card";
import { AppText } from "@/components/ui/AppText";
import { ChipGroup } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { spacing } from "@/constants/tokens";
import { useTheme } from "@/contexts/theme-context";
import { useTokens } from "@/hooks/use-tokens";

// Internal imports: Database queries and Types
import { getAllProjects } from "@/db/queries/projects";
import {
  getAllCustomProtocols,
  getCustomProtocolById,
  deleteCustomProtocol,
  getProtocolUsageCount,
  createCustomProtocol,
} from "@/db/queries/custom-protocols";
import { Project, CustomProtocol } from "@/types/database";
import { useProtocolRegistry, resolveManifestId } from "@/contexts/protocol-registry-context";
import {
  importProjectConfigPackage,
  InvalidPackageError,
  UnsupportedPackageVersionError,
} from "@/core/project-sharing/project-config-package";
import { getCurrentGoogleAccount } from "@/core/google-auth/google-auth-service";
import { gateAction } from "@/core/platform/gate-action";
import { driveAvailable } from "@/core/platform/native-features";
import { GoogleConnectionModal } from "@/components/google-account/GoogleConnectionModal";
import { RestoreProjectsModal } from "@/components/drive-sync/RestoreProjectsModal";
import type { RestoreResult } from "@/core/drive-sync/restore-service";
import { refreshAfterImport } from "@/core/project-sharing/refresh-after-import";
import { validateImportedProtocol } from "@/modules/custom/protocol-validation";

export default function ProjectsScreen() {
  const router = useRouter();
  const tokens = useTokens();
  const columns = useColumns();
  const { isDarkMode } = useTheme();
  // Only for the disabled color, which the Paper theme derives from the tokens.
  const paperTheme = usePaperTheme();
  const actionColor = isDarkMode ? tokens.text : tokens.primary;
  const insets = useSafeAreaInsets();
  const { alert, confirm } = useAlertDialog();
  const { t, currentLanguage } = useI18n();
  // One long operation at a time (import/export): shows a banner and ignores re-taps.
  const { operation, busy, run } = useExclusiveOperation();
  const registry = useProtocolRegistry();
  const lang = (currentLanguage as string) ?? "pt";
  // How an action that needs a missing native module is drawn (Expo Go).
  const unavailable = {
    note: t("common.unavailableInExpoGo"),
    iconColor: paperTheme.colors.onSurfaceDisabled,
    labelColor: tokens.textSecondary,
  };

  // State Management
  const [activeTab, setActiveTab] = useState<"projects" | "protocols">(
    "projects",
  );
  const [projects, setProjects] = useState<Project[]>([]);
  const [customProtocols, setCustomProtocols] = useState<CustomProtocol[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [projectFabOpen, setProjectFabOpen] = useState(false);
  const [protocolFabOpen, setProtocolFabOpen] = useState(false);
  const [protocolNames, setProtocolNames] = useState<Record<string, string>>(
    {},
  );
  const [driveConnectionModalVisible, setDriveConnectionModalVisible] = useState(false);
  const [pendingDriveIntent, setPendingDriveIntent] = useState<(() => void) | null>(null);
  const [restoreProjectsModalVisible, setRestoreProjectsModalVisible] = useState(false);
  const [protocolThemes, setProtocolThemes] = useState<Record<string, string>>(
    {},
  );

  // 1. Function to fetch data from SQLite
  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [projectsData, protocolsData] = await Promise.all([
        getAllProjects(),
        getAllCustomProtocols(),
      ]);
      setProjects(projectsData);
      setCustomProtocols(protocolsData);

      // Load protocol names and themes for display
      const names: Record<string, string> = {};
      const themes: Record<string, string> = {};
      for (const project of projectsData) {
        if (resolveManifestId(project) === "custom" && project.protocol_id) {
          try {
            const protocol = await getCustomProtocolById(
              Number(project.protocol_id),
            );
            if (protocol) {
              names[project.protocol_id] = protocol.name;
              themes[project.protocol_id] = protocol.theme;
            }
          } catch (e) {
            console.error("Error loading protocol name:", e);
          }
        } else {
          const manifest = registry.getProtocol(project.protocol_id);
          names[project.protocol_id] = manifest?.name[lang] ?? project.protocol_id;
          themes[project.protocol_id] =
            manifest?.theme?.[lang] ?? project.protocol_id;
        }
      }
      setProtocolNames(names);
      setProtocolThemes(themes);
    } catch (error) {
      console.error("Error loading projects/protocols:", error);
      alert(t("common.error"), t("projectsList.loadError"));
    } finally {
      setIsLoading(false);
    }
  }, [alert, t]);

  // 2. Lifecycle Hook: Refreshes data when screen comes into focus
  // Essential for updating the list after creating a new project and returning here
  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  // 2. Protocol actions
  const handleEditProtocol = async (protocolId: number) => {
    const usageCount = await getProtocolUsageCount(protocolId);

    if (usageCount > 0) {
      alert(
        t("protocol.inUse"),
        t("protocol.inUseMessage").replace("{count}", usageCount.toString()),
      );
      return;
    }

    router.push(`/protocol/builder?id=${protocolId}` as any);
  };

  const handleDeleteProtocol = async (protocol: CustomProtocol) => {
    const usageCount = await getProtocolUsageCount(protocol.id);

    if (usageCount > 0) {
      alert(
        t("protocol.inUse"),
        t("protocol.inUseDeleteMessage").replace(
          "{count}",
          usageCount.toString(),
        ),
      );
      return;
    }

    confirm(
      t("protocol.deleteProtocol"),
      t("protocol.deleteProtocolConfirm").replace("{name}", protocol.name),
      async () => {
        try {
          await deleteCustomProtocol(protocol.id);
          loadData();
          alert(t("common.success"), t("protocol.protocolDeleted"));
        } catch (error) {
          console.error("Error deleting protocol:", error);
          alert(t("common.error"), t("protocol.deleteError"));
        }
      },
      () => {},
      t("common.delete"),
      t("common.cancel"),
    );
  };

  const handleExportProtocol = (protocol: CustomProtocol) =>
    run(t("common.exporting"), async () => {
    try {
      const exportData = {
        name: protocol.name,
        theme: protocol.theme,
        description: protocol.description,
        collection_instructions: protocol.collection_instructions,
        schema: {
          ...protocol.schema,
          metadata: {
            ...protocol.schema.metadata,
            version: protocol.schema.metadata?.version || "1.0",
            exported_at: new Date().toISOString(),
          },
        },
      };

      const timestamp = new Date()
        .toISOString()
        .replace(/[:.]/g, "-")
        .slice(0, -5);
      const sanitizedName = protocol.name.replace(/[^a-z0-9]/gi, "_");
      const fileName = `${sanitizedName}_protocol_${timestamp}.json`;

      const tempFile = new File(Paths.cache, fileName);
      await tempFile.write(JSON.stringify(exportData, null, 2));

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(tempFile.uri, {
          mimeType: "application/json",
          dialogTitle: t("protocol.exportProtocol"),
        });
      }

      alert(t("common.success"), t("protocol.protocolExported"));
    } catch (error) {
      console.error("Error exporting protocol:", error);
      alert(t("common.error"), t("protocol.errorExportingProtocol"));
    }
  });

  const handleImportProject = () =>
    run(t("common.importing"), async () => {
    try {
      const result = await importProjectConfigPackage();
      if (!result) return;

      const { projectId, created } = result;
      // Refetch before telling the user it worked: the picker does not change
      // focus, so nothing else would refresh the list.
      await refreshAfterImport({ clearMapData: () => {}, reload: loadData });
      alert(
        t("common.success"),
        created
          ? t("projectsList.projectImported")
          : t("projectsList.projectAlreadyExists"),
        () => router.push(`/project-details/${projectId}` as any),
      );
    } catch (error) {
      console.error("Error importing project:", error);
      if (error instanceof UnsupportedPackageVersionError) {
        alert(t("common.error"), t("projectsList.configPackageFormatMismatch"));
      } else if (error instanceof InvalidPackageError) {
        alert(t("common.error"), t("projectsList.invalidConfigPackageFile"));
      } else {
        alert(t("common.error"), t("projectsList.errorImportingProject"));
      }
    }
  });

  const handleRestoreFromDrive = () => {
    if (!getCurrentGoogleAccount()) {
      setPendingDriveIntent(() => handleRestoreFromDrive);
      setDriveConnectionModalVisible(true);
      return;
    }
    setRestoreProjectsModalVisible(true);
  };

  // Called by RestoreProjectsModal AFTER it has closed itself and waited for
  // its exit animation, so this alert is not stacked behind it. Warnings are
  // merged into the one alert: showDialog replaces the current dialog, so
  // consecutive alerts would hide each other.
  const handleProjectRestored = (result: RestoreResult) => {
    loadData();

    const summary =
      t("driveRestore.restoreSummary", {
        imported: result.imported.toString(),
        mediaDownloaded: result.mediaDownloaded.toString(),
      }) +
      (result.duplicatesSkipped > 0
        ? "\n" + t("driveRestore.duplicatesSkippedWarning", { count: result.duplicatesSkipped.toString() })
        : "");
    const warnings = [
      result.ownerEmailWarning ? t("driveRestore.ownerEmailWarning") : null,
      result.activeClassificationWarning ? t("driveRestore.activeClassificationWarning") : null,
    ].filter((message): message is string => message !== null);

    alert(t("common.success"), [summary, ...warnings].join("\n\n"), () =>
      router.push(`/project-details/${result.projectId}` as any),
    );
  };

  const handleImportProtocol = () =>
    run(t("common.importing"), async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/json", "text/plain", "*/*"],
        copyToCacheDirectory: true,
      });

      if (result.assets && result.assets.length > 0) {
        const fileAsset = result.assets[0];

        const response = await fetch(fileAsset.uri);
        const content = await response.text();
        const importedData = JSON.parse(content);

        // Invalid file shape, or a repeatable group nested inside another one.
        const validation = validateImportedProtocol(importedData);
        if (!validation.ok) {
          alert(t("common.error"), t(validation.error.key, validation.error.params));
          return;
        }

        confirm(
          t("protocol.importProtocol"),
          t("protocol.importProtocolConfirm").replace(
            "{{name}}",
            importedData.name,
          ),
          () =>
            run(t("common.importing"), async () => {
              try {
                await createCustomProtocol(
                  importedData.name,
                  importedData.schema,
                  importedData.theme || "",
                  importedData.description || "",
                  importedData.collection_instructions || "",
                );
                loadData();
                alert(t("common.success"), t("protocol.protocolImported"));
              } catch (error) {
                console.error("Error creating imported protocol:", error);
                alert(t("common.error"), t("protocol.errorImportingProtocol"));
              }
            }),
          () => {},
          t("common.import"),
          t("common.cancel"),
        );
      }
    } catch (error) {
      console.error("Error importing protocol:", error);
      alert(t("common.error"), t("protocol.errorImportingProtocol"));
    }
  });

  // 3. Component to render each project item in the list
  const renderProjectCard = ({ item }: { item: Project }) => {
    const handlePress = () => {
      router.push(`/project-details/${item.id}` as any);
    };

    const isNative = resolveManifestId(item) !== "custom";

    return (
      <Card title={item.name} onPress={handlePress}>
        {/* Metadata Section */}
        <View>
          <AppText variant="small" color="textSecondary">
            {t("projectsList.protocol")}{" "}
            <AppText variant="smallBold">{protocolNames[item.protocol_id] || item.protocol_id}</AppText>
          </AppText>
          <AppText variant="small" color="textSecondary">
            {t("projectsList.theme")}{" "}
            <AppText variant="smallBold">{protocolThemes[item.protocol_id] || item.protocol_id}</AppText>
          </AppText>
        </View>

        {/* Updated-at + origin badge share one compact row so the badge
            no longer competes with the title for header space. */}
        <View style={styles.footerRow}>
          <AppText variant="small" color="textSecondary" style={styles.dateText}>
            {t("projectsList.updatedAt")} {new Date(item.last_updated).toLocaleDateString()}
          </AppText>

          {/* Origin label indicating the protocol's origin, not its
              specific name (already shown above): "Nomos" for any
              native/built-in protocol (Paisageo today, more may be added
              later), "Personalizado" for protocols the user created
              themselves. Plain colored text (no Chip/pill) so it reads
              at the same size as the updated-at text next to it. */}
          <AppText variant="smallBold" color={isNative ? "primary" : "primarySoft"}>
            {isNative ? t("projectsList.native") : t("projectsList.custom")}
          </AppText>
        </View>
      </Card>
    );
  };

  // 4. Component to render each protocol item in the list
  const renderProtocolCard = ({ item }: { item: CustomProtocol }) => {
    const sectionCount = item.schema.sections.length;
    const fieldCount = item.schema.sections.reduce(
      (acc, section) => acc + section.fields.length,
      0,
    );

    return (
      <Card title={item.name}>
        {item.theme ? <AppText color="textSecondary">{item.theme}</AppText> : null}
        {item.description ? <AppText justified color="textSecondary">{item.description}</AppText> : null}

        <AppText variant="small" color="textSecondary">
          {sectionCount}{" "}
          {sectionCount === 1 ? t("protocol.sectionSingular") : t("protocol.sectionPlural")} • {fieldCount}{" "}
          {fieldCount === 1 ? t("protocol.fieldSingular") : t("protocol.fieldPlural")}
        </AppText>

        <View style={styles.actions}>
          <IconButton
            accessibilityLabel={t("common.export")}
            icon="export"
            size={20}
            onPress={() => handleExportProtocol(item)}
          />
          <IconButton
            accessibilityLabel={t("common.edit")}
            icon="pencil"
            size={20}
            onPress={() => handleEditProtocol(item.id)}
          />
          <IconButton
            accessibilityLabel={t("common.delete")}
            icon="delete"
            size={20}
            onPress={() => handleDeleteProtocol(item)}
          />
        </View>
      </Card>
    );
  };

  const isProjectsTab = activeTab === "projects";

  return (
    <View style={[styles.container, { backgroundColor: tokens.background }]}>
      {/* Stack Header Configuration */}
      <Stack.Screen
        options={{ title: t("projectsList.title"), headerBackTitle: "" }}
      />

      <View style={[styles.tabsContainer, columns === 2 && gridWidthStyle]}>
        <ChipGroup
          options={[
            { value: "projects", label: t("projectsList.tabProjects") },
            { value: "protocols", label: t("projectsList.tabProtocols") },
          ]}
          value={activeTab}
          onChange={setActiveTab}
        />
      </View>

      <OperationProgressBanner operation={operation} />

      {/* Main Content List */}
      <View style={styles.content}>
        {isLoading ? (
          <ActivityIndicator size="large" style={styles.loader} color={tokens.primary} />
        ) : isProjectsTab ? (
          <ResponsiveList
            data={projects}
            keyExtractor={(item) => item.id.toString()}
            renderItem={renderProjectCard}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              <EmptyState title={t("projectsList.noProjects")} message={t("projectsList.emptyTip")} />
            }
          />
        ) : (
          <ResponsiveList
            data={customProtocols}
            keyExtractor={(item) => item.id.toString()}
            renderItem={renderProtocolCard}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              <EmptyState title={t("protocol.noProtocolsYet")} message={t("protocol.createFirstProtocol")} />
            }
          />
        )}
      </View>

      {/* Same FAB.Group in both tabs (only the actions change) so the button
          never jumps position when switching tabs - FAB.Group already
          positions itself correctly using the safe-area inset plus its own
          internal margin, so no custom `style`/`bottom` override is needed
          or should be added here. */}
      <FAB.Group
        open={isProjectsTab ? projectFabOpen : protocolFabOpen}
        visible
        icon={(isProjectsTab ? projectFabOpen : protocolFabOpen) ? "close" : "plus"}
        color={tokens.onPrimary}
        fabStyle={{ backgroundColor: tokens.primary }}
        // Hidden while an import/export runs: it is the trigger, so this is what prevents double taps.
        actions={
          busy
            ? []
            : isProjectsTab
            ? [
                {
                  icon: "folder-plus",
                  label: t("projectsList.newProject"),
                  onPress: () => router.push("/project/new"),
                  color: actionColor,
                },
                {
                  icon: "import",
                  label: t("projectsList.importProject"),
                  onPress: handleImportProject,
                  color: actionColor,
                },
                gateAction(
                  {
                    icon: "cloud-download",
                    label: t("driveRestore.restoreAction"),
                    onPress: handleRestoreFromDrive,
                    color: actionColor,
                  },
                  driveAvailable,
                  unavailable,
                ),
              ]
            : [
                {
                  icon: "file-document-plus",
                  label: t("protocol.createProtocol"),
                  onPress: () => router.push("/protocol/builder"),
                  color: actionColor,
                },
                {
                  icon: "import",
                  label: t("protocol.importProtocol"),
                  onPress: handleImportProtocol,
                  color: actionColor,
                },
              ]
        }
        onStateChange={({ open }) =>
          isProjectsTab ? setProjectFabOpen(open) : setProtocolFabOpen(open)
        }
      />

      <View
        pointerEvents="none"
        style={{
          height: insets.bottom,
        }}
      />

      {/* Google Connection Modal (Fase 7) - triggered when restoring from Drive without a connected account */}
      <GoogleConnectionModal
        visible={driveConnectionModalVisible}
        onDismiss={() => {
          setDriveConnectionModalVisible(false);
          setPendingDriveIntent(null);
        }}
        onConnected={() => {
          // The resumed action may open another modal/dialog: wait for this one to be gone.
          const intent = pendingDriveIntent;
          setPendingDriveIntent(null);
          closeModalThenShow({
            close: () => setDriveConnectionModalVisible(false),
            wait: waitForModalClose,
            show: () => intent?.(),
          });
        }}
      />

      {/* Restore Projects Modal (Fase 7) */}
      <RestoreProjectsModal
        visible={restoreProjectsModalVisible}
        onDismiss={() => setRestoreProjectsModalVisible(false)}
        onRestored={handleProjectRestored}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  tabsContainer: {
    ...columnStyle,
    paddingHorizontal: spacing.three,
    paddingTop: spacing.three,
    paddingBottom: spacing.two,
  },
  content: {
    flex: 1,
  },
  listContent: {
    ...columnStyle,
    padding: spacing.three,
    paddingTop: spacing.two,
    // Room for the floating button.
    paddingBottom: 96,
    gap: spacing.three,
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.two,
  },
  dateText: {
    flex: 1,
    fontStyle: "italic",
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  loader: {
    marginTop: 50,
  },
});
