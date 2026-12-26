import React from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FieldFocusContext } from "@/components/ui/FieldFocusContext";
import { GridCellContext } from "@/components/ui/GridCellContext";
import ScrollJumpButtons from "@/components/ui/ScrollJumpButtons";
import { maxWidth, spacing } from "@/constants/tokens";
import { gridCellStyle, gridFlowStyle, gridWidthStyle } from "@/core/ui/grid";
import { useBottomContentPadding } from "@/hooks/use-bottom-content-padding";
import { useScrollOverflow } from "@/hooks/use-scroll-overflow";
import { useScrollToInput } from "@/hooks/use-scroll-to-input";
import { useTokens } from "@/hooks/use-tokens";
import { useColumns } from "@/hooks/use-window-class";

export interface ScreenProps {
  children: React.ReactNode;
  /** Leaves room for the status bar, for screens without a header. */
  insetTop?: boolean;
  /** Extra style of the content, for example to spread it over the whole height. */
  contentStyle?: StyleProp<ViewStyle>;
  /** Stays fixed below the scrolling content, usually the main action. */
  footer?: React.ReactNode;
  /** Buttons that jump to the top and the bottom, for long forms. */
  scrollJumps?: boolean;
  /** Lays the cards out in two columns in wide windows. */
  grid?: boolean;
}

/** Room below the content so the jump buttons do not cover its end. */
const JUMP_BUTTONS_CLEARANCE = 120;

/**
 * The scrolling body of a screen: theme background, standard spacing, a single
 * centered column, and the keyboard and safe area handling of the form screens.
 */
export function Screen({
  children,
  insetTop = false,
  contentStyle,
  footer,
  scrollJumps = false,
  grid = false,
}: ScreenProps) {
  const tokens = useTokens();
  const twoColumns = useColumns() === 2 && grid;
  const insets = useSafeAreaInsets();
  const { canScroll, onContentSizeChange, onLayout } = useScrollOverflow();
  const showJumps = scrollJumps && canScroll;
  const bottomPadding = useBottomContentPadding();
  const { scrollViewRef, handleFocus } = useScrollToInput();

  return (
    <View style={[styles.screen, { backgroundColor: tokens.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 100 : 80}
        style={styles.screen}
      >
        <FieldFocusContext.Provider value={handleFocus}>
          <ScrollView
            ref={scrollViewRef}
            onContentSizeChange={scrollJumps ? onContentSizeChange : undefined}
            onLayout={scrollJumps ? onLayout : undefined}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.content,
              // With a footer, the safe area is the footer's to keep.
              {
                paddingBottom: footer
                  ? spacing.three
                  : Math.max(spacing.six, bottomPadding + (showJumps ? JUMP_BUTTONS_CLEARANCE : 0)),
              },
              insetTop && { paddingTop: insets.top + spacing.three },
              twoColumns && [gridFlowStyle, gridWidthStyle],
              contentStyle,
            ]}
          >
            <GridCellContext.Provider value={twoColumns ? gridCellStyle : null}>
              {children}
            </GridCellContext.Provider>
          </ScrollView>
        </FieldFocusContext.Provider>

        {scrollJumps ? (
          <ScrollJumpButtons
            visible={canScroll}
            onScrollToTop={() => scrollViewRef.current?.scrollTo({ y: 0, animated: true })}
            onScrollToBottom={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
          />
        ) : null}
      </KeyboardAvoidingView>

      {footer ? (
        <View
          style={[
            styles.footer,
            {
              backgroundColor: tokens.surface,
              borderTopColor: tokens.border,
              paddingBottom: bottomPadding,
            },
          ]}
        >
          <View style={styles.footerContent}>{footer}</View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    width: "100%",
    maxWidth: maxWidth.screen,
    alignSelf: "center",
    padding: spacing.three,
    gap: spacing.three,
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    padding: spacing.three,
  },
  footerContent: {
    width: "100%",
    maxWidth: maxWidth.screen,
    alignSelf: "center",
  },
});
