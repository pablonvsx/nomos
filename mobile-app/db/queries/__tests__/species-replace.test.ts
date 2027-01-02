// replaceSpeciesOfPoint against a small fake of the `db` singleton: expo-sqlite
// cannot run under ts-jest, and every other suite mocks this query away.

const statements: Array<{ sql: string; params: unknown[] }> = [];
let pointProject: number | null = 7;

jest.mock("@/db/initialize", () => ({
  db: {
    withTransactionAsync: async (task: () => Promise<void>) => {
      statements.push({ sql: "BEGIN", params: [] });
      await task();
      statements.push({ sql: "COMMIT", params: [] });
    },
    getFirstAsync: async () => (pointProject === null ? null : { project_id: pointProject }),
    runAsync: async (sql: string, params: unknown[]) => {
      statements.push({ sql: sql.trim().split(/\s+/).slice(0, 3).join(" "), params });
      return { lastInsertRowId: statements.length };
    },
  },
}));

// Only imported by other functions of the module; both pull in Expo modules.
jest.mock("@/db/queries/project-species", () => ({}));
jest.mock("@/db/queries/points", () => ({ VISIBLE_POINT_CONDITION: "1" }));

import { replaceSpeciesOfPoint } from "../species";

beforeEach(() => {
  statements.length = 0;
  pointProject = 7;
});

describe("replaceSpeciesOfPoint", () => {
  it("removes the point's rows and inserts the new ones under the point's project, in one transaction", async () => {
    await replaceSpeciesOfPoint(3, [
      { scientific_name: "Cereus jamacaru", family: "Cactaceae", abundance: 2 },
      { common_names: ["catingueira"], abundance: null },
    ]);

    expect(statements.map((s) => s.sql)).toEqual([
      "BEGIN",
      "DELETE FROM species",
      "INSERT INTO species",
      "INSERT INTO species",
      "COMMIT",
    ]);
    expect(statements[1].params).toEqual([3]);
    // project_id, point_id, scientific_name, common_names, genus, family, abundance
    expect(statements[2].params.slice(0, 7)).toEqual([7, 3, "Cereus jamacaru", null, null, "Cactaceae", 2]);
    expect(statements[3].params.slice(0, 7)).toEqual([7, 3, null, '["catingueira"]', null, null, null]);
  });

  it("deletes nothing when the point does not exist", async () => {
    pointProject = null;
    await expect(replaceSpeciesOfPoint(3, [])).rejects.toThrow("Point 3 not found");
    expect(statements.map((s) => s.sql)).toEqual(["BEGIN"]);
  });
});
