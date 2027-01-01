// The height range as the narrow column of the matrix shows it. Display only:
// the labels of KUCHLER_CONFIG, which the formula and the saved data use, stay
// as they are.

/** "20 - 35m" as "20-35"; a decimal comma in every language but English. */
export function compactHeightRange(label: string, language: string): string {
  const compact = label.replace(/m$/i, "").replace(/\s+/g, "");
  return language === "en" ? compact : compact.replace(/\./g, ",");
}
