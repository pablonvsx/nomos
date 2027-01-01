// Which size each text variant takes. Pure, so it is testable under plain Node.

import type { TextStyle } from "react-native";

import { readingDensity, typography } from "@/constants/tokens";

export type TextVariant = keyof typeof typography;

/** Variants the reading density does not list keep their size. */
export function textStyle(variant: TextVariant, reading: boolean): TextStyle {
  const dense: Partial<Record<TextVariant, TextStyle>> = readingDensity.typography;
  return (reading ? dense[variant] : undefined) ?? typography[variant];
}
