import { countLabel } from "@/core/ui/count";

describe("countLabel", () => {
  it("uses the singular for one only", () => {
    expect(countLabel(1, "class", "classes")).toBe("1 class");
    expect(countLabel(2, "class", "classes")).toBe("2 classes");
    expect(countLabel(0, "class", "classes")).toBe("0 classes");
  });
});
