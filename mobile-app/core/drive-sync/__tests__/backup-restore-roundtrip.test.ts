// The point of making restore "always complete": whatever backupPoint puts on
// Drive, restoreOwnProjectFromDrive must be able to bring back in full. This
// suite wires the REAL backup-service and restore-service to one shared
// in-memory Drive and checks the restored point's media paths exist and hold
// the original bytes - for the point-level columns AND for the module media
// of a custom protocol.

import { FakeFile, FakeDirectory, FakePaths, resetFakeFs, fsState } from "../../project-sharing/__tests__/fixtures/fake-environment";
import { createInMemoryDrive, FOLDER_MIME_TYPE, ROOT_ID } from "./fixtures/in-memory-drive";

jest.mock("@/core/drive-sync/backup-status-service", () => ({
  seedBackupSnapshots: jest.fn(async () => undefined),
}));
jest.mock("expo-file-system", () => ({ File: FakeFile, Directory: FakeDirectory, Paths: FakePaths }));

// ---- One shared fake Drive ----
const mockDrive = createInMemoryDrive(fsState);
jest.mock("@/core/drive-sync/drive-api-client", () => mockDrive.api);

jest.mock("@/core/drive-sync/project-drive-service", () => ({
  getManifest: async () => ({
    project_uuid: "project-uuid-1",
    project_name: "Projeto",
    protocol_id: "7",
    protocol_source: "custom",
    owner_email: "owner@example.com",
    active_vegetation_classification: { type: "standard" },
  }),
}));
jest.mock("@/core/google-auth/google-auth-service", () => ({
  getCurrentGoogleAccount: () => ({ email: "owner@example.com", name: "Owner" }),
}));
jest.mock("@/core/project-sharing/project-config-package", () => ({
  sanitizeSpeciesSource: (v: string) => v,
  parseImportedCommonNames: () => [],
}));
jest.mock("@/core/project-sharing/import-points", () => ({ IMPORTED_MEDIA_DIR: "imported_points_media" }));

jest.mock("@/db/queries/custom-protocols", () => {
  const protocol = {
    id: 7,
    name: "Custom",
    theme: "t",
    schema: {
      sections: [
        {
          id: "section_1",
          title: "Seção 1",
          fields: [
            { key: "fotos", type: "photo_input", label: "Fotos" },
            { key: "gravacoes", type: "audio_notes_input", label: "Gravações" },
            {
              key: "grupo",
              type: "repeatable_group",
              label: "Grupo",
              itemFields: [
                { key: "foto_item", type: "photo_input", label: "Foto do item" },
                { key: "audio_item", type: "audio_notes_input", label: "Audio do item" },
              ],
            },
          ],
        },
      ],
    },
  };
  return {
    getCustomProtocolById: async () => protocol,
    getCustomProtocolByUuid: async () => null,
    createCustomProtocolWithUuid: async () => 7,
  };
});

