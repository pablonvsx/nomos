import React from "react";
import { View, StyleSheet, Linking } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Screen } from "@/components/ui/Screen";
import { spacing } from "@/constants/tokens";
import { useI18n } from "@/contexts/i18n-context";
import { useAlertDialog } from "@/hooks/use-dialog";
import { PROJECT_PAGE_URL } from "@/constants/links";
import { APP_VERSION_LABEL } from "@/constants/app-version";
import { openExternalUrl } from "@/utils/open-external-url";
import { useAppUpdateStatus } from "@/hooks/use-app-update-status";
import { useTokens } from "@/hooks/use-tokens";

export default function ResourcesScreen() {
  const tokens = useTokens();
  const { t } = useI18n();
  const { alert } = useAlertDialog();
  const updateState = useAppUpdateStatus();

  // Opened only on tap: the app is offline-first, nothing depends on this link.
  const openSite = async () => {
    const opened = await openExternalUrl(PROJECT_PAGE_URL, (url) => Linking.openURL(url));
    if (!opened) {
      alert(t("resources.openErrorTitle"), t("resources.openError"));
    }
  };

  // A failed check with nothing cached reads as a neutral note, not as an error.
  const updateMessage =
    updateState.status === "checking"
      ? t("resources.updateChecking")
      : updateState.status === "upToDate"
        ? t("resources.updateUpToDate")
        : updateState.status === "updateAvailable"
          ? t("resources.updateAvailable", { version: updateState.latestVersion })
          : t("resources.updateCheckFailed");

  return (
    <Screen insetTop>
      <View style={styles.headerContainer}>
        <MaterialCommunityIcons name="book-open-variant" size={64} color={tokens.primary} />
        <AppText variant="title" style={styles.centered}>
          {t("resources.title")}
        </AppText>
      </View>

      <AppText justified>{t("resources.intro")}</AppText>

      <Button
        label={t("resources.openSite")}
        icon="open-in-new"
        accessibilityLabel={t("resources.openSiteA11y")}
        onPress={openSite}
      />

      <View style={styles.status}>
        <AppText variant="small" color="textSecondary" style={styles.centered}>
          {t("resources.installedVersion", { version: APP_VERSION_LABEL })}
        </AppText>
        <AppText
          variant="small"
          color="textSecondary"
          accessibilityLiveRegion="polite"
          style={styles.centered}
        >
          {updateMessage}
        </AppText>
      </View>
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
  status: {
    marginTop: spacing.three,
    gap: spacing.one,
  },
});
