import React, { useState, useEffect, useRef, useCallback } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import {
  useAudioRecorder,
  useAudioRecorderState,
  createAudioPlayer,
  setAudioModeAsync,
  requestRecordingPermissionsAsync,
  RecordingPresets,
} from "expo-audio";
import type { AudioPlayer } from "expo-audio";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { IconAction } from "@/components/ui/IconAction";
import { radius, size, spacing } from "@/constants/tokens";
import { useI18n } from "@/contexts/i18n-context";
import { useAlertDialog } from "@/hooks/use-dialog";
import { useTokens } from "@/hooks/use-tokens";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AudioNoteData {
  uri: string;
  duration: number; // seconds (float)
  timestamp: number; // ms since epoch
}

interface AudioNotesInputProps {
  value: string; // JSON string of AudioNoteData[]
  onChange: (value: string) => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function parseAudioNotes(raw: string): AudioNoteData[] {
  if (!raw || raw === "" || raw === "null" || raw === "[]") return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.filter((n) => n?.uri);
  } catch {
    /* ignore */
  }
  return [];
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function AudioNotesInput({ value, onChange }: AudioNotesInputProps) {
  const tokens = useTokens();
  const { t } = useI18n();
  const { alert, confirm } = useAlertDialog();

  // Parsed note list
  const notes = parseAudioNotes(value);

  // ── Recorder (hook-managed lifecycle) ──
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 500);

