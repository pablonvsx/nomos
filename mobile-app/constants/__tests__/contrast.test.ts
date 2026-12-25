import { paperColors } from "../paper-colors";
import { themeColors, type ColorMode, type ThemeTokens } from "../tokens";

/** WCAG 2.x relative luminance of a "#RRGGBB" color. */
function luminance(hex: string): number {
  if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) throw new Error(`Not an opaque hex color: ${hex}`);
  const [r, g, b] = [1, 3, 5].map((i) => {
    const channel = parseInt(hex.slice(i, i + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const SURFACES = ["background", "surface", "surfaceRaised"] as const;

const TEXT: (keyof ThemeTokens)[] = [
  "text",
  "textSecondary",
  "primary",
  "primarySoft",
  "success",
  "warning",
  "danger",
  "info",
];

const ON_PAIRS: [keyof ThemeTokens, keyof ThemeTokens][] = [
  ["onPrimary", "primary"],
  ["onPrimaryContainer", "primaryContainer"],
  ["onStatus", "success"],
  ["onStatus", "warning"],
  ["onStatus", "danger"],
  ["onStatus", "info"],
];

const PAPER_PAIRS = [
  ["onBackground", "background"],
  ["onSurface", "surface"],
  ["onSurfaceVariant", "surfaceVariant"],
  ["onPrimary", "primary"],
  ["onPrimaryContainer", "primaryContainer"],
  ["onSecondary", "secondary"],
  ["onSecondaryContainer", "secondaryContainer"],
  ["onTertiary", "tertiary"],
  ["onTertiaryContainer", "tertiaryContainer"],
  ["onError", "error"],
  ["onErrorContainer", "errorContainer"],
  ["inverseOnSurface", "inverseSurface"],
  ["inversePrimary", "inverseSurface"],
] as const;

describe.each<ColorMode>(["dark", "light"])("%s theme contrast", (mode) => {
  const tokens = themeColors[mode];

  it.each(TEXT)("%s reads on every surface (4.5:1)", (name) => {
    for (const surface of SURFACES) {
      expect(contrast(tokens[name], tokens[surface])).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(ON_PAIRS)("%s reads on %s (4.5:1)", (text, fill) => {
    expect(contrast(tokens[text], tokens[fill])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(PAPER_PAIRS)("Paper %s reads on %s (4.5:1)", (text, fill) => {
    const colors = paperColors(mode);
    expect(contrast(colors[text], colors[fill])).toBeGreaterThanOrEqual(4.5);
  });

  it("borderStrong stands out on every surface (3:1)", () => {
    for (const surface of SURFACES) {
      expect(contrast(tokens.borderStrong, tokens[surface])).toBeGreaterThanOrEqual(3);
    }
  });
});
