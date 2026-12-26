import React, { Component, ErrorInfo, ReactNode } from "react";
import {
  Appearance,
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
} from "react-native";
import { router } from "expo-router";
import { opacity, radius, size, spacing, themeColors, typography } from "@/constants/tokens";
import { useI18n } from "@/contexts/i18n-context";

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
  fallbackMessage?: string;
  tryAgainLabel?: string;
  goBackLabel?: string;
  errorDetailsLabel?: string;
  showDetails?: boolean;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

/**
 * Error Boundary Component
 * Catches JavaScript errors anywhere in the child component tree
 * and displays a fallback UI instead of crashing the whole app.
 */
export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      error,
      errorInfo: null,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Log error to console for debugging
    console.error("ErrorBoundary caught an error:", error, errorInfo);

    this.setState({
      error,
      errorInfo,
    });
  }

  handleReset = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
  };

  handleGoBack = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });

    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  render() {
    if (this.state.hasError) {
      const {
        fallbackTitle,
        fallbackMessage,
        showDetails = false,
      } = this.props;
      const { error, errorInfo } = this.state;

      // Straight from the tokens: the screen that replaces a crash must not depend
      // on the theme context, so it follows the phone's color scheme.
      const c = themeColors[Appearance.getColorScheme() === "dark" ? "dark" : "light"];
      return (
        <View style={[styles.container, { backgroundColor: c.background }]}>
          <View style={styles.content}>
            <Text style={styles.icon}>⚠️</Text>
            <Text style={[styles.title, { color: c.text }]}>{fallbackTitle}</Text>
            <Text style={[styles.message, { color: c.textSecondary }]}>{fallbackMessage}</Text>

            {showDetails && error && (
              <ScrollView style={[styles.detailsContainer, { backgroundColor: c.surfaceRaised }]}>
                <Text style={[styles.detailsTitle, { color: c.text }]}>{this.props.errorDetailsLabel}</Text>
                <Text style={[styles.detailsText, { color: c.textSecondary }]}>{error.toString()}</Text>
                {errorInfo && (
                  <Text style={[styles.detailsText, { color: c.textSecondary }]}>
                    {errorInfo.componentStack}
                  </Text>
                )}
              </ScrollView>
            )}

            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.button,
                { backgroundColor: c.primary, borderColor: c.primary },
                pressed && { opacity: opacity.pressed },
              ]}
              onPress={this.handleReset}
            >
              <Text style={[styles.buttonText, { color: c.onPrimary }]}>{this.props.tryAgainLabel}</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.button,
                { backgroundColor: c.surfaceRaised, borderColor: c.border },
                pressed && { opacity: opacity.pressed },
              ]}
              onPress={this.handleGoBack}
            >
              <Text style={[styles.buttonText, { color: c.text }]}>{this.props.goBackLabel}</Text>
            </Pressable>
          </View>
        </View>
      );
    }

    return this.props.children;
  }
}

/** The boundary with its texts in the app language. */
export function ErrorBoundaryThemed(props: Omit<Props, "tryAgainLabel" | "goBackLabel" | "errorDetailsLabel">) {
  const { t } = useI18n();
  return (
    <ErrorBoundary
      {...props}
      fallbackTitle={props.fallbackTitle ?? t("common.somethingWentWrong")}
      fallbackMessage={props.fallbackMessage ?? t("common.unexpectedError")}
      tryAgainLabel={t("common.tryAgain")}
      goBackLabel={t("common.back")}
      errorDetailsLabel={t("common.errorDetails")}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.four,
  },
  content: {
    width: "100%",
    maxWidth: 400,
    gap: spacing.three,
  },
  icon: {
    fontSize: spacing.six,
  },
  title: {
    ...typography.title,
  },
  message: {
    ...typography.default,
  },
  detailsContainer: {
    maxHeight: 200,
    borderRadius: radius.small,
    padding: spacing.three,
  },
  detailsTitle: {
    ...typography.smallBold,
    marginBottom: spacing.two,
  },
  detailsText: {
    ...typography.caption,
    fontFamily: "monospace",
  },
  button: {
    minHeight: size.control,
    borderRadius: radius.button,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.three,
    paddingVertical: spacing.two,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    ...typography.smallBold,
  },
});
