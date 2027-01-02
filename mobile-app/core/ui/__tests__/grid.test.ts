import { maxWidth } from "@/constants/tokens";
import { columnsFor, gridCardWidth, gridCellStyle, listColumns, pairFitsInCard } from "@/core/ui/grid";

describe("columns of the window", () => {
  it("are two only in the expanded class", () => {
    expect(columnsFor("compact")).toBe(1);
    expect(columnsFor("medium")).toBe(1);
    expect(columnsFor("expanded")).toBe(2);
  });

  it("leave room between the two cells", () => {
    expect(parseFloat(gridCellStyle.width) * 2).toBeLessThan(100);
  });
});

describe("card width", () => {
  it("is the screen column without its padding", () => {
    expect(gridCardWidth(360, 1)).toBe(328);
    expect(gridCardWidth(800, 1)).toBe(maxWidth.screen - 32);
  });

  it("is a cell of the wider grid with two columns", () => {
    expect(gridCardWidth(900, 2)).toBeCloseTo(868 * 0.492);
    expect(gridCardWidth(1600, 2)).toBeCloseTo((maxWidth.grid - 32) * 0.492);
  });
});

describe("two blocks inside a card", () => {
  it("go side by side on a common phone", () => {
    expect(pairFitsInCard(360, 1, 1)).toBe(true);
    expect(pairFitsInCard(411, 1, 1.15)).toBe(true);
  });

  it("go one under the other on a narrow screen or with a large font", () => {
    expect(pairFitsInCard(320, 1, 1)).toBe(false);
    expect(pairFitsInCard(360, 1, 1.15)).toBe(false);
    expect(pairFitsInCard(411, 1, 1.3)).toBe(false);
  });

  it("go side by side in one of the two columns of a wide window", () => {
    expect(pairFitsInCard(840, 2, 1)).toBe(true);
  });
});

describe("list columns", () => {
  it("has no row style with one column", () => {
    expect(listColumns(1)).toEqual({ key: 1, numColumns: 1, columnWrapperStyle: undefined });
  });

  it("remounts the list when the number changes", () => {
    expect(listColumns(2).key).not.toBe(listColumns(1).key);
    expect(listColumns(2).columnWrapperStyle).toBeDefined();
  });
});
