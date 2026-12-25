import { Tabs } from "expo-router";
import React from "react";

import { HapticTab } from "@/components/HapticTab";
import { IconSymbol } from "@/components/ui/IconSymbol";
import { themeColors } from "@/constants/tokens";
import { useTheme } from "@/contexts/theme-context";
import { useI18n } from "@/contexts/i18n-context";

export default function TabLayout() {
  const { colorScheme } = useTheme();
  const { t } = useI18n();
  const tokens = themeColors[colorScheme];

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: tokens.primarySoft,
        tabBarInactiveTintColor: tokens.textSecondary,
        tabBarStyle: {
          backgroundColor: tokens.surface,
          borderTopColor: tokens.border,
        },
        headerShown: false,
        tabBarButton: HapticTab,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t("tabs.home"),
          tabBarIcon: ({ color }) => (
            <IconSymbol size={28} name="house.fill" color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="resources"
        options={{
          title: t("tabs.resources"),
          tabBarAccessibilityLabel: t("tabs.resources"),
          tabBarIcon: ({ color }) => (
            <IconSymbol
              size={28}
              name="book.fill"
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t("tabs.settings"),
          tabBarIcon: ({ color }) => (
            <IconSymbol size={28} name="gearshape.fill" color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
