import React, { useState, useEffect } from "react";
import { View, StyleSheet, ActivityIndicator } from "react-native";
import { useRouter, Stack } from "expo-router";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Screen } from "@/components/ui/Screen";
import { TextField } from "@/components/ui/TextField";
import { spacing } from "@/constants/tokens";
import { useAlertDialog } from "@/hooks/use-dialog";
import { useTokens } from "@/hooks/use-tokens";
import { useI18n } from "@/contexts/i18n-context";
import { useProtocolRegistry } from "@/contexts/protocol-registry-context";

import { getAllCustomProtocols } from "@/db/queries/custom-protocols";
import { createProject } from "@/db/queries/projects";
import type { CustomProtocol } from "@/types/database";
import type { ProtocolManifest } from "@/protocol-kernel/types";

// selectedKey format: "scientific:<manifestId>" | "custom:<dbId>"
type SelectionSource = "scientific" | "custom";

export default function NewProjectScreen() {
  const router = useRouter();
  const tokens = useTokens();
  const { alert } = useAlertDialog();
  const { t, currentLanguage } = useI18n();
  const registry = useProtocolRegistry();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedKey, setSelectedKey] = useState<string>("");

  const [scientificManifests, setScientificManifests] = useState<ProtocolManifest[]>([]);
  const [customProtocols, setCustomProtocols] = useState<CustomProtocol[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    async function load() {
      const manifests = registry.listProtocols().filter((p) => p.kind !== "custom");
      const custom = await getAllCustomProtocols();
      setScientificManifests(manifests);
      setCustomProtocols(custom);

      if (manifests.length > 0) {
        setSelectedKey(`scientific:${manifests[0].id}`);
      } else if (custom.length > 0) {
        setSelectedKey(`custom:${custom[0].id}`);
      }
      setIsLoading(false);
    }
    load();
  }, [registry]);

  const handleCreate = async () => {
    if (!name.trim()) {
      alert(t("newProject.alert"), t("newProject.nameRequired"));
      return;
    }
    if (!selectedKey) {
      alert(t("newProject.error"), t("newProject.protocolRequired"));
      return;
    }

    setIsSaving(true);

    const colonIndex = selectedKey.indexOf(":");
    const source = selectedKey.slice(0, colonIndex) as SelectionSource;
    const protocolId = selectedKey.slice(colonIndex + 1);

    // protocol_source DB field: "official" for scientific, "custom" for custom protocols
    const dbSource: "official" | "custom" = source === "scientific" ? "official" : "custom";
    const newId = await createProject(name, protocolId, description, dbSource);

    setIsSaving(false);

    if (newId) {
      router.replace(`/project-details/${newId}` as any);
    } else {
      alert(t("newProject.error"), t("newProject.createError"));
    }
  };

  const hasNoProtocols = scientificManifests.length === 0 && customProtocols.length === 0;
  const lang = (currentLanguage as string) ?? "pt";
  return (
    <Screen>
      <Stack.Screen options={{ title: t("newProject.title"), headerBackTitle: "" }} />

      {/* SECTION 1: BASIC INFO */}
      <AppText variant="subtitle" color="primary">
        {t("newProject.fieldInfo")}
      </AppText>

      <TextField
        label={t("newProject.projectName")}
        placeholder={t("newProject.projectNamePlaceholder")}
        value={name}
        onChangeText={setName}
      />

      <TextField
        label={t("newProject.description")}
        placeholder={t("newProject.descriptionPlaceholder")}
        value={description}
        onChangeText={setDescription}
        multiline
      />

      {/* SECTION 2: PROTOCOL SELECTION */}
      <View style={styles.sectionHeader}>
        <AppText variant="subtitle" color="primary">
          {t("newProject.protocol")}
        </AppText>
        <AppText justified color="textSecondary">{t("newProject.protocolDesc")}</AppText>
      </View>

      {isLoading ? (
        <ActivityIndicator color={tokens.primary} />
      ) : hasNoProtocols ? (
        <View>
          <EmptyState message={t("newProject.noProtocolsAvailable")} />
          <Button
            variant="secondary"
            label={t("newProject.createProtocol")}
            onPress={() => router.push("/protocol/builder")}
          />
        </View>
      ) : (
        <>
          {/* Scientific/Official Protocols from the kernel registry */}
          {scientificManifests.length > 0 && (
            <View style={styles.options} accessibilityRole="radiogroup">
              <AppText variant="smallBold" color="textSecondary">
                {t("newProject.officialProtocol")}
              </AppText>
              {scientificManifests.map((manifest) => (
                <Card
                  key={`scientific:${manifest.id}`}
                  selected={selectedKey === `scientific:${manifest.id}`}
                  onPress={() => setSelectedKey(`scientific:${manifest.id}`)}
                >
                  <View style={styles.protocolHeader}>
                    <AppText style={styles.protocolName}>
                      {manifest.name[lang] ?? manifest.name["pt"] ?? manifest.id}
                    </AppText>
                    <AppText variant="small" color="textSecondary">
                      v{manifest.version}.0
                    </AppText>
                  </View>
                  <View>
                    {manifest.theme?.[lang] ? (
                      <AppText variant="small" color="textSecondary">
                        {manifest.theme[lang]}
                      </AppText>
                    ) : null}
                    {manifest.authors.map((author, i) => (
                      <AppText key={i} variant="small" color="textSecondary">
                        {author}
                      </AppText>
                    ))}
                  </View>
                  {manifest.description[lang] ? (
                    <AppText variant="small" color="textSecondary">
                      {manifest.description[lang]}
                    </AppText>
                  ) : null}
                </Card>
              ))}
            </View>
          )}

          {/* Custom Protocols from DB */}
          {customProtocols.length > 0 && (
            <View style={styles.options} accessibilityRole="radiogroup">
              <AppText variant="smallBold" color="textSecondary">
                {t("newProject.customProtocol")}
              </AppText>
              {customProtocols.map((p) => {
                const sectionCount = p.schema.sections.length;
                const fieldCount = p.schema.sections.reduce(
                  (acc, s) => acc + s.fields.length,
                  0,
                );
                return (
                  <Card
                    key={`custom:${p.id}`}
                    selected={selectedKey === `custom:${p.id}`}
                    onPress={() => setSelectedKey(`custom:${p.id}`)}
                  >
                    <AppText>{p.name}</AppText>
                    {p.theme ? (
                      <AppText variant="small" color="textSecondary">
                        {p.theme}
                      </AppText>
                    ) : null}
                    <AppText variant="small" color="textSecondary">
                      {sectionCount}{" "}
                      {sectionCount === 1
                        ? t("protocol.sectionSingular")
                        : t("protocol.sectionPlural")}{" "}
                      • {fieldCount}{" "}
                      {fieldCount === 1
                        ? t("protocol.fieldSingular")
                        : t("protocol.fieldPlural")}
                    </AppText>
                    {p.description ? (
                      <AppText variant="small" color="textSecondary">
                        {p.description}
                      </AppText>
                    ) : null}
                  </Card>
                );
              })}
            </View>
          )}
        </>
      )}

      <Button
        label={t("newProject.createProject")}
        busy={isSaving}
        busyLabel={t("common.processing")}
        disabled={!selectedKey || hasNoProtocols}
        onPress={handleCreate}
        style={styles.createButton}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionHeader: {
    marginTop: spacing.two,
    gap: spacing.one,
  },
  options: {
    gap: spacing.two,
  },
  protocolHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.two,
  },
  protocolName: {
    flex: 1,
  },
  createButton: {
    marginTop: spacing.two,
  },
});
