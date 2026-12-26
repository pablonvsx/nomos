import React from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { Modal, Portal } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/components/ui/AppText";
import { FieldFocusContext } from "@/components/ui/FieldFocusContext";
import { maxWidth, radius, spacing } from "@/constants/tokens";
import { useScrollToInput } from "@/hooks/use-scroll-to-input";
import { useTokens } from "@/hooks/use-tokens";

export interface ModalSheetProps {
  visible: boolean;
  title: string;
  /** Back button and a tap outside. */
  onDismiss: () => void;
  /** False while the sheet must not be closed, for example while saving. */
  dismissable?: boolean;
  /** Stays in place below the scrolling body, usually a ModalFooter. */
  footer?: React.ReactNode;
  /** False when the body scrolls by itself, for example with a FlatList. */
  scrollable?: boolean;
  children: React.ReactNode;
}

/** A centered pop-up over the screen, for short forms and confirmations. */
export function ModalSheet({
  visible,
  title,
  onDismiss,
  dismissable = true,
  footer,
  scrollable = true,
  children,
}: ModalSheetProps) {
  const tokens = useTokens();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // The screen's own keyboard handling does not reach inside a Portal.
  const { scrollViewRef, handleFocus } = useScrollToInput();

  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={onDismiss}
        dismissable={dismissable}
        contentContainerStyle={styles.modal}
      >
        {/* Paper's Modal keeps the top inset as a margin, outside this view. */}
        <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={insets.top} style={styles.fill}>
          <View style={styles.container}>
            {/* The content covers Paper's backdrop, so the tap outside is handled here. */}
            <Pressable
              accessible={false}
              onPress={dismissable ? onDismiss : undefined}
              style={StyleSheet.absoluteFill}
            />
            <View
              style={[
                styles.sheet,
                {
                  maxHeight: height * 0.85,
                  backgroundColor: tokens.surface,
                  borderColor: tokens.border,
                },
              ]}
            >
              <AppText variant="subtitle">{title}</AppText>
              {scrollable ? (
                <FieldFocusContext.Provider value={handleFocus}>
                  <ScrollView
                    ref={scrollViewRef}
                    keyboardShouldPersistTaps="handled"
                    style={styles.body}
                    contentContainerStyle={styles.bodyContent}
                  >
                    {children}
                  </ScrollView>
                </FieldFocusContext.Provider>
              ) : (
                <View style={[styles.body, styles.bodyContent]}>{children}</View>
              )}
              {footer}
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: {
    flex: 1,
    backgroundColor: "transparent",
    elevation: 0,
  },
  fill: {
    flex: 1,
  },
  container: {
    flex: 1,
    justifyContent: "center",
    padding: spacing.three,
  },
  sheet: {
    width: "100%",
    maxWidth: maxWidth.sheet,
    alignSelf: "center",
    flexShrink: 1,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.three,
    gap: spacing.three,
  },
  body: {
    flexGrow: 0,
    flexShrink: 1,
  },
  bodyContent: {
    gap: spacing.three,
  },
});
