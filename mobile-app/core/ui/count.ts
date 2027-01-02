// "1 class", "3 classes". Pure. The languages of the app only tell one from many.

export function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/** Whether a number takes the singular. French also says it of zero. */
export function isSingular(count: number, language: string): boolean {
  return count === 1 || (count === 0 && language === "fr");
}
