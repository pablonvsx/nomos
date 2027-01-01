import React from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { Modal, Portal } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/components/ui/AppText";
import { FieldFocusContext } from "@/components/ui/FieldFocusContext";
import { IconAction } from "@/components/ui/IconAction";
import { ReadingDensityContext } from "@/components/ui/ReadingDensityContext";
import { maxWidth, radius, size, spacing, typography } from "@/constants/tokens";
import { useI18n } from "@/contexts/i18n-context";
import { useScrollToInput } from "@/hooks/use-scroll-to-input";
import { useTokens } from "@/hooks/use-tokens";

export interface ModalSheetProps {
  visible: boolean;
  title: string;
  /** Back button and a tap outside. */
  onDismiss: () => void;
  /** False while the sheet must not be closed, for example while saving. */
  dismissable?: boolean;
  /**
   * The "x" at the end of the title, for forms, pickers, lists and information.
   * Not for confirmations, alerts or running operations, which are answered by
   * their buttons. It is apart from onDismiss because it may clean up more than
   * a tap outside does, or work where a tap outside is blocked.
   */
  close?: { onPress: () => void; disabled?: boolean };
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
  close,
  footer,
  scrollable = true,
  children,
}: ModalSheetProps) {
  const tokens = useTokens();
  // Read here: what a Portal renders does not reach the app's contexts.
  const { t } = useI18n();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // The screen's own keyboard handling does not reach inside a Portal.
  const { scrollViewRef, handleFocus } = useScrollToInput();

  return (
    <Portal>
      {/* A sheet keeps the usual sizes, whatever the screen it opens from. */}
      <ReadingDensityContext.Provider value={false}>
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
                {close ? (
                  <View style={styles.header}>
                    <AppText variant="subtitle" style={styles.title}>
                      {title}
                    </AppText>
                    <IconAction
                      icon="close"
                      iconSize={CLOSE_ICON}
                      color="textSecondary"
                      accessibilityLabel={t("common.close")}
                      onPress={close.onPress}
                      disabled={close.disabled}
                      style={styles.close}
                    />
                  </View>
                ) : (
                  <AppText variant="subtitle">{title}</AppText>
                )}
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
      </ReadingDensityContext.Provider>
    </Portal>
  );
}

const CLOSE_ICON = 24;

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
  header: {
    flexDirection: "row",
    // The "x" stays by the first line of a title that wraps.
    alignItems: "flex-start",
    gap: spacing.two,
  },
  title: {
    flex: 1,
  },
  close: {
    // The touch area is larger than the icon: it must not stretch the header,
    // and the icon itself lines up with the right edge of the content.
    marginVertical: -(size.control - typography.subtitle.lineHeight) / 2,
    marginRight: -(size.control - CLOSE_ICON) / 2,
  },
  body: {
    flexGrow: 0,
    flexShrink: 1,
  },
  bodyContent: {
    gap: spacing.three,
  },
});
