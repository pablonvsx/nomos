import React from "react";
import { View, StyleSheet, Image } from "react-native";
import { useRouter } from "expo-router";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Screen } from "@/components/ui/Screen";
import { spacing } from "@/constants/tokens";
import { useI18n } from "@/contexts/i18n-context";

export default function LandingScreen() {
  const router = useRouter();
  const { t } = useI18n();

  return (
    // Spreads the space: header on top, actions in the middle, footer at the bottom.
    <Screen insetTop contentStyle={styles.container}>
      {/* 1. HEADER SECTION (Logo & Title) */}
      <View style={styles.headerContainer}>
        <Image
          source={require("../../assets/images/logo/nomos-logo-master.png")}
          style={styles.logo}
          resizeMode="contain"
        />

        <AppText variant="subtitle" color="primarySoft" style={styles.centered}>
          {t("home.title")}
        </AppText>
        <AppText color="primarySoft" style={styles.centered}>
          {t("home.subtitle")}
        </AppText>
      </View>

      {/* 2. ACTIONS SECTION (Navigation Buttons) */}
      <View style={styles.actionsContainer}>
        {/* Button: Navigate to Projects List */}
        <Button label={t("home.myProjects")} icon="folder-open" onPress={() => router.push("/projects")} />

        {/* Button: Navigate to About Screen */}
        <Button
          variant="secondary"
          label={t("home.about")}
          icon="information-outline"
          onPress={() => router.push("/about")}
        />
      </View>

      {/* 3. FOOTER SECTION (Authorship & Version) */}
      <View style={styles.footerContainer}>
        <AppText variant="small" style={styles.centered}>
          {t("home.footer")}
        </AppText>
        <AppText variant="small" color="textSecondary" style={styles.centered}>
          {t("home.institution")}
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: "space-between",
  },
  headerContainer: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  logo: {
    width: 220,
    height: 220,
  },
  centered: {
    textAlign: "center",
  },
  actionsContainer: {
    flexGrow: 1,
    justifyContent: "center",
    gap: spacing.three,
  },
  footerContainer: {
    alignItems: "center",
  },
});
