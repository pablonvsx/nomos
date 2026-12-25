// mobile-app/components/ui/ScrollJumpButtons.tsx
import React, { useEffect, useRef, useState } from "react";
import { Animated, Keyboard, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { MapButton } from "@/components/map/MapButton";
import { spacing } from "@/constants/tokens";
import { useI18n } from "@/contexts/i18n-context";

interface ScrollJumpButtonsProps {
  visible: boolean;
  onScrollToTop: () => void;
  onScrollToBottom: () => void;
}

export default function ScrollJumpButtons({
  visible,
  onScrollToTop,
  onScrollToBottom,
}: ScrollJumpButtonsProps) {
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const opacity = useRef(new Animated.Value(0)).current;
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    const showSub = Keyboard.addListener("keyboardDidShow", () =>
      setKeyboardVisible(true),
    );
    const hideSub = Keyboard.addListener("keyboardDidHide", () =>
      setKeyboardVisible(false),
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const shown = visible && !keyboardVisible;

  useEffect(() => {
    Animated.timing(opacity, {
      toValue: shown ? 1 : 0,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [shown, opacity]);

  return (
    <Animated.View
      pointerEvents={shown ? "box-none" : "none"}
      style={[styles.container, { bottom: insets.bottom + spacing.three, opacity }]}
    >
      <MapButton
        icon="chevron-double-up"
        accessibilityLabel={t("survey.scrollToTop")}
        onPress={onScrollToTop}
        style={styles.button}
      />
      <MapButton
        icon="chevron-double-down"
        accessibilityLabel={t("survey.scrollToBottom")}
        onPress={onScrollToBottom}
        style={styles.button}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    right: spacing.three,
    alignItems: "center",
  },
  // MapButton floats by default; here the two stack inside the container.
  button: {
    position: "relative",
  },
});
