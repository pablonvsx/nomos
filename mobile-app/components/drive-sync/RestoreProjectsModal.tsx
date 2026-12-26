import React, { useEffect, useState } from "react";

import { RestoreSheets, type RestorableItem } from "@/components/drive-sync/RestoreSheets";
import {
  getUsedDriveFolderIds,
  listOwnNomosProjectFolders,
  getManifest,
} from "@/core/drive-sync/project-drive-service";
import { restoreOwnProjectFromDrive, type RestoreResult } from "@/core/drive-sync/restore-service";
import { describeRestoreError } from "@/core/drive-sync/restore-error-messages";
import type { DriveFile } from "@/core/drive-sync/drive-api-client";
import { useI18n } from "@/contexts/i18n-context";
import { isNetworkTimeoutError } from "@/core/net/network-timeout";
import { runThenCloseAndShow } from "@/core/ui/close-then-show";
import { waitForModalClose } from "@/core/ui/wait-for-modal-close";

interface RestorableProject {
  folder: DriveFile;
  projectName: string;
}

const toItem = (project: RestorableProject): RestorableItem => ({
  id: project.folder.id,
  name: project.projectName,
});

interface RestoreProjectsModalProps {
  visible: boolean;
  onDismiss: () => void;
  /** Called once the restore succeeded, AFTER this modal closed itself and its exit animation finished - so the caller can show its summary dialog without it stacking behind this modal. */
  onRestored: (result: RestoreResult) => void;
}

export const RestoreProjectsModal: React.FC<RestoreProjectsModalProps> = ({
  visible,
  onDismiss,
  onRestored,
}) => {
  const { t } = useI18n();

  const [isLoadingList, setIsLoadingList] = useState(false);
  const [projects, setProjects] = useState<RestorableProject[]>([]);
  const [selected, setSelected] = useState<RestorableProject | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setError(null);
    setSelected(null);
    setIsLoadingList(true);

    (async () => {
      try {
        const [folders, usedIds] = await Promise.all([
          listOwnNomosProjectFolders(),
          getUsedDriveFolderIds(),
        ]);
        const remaining = folders.filter((f) => !usedIds.has(f.id));

        const withNames = await Promise.all(
          remaining.map(async (folder) => {
            try {
              const manifest = await getManifest(folder.id);
              return { folder, projectName: manifest.project_name };
            } catch {
              return { folder, projectName: folder.name };
            }
          }),
        );
        setProjects(withNames);
      } catch (err) {
        console.error("Error listing Drive project folders:", err);
        setError(
          isNetworkTimeoutError(err)
            ? t("common.slowConnection")
            : err instanceof Error
              ? err.message
              : t("driveRestore.errorRestoring"),
        );
      } finally {
        setIsLoadingList(false);
      }
    })();
  }, [visible]);

  const handleRestore = async () => {
    if (!selected || isRestoring) return;
    setIsRestoring(true);
    setError(null);
    try {
      await runThenCloseAndShow({
        run: () => restoreOwnProjectFromDrive(selected.folder.id),
        // Success: close both the choice dialog and the modal, wait for them
        // to leave the screen, and only then let the caller show its summary
        // (otherwise it renders behind them - Paper stacks Portals in mount order).
        close: () => {
          setSelected(null);
          onDismiss();
        },
        wait: waitForModalClose,
        showOnSuccess: onRestored,
        // Failure: never close - the message below is the only place the
        // person sees why it failed (audit finding CRÍTICO 2). Unmapped errors
        // keep their technical detail instead of a generic sentence (audit
        // finding IMPORTANTE 2).
        onError: (err) => {
          console.error("Error restoring project from Drive:", err);
          const { key, technicalDetail } = describeRestoreError(err);
          setError(
            technicalDetail
              ? t("driveRestore.errorRestoringWithDetail", { detail: technicalDetail })
              : t(key),
          );
        },
      });
    } catch (err) {
      // The restore itself succeeded; the caller's dialog/navigation failed.
      console.error("Error after restoring project from Drive:", err);
    } finally {
      setIsRestoring(false);
    }
  };

  // Closing mid-restore would leave it running with nobody to show the result to.
  const handleDismiss = () => {
    if (!isRestoring) onDismiss();
  };

  return (
    <RestoreSheets
      visible={visible}
      loading={isLoadingList}
      items={projects.map(toItem)}
      selected={selected ? toItem(selected) : null}
      restoring={isRestoring}
      error={error}
      onSelect={(id) => setSelected(projects.find((project) => project.folder.id === id) ?? null)}
      onCancelSelection={() => setSelected(null)}
      onRestore={handleRestore}
      onDismiss={handleDismiss}
    />
  );
};
