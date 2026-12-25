import React, { useState, useEffect } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { opacity, radius, size, spacing } from "@/constants/tokens";
import { useI18n } from "@/contexts/i18n-context";
import { useAlertDialog } from "@/hooks/use-dialog";
import { useTokens } from "@/hooks/use-tokens";

interface PhotoData {
  uri: string;
  timestamp: number;
}

interface Props {
  value?: any; // JSON string of PhotoData[] (or a raw array, for the custom-protocol module path)
  onChange: (value: string) => void;
  maxPhotos?: number;
}

// Drops entries with a non-string uri, e.g. leftover records corrupted by
// binding a raw array to the SQLite "photos" column before onChange was
// fixed to always serialize to JSON.
function sanitizePhotos(raw: any[]): PhotoData[] {
  return raw.filter(
    (p): p is PhotoData => typeof p?.uri === "string" && p.uri.length > 0,
  );
}

export default function PhotoInput({ value, onChange, maxPhotos = 10 }: Props) {
  const tokens = useTokens();
  const { t } = useI18n();
  const { alert, confirm } = useAlertDialog();
  const [photos, setPhotos] = useState<PhotoData[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });

  // Load initial data
  useEffect(() => {
    // Handle if value is already an array (custom protocol modules keep it in memory)
    if (Array.isArray(value)) {
      setPhotos(sanitizePhotos(value));
      return;
    }

    // Legacy/corrupted values ("undefined", "null", "") are treated as no photos
    if (!value || value === "undefined" || value === "null") {
      setPhotos([]);
      return;
    }

    if (typeof value === "string") {
      try {
        const parsed = JSON.parse(value);
        setPhotos(Array.isArray(parsed) ? sanitizePhotos(parsed) : []);
      } catch (e) {
        console.error("Error parsing photo data:", e);
        setPhotos([]);
      }
    } else {
      setPhotos([]);
    }
  }, [value]);

  // Sync to parent as a JSON string, matching the other list fields
  // (AudioNotesInput, NotesListInput) and the "photos" TEXT column contract.
  const updateParent = (newPhotos: PhotoData[]) => {
    setPhotos(newPhotos);
    onChange(JSON.stringify(newPhotos));
  };

  // Request permissions
  const requestPermissions = async (type: "camera" | "library") => {
    if (type === "camera") {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== "granted") {
        alert(
          t("survey.permissionDenied"),
          t("survey.cameraPermissionMsg"),
        );
        return false;
      }
    } else {
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        alert(
          t("survey.permissionDenied"),
          t("survey.galleryPermissionMsg"),
        );
        return false;
      }
    }
    return true;
  };

  // Take photo with camera
  const takePhoto = async () => {
    const hasPermission = await requestPermissions("camera");
    if (!hasPermission) return;

    try {
      setIsProcessing(true);
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        quality: 0.8,
        allowsEditing: false,
        exif: false,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        const newPhoto: PhotoData = {
          uri: result.assets[0].uri,
          timestamp: Date.now(),
        };
        updateParent([...photos, newPhoto]);
      }
    } catch (error) {
      console.error("Error taking photo:", error);
      alert(t("common.error"), t("survey.cameraError"));
    } finally {
      setIsProcessing(false);
    }
  };

  // Pick photo(s) from gallery
  const pickPhoto = async () => {
    const hasPermission = await requestPermissions("library");
    if (!hasPermission) return;

    try {
      setIsProcessing(true);
      setProgress({ current: 0, total: 0 });
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.8,
        allowsMultipleSelection: true,
        exif: false,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        // The native picker already returns all photos ready at once (it doesn't
        // expose per-photo progress during its internal compression), so we
        // attach them one by one with a small pause between each so the
        // progress bar is visible instead of jumping instantly.
        const total = result.assets.length;
        setProgress({ current: 0, total });
        const accumulated: PhotoData[] = [...photos];
        for (let i = 0; i < result.assets.length; i++) {
          accumulated.push({ uri: result.assets[i].uri, timestamp: Date.now() });
          setPhotos([...accumulated]);
          setProgress({ current: i + 1, total });
          if (i < result.assets.length - 1) {
            await new Promise((resolve) => setTimeout(resolve, 60));
          }
        }
        onChange(JSON.stringify(accumulated));
      }
    } catch (error) {
      console.error("Error picking photo:", error);
      alert(t("common.error"), t("survey.galleryError"));
    } finally {
      setIsProcessing(false);
      setProgress({ current: 0, total: 0 });
    }
  };

  // Remove photo
  const removePhoto = (index: number) => {
    confirm(
      t("survey.removePhoto"),
      t("survey.removePhotoConfirm"),
      () => {
        const newPhotos = photos.filter((_, i) => i !== index);
        updateParent(newPhotos);
      },
      undefined,
      t("common.remove"),
      t("common.cancel"),
      true,
    );
  };

  return (
    <View style={styles.container}>
      {/* Action Buttons */}
      <View style={styles.buttonRow}>
        <Button
          variant="secondary"
          icon="camera"
          label={t("survey.takePhoto")}
          onPress={takePhoto}
          disabled={isProcessing}
          style={styles.button}
        />
        <Button
          variant="secondary"
          icon="image"
          label={t("survey.gallery")}
          onPress={pickPhoto}
          disabled={isProcessing}
          style={styles.button}
        />
      </View>

      {/* Loading / progress indicator while attaching photo(s) */}
      {isProcessing ? (
        <View style={styles.progress}>
          {/* The total is unknown until the picker hands the photos over. */}
          {progress.total > 0 ? (
            <ProgressBar fraction={progress.current / progress.total} />
          ) : (
            <ActivityIndicator color={tokens.primary} />
          )}
          <AppText variant="small" color="textSecondary" style={styles.counter}>
            {progress.total > 0
              ? t("survey.attachingPhotos", { current: progress.current, total: progress.total })
              : t("survey.loadingPhotos")}
          </AppText>
        </View>
      ) : (
        /* Photo Counter */
        <AppText variant="small" color="textSecondary" style={styles.counter}>
          {photos.length}{" "}
          {photos.length === 1
            ? t("survey.photoAttached")
            : t("survey.photosAttached")}
        </AppText>
      )}

      {/* Photo Grid */}
      {photos.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={true}
          contentContainerStyle={styles.photoRow}
        >
          {photos.map((photo, index) => (
            <View
              key={`${photo.timestamp}-${index}`}
              style={[styles.photoBox, { borderColor: tokens.border }]}
            >
              <Image source={{ uri: photo.uri }} style={styles.photo} resizeMode="cover" />
              {/* Kept inside the thumbnail: Android ignores touches outside the parent. */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("survey.removePhoto")}
                onPress={() => removePhoto(index)}
                style={({ pressed }) => [styles.remove, pressed && { opacity: opacity.pressed }]}
              >
                <View style={[styles.removeCircle, { backgroundColor: tokens.surface }]}>
                  <MaterialCommunityIcons name="close" size={20} color={tokens.danger} />
                </View>
              </Pressable>
            </View>
          ))}
        </ScrollView>
      )}

      {photos.length === 0 && (
        <EmptyState title={t("survey.noPhotos")} message={t("survey.useButtonsToAdd")} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.two,
  },
  buttonRow: {
    flexDirection: "row",
    gap: spacing.two,
  },
  button: {
    flex: 1,
  },
  progress: {
    gap: spacing.two,
  },
  counter: {
    textAlign: "center",
  },
  photoRow: {
    gap: spacing.two,
  },
  photoBox: {
    width: 150,
    height: 150,
    borderRadius: radius.small,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  photo: {
    width: "100%",
    height: "100%",
  },
  remove: {
    position: "absolute",
    top: 0,
    right: 0,
    width: size.control,
    height: size.control,
    alignItems: "center",
    justifyContent: "center",
  },
  removeCircle: {
    width: spacing.five,
    height: spacing.five,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
});
