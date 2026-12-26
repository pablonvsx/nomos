// Selection rules of the chip groups and select fields (components/ui). Pure.

export interface ChoiceOption<T extends string> {
  value: T;
  label: string;
  /** A choice that is not possible right now. Honored by the chip groups. */
  disabled?: boolean;
}

/**
 * The value after tapping an option of a single choice. Tapping the selected
 * one again clears it, but only where the field is optional.
 */
export function toggleChoice<T>(current: T | null, tapped: T, optional: boolean): T | null {
  return optional && current === tapped ? null : tapped;
}

/** The values after tapping an option of a multiple choice. */
export function toggleValue<T>(values: readonly T[], tapped: T): T[] {
  return values.includes(tapped) ? values.filter((value) => value !== tapped) : [...values, tapped];
}

/** Options that explain themselves are listed as rows; bare ones fit in chips. */
export function hasDescriptions(options: readonly { desc?: string }[]): boolean {
  return options.some((option) => Boolean(option.desc));
}
