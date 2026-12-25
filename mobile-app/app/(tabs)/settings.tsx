import { APP_VERSION_LABEL } from "@/constants/app-version";
import React, { useCallback, useState } from "react";
import { View, StyleSheet, Linking } from "react-native";
import { Stack, router, useFocusEffect } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { ChipGroup } from "@/components/ui/Chip";
import { ListRow } from "@/components/ui/ListRow";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { Screen } from "@/components/ui/Screen";
import { spacing } from "@/constants/tokens";
import { useTheme } from "@/contexts/theme-context";
import { useI18n } from "@/contexts/i18n-context";
import { getAvailableLanguages } from "@/utils/i18n";
import { useDialog } from "@/hooks/use-dialog";
import { useTokens } from "@/hooks/use-tokens";
import { SpeciesLinkSettingsModal } from "@/components/settings/SpeciesLinkSettingsModal";
import { CollectorCodeModal } from "@/components/local-identity/CollectorCodeModal";
import { GoogleConnectionModal } from "@/components/google-account/GoogleConnectionModal";
import { useGoogleAccount } from "@/hooks/use-google-account";
import { driveAvailable } from "@/core/platform/native-features";
import { createSampleProject } from "@/core/dev/sample-data";

export default function SettingsScreen() {
  const tokens = useTokens();
  const { themeMode, setThemeMode } = useTheme();
  const { currentLanguage, setLanguage, t } = useI18n();
  const { showDialog } = useDialog();
  const [languageDialogVisible, setLanguageDialogVisible] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState(currentLanguage);
  const [speciesLinkModalVisible, setSpeciesLinkModalVisible] = useState(false);
  const [collectorCodeModalVisible, setCollectorCodeModalVisible] = useState(false);
  const [googleConnectionModalVisible, setGoogleConnectionModalVisible] = useState(false);
  const { account: googleAccount, refresh: refreshGoogleAccount } = useGoogleAccount();

  // This tab stays mounted and its useGoogleAccount() state is its own, so
  // it must re-read the connection whenever the screen is shown again (the
  // account may have been connected or disconnected from another screen).
  useFocusEffect(
    useCallback(() => {
      refreshGoogleAccount();
    }, [refreshGoogleAccount]),
  );

  const availableLanguages = getAvailableLanguages();

  const generateSampleData = async () => {
    const projectId = await createSampleProject({ t, lang: currentLanguage });
    showDialog({
      title: t(projectId ? "common.success" : "common.error"),
      message: t(projectId ? "sampleData.done" : "sampleData.failed"),
      buttons: [{ label: t("common.ok"), onPress: () => {} }],
    });
  };

  const openGitHub = () => {
    Linking.openURL("https://github.com/pablonvsx/nomos");
  };

  const handleLanguageChange = async () => {
    if (selectedLanguage !== currentLanguage) {
      // Get translations for the NEW language before switching
      const locales = {
        pt: require("@/locales/pt.json"),
        en: require("@/locales/en.json"),
        es: require("@/locales/es.json"),
        fr: require("@/locales/fr.json"),
      };
      const newLocale = locales[selectedLanguage as keyof typeof locales];

      // Change language first
      await setLanguage(selectedLanguage);
      setLanguageDialogVisible(false);

      // Navigate to home screen to ensure everything is re-rendered
      router.replace("/");

      // Show dialog in the NEW language after navigation
      setTimeout(() => {
        showDialog({
          title: newLocale.settings.languageChanged,
          message: newLocale.settings.languageChangedDesc,
          buttons: [{ label: newLocale.common.ok, onPress: () => {} }],
        });
      }, 300);
    } else {
      setLanguageDialogVisible(false);
    }
  };

  return (
    <Screen insetTop>
      <Stack.Screen options={{ title: t("settings.title") }} />

      {/* Header Section */}
      <View style={styles.headerContainer}>
        <MaterialCommunityIcons name="cog-outline" size={64} color={tokens.primary} />
        <AppText variant="title" style={styles.centered}>
          {t("settings.title")}
        </AppText>
        <AppText color="textSecondary" style={styles.centered}>
          {t("settings.subtitle")}
        </AppText>
      </View>

      {/* SECTION 1: APPEARANCE */}
      <Card title={t("settings.appearance")}>
        <AppText variant="small">{t("settings.theme")}</AppText>
        <ChipGroup
          options={[
            { value: "dark", label: t("settings.themeDark") },
            { value: "light", label: t("settings.themeLight") },
            { value: "auto", label: t("settings.themeSystem") },
          ]}
          value={themeMode}
          onChange={setThemeMode}
        />

        <ListRow
          icon="translate"
          title={t("settings.language")}
          description={t("settings.languageDesc")}
          right={
            <AppText variant="small" color="textSecondary">
              {availableLanguages.find((l) => l.code === currentLanguage)?.nativeName}
            </AppText>
          }
          onPress={() => {
            setSelectedLanguage(currentLanguage);
            setLanguageDialogVisible(true);
          }}
        />
      </Card>

      {/* SECTION 3: INTEGRATIONS & APIS */}
      <Card title={t("settings.integrationsAPIs")}>
        <ListRow
          icon="link-variant"
          title={t("species.speciesLinkIntegration")}
          description={t("species.speciesLinkDescription")}
          onPress={() => setSpeciesLinkModalVisible(true)}
        />
      </Card>

      {/* SECTION 3B: COLLABORATION */}
      <Card title={t("settings.collaboration")}>
        <ListRow
          icon="account-badge-outline"
          title={t("collectorCode.settingsTitle")}
          description={t("collectorCode.description")}
          onPress={() => setCollectorCodeModalVisible(true)}
        />
      </Card>

      {/* SECTION 3C: GOOGLE ACCOUNT */}
      <Card title={t("googleAccount.sectionTitle")}>
        <ListRow
          icon="google"
          title={t("googleAccount.settingsItemTitle")}
          description={
            !driveAvailable
              ? t("common.unavailableInExpoGo")
              : googleAccount ? googleAccount.email : t("googleAccount.notConnected")
          }
          disabled={!driveAvailable}
          onPress={driveAvailable ? () => setGoogleConnectionModalVisible(true) : undefined}
        />
      </Card>

      {/* SECTION 4: SYSTEM INFO */}
      <Card title={t("settings.systemInfo")}>
        <ListRow icon="information" title={t("settings.appVersion")} description={APP_VERSION_LABEL} />
        <ListRow icon="database" title={t("settings.database")} description="SQLite 3.45 (Local)" />
        <ListRow
          icon="open-in-new"
          title={t("settings.codeDocsTitle")}
          description={
            <>
              GitHub:{" "}
              <AppText variant="small" color="primarySoft">
                pablonvsx/nomos
              </AppText>
            </>
          }
          onPress={openGitHub}
        />
      </Card>

      {/* Development builds and Expo Go only */}
      {__DEV__ && (
        <Card title={t("sampleData.sectionTitle")}>
          <ListRow
            icon="database-plus"
            title={t("sampleData.title")}
            description={t("sampleData.description")}
            onPress={generateSampleData}
          />
          <ListRow
            icon="view-grid-outline"
            title={t("gallery.open")}
            description={t("gallery.openDesc")}
            onPress={() => router.push("/dev/gallery" as never)}
          />
        </Card>
      )}

      {/* Language Selection Dialog */}
      <ModalSheet
        visible={languageDialogVisible}
        title={t("settings.language")}
        onDismiss={() => setLanguageDialogVisible(false)}
        footer={
          <ModalFooter
            variant="confirm"
            cancel={{ label: t("common.cancel"), onPress: () => setLanguageDialogVisible(false) }}
            confirm={{ label: t("common.confirm"), onPress: handleLanguageChange }}
          />
        }
      >
        <View>
          {availableLanguages.map((lang) => (
            <ListRow
              key={lang.code}
              title={`${lang.nativeName}, ${lang.code}`}
              checked={selectedLanguage === lang.code}
              onPress={() => setSelectedLanguage(lang.code)}
            />
          ))}
        </View>
      </ModalSheet>

      {/* SpeciesLink Settings Modal */}
      <SpeciesLinkSettingsModal
        visible={speciesLinkModalVisible}
        onDismiss={() => setSpeciesLinkModalVisible(false)}
      />

      {/* Collector Code Modal */}
      <CollectorCodeModal
        visible={collectorCodeModalVisible}
        onDismiss={() => setCollectorCodeModalVisible(false)}
      />

      {/* Google Connection Modal */}
      <GoogleConnectionModal
        visible={googleConnectionModalVisible}
        onDismiss={() => setGoogleConnectionModalVisible(false)}
        onAccountChange={refreshGoogleAccount}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    alignItems: "center",
    gap: spacing.two,
    paddingVertical: spacing.three,
  },
  centered: {
    textAlign: "center",
  },
});
