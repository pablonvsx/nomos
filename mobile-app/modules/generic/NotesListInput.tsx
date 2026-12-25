import React, { useState } from "react";
import { View, StyleSheet } from "react-native";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { IconAction } from "@/components/ui/IconAction";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { TextField } from "@/components/ui/TextField";
import { radius, spacing } from "@/constants/tokens";
import { useI18n } from "@/contexts/i18n-context";
import { useTokens } from "@/hooks/use-tokens";

interface NotesListInputProps {
  value: string; // JSON array of strings stored in DB
  onChange: (value: string) => void;
}

/**
 * Parses the stored value (JSON string array or legacy plain string) into a string array.
 */
function parseNotes(raw: string): string[] {
  if (!raw || raw === "" || raw === "null") return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.filter((n) => typeof n === "string" && n.trim() !== "");
    // Legacy: plain text stored as a plain string
    if (typeof parsed === "string" && parsed.trim()) return [parsed.trim()];
  } catch {
    // Legacy: raw is a plain non-JSON string
    if (typeof raw === "string" && raw.trim()) return [raw.trim()];
  }
  return [];
}

export default function NotesListInput({ value, onChange }: NotesListInputProps) {
  const tokens = useTokens();
  const { t } = useI18n();

  const notes = parseNotes(value);
  const [draftText, setDraftText] = useState("");
  const [isAdding, setIsAdding] = useState(false);

  const saveNotes = (newNotes: string[]) => {
    onChange(JSON.stringify(newNotes));
  };

  const handleAddNote = () => {
    const trimmed = draftText.trim();
    if (!trimmed) return;
    saveNotes([...notes, trimmed]);
    setDraftText("");
    setIsAdding(false);
  };

  const handleCancelAdd = () => {
    setDraftText("");
    setIsAdding(false);
  };

  const handleDeleteNote = (index: number) => {
    saveNotes(notes.filter((_, i) => i !== index));
  };

  return (
    <View style={styles.container}>
      {/* Empty state */}
      {notes.length === 0 && (
        <AppText variant="small" color="textSecondary">
          {t("survey.noNotes")}
        </AppText>
      )}

      {/* Existing note cards */}
      {notes.map((note, index) => (
        <Card key={`note-${index}`} style={[styles.noteCard, { backgroundColor: tokens.surfaceRaised }]}>
          <View style={styles.noteRow}>
            <View style={[styles.noteIndexBadge, { backgroundColor: tokens.primary }]}>
              <AppText variant="small" color="onPrimary">
                {index + 1}
              </AppText>
            </View>
            <AppText style={styles.noteText}>{note}</AppText>
            <IconAction
              icon="delete-outline"
              color="danger"
              accessibilityLabel={t("common.delete")}
              onPress={() => handleDeleteNote(index)}
            />
          </View>
        </Card>
      ))}

      <Button variant="secondary" icon="plus" label={t("survey.addNote")} onPress={() => setIsAdding(true)} />

      {/* Mounted only while adding, so its Portal stays on top of a modal the field may be in. */}
      {isAdding && (
        <ModalSheet
          visible
          title={t("survey.addNote")}
          onDismiss={handleCancelAdd}
          // A tap outside must not throw away what was typed.
          dismissable={!draftText.trim()}
          footer={
            <ModalFooter
              variant="form"
              confirm={{
                label: t("survey.saveNote"),
                icon: "check",
                onPress: handleAddNote,
                disabled: !draftText.trim(),
              }}
              cancel={{ label: t("common.cancel"), onPress: handleCancelAdd }}
            />
          }
        >
          <TextField
            accessibilityLabel={t("survey.addNote")}
            placeholder={t("survey.notePlaceholder")}
            value={draftText}
            onChangeText={setDraftText}
            multiline
            autoFocus
          />
        </ModalSheet>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.two },
  noteCard: { paddingVertical: spacing.one, paddingRight: spacing.one },
  noteRow: { flexDirection: "row", alignItems: "center", gap: spacing.two },
  noteIndexBadge: {
    minWidth: spacing.four,
    height: spacing.four,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  noteText: { flex: 1 },
});
