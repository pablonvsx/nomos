import { MODAL_TITLE_STYLE } from "@/constants/modal-title";
import { ModalBody, ModalTitle } from "@/components/ui/ModalBody";
import { APP_VERSION_LABEL } from "@/constants/app-version";
import { MODAL_SHAPE_STYLE } from "@/constants/shape";
import { ModalActions } from "@/components/ui/ModalActions";
import React, { useCallback, useState } from "react";
import { View, StyleSheet, ScrollView, Linking } from "react-native";
import {
  List,
  Switch,
  Text,
  Divider,
  useTheme as usePaperTheme,
  Dialog,
  Portal,
  RadioButton,
} from "react-native-paper";
import { Stack, router, useFocusEffect } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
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
  const paperTheme = usePaperTheme();
  const { isDarkMode, toggleTheme } = useTheme();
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
    <ScrollView
      style={[
        styles.container,
        { backgroundColor: paperTheme.colors.background },
      ]}
    >
      <Stack.Screen options={{ title: t("settings.title") }} />

      <View style={styles.content}>
        {/* Header Section */}
        <View style={styles.headerContainer}>
          <MaterialCommunityIcons
            name="cog-outline"
            size={64}
            color={paperTheme.colors.primary}
          />
          <Text
            variant="headlineMedium"
            style={[styles.title, { color: paperTheme.colors.onBackground }]}
          >
            {t("settings.title")}
          </Text>
          <Text
            variant="bodyMedium"
            style={[styles.subtitle, { color: paperTheme.colors.secondary }]}
          >
            {t("settings.subtitle")}
          </Text>
        </View>

        {/* SECTION 1: APPEARANCE */}
        <List.Section>
          <List.Subheader
            style={[styles.subheader, { color: paperTheme.colors.primary }]}
          >
            {t("settings.appearance")}
          </List.Subheader>

          <List.Item
            title={t("settings.darkMode")}
            description={t("settings.darkModeDesc")}
            left={(props) => <List.Icon {...props} icon="theme-light-dark" />}
            right={() => (
              <Switch
                value={isDarkMode}
                onValueChange={toggleTheme}
                color={paperTheme.colors.primary}
              />
            )}
            titleStyle={styles.itemTitle}
          />

          <List.Item
            title={t("settings.language")}
            description={t("settings.languageDesc")}
            left={(props) => <List.Icon {...props} icon="translate" />}
            right={() => (
              <Text style={styles.languageValue}>
                {
                  availableLanguages.find((l) => l.code === currentLanguage)
                    ?.nativeName
                }
              </Text>
            )}
            onPress={() => {
              setSelectedLanguage(currentLanguage);
              setLanguageDialogVisible(true);
            }}
            titleStyle={styles.itemTitle}
          />
        </List.Section>

        <Divider />

        {/* SECTION 3: INTEGRATIONS & APIS */}
        <List.Section>
          <List.Subheader
            style={[styles.subheader, { color: paperTheme.colors.primary }]}
          >
            {t("settings.integrationsAPIs")}
          </List.Subheader>

          <List.Item
            title={t("species.speciesLinkIntegration")}
            description={t("species.speciesLinkDescription")}
            left={(props) => <List.Icon {...props} icon="link-variant" />}
            onPress={() => setSpeciesLinkModalVisible(true)}
            titleStyle={styles.itemTitle}
            descriptionStyle={styles.itemDescription}
            descriptionNumberOfLines={0}
          />
        </List.Section>

        <Divider />

        {/* SECTION 3B: COLLABORATION */}
        <List.Section>
          <List.Subheader
            style={[styles.subheader, { color: paperTheme.colors.primary }]}
          >
            {t("settings.collaboration")}
          </List.Subheader>

          <List.Item
            title={t("collectorCode.settingsTitle")}
            description={t("collectorCode.description")}
            left={(props) => <List.Icon {...props} icon="account-badge-outline" />}
            onPress={() => setCollectorCodeModalVisible(true)}
            titleStyle={styles.itemTitle}
            descriptionStyle={styles.itemDescription}
            descriptionNumberOfLines={0}
          />
        </List.Section>

        <Divider />

        {/* SECTION 3C: GOOGLE ACCOUNT */}
        <List.Section>
          <List.Subheader
            style={[styles.subheader, { color: paperTheme.colors.primary }]}
          >
            {t("googleAccount.sectionTitle")}
          </List.Subheader>

          <List.Item
            title={t("googleAccount.settingsItemTitle")}
            description={
              !driveAvailable
                ? t("common.unavailableInExpoGo")
                : googleAccount ? googleAccount.email : t("googleAccount.notConnected")
            }
            left={(props) => (
              <List.Icon
                {...props}
                icon="google"
                color={driveAvailable ? props.color : paperTheme.colors.onSurfaceDisabled}
              />
            )}
            disabled={!driveAvailable}
            onPress={driveAvailable ? () => setGoogleConnectionModalVisible(true) : undefined}
            titleStyle={[styles.itemTitle, !driveAvailable && { color: paperTheme.colors.onSurfaceDisabled }]}
            descriptionStyle={styles.itemDescription}
            descriptionNumberOfLines={0}
          />
        </List.Section>

        <Divider />

        {/* SECTION 4: SYSTEM INFO */}
        <List.Section>
          <List.Subheader
            style={[styles.subheader, { color: paperTheme.colors.primary }]}
          >
            {t("settings.systemInfo")}
          </List.Subheader>
          <List.Item
            title={t("settings.appVersion")}
            description={APP_VERSION_LABEL}
            left={(props) => <List.Icon {...props} icon="information" />}
          />
          <List.Item
            title={t("settings.database")}
            description="SQLite 3.45 (Local)"
            left={(props) => <List.Icon {...props} icon="database" />}
          />
          <List.Item
            title={t("settings.codeDocsTitle")}
            description={
              <Text variant="bodySmall" style={styles.itemDescription}>
                GitHub: {" "}
                <Text style={{ color: paperTheme.colors.primary }}>
                  pablonvsx/nomos
                </Text>
              </Text>
            }
            left={(props) => <List.Icon {...props} icon="open-in-new" />}
            onPress={openGitHub}
            titleStyle={styles.itemTitle}
            descriptionStyle={styles.itemDescription}
            descriptionNumberOfLines={0}
          />
        </List.Section>

        {__DEV__ && (
          <>
            <Divider />

            {/* Development builds and Expo Go only */}
            <List.Section>
              <List.Subheader
                style={[styles.subheader, { color: paperTheme.colors.primary }]}
              >
                {t("sampleData.sectionTitle")}
              </List.Subheader>
              <List.Item
                title={t("sampleData.title")}
                description={t("sampleData.description")}
                left={(props) => <List.Icon {...props} icon="database-plus" />}
                onPress={generateSampleData}
                titleStyle={styles.itemTitle}
                descriptionStyle={styles.itemDescription}
                descriptionNumberOfLines={0}
              />
              <List.Item
                title={t("gallery.open")}
                description={t("gallery.openDesc")}
                left={(props) => <List.Icon {...props} icon="view-grid-outline" />}
                onPress={() => router.push("/dev/gallery" as never)}
                titleStyle={styles.itemTitle}
                descriptionStyle={styles.itemDescription}
                descriptionNumberOfLines={0}
              />
            </List.Section>
          </>
        )}

      </View>

      {/* Language Selection Dialog */}
      <Portal>
        <Dialog
          style={MODAL_SHAPE_STYLE}
          visible={languageDialogVisible}
          onDismiss={() => setLanguageDialogVisible(false)}
        >
          <ModalTitle style={MODAL_TITLE_STYLE}>{t("settings.language")}</ModalTitle>
          <ModalBody>
            <RadioButton.Group
              onValueChange={(value) => setSelectedLanguage(value)}
              value={selectedLanguage}
            >
              {availableLanguages.map((lang) => (
                <RadioButton.Item
                  key={lang.code}
                  label={`${lang.nativeName}, ${lang.code}`}
                  value={lang.code}
                  position="leading"
                />
              ))}
            </RadioButton.Group>
          </ModalBody>
          <ModalActions
            cancelLabel={t("common.cancel")}
            onCancel={() => setLanguageDialogVisible(false)}
            confirmLabel={t("common.confirm")}
            onConfirm={handleLanguageChange}
          />
        </Dialog>
      </Portal>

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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingVertical: 10,
  },
  headerContainer: {
    alignItems: "center",
    paddingVertical: 32,
    paddingHorizontal: 16,
  },
  title: {
    marginTop: 16,
    fontWeight: "bold",
    textAlign: "center",
  },
  subtitle: {
    marginTop: 8,
    textAlign: "center",
    paddingHorizontal: 16,
  },
  subheader: {
    fontWeight: "bold",
    fontSize: 14,
  },
  itemTitle: {
    fontSize: 16,
    textAlign: "justify",
  },
  itemDescription: {
    textAlign: "justify",
  },
  languageValue: {
    fontSize: 14,
    marginRight: 8,
    opacity: 0.7,
  },
});
