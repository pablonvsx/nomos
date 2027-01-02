import { speciesInCustomModules, summarizeSpecies } from "@/core/species-catalog/catalog-summary";
import type { CustomSection } from "@/types/database";

const of = (...families: (string | null)[]) => families.map((family) => ({ family }));

describe("summarizeSpecies", () => {
  it("is all zeros for an empty project", () => {
    expect(summarizeSpecies([], [])).toEqual({ inCatalog: 0, families: 0, inPoints: 0, slices: [] });
  });

  it("lists fewer than three families without a rest", () => {
    const summary = summarizeSpecies(of("Fabaceae", "Myrtaceae", "Fabaceae"), []);
    expect(summary.families).toBe(2);
    expect(summary.slices).toEqual([
      { family: "Fabaceae", count: 2 },
      { family: "Myrtaceae", count: 1 },
    ]);
  });

  it("keeps the three largest and puts the others and those without family together", () => {
    const summary = summarizeSpecies(of("D", "C", "B", "B", "A", null, "  "), []);
    expect(summary.families).toBe(4);
    expect(summary.slices).toEqual([
      { family: "B", count: 2 },
      { family: "A", count: 1 },
      { family: "C", count: 1 },
      { family: null, count: 3 },
    ]);
  });

  it("has no slices when no species has a family", () => {
    const summary = summarizeSpecies(of(null, ""), []);
    expect(summary).toMatchObject({ inCatalog: 2, families: 0, slices: [] });
  });

  it("does not tell families apart by case", () => {
    expect(summarizeSpecies(of("Fabaceae", "fabaceae "), []).slices).toEqual([{ family: "Fabaceae", count: 2 }]);
  });

  it("counts each name of the points once, by the scientific or else the common name", () => {
    const summary = summarizeSpecies(
      [],
      [
        { scientific_name: "Mimosa tenuiflora", common_names: ["Jurema"] },
        { scientific_name: "mimosa TENUIFLORA " },
        { common_names: ["Angico"] },
        { scientific_name: " ", common_names: ["", "angico"] },
        { common_names: [] },
      ],
    );
    expect(summary.inPoints).toBe(2);
  });
});

describe("speciesInCustomModules", () => {
  const sections = [
    {
      id: "flora",
      title: "Flora",
      fields: [
        { key: "found", type: "species_list", label: "Found" },
        {
          key: "plots",
          type: "repeatable_group",
          label: "Plots",
          itemFields: [{ key: "inPlot", type: "species_list", label: "In plot" }],
        },
        { key: "note", type: "text", label: "Note" },
      ],
    },
  ] as CustomSection[];

  it("reads the species fields of a section, repeatable groups included", () => {
    const data = {
      found: JSON.stringify([{ scientific_name: "A" }]),
      plots: [{ inPlot: [{ scientific_name: "B" }] }],
      note: "x",
    };
    const species = speciesInCustomModules(sections, [{ module_id: "flora", data_json: JSON.stringify(data) }]);
    expect(species.map((s) => s.scientific_name)).toEqual(["A", "B"]);
  });

  it("ignores other modules and broken data", () => {
    expect(
      speciesInCustomModules(sections, [
        { module_id: "vegetation", data_json: "{}" },
        { module_id: "flora", data_json: "not json" },
        { module_id: "flora", data_json: JSON.stringify({ found: "not json" }) },
      ]),
    ).toEqual([]);
  });
});
