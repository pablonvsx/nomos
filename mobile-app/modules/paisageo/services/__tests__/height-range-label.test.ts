import { KUCHLER_CONFIG } from "@/modules/paisageo/modules/vegetation/kuchler-config";
import { compactHeightRange } from "@/modules/paisageo/services/height-range-label";

const labels = KUCHLER_CONFIG.height_classes.map((height) => height.label);

describe("height range of the matrix column", () => {
  it("has no unit nor spaces, with a decimal comma", () => {
    for (const language of ["pt", "es", "fr"]) {
      expect(labels.map((label) => compactHeightRange(label, language))).toEqual([
        ">35", "20-35", "10-20", "5-10", "2-5", "0,5-2", "0,1-0,5", "<0,1",
      ]);
    }
  });

  it("keeps the decimal point in English", () => {
    expect(labels.map((label) => compactHeightRange(label, "en"))).toEqual([
      ">35", "20-35", "10-20", "5-10", "2-5", "0.5-2", "0.1-0.5", "<0.1",
    ]);
  });
});