const POINT_UUID = "3f2b8c1e-5d4a-4b6e-9a1f-0c7d2e8b4a56";
const createdPoints: any[] = [];
const pointRow: any = {
  id: 1,
  project_id: 1,
  protocol_id: "7",
  point_number: 1,
  lat: -8,
  lon: -34,
  altitude: null,
  generated_name: null,
  landscape_class_id: null,
  photos: JSON.stringify([{ uri: "file:///capture/col-photo.jpg", timestamp: 1 }]),
  audio_notes: JSON.stringify([{ uri: "file:///capture/col-note.m4a", duration: 4, timestamp: 2 }]),
  additional_notes: null,
  point_size: null,
  created_at: "2026-01-01T00:00:00.000Z",
  created_by: "ABCD",
  approval_status: "approved",
  drive_synced_at: null,
  uuid: POINT_UUID,
};
const moduleRow = {
  module_id: "section_1",
  schema_version: "1.0",
  data_json: JSON.stringify({
    fotos: JSON.stringify([{ uri: "file:///capture/mod-photo.jpg", timestamp: 3 }]),
    gravacoes: JSON.stringify([{ uri: "file:///capture/mod-note.m4a", duration: 5, timestamp: 4 }]),
    grupo: [
      {
        foto_item: JSON.stringify([{ uri: "file:///capture/g0-photo.jpg", timestamp: 5 }]),
        audio_item: JSON.stringify([{ uri: "file:///capture/g0-note.m4a", duration: 2, timestamp: 6 }]),
        nome: "item 0",
      },
      {
        foto_item: JSON.stringify([{ uri: "file:///capture/g1-photo.jpg", timestamp: 7 }]),
        audio_item: "[]",
        nome: "item 1",
      },
    ],
  }),
};
jest.mock("@/db/queries/points", () => ({
  getPoint: async () => ({ point: pointRow, modules: [moduleRow] }),
  ensurePointUuid: async () => POINT_UUID,
  getBackupEligiblePointsByProject: async () => [],
  updatePoint: async (_id: number, updates: any) => {
    if (updates.drive_synced_at !== undefined) pointRow.drive_synced_at = updates.drive_synced_at;
    return true;
  },
  createPoint: async (input: unknown) => {
    createdPoints.push(input);
    // Never the source point's id, so what is restored cannot be mistaken for it.
    return 100 + createdPoints.length;
  },
}));
// The species table, in memory: only PAISAGEO points use it.
const speciesRows: Array<Record<string, unknown> & { point_id: number }> = [];
jest.mock("@/db/queries/species", () => ({
  getSpeciesByPoint: async (pointId: number) => speciesRows.filter((row) => row.point_id === pointId),
  replaceSpeciesOfPoint: async (pointId: number, species: object[]) => {
    // Restored points are numbered from 101, in the order they were created.
    const projectId = createdPoints[pointId - 101]?.project_id;
    for (let i = speciesRows.length - 1; i >= 0; i -= 1) {
      if (speciesRows[i].point_id === pointId) speciesRows.splice(i, 1);
    }
    for (const entry of species) speciesRows.push({ ...entry, project_id: projectId, point_id: pointId });
  },
}));
const geoJsonColumns: { layer?: string; route?: string } = {};
jest.mock("@/db/queries/projects", () => ({
  updateProjectGeoJSON: async (_id: number, layer?: string, route?: string) => {
    if (layer !== undefined) geoJsonColumns.layer = layer;
    if (route !== undefined) geoJsonColumns.route = route;
    return true;
  },
  getProjectById: async () => ({
    id: 1,
    collaboration_role: "owner",
    drive_folder_id: "root",
    protocol_id: "7",
    protocol_source: "custom",
  }),
  getProjectByUuid: async () => null,
  createProject: async () => 2,
  setProjectAsOwner: async () => true,
  deleteProject: async () => true,
}));
jest.mock("@/db/queries/project-species", () => ({
  createProjectSpecies: async () => ({ status: "inserted", id: 1 }),
  getProjectSpeciesByUuid: async () => null,
}));
jest.mock("@/db/queries/vegetation-classifications", () => ({
  createVegetationClassification: async () => 1,
  getVegetationClassificationByUuid: async () => null,
  setActiveVegetationClassification: async () => true,
  setVegetationClassificationUuid: async () => undefined,
}));

import { backupPoint } from "../backup-service";
import { backupProjectData } from "../project-data-backup";
import { buildProjectDataItems } from "../backup-items";
import { restoreOwnProjectFromDrive } from "../restore-service";

const MEDIA: Record<string, string> = {
  "file:///capture/col-photo.jpg": "column-photo-bytes",
  "file:///capture/col-note.m4a": "column-audio-bytes",
  "file:///capture/mod-photo.jpg": "module-photo-bytes",
  "file:///capture/mod-note.m4a": "module-audio-bytes",
  "file:///capture/g0-photo.jpg": "group0-photo-bytes",
  "file:///capture/g0-note.m4a": "group0-audio-bytes",
  "file:///capture/g1-photo.jpg": "group1-photo-bytes",
};

beforeEach(() => {
  delete geoJsonColumns.layer;
  delete geoJsonColumns.route;
  resetFakeFs();
  mockDrive.reset();
  createdPoints.length = 0;
  speciesRows.length = 0;
  pointRow.drive_synced_at = null;
  for (const [uri, content] of Object.entries(MEDIA)) fsState.set(uri, { isDir: false, content });
  // The project folder on Drive already holds approved/ and protocol-package.json (written at backup activation).
  mockDrive.createNode({ name: "approved", parentId: ROOT_ID, mimeType: FOLDER_MIME_TYPE });
  mockDrive.createNode({
    name: "protocol-package.json",
    parentId: ROOT_ID,
    mimeType: "application/json",
    json: { uuid: "protocol-uuid-1", name: "Custom", theme: "t", schema: { sections: [] } },
  });
});

