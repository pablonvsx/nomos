// src/app/_layout.tsx
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { View, ActivityIndicator } from "react-native";
import { PaperProvider, MD3LightTheme, MD3DarkTheme } from "react-native-paper";
import { ThemeProvider, useTheme } from "../contexts/theme-context";
import { I18nProvider } from "@/contexts/i18n-context";
import { MapDataProvider } from "@/contexts/map-data-context";
import { DialogProvider } from "../hooks/use-dialog";
import { BackupModal } from "@/components/drive-sync/BackupModal";
import { useAppBootstrap } from "@/hooks/use-app-bootstrap";
import { useOrientationLock } from "@/hooks/use-orientation-lock";
import { ProtocolKernelProvider } from "@/contexts/protocol-registry-context";
import { paperColors } from "@/constants/paper-colors";
import "react-native-reanimated";

export default function RootLayout() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <MapDataProvider>
          <ProtocolKernelProvider>
            <ThemedApp />
          </ProtocolKernelProvider>
        </MapDataProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}

function ThemedApp() {
  const { isDarkMode } = useTheme();
  const { isReady } = useAppBootstrap();
  useOrientationLock();

  const colorMode = isDarkMode ? "dark" : "light";
  const paperTheme = {
    ...(isDarkMode ? MD3DarkTheme : MD3LightTheme),
    colors: paperColors(colorMode),
  };

  // Condition 1: If database is NOT ready, show a Loading Spinner
  // This prevents the UI from trying to fetch data from non-existent tables
  if (!isReady) {
    return (
      <>
        <StatusBar style={isDarkMode ? "light" : "dark"} />
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: paperTheme.colors.background,
          }}
        >
          <ActivityIndicator size="large" color={paperTheme.colors.primary} />
        </View>
      </>
    );
  }

  // Condition 2: Database is ready, render the Main Navigation Stack
  return (
    <PaperProvider theme={paperTheme}>
      <StatusBar style={isDarkMode ? "light" : "dark"} />
      <DialogProvider>
        <Stack
          screenOptions={{
            headerStyle: {
              backgroundColor: paperTheme.colors.background,
            },
            headerShadowVisible: false,
            headerTintColor: paperTheme.colors.onSurface,
            headerTitleStyle: {
              fontWeight: "bold",
            },
            // Without this, the native screen container defaults to a
            // white background. That's normally hidden behind whatever
            // each screen renders, but with edgeToEdgeEnabled (see
            // app.config.js) it can show through in the system bar area
            // at the bottom, most noticeably on screens with enough
            // content to scroll.
            contentStyle: {
              backgroundColor: paperTheme.colors.background,
            },
          }}
        >
          {/* The "(tabs)" folder contains the main UI (Home, Map, etc.).
            We hide the header here because the Tabs layout has its own headers.
          */}
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />

          {/* You can add other global screens here later (e.g., Modal, Settings) 
            that exist outside the Tab context 
          */}
        </Stack>
        <BackupModal />
      </DialogProvider>
    </PaperProvider>
  );
}
