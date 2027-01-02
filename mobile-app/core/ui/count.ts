// "1 class", "3 classes". Pure. The languages of the app only tell one from many.

export function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