describe("backup -> restore round trip", () => {
  it("a restored point gets back its column media AND its module media, as existing files with the original bytes", async () => {
    const backup = await backupPoint("1");
    expect(backup.success).toBe(true);

    const result = await restoreOwnProjectFromDrive("root");

    expect(result).toMatchObject({ imported: 1, mediaDownloaded: 7 });
    const restored = createdPoints[0];

    const [photo] = JSON.parse(restored.photos) as Array<{ uri: string }>;
    const [audio] = JSON.parse(restored.audio_notes) as Array<{ uri: string }>;
    expect(new FakeFile(photo.uri).exists).toBe(true);
    expect(fsState.get(photo.uri)!.content).toBe("column-photo-bytes");
    expect(fsState.get(audio.uri)!.content).toBe("column-audio-bytes");

    const moduleData = JSON.parse(restored.modules.section_1);
    const [modPhoto] = JSON.parse(moduleData.fotos) as Array<{ uri: string }>;
    const [modAudio] = JSON.parse(moduleData.gravacoes) as Array<{ uri: string }>;
    expect(JSON.stringify(restored.modules)).not.toContain("package-media:");
    expect(JSON.stringify(restored.modules)).not.toContain("file:///capture");
    expect(fsState.get(modPhoto.uri)!.content).toBe("module-photo-bytes");
    expect(fsState.get(modAudio.uri)!.content).toBe("module-audio-bytes");

    // Media inside repeatable_group items comes back too, item by item.
    expect(moduleData.grupo.map((i: { nome: string }) => i.nome)).toEqual(["item 0", "item 1"]);
    const first = (value: string) => (JSON.parse(value) as Array<{ uri: string }>)[0].uri;
    expect(fsState.get(first(moduleData.grupo[0].foto_item))!.content).toBe("group0-photo-bytes");
    expect(fsState.get(first(moduleData.grupo[0].audio_item))!.content).toBe("group0-audio-bytes");
    expect(fsState.get(first(moduleData.grupo[1].foto_item))!.content).toBe("group1-photo-bytes");

    // Already on Drive: the restored point must not be offered for backup again.
    expect(restored.drive_synced_at).toBe("2026-05-06T07:08:09.000Z");
  });
});

describe("backup -> restore round trip: the species of a point", () => {
  it("a restored point gets back the species registered in it", async () => {
    speciesRows.push(
      {
        id: 1,
        project_id: 1,
        point_id: 1,
        scientific_name: "Cenostigma pyramidale",
        common_names: ["catingueira"],
        genus: "Cenostigma",
        family: "Fabaceae",
        abundance: 3,
      },
      { id: 2, project_id: 1, point_id: 1, common_names: ["mandacaru"], abundance: null },
    );

    expect((await backupPoint("1")).success).toBe(true);
    await restoreOwnProjectFromDrive("root");

    const restored = speciesRows.filter((row) => row.point_id === 101);
    expect(restored).toHaveLength(2);
    expect(restored).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          project_id: 2,
          scientific_name: "Cenostigma pyramidale",
          common_names: ["catingueira"],
          genus: "Cenostigma",
          family: "Fabaceae",
          abundance: 3,
        }),
        expect.objectContaining({ project_id: 2, common_names: ["mandacaru"], abundance: null }),
      ]),
    );
  });
});

describe("backup -> restore round trip: field route and map layer", () => {
  const layer = JSON.stringify({ type: "FeatureCollection", features: [{ type: "Feature", properties: { nome: "Área" }, geometry: { type: "Point", coordinates: [-34.9, -8.05] } }] });
  const route = JSON.stringify({ type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [[-34.9, -8.05], [-34.8, -8.0]] } }] });

  async function backUpMap(map: { layer?: string; route?: string }) {
    const project = {
      format_version: 1 as const,
      project_uuid: "project-uuid-1",
      project_name: "Projeto",
      protocol_id: "7",
      protocol_source: "custom" as const,
      species_catalog: [],
      vegetation_classes: [],
      active_vegetation_classification: { type: "standard" as const },
      owner_email: "owner@example.com",
      package_role_for_importer: "collaborator" as const,
    };
    const { items, payloads } = buildProjectDataItems(project as never, map);
    const mapItems = items.filter((i) => i.group === "map");
    const outcome = await backupProjectData({
      driveFolderId: ROOT_ID,
      pending: mapItems,
      payloads,
      context: { report: () => undefined, activity: () => undefined, isCancelled: () => false },
      onItemDone: async () => undefined,
    });
    expect(outcome).toMatchObject({ failures: [], sent: mapItems.length });
  }

  it("a route and a layer sent by the backup come back as new files with the same content, and the project points at them", async () => {
    await backUpMap({ layer, route });

    await restoreOwnProjectFromDrive("root");

    expect(geoJsonColumns.layer).toBeDefined();
    expect(geoJsonColumns.route).toBeDefined();
    expect(JSON.parse(fsState.get(geoJsonColumns.layer!)!.content!)).toEqual(JSON.parse(layer));
    expect(JSON.parse(fsState.get(geoJsonColumns.route!)!.content!)).toEqual(JSON.parse(route));
  });

  it("a project with no route or layer is restored with neither", async () => {
    await restoreOwnProjectFromDrive("root");
    expect(geoJsonColumns).toEqual({});
  });
});

