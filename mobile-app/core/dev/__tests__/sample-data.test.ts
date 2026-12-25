import { createPoint } from "@/db/queries/points";
import { createProject } from "@/db/queries/projects";
import { createSampleProject } from "../sample-data";

jest.mock("@/db/queries/projects", () => ({ createProject: jest.fn() }));
jest.mock("@/db/queries/points", () => ({ createPoint: jest.fn() }));

const mockCreateProject = createProject as jest.MockedFunction<typeof createProject>;
const mockCreatePoint = createPoint as jest.MockedFunction<typeof createPoint>;

const options = { t: (key: string) => key, lang: "pt" };

beforeEach(() => {
  jest.clearAllMocks();
  mockCreateProject.mockResolvedValue(7);
  mockCreatePoint.mockResolvedValue(1);
});

describe("createSampleProject", () => {
  it("creates one PAISAGEO project with three points", async () => {
    await expect(createSampleProject(options)).resolves.toBe(7);

    expect(mockCreateProject).toHaveBeenCalledTimes(1);
    expect(mockCreateProject.mock.calls[0][1]).toBe("paisageo");
    expect(mockCreatePoint).toHaveBeenCalledTimes(3);
  });

  it("saves each point the way the survey form does", async () => {
    await createSampleProject(options);

    for (const [point] of mockCreatePoint.mock.calls) {
      expect(point).toMatchObject({ project_id: 7, protocol_id: "paisageo", schema_version: "1.0.0" });
      expect(point.generated_name).toBeTruthy();
      expect(Object.keys(point.modules)).toEqual(["vegetation", "geoecological_constraints", "impacts"]);
      expect(JSON.parse(point.modules.vegetation).homogeneity_check).toBe(true);
    }
  });

  it("fills the vegetation matrix, except where the vegetation was replaced", async () => {
    await createSampleProject(options);

    const [forest, , pasture] = mockCreatePoint.mock.calls.map(([point]) =>
      JSON.parse(point.modules.vegetation),
    );
    expect(forest.physiognomy_name).toBeTruthy();
    expect(forest.vegetation_strata).toHaveLength(3);
    expect(pasture).toEqual({
      homogeneity_check: true,
      conservation_status: "substituida",
      land_use: "pasto_plantado",
    });
  });

  it("reports failure when the project or a point is not saved", async () => {
    mockCreatePoint.mockResolvedValueOnce(null);
    await expect(createSampleProject(options)).resolves.toBeNull();

    mockCreatePoint.mockClear();
    mockCreateProject.mockResolvedValueOnce(null);
    await expect(createSampleProject(options)).resolves.toBeNull();
    expect(mockCreatePoint).not.toHaveBeenCalled();
  });
});
