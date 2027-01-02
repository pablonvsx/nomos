import { countLabel, isSingular } from "@/core/ui/count";

describe("countLabel", () => {
  it("uses the singular for one only", () => {
    expect(countLabel(1, "class", "classes")).toBe("1 class");
    expect(countLabel(2, "class", "classes")).toBe("2 classes");
    expect(countLabel(0, "class", "classes")).toBe("0 classes");
  });
});

describe("isSingular", () => {
  it("is for one, and for zero in French only", () => {
    expect(isSingular(1, "pt")).toBe(true);
    expect(isSingular(0, "pt")).toBe(false);
    expect(isSingular(0, "fr")).toBe(true);
    expect(isSingular(2, "fr")).toBe(false);
  });
});
