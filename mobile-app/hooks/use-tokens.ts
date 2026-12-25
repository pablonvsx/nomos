import { themeColors, type ThemeTokens } from "@/constants/tokens";
import { useTheme } from "@/contexts/theme-context";

/** The color tokens of the theme in use. */
export function useTokens(): ThemeTokens {
  return themeColors[useTheme().colorScheme];
}
