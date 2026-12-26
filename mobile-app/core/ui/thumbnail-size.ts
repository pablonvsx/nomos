/** Side of a square thumbnail, so that a row of `columns` fits in `rowWidth`. */
export function thumbnailSize(
  rowWidth: number,
  { columns, gap, max }: { columns: number; gap: number; max: number },
): number {
  const side = Math.floor((rowWidth - gap * (columns - 1)) / columns);
  return Math.max(0, Math.min(side, max));
}
