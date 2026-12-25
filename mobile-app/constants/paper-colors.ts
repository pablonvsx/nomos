// Paper (MD3) color roles built from the tokens (docs/15_DESIGN_SYSTEM.md, section 9).
// Every role is listed on purpose: the type check fails if one is missing, so
// none of them can fall back to the default MD3 purple.

import type { MD3Theme } from "react-native-paper";

import { fixedColors, themeColors, type ColorMode } from "./tokens";

/** "#RRGGBB" plus an opacity, for the disabled roles. */
function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function paperColors(mode: ColorMode): MD3Theme["colors"] {
  const tokens = themeColors[mode];
  const inverse = themeColors[mode === "dark" ? "light" : "dark"];

  return {
    background: tokens.background,
    onBackground: tokens.text,
    surface: tokens.surface,
    onSurface: tokens.text,
    surfaceVariant: tokens.surfaceRaised,
    onSurfaceVariant: tokens.textSecondary,
    surfaceDisabled: withAlpha(tokens.text, 0.12),
    onSurfaceDisabled: withAlpha(tokens.text, 0.38),

    primary: tokens.primary,
    onPrimary: tokens.onPrimary,
    primaryContainer: tokens.primaryContainer,
    onPrimaryContainer: tokens.onPrimaryContainer,

    secondary: tokens.primarySoft,
    onSecondary: tokens.onPrimary,
    secondaryContainer: tokens.surfaceRaised,
    onSecondaryContainer: tokens.text,

    tertiary: tokens.success,
    onTertiary: tokens.onStatus,
    tertiaryContainer: tokens.surfaceRaised,
    onTertiaryContainer: tokens.text,

    error: tokens.danger,
    onError: tokens.onStatus,
    errorContainer: tokens.surfaceRaised,
    onErrorContainer: tokens.danger,

    outline: tokens.borderStrong,
    outlineVariant: tokens.border,

    inverseSurface: tokens.text,
    inverseOnSurface: tokens.background,
    inversePrimary: inverse.primary,

    shadow: fixedColors.shadow,
    scrim: tokens.scrim,
    backdrop: tokens.scrim,

    elevation: {
      level0: "transparent",
      level1: tokens.surface,
      level2: tokens.surface,
      level3: tokens.surfaceRaised,
      level4: tokens.surfaceRaised,
      level5: tokens.surfaceRaised,
    },
  };
}
