// The two columns of wide windows (design system, section 8.2). Pure, so the
// layout rules are testable under plain Node.

import { maxWidth, readingDensity, spacing } from "@/constants/tokens";
import type { WindowClass } from "@/core/ui/window-class";

export type Columns = 1 | 2;

export function columnsFor(windowClass: WindowClass): Columns {
  return windowClass === "expanded" ? 2 : 1;
}

const CELL_FRACTION = 0.492;

/** Half a row, leaving the space between the two without measuring anything. */
export const gridCellStyle = { width: `${CELL_FRACTION * 100}%` } as const;

/** The wider limit of the content that is laid out in two columns. */
export const gridWidthStyle = { maxWidth: maxWidth.grid } as const;

/** Cells placed left to right, then down. A lone last cell stays at the start. */
export const gridFlowStyle = {
  flexDirection: "row",
  flexWrap: "wrap",
  justifyContent: "space-between",
  alignItems: "flex-start",
  columnGap: 0,
} as const;

/** For what takes the whole row of a grid. */
export const gridRowStyle = { width: "100%" } as const;

/** Width of a card on a screen with standard padding, to size what is inside it. */
export function gridCardWidth(windowWidth: number, columns: Columns): number {
  const limit = columns === 2 ? maxWidth.grid : maxWidth.screen;
  const row = Math.min(windowWidth, limit) - 2 * spacing.three;
  return columns === 2 ? row * CELL_FRACTION : row;
}

/** Room that two small blocks need side by side, at the normal font size. */
const PAIR_MIN_WIDTH = 300;

/**
 * Whether two small blocks inside a card of a dense screen go side by side, or one under
 * the other. Decided before the layout: a row that wraps can leave empty space under it.
 */
export function pairFitsInCard(windowWidth: number, columns: Columns, fontScale: number): boolean {
  const inner = gridCardWidth(windowWidth, columns) - 2 * readingDensity.cardPadding;
  return inner >= PAIR_MIN_WIDTH * fontScale;
}

/**
 * What a FlatList takes for a number of columns. The key follows it because
 * React Native cannot change numColumns of a mounted list, and it rejects a row
 * style on a list of one column.
 */
export function listColumns(columns: Columns) {
  return {
    key: columns,
    numColumns: columns,
    columnWrapperStyle: columns === 2 ? ({ justifyContent: "space-between" } as const) : undefined,
  };
}
