import { sanitizePackageSpecies, toPackageSpecies } from "../point-species";

describe("toPackageSpecies", () => {
  it("writes only the fields that are filled in, and abundance as null when not recorded", () => {
    expect(
      toPackageSpecies([{ scientific_name: "", common_names: ["  mandacaru ", ""], genus: "", abundance: null }]),
    ).toEqual([{ common_names: ["mandacaru"], abundance: null }]);
  });
});

describe("sanitizePackageSpecies", () => {
  it.each([undefined, null, "Cereus", { scientific_name: "Cereus" }])(
    "says nothing (undefined) when the field is %p",
    (value) => {
      expect(sanitizePackageSpecies(value)).toBeUndefined();
    },
  );

  it("keeps an empty list as an empty list", () => {
    expect(sanitizePackageSpecies([])).toEqual([]);
  });

  it("keeps the valid entries and only the known fields", () => {
    expect(
      sanitizePackageSpecies([
        { scientific_name: "Cereus jamacaru", genus: null, family: "Cactaceae", abundance: 2, point_id: 9 },
        { common_names: ["catingueira"] },
      ]),
    ).toEqual([
      { scientific_name: "Cereus jamacaru", family: "Cactaceae", abundance: 2 },
      { common_names: ["catingueira"], abundance: null },
    ]);
  });

  it.each([
    { family: "Cactaceae" },
    { scientific_name: "   " },
    { scientific_name: 5 },
    { scientific_name: "A", family: {} },
    { common_names: "catingueira" },
    { common_names: [1] },
    { scientific_name: "A", abundance: "2" },
    { scientific_name: "A", abundance: Number.NaN },
  ])("drops %p", (entry) => {
    expect(sanitizePackageSpecies([entry, { scientific_name: "Valid" }])).toEqual([
      { scientific_name: "Valid", abundance: null },
    ]);
  });

  it("says nothing when a list has entries but none is valid, so nothing local is erased", () => {
    expect(sanitizePackageSpecies([{ family: "Cactaceae" }])).toBeUndefined();
  });
});
