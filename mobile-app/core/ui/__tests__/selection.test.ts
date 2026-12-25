import { hasDescriptions, toggleChoice, toggleValue } from "../selection";

describe("toggleChoice", () => {
  it("selects the tapped option", () => {
    expect(toggleChoice<string>(null, "a", false)).toBe("a");
    expect(toggleChoice("a", "b", true)).toBe("b");
  });

  it("clears the selection on a second tap only when the field is optional", () => {
    expect(toggleChoice("a", "a", true)).toBeNull();
    expect(toggleChoice("a", "a", false)).toBe("a");
  });
});

describe("toggleValue", () => {
  it("adds and removes without changing the original list", () => {
    const values = ["a"];
    expect(toggleValue(values, "b")).toEqual(["a", "b"]);
    expect(toggleValue(values, "a")).toEqual([]);
    expect(values).toEqual(["a"]);
  });
});

describe("hasDescriptions", () => {
  it("is true when any option explains itself", () => {
    expect(hasDescriptions([{}, { desc: "Wet side" }])).toBe(true);
  });

  it("is false without descriptions, or with empty ones", () => {
    expect(hasDescriptions([{}, { desc: "" }])).toBe(false);
    expect(hasDescriptions([])).toBe(false);
  });
});