  // ── Playback state ──
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);
  const [isLoadingSound, setIsLoadingSound] = useState(false);
  const playerRef = useRef<AudioPlayer | null>(null);

  // ── Cleanup player on unmount ──
  useEffect(() => {
    return () => {
      if (playerRef.current) {
        playerRef.current.remove();
        playerRef.current = null;
      }
    };
  }, []);

  const releasePlayer = useCallback(() => {
    if (playerRef.current) {
      playerRef.current.remove();
      playerRef.current = null;
    }
    setPlayingIndex(null);
  }, []);

  // ── Request microphone permission ──
  const requestMicPermission = async (): Promise<boolean> => {
    const { granted } = await requestRecordingPermissionsAsync();
    if (!granted) {
      alert(
        t("survey.permissionDenied"),
        t("audio.microphonePermissionMsg"),
      );
      return false;
    }
    return true;
  };

  // ── Start recording ──
  const handleStartRecording = async () => {
    const hasPermission = await requestMicPermission();
    if (!hasPermission) return;

    try {
      releasePlayer();
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (err) {
      console.error("Error starting recording:", err);
      alert(t("common.error"), t("audio.recordError"));
    }
  };

  // ── Stop recording ──
  const handleStopRecording = async () => {
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });

      const uri = recorder.uri;
      if (!uri) throw new Error("No URI returned from recording");

      const duration = recorder.currentTime; // seconds

      const newNote: AudioNoteData = {
        uri,
        duration,
        timestamp: Date.now(),
      };
      onChange(JSON.stringify([...notes, newNote]));
    } catch (err) {
      console.error("Error stopping recording:", err);
      alert(t("common.error"), t("audio.recordError"));
    }
  };

  // ── Play / Pause ──
  const handlePlayNote = useCallback(
    async (index: number) => {
      if (playingIndex === index) {
        releasePlayer();
        return;
      }

      releasePlayer();

      const note = notes[index];
      if (!note?.uri) return;

      setIsLoadingSound(true);
      try {
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });

        const player = createAudioPlayer({ uri: note.uri });
        player.addListener("playbackStatusUpdate", (status) => {
          if (status.didJustFinish) {
            player.remove();
            if (playerRef.current === player) playerRef.current = null;
            setPlayingIndex(null);
          }
        });
        playerRef.current = player;
        player.play();
        setPlayingIndex(index);
      } catch (err) {
        console.error("Error playing sound:", err);
        alert(t("common.error"), t("audio.playError"));
        releasePlayer();
      } finally {
        setIsLoadingSound(false);
      }
    },
    [playingIndex, notes, t, releasePlayer],
  );

  // ── Delete note ──
  const handleDeleteNote = (index: number) => {
    confirm(
      t("audio.deleteNote"),
      t("audio.deleteNoteConfirm"),
      () => {
        if (playingIndex === index) releasePlayer();
        onChange(JSON.stringify(notes.filter((_, i) => i !== index)));
      },
      undefined,
      t("common.remove"),
      t("common.cancel"),
      true,
    );
  };

  // ─── Render ────────────────────────────────────────────────────────────────

  const isRecording = recorderState.isRecording;
  const recordingSeconds = Math.floor((recorderState.durationMillis ?? 0) / 1000);

  return (
    <View style={styles.container}>
      {/* Empty state */}
      {notes.length === 0 && !isRecording && (
        <AppText variant="small" color="textSecondary">
          {t("audio.noAudioNotes")}
        </AppText>
      )}

      {/* Audio note cards */}
      {notes.map((note, index) => {
        const isPlaying = playingIndex === index;
        return (
          <Card
            key={`${note.timestamp}-${index}`}
            style={[styles.noteCard, { backgroundColor: tokens.surfaceRaised }]}
          >
            <View style={styles.noteRow}>
              {/* Title + meta */}
              <View style={styles.flex}>
                <AppText variant="smallBold">{`audio_note_${index + 1}`}</AppText>
                <AppText variant="small" color="textSecondary" style={styles.digits}>
                  {formatDuration(note.duration)}{" · "}
                  {new Date(note.timestamp).toLocaleDateString([], { day: "2-digit", month: "2-digit", year: "2-digit" })}
                  {" "}
                  {new Date(note.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </AppText>
              </View>

              {/* Play / Pause button */}
              {isLoadingSound && playingIndex === null ? (
                <View style={styles.loading}>
                  <ActivityIndicator color={tokens.primary} />
                </View>
              ) : (
                <IconAction
                  accessibilityLabel={t(isPlaying ? "common.pause" : "common.play")}
                  icon={isPlaying ? "pause-circle" : "play-circle"}
                  iconSize={28}
                  color={isPlaying ? "primarySoft" : "textSecondary"}
                  onPress={() => handlePlayNote(index)}
                />
              )}

              {/* Delete button */}
              <IconAction
                accessibilityLabel={t("common.delete")}
                icon="delete-outline"
                color="danger"
                onPress={() => handleDeleteNote(index)}
              />
            </View>
          </Card>
        );
      })}

      {/* Recording in progress */}
      {isRecording ? (
        <View style={[styles.recordingBar, { backgroundColor: tokens.surfaceRaised, borderColor: tokens.danger }]}>
          <View style={styles.recordingLeft}>
            <View style={[styles.recordingDot, { backgroundColor: tokens.danger }]} />
            <AppText variant="smallBold" style={styles.digits}>
              {formatDuration(recordingSeconds)}
            </AppText>
            <AppText variant="small" color="textSecondary" style={styles.shrink}>
              {t("audio.recording")}
            </AppText>
          </View>
          <Button
            variant="destructive"
            icon="stop"
            label={t("audio.stopRecording")}
            onPress={handleStopRecording}
          />
        </View>
      ) : (
        <Button
          variant="secondary"
          icon="microphone"
          label={t("audio.recordNew")}
          onPress={handleStartRecording}
        />
      )}
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { gap: spacing.two },
  noteCard: { paddingVertical: spacing.one, paddingRight: spacing.one },
  noteRow: { flexDirection: "row", alignItems: "center" },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  digits: { fontVariant: ["tabular-nums"] },
  loading: {
    width: size.control,
    height: size.control,
    alignItems: "center",
    justifyContent: "center",
  },
  recordingBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.two,
    padding: spacing.two,
    borderRadius: radius.small,
    borderWidth: 1,
  },
  recordingLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.two,
  },
  recordingDot: {
    width: 10,
    height: 10,
    borderRadius: radius.full,
  },
});
