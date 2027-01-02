import { APP_VERSION_LABEL } from "@/constants/app-version";
import React, { useCallback, useState } from "react";
import { View, Linking } from "react-native";
import { Stack, router, useFocusEffect } from "expo-router";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { ListRow } from "@/components/ui/ListRow";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { ReadingDensityContext } from "@/components/ui/ReadingDensityContext";
import { Screen } from "@/components/ui/Screen";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { SettingsRow, SettingsRows } from "@/components/settings/SettingsRow";
import { useTheme } from "@/contexts/theme-context";
import { useI18n } from "@/contexts/i18n-context";
import { getAvailableLanguages } from "@/utils/i18n";
import { useDialog } from "@/hooks/use-dialog";
import { SpeciesLinkSettingsModal } from "@/components/settings/SpeciesLinkSettingsModal";
import { CollectorCodeModal } from "@/components/local-identity/CollectorCodeModal";
import { GoogleConnectionModal } from "@/components/google-account/GoogleConnectionModal";
import { useGoogleAccount } from "@/hooks/use-google-account";
import { driveAvailable } from "@/core/platform/native-features";
import { createSampleProject } from "@/core/dev/sample-data";

export default function SettingsScreen() {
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

      <AppText variant="heading" accessibilityRole="header">
        {t("settings.title")}
      </AppText>

      {/* The cards take the denser sizes of the details screens; the modals do not. */}
      <ReadingDensityContext.Provider value>
        <Card title={t("settings.appearance")}>
          <AppText variant="small">{t("settings.theme")}</AppText>
          <SegmentedControl
            accessibilityLabel={t("settings.theme")}
            options={[
              { value: "dark", label: t("settings.themeDark"), icon: "moon-waning-crescent" },
              { value: "light", label: t("settings.themeLight"), icon: "white-balance-sunny" },
              { value: "auto", label: t("settings.themeSystem"), icon: "cellphone" },
            ]}
            value={themeMode}
            onChange={setThemeMode}
          />

          <SettingsRow
            icon="translate"
            title={t("settings.language")}
            value={availableLanguages.find((l) => l.code === currentLanguage)?.nativeName}
            arrow="forward"
            onPress={() => {
              setSelectedLanguage(currentLanguage);
              setLanguageDialogVisible(true);
            }}
          />
        </Card>

        <Card title={t("settings.accountIntegrations")}>
          <SettingsRows>
            <SettingsRow
              icon="google"
              title={t("googleAccount.settingsItemTitle")}
              description={
                !driveAvailable
                  ? t("common.unavailableInExpoGo")
                  : googleAccount ? googleAccount.email : t("googleAccount.notConnected")
              }
              arrow={driveAvailable ? "forward" : undefined}
              disabled={!driveAvailable}
              onPress={driveAvailable ? () => setGoogleConnectionModalVisible(true) : undefined}
            />
            <SettingsRow
              icon="account-badge-outline"
              title={t("collectorCode.settingsTitle")}
              description={t("collectorCode.settingsDescription")}
              arrow="forward"
              onPress={() => setCollectorCodeModalVisible(true)}
            />
            <SettingsRow
              icon="link-variant"
              title={t("species.speciesLinkIntegration")}
              description={t("species.speciesLinkDescription")}
              arrow="forward"
              onPress={() => setSpeciesLinkModalVisible(true)}
            />
          </SettingsRows>
        </Card>

        <Card title={t("settings.systemInfo")}>
          <SettingsRows>
            <SettingsRow icon="information-outline" title={t("settings.appVersion")} value={APP_VERSION_LABEL} />
            <SettingsRow icon="database" title={t("settings.database")} value={t("settings.databaseValue")} />
            <SettingsRow
              icon="code-tags"
              title={t("settings.codeDocsTitle")}
              value="pablonvsx/nomos"
              arrow="external"
              onPress={openGitHub}
            />
          </SettingsRows>
        </Card>

        {/* Development builds and Expo Go only */}
        {__DEV__ && (
          <Card title={t("sampleData.sectionTitle")}>
            <SettingsRows>
              <SettingsRow icon="database-plus" title={t("sampleData.title")} onPress={generateSampleData} />
              <SettingsRow
                icon="view-grid-outline"
                title={t("gallery.open")}
                arrow="forward"
                onPress={() => router.push("/dev/gallery" as never)}
              />
            </SettingsRows>
          </Card>
        )}
      </ReadingDensityContext.Provider>

      {/* Language Selection Dialog */}
      <ModalSheet
        visible={languageDialogVisible}
        title={t("settings.language")}
        onDismiss={() => setLanguageDialogVisible(false)}
        close={{ onPress: () => setLanguageDialogVisible(false) }}
        footer={
          <ModalFooter
            variant="confirm"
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
