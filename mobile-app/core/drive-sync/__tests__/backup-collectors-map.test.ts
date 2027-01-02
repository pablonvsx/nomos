// collectMapFiles: the route / layer files as text, only when they are there and valid.
// collectPointItems: the species table is part of what makes a point pending.

import { FakeFile, resetFakeFs, fsState } from "../../project-sharing/__tests__/fixtures/fake-environment";

jest.mock("expo-file-system", () => ({ File: FakeFile }));
jest.mock("@/core/project-sharing/module-media", () => ({ getModuleMediaFields: jest.fn(), mapModuleMediaUris: jest.fn() }));
jest.mock("@/core/project-sharing/project-config-package", () => ({ buildProjectConfigPackage: jest.fn() }));
jest.mock("@/db/queries/points", () => ({ getBackupCandidatePointsByProject: jest.fn(), getPointModulesByProject: jest.fn() }));

let project: { geojson_layer?: string; geojson_field_route?: string } | null = null;
jest.mock("@/db/queries/projects", () => ({ getProjectById: async () => project }));

let speciesOfProject: Array<Record<string, unknown>> = [];
jest.mock("@/db/queries/species", () => ({ getSpeciesByProject: async () => speciesOfProject }));

import { collectMapFiles, collectPointItems } from "../backup-collectors";
import { getBackupCandidatePointsByProject, getPointModulesByProject } from "@/db/queries/points";
import { getModuleMediaFields } from "@/core/project-sharing/module-media";

const VALID = JSON.stringify({ type: "FeatureCollection", features: [] });

beforeEach(() => {
  resetFakeFs();
  project = {};
});

describe("collectPointItems", () => {
  it("reads the project's species, so editing only them changes the point's fingerprint", async () => {
    jest.mocked(getBackupCandidatePointsByProject).mockResolvedValue([{ id: 1, point_number: 1, lat: 0, lon: 0 } as never]);
    jest.mocked(getPointModulesByProject).mockResolvedValue([]);
    jest.mocked(getModuleMediaFields).mockResolvedValue([]);

    speciesOfProject = [{ point_id: 1, scientific_name: "Cereus jamacaru", abundance: 1 }];
    const before = (await collectPointItems(1)).items[0].fingerprint;
    speciesOfProject = [{ point_id: 1, scientific_name: "Cereus jamacaru", abundance: 2 }];

    expect((await collectPointItems(1)).items[0].fingerprint).not.toBe(before);
  });
});

describe("collectMapFiles", () => {
  it("returns the text of a layer and a route that exist and are FeatureCollections", async () => {
    fsState.set("file:///document/layer_1.geojson", { isDir: false, content: VALID });
    fsState.set("file:///document/route_1.geojson", { isDir: false, content: VALID });
    project = { geojson_layer: "file:///document/layer_1.geojson", geojson_field_route: "file:///document/route_1.geojson" };

    expect(await collectMapFiles(1)).toEqual({ layer: VALID, route: VALID });
  });

  it("has nothing for an empty column (the person removed it) or a missing project", async () => {
    project = { geojson_layer: "", geojson_field_route: undefined };
    expect(await collectMapFiles(1)).toEqual({ layer: undefined, route: undefined });
    project = null;
    expect(await collectMapFiles(1)).toEqual({ layer: undefined, route: undefined });
  });

  it("has nothing for a file that is gone from the device or is not a FeatureCollection any more", async () => {
    fsState.set("file:///document/route_1.geojson", { isDir: false, content: '{"type":"Feature"}' });
    project = { geojson_layer: "file:///document/gone.geojson", geojson_field_route: "file:///document/route_1.geojson" };

    expect(await collectMapFiles(1)).toEqual({ layer: undefined, route: undefined });
  });
});
