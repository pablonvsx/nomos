import React from "react";
import { View, StyleSheet, Linking, Image, type ImageSourcePropType, type ImageStyle } from "react-native";
import { Stack } from "expo-router";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ListRow } from "@/components/ui/ListRow";
import { Screen } from "@/components/ui/Screen";
import { fixedColors, radius, spacing } from "@/constants/tokens";
import { gridRowStyle } from "@/core/ui/grid";
import { useI18n } from "../contexts/i18n-context";
import { useTokens } from "@/hooks/use-tokens";

/** A row of external links under an entry. */
function LinkRow({ links }: { links: { label: string; url: string }[] }) {
  return (
    <View style={styles.linkRow}>
      {links.map((link) => (
        <Button
          key={link.url}
          variant="link"
          compact
          label={link.label}
          icon="open-in-new"
          onPress={() => Linking.openURL(link.url)}
          style={styles.link}
        />
      ))}
    </View>
  );
}

export default function AboutScreen() {
  const tokens = useTokens();
  const { t } = useI18n();

  const openLicenseLink = () => {
    Linking.openURL("https://www.gnu.org/licenses/gpl-3.0.html");
  };

  const authorLinks = {
    pablo: {
      researchgate: "https://www.researchgate.net/profile/Pablo-Neves-2",
      lattes: "http://lattes.cnpq.br/0232693906809043",
      github: "https://github.com/pablonvsx",
    },
    lucas: {
      researchgate: "https://www.researchgate.net/profile/Lucas-Cavalcanti-7",
      lattes: "http://lattes.cnpq.br/0571151043430712",
    },
  };

  const institutionLinks = {
    ufpe: "https://www.ufpe.br/",
    ufpeInstagram: "https://www.instagram.com/ufpe.oficial",
    paisageo: "https://sites.ufpe.br/paisageo/",
    paisageoInstagram: "https://www.instagram.com/paisageo.ufpe",
  };

  const institutionLogos: { source: ImageSourcePropType; style?: ImageStyle }[] = [
    { source: require("../assets/images/logos_insti/ufpe_logo.png"), style: styles.institutionLogoUfpe },
    { source: require("../assets/images/logos_insti/capes_logo.png") },
    { source: require("../assets/images/logos_insti/ppgeo_logo.png"), style: styles.institutionLogoPpgeo },
    {
      source: require("../assets/images/logos_insti/intetropicos_logo.png"),
      style: styles.institutionLogoIntertropicos,
    },
    { source: require("../assets/images/logos_insti/paisageo.png"), style: styles.institutionLogoPaisageo },
  ];

  return (
    <Screen grid>
      {/* Configures the Stack Header for this screen */}
      <Stack.Screen options={{ title: t("about.title"), headerBackTitle: "" }} />

      {/* 1. HEADER SECTION */}
      <View style={[styles.headerContainer, gridRowStyle]}>
        <View
          style={[styles.logoBadge, { backgroundColor: tokens.surface, borderColor: tokens.border }]}
        >
          <Image
            source={require("../assets/images/logo/nomos-logo-master.png")}
            style={styles.headerLogo}
            resizeMode="contain"
          />
        </View>
        <View style={styles.headerTextContainer}>
          <AppText variant="title">{t("home.title")}</AppText>
          <AppText color="primarySoft" style={styles.subHeader}>
            {t("about.subtitle")}
          </AppText>
        </View>
      </View>

      {/* 2. PROJECT DESCRIPTION */}
      <Card>
        <AppText justified>{t("about.description")}</AppText>
      </Card>

      {/* 3. ACADEMIC CREDITS SECTION */}
      <Card title={t("about.credits")}>
        <ListRow justified icon="account" title={t("about.author")} description={t("about.authorName")} />
        <LinkRow
          links={[
            { label: "ResearchGate", url: authorLinks.pablo.researchgate },
            { label: "Lattes", url: authorLinks.pablo.lattes },
            { label: "GitHub", url: authorLinks.pablo.github },
          ]}
        />
        <ListRow justified icon="school" title={t("about.advisor")} description={t("about.advisorName")} />
        <LinkRow
          links={[
            { label: "ResearchGate", url: authorLinks.lucas.researchgate },
            { label: "Lattes", url: authorLinks.lucas.lattes },
          ]}
        />
        <ListRow justified icon="bank" title={t("about.institution")} description={t("about.institutionName")} />
        <LinkRow
          links={[
            { label: t("about.institutionalWebsite"), url: institutionLinks.ufpe },
            { label: t("about.socialMedia"), url: institutionLinks.ufpeInstagram },
          ]}
        />
        <ListRow
          justified
          icon="account-group"
          title={t("about.researchGroups")}
          description={t("about.researchGroupsName")}
        />
        <LinkRow
          links={[
            { label: t("about.institutionalWebsite"), url: institutionLinks.paisageo },
            { label: t("about.socialMedia"), url: institutionLinks.paisageoInstagram },
          ]}
        />
      </Card>

      {/* 4. TECH STACK SECTION */}
      <Card title={t("about.technology")}>
        <ListRow
          justified
          icon="database"
          title={t("about.techDatabaseTitle")}
          description={t("about.techDatabaseDesc")}
        />
        <ListRow
          justified
          icon="react"
          title={t("about.techFrameworkTitle")}
          description={t("about.techFrameworkDesc")}
        />
        <ListRow
          justified
          icon="sitemap"
          title={t("about.techArchitectureTitle")}
          description={t("about.techArchitectureDesc")}
        />
      </Card>

      {/* 5. LICENSE SECTION */}
      <Card title={t("about.license")}>
        <ListRow
          justified
          icon="shield-check-outline"
          title={t("about.licenseName")}
          description={t("about.licenseDesc")}
        />
        <Button
          variant="secondary"
          label={t("about.viewLicense")}
          icon="open-in-new"
          onPress={openLicenseLink}
        />
      </Card>

      {/* 6. INSTITUTIONAL CREDITS FOOTER */}
      <Card title={t("about.institutionalCredits")}>
        <AppText justified variant="small" color="textSecondary">
          {t("about.institutionalCreditsDesc")}
        </AppText>

        <View style={styles.logoRow}>
          {institutionLogos.map((logo, index) => (
            // The logos are drawn for a white background, in both themes.
            <View key={index} style={[styles.institutionLogoCard, { borderColor: tokens.border }]}>
              <Image source={logo.source} style={[styles.institutionLogo, logo.style]} resizeMode="contain" />
            </View>
          ))}
        </View>

        <AppText justified variant="small" color="textSecondary">
          {/* Institution names are intentionally not translated - always shown in pt-BR, their official form */}
          Universidade Federal de Pernambuco (UFPE), Programa de Pós-Graduação em Geografia (PPGEO), Coordenação de Aperfeiçoamento de Pessoal de Nível Superior (CAPES), Laboratório de Pesquisa em Dinâmicas de Paisagens Intertropicais (INTERTRÓPICOS) e Grupo de Pesquisa em Geografia e Conservação em Paisagens Tropicais (PAISAGEO).
        </AppText>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.three,
  },
  headerLogo: {
    width: 56,
    height: 56,
  },
  logoBadge: {
    width: 72,
    height: 72,
    borderRadius: radius.small,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTextContainer: {
    flex: 1,
  },
  subHeader: {
    fontStyle: "italic",
  },
  linkRow: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  link: {
    paddingHorizontal: spacing.one,
  },
  logoRow: {
    flexDirection: "row",
    gap: spacing.two,
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginVertical: spacing.two,
  },
  institutionLogoCard: {
    flexGrow: 1,
    minWidth: 92,
    minHeight: 72,
    borderRadius: radius.button,
    borderWidth: StyleSheet.hairlineWidth,
    backgroundColor: fixedColors.logoPlate,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.two,
    paddingVertical: spacing.three,
  },
  institutionLogo: {
    width: "100%",
    height: 42,
  },
  institutionLogoIntertropicos: {
    height: 52,
    transform: [{ scale: 1.08 }],
  },
  institutionLogoUfpe: {
    height: 50,
    transform: [{ scale: 1.05 }],
  },
  institutionLogoPpgeo: {
    height: 50,
    transform: [{ scale: 1.25 }],
  },
  institutionLogoPaisageo: {
    height: 52,
    transform: [{ scale: 1.1 }],
  },
});
