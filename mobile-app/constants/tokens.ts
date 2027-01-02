// Visual tokens of the 2.0 design system (docs/15_DESIGN_SYSTEM.md).
// This is the only file that holds color values.

export type ColorMode = "light" | "dark";

export interface ThemeTokens {
  // Surfaces and text
  background: string;
  surface: string;
  surfaceRaised: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  primary: string;
  onPrimary: string;
  primarySoft: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  // Status
  success: string;
  warning: string;
  danger: string;
  info: string;
  onStatus: string;
  // Overlay behind modals and sheets
  scrim: string;
}

export const themeColors: Record<ColorMode, ThemeTokens> = {
  dark: {
    background: "#08161A",
    surface: "#0F2126",
    surfaceRaised: "#172F36",
    border: "#2A4A52",
    borderStrong: "#5B858C",
    text: "#E8F2F0",
    textSecondary: "#A0BCBA",
    primary: "#B5D3CC",
    onPrimary: "#0A252C",
    primarySoft: "#8FCFC3",
    primaryContainer: "#15596A",
    onPrimaryContainer: "#EAF6F4",
    success: "#4ADE80",
    warning: "#FACC15",
    danger: "#F87171",
    info: "#60A5FA",
    onStatus: "#08161A",
    scrim: "rgba(8, 22, 26, 0.85)",
  },
  light: {
    background: "#F2F7F6",
    surface: "#FFFFFF",
    surfaceRaised: "#E8F1EF",
    border: "#C6DAD6",
    borderStrong: "#5F827F",
    text: "#0E252B",
    textSecondary: "#47636A",
    primary: "#15596A",
    onPrimary: "#FFFFFF",
    primarySoft: "#15596A",
    primaryContainer: "#B5D3CC",
    onPrimaryContainer: "#0A252C",
    success: "#15703A",
    warning: "#855400",
    danger: "#B3261E",
    info: "#1D5FBF",
    onStatus: "#FFFFFF",
    scrim: "rgba(14, 37, 43, 0.45)",
  },
};

/** Colors that are the same in both themes. */
export const fixedColors = {
  mapLayer: "#4A90E2",
  mapLayerFill: "rgba(74, 144, 226, 0.2)",
  mapRoute: "#FF0000",
  mapCurrentPoint: "#00C853",
  mapPoint: "#FFD700",
  logoPlate: "#FFFFFF",
  shadow: "#000000",
} as const;

export const radius = {
  small: 12,
  button: 14,
  card: 20,
  /** The square behind the icon of a settings row. */
  iconBox: 10,
  full: 999,
} as const;

export const spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

/** Default borders use StyleSheet.hairlineWidth. */
export const borderWidth = {
  selected: 2,
} as const;

/** Text scale on the system font. */
export const typography = {
  title: { fontSize: 32, lineHeight: 40, fontWeight: "700" },
  /** The title of a screen without a header. */
  heading: { fontSize: 24, lineHeight: 30, fontWeight: "700" },
  subtitle: { fontSize: 20, lineHeight: 28, fontWeight: "600" },
  default: { fontSize: 16, lineHeight: 24, fontWeight: "500" },
  small: { fontSize: 14, lineHeight: 20, fontWeight: "500" },
  smallBold: { fontSize: 14, lineHeight: 20, fontWeight: "700" },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: "500" },
  /** The state under the name of a small block, and the caption of a figure. */
  micro: { fontSize: 11, lineHeight: 14, fontWeight: "500" },
  /** A number that stands out in a small block. */
  figure: { fontSize: 18, lineHeight: 24, fontWeight: "700" },
} as const;

/** The tighter sizes of a screen that is only read (design system, section 4). */
export const readingDensity = {
  typography: {
    subtitle: { fontSize: 16, lineHeight: 22, fontWeight: "600" },
    default: { fontSize: 13, lineHeight: 18, fontWeight: "500" },
    small: { fontSize: 13, lineHeight: 18, fontWeight: "500" },
    smallBold: { fontSize: 13, lineHeight: 18, fontWeight: "700" },
  },
  cardPadding: 12,
  gap: spacing.one,
} as const;

/** Minimum heights of touch targets. */
export const size = {
  control: 48,
  marking: 44,
  chip: 40,
  /** Round number at the start of a list row. */
  badge: 28,
  /** The square behind the icon of a settings row. */
  iconBox: 32,
  /** A segmented control, its segments being 48 of it. */
  segmented: 52,
} as const;

/** Window widths where the medium and the expanded classes start (design system, section 8). */
export const breakpoint = {
  medium: 600,
  expanded: 840,
} as const;

/** Content never grows wider than this on tablets. */
export const maxWidth = {
  screen: 640,
  sheet: 560,
  // Lists and cards in two columns.
  grid: 1040,
} as const;

export const opacity = {
  pressed: 0.8,
  disabled: 0.4,
} as const;
