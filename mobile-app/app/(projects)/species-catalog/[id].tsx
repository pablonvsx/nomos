import { useLocalSearchParams, Stack } from "expo-router";
import { View } from "react-native";
import SpeciesManagementModal from "@/components/species/SpeciesManagementModal";
import { useI18n } from "@/contexts/i18n-context";
import { useBottomContentPadding } from "@/hooks/use-bottom-content-padding";
import { useTokens } from "@/hooks/use-tokens";

export default function SpeciesCatalogScreen() {
  const { id, lat, lng } = useLocalSearchParams<{
    id: string;
    lat?: string;
    lng?: string;
  }>();
  const bottomPadding = useBottomContentPadding();
  const tokens = useTokens();
  const { t } = useI18n();

  return (
    <View style={{ flex: 1, backgroundColor: tokens.background, paddingBottom: bottomPadding }}>
      <Stack.Screen options={{ title: t("species.speciesCatalog") }} />
      <SpeciesManagementModal
        mode="screen"
        visible={true}
        projectId={parseInt(id)}
        latitude={lat ? parseFloat(lat) : undefined}
        longitude={lng ? parseFloat(lng) : undefined}
        onDismiss={() => {}}
      />
    </View>
  );
}
