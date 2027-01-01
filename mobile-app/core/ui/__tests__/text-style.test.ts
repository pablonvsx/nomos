import { typography } from "@/constants/tokens";
import { textStyle } from "@/core/ui/text-style";

describe("text style", () => {
  it("is the typography token outside of the reading density", () => {
    for (const variant of Object.keys(typography) as (keyof typeof typography)[]) {
      expect(textStyle(variant, false)).toBe(typography[variant]);
    }
  });

  it("takes the reading sizes", () => {
    expect(textStyle("subtitle", true)).toMatchObject({ fontSize: 16, lineHeight: 22 });
    for (const variant of ["default", "small", "smallBold"] as const) {
      expect(textStyle(variant, true)).toMatchObject({ fontSize: 13, lineHeight: 18 });
    }
    expect(textStyle("smallBold", true).fontWeight).toBe("700");
  });

  it("keeps the caption, already the smallest", () => {
    expect(textStyle("caption", true)).toBe(typography.caption);
  });
});
