import { thumbnailSize } from "../thumbnail-size";

const GRID = { columns: 3, gap: 8, max: 160 };

describe("thumbnailSize", () => {
  it("fits three thumbnails and their gaps in the row", () => {
    expect(thumbnailSize(296, GRID)).toBe(93);
    expect(3 * thumbnailSize(296, GRID) + 2 * GRID.gap).toBeLessThanOrEqual(296);
  });

  it("does not grow past the maximum on wide screens", () => {
    expect(thumbnailSize(575, GRID)).toBe(160);
  });

  it("is never negative", () => {
    expect(thumbnailSize(0, GRID)).toBe(0);
  });
});
