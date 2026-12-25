// Development-only sample data: one PAISAGEO project with a few invented
// points, so lists and details have content while testing the screens.
// Points are built the same way the survey form saves them.

import { createPoint } from "@/db/queries/points";
import { createProject } from "@/db/queries/projects";
import type { GeoecologicalConstraintsModuleData } from "@/modules/paisageo/modules/geoecological-constraints/serde";
import { serializeGeoecologicalConstraints } from "@/modules/paisageo/modules/geoecological-constraints/serde";
import type { ImpactsModuleData } from "@/modules/paisageo/modules/impacts/serde";
import { serializeImpacts, toRecordJson } from "@/modules/paisageo/modules/impacts/serde";
import { KUCHLER_CONFIG } from "@/modules/paisageo/modules/vegetation/kuchler-config";
import { vegetationSchema } from "@/modules/paisageo/modules/vegetation/schema";
import type { VegetationModuleData } from "@/modules/paisageo/modules/vegetation/serde";
import { serializeVegetation } from "@/modules/paisageo/modules/vegetation/serde";
import { processKuchlerMatrix, type LangCode } from "@/modules/paisageo/services/kuchler-formula";
import { generateLandscapeName } from "@/modules/paisageo/services/landscape-naming";

interface SampleOptions {
  t: (key: string) => string;
  lang: string;
}

interface SamplePoint {
  lat: number;
  lon: number;
  altitude: number;
  pointSize: number;
  noteKey: string;
  vegetation: VegetationModuleData;
  geo: GeoecologicalConstraintsModuleData;
  impacts: ImpactsModuleData;
}

type Localized = Partial<Record<string, string>>;

function localize(value: unknown, lang: string): string {
  if (typeof value === "string") return value;
  const text = value as Localized | undefined;
  return text?.[lang] ?? text?.pt ?? "";
}

/** Vegetation data for a filled Küchler matrix (height id → life form → cover). */
function fromMatrix(
  matrix: Record<string, Record<string, string>>,
  conservationStatus: string,
  lang: string,
): VegetationModuleData {
  const result = processKuchlerMatrix(
    JSON.stringify({ matrix, leaf_matrix: {} }),
    KUCHLER_CONFIG.height_classes,
    KUCHLER_CONFIG.cover_classes,
    KUCHLER_CONFIG.life_forms,
    (field) => localize(field, lang),
    lang as LangCode,
  );

  return {
    homogeneity_check: true,
    conservation_status: conservationStatus,
    raw_formula: result.raw_formula,
    kuchler_formula: result.kuchler_formula,
    total_strata: result.total_strata,
    physiognomy_name: result.physiognomy_name,
    classification_group: result.classification_group,
    classification_type: result.classification_type,
    description_text: result.description_text,
    matrix: result.matrix,
    leaf_matrix: result.leaf_matrix,
    vegetation_strata: (result.strata_descriptions ?? []).map((stratum) => ({
      height_id: stratum.height_id,
      height_range: stratum.height_range,
      life_form: stratum.life_forms.map((form) => form.name).join("; "),
      cover_class: stratum.life_forms.map((form) => form.cover_range).join("; "),
      leaf_adaptation: "",
    })),
  };
}

/** Name of a land use option, which stands for the vegetation name when it was replaced. */
function landUseName(value: string, lang: string): string {
  const field = vegetationSchema.fields.find((f) => f.id === "land_use");
  const option = field?.options?.find((o) => o.value === value);
  return option ? localize(option.label, lang) : value;
}

function samplePoints(t: SampleOptions["t"], lang: string): SamplePoint[] {
  return [
    {
      lat: -8.01421,
      lon: -34.95012,
      altitude: 62,
      pointSize: 400,
      noteKey: "sampleData.noteForest",
      vegetation: fromMatrix({ "7": { B: "c" }, "4": { D: "i" }, "2": { H: "p" } }, "conservada", lang),
      geo: {
        exposure: "windward",
        slope: "moderate",
        topographic_position: "mid_slope",
        slope_shape: "convex",
        geomorphology_type: ["hillslope"],
        mode: "simple",
        simple_texture: "sandy_clay_loam",
        simple_registered: true,
      },
      impacts: { impacts: [] },
    },
    {
      lat: -8.01688,
      lon: -34.94733,
      altitude: 41,
      pointSize: 100,
      noteKey: "sampleData.noteShrubland",
      vegetation: fromMatrix({ "4": { D: "c" }, "2": { H: "p" } }, "em_regeneracao_nativas", lang),
      geo: {
        exposure: "not_applicable",
        slope: "gentle",
        topographic_position: "top",
        slope_shape: "rectilinear",
        geomorphology_type: ["hillslope"],
        mode: "simple",
        simple_texture: "sandy_loam",
        simple_registered: true,
      },
      impacts: {
        impacts: [{ type: "fire", magnitude: "occasional", details: t("sampleData.fireDetails") }],
      },
    },
    {
      lat: -8.01902,
      lon: -34.95377,
      altitude: 18,
      pointSize: 2500,
      noteKey: "sampleData.notePasture",
      vegetation: {
        homogeneity_check: true,
        conservation_status: "substituida",
        land_use: "pasto_plantado",
      },
      geo: {
        exposure: "not_applicable",
        slope: "flat",
        topographic_position: "lower",
        slope_shape: "concave",
        geomorphology_type: ["fluvial"],
        mode: "simple",
        simple_texture: "clay_loam",
        simple_registered: true,
      },
      impacts: {
        impacts: [{ type: "erosion", magnitude: "common", details: t("sampleData.erosionDetails") }],
      },
    },
  ];
}

/** Creates the sample project. Returns its id, or null if anything was not saved. */
export async function createSampleProject({ t, lang }: SampleOptions): Promise<number | null> {
  const projectId = await createProject(
    t("sampleData.projectName"),
    "paisageo",
    t("sampleData.projectDescription"),
    "official",
  );
  if (!projectId) return null;

  for (const point of samplePoints(t, lang)) {
    const { vegetation, geo, impacts } = point;
    const vegetationName = vegetation.land_use
      ? landUseName(vegetation.land_use, lang)
      : (vegetation.physiognomy_name ?? "");

    const pointId = await createPoint({
      project_id: projectId,
      protocol_id: "paisageo",
      lat: point.lat,
      lon: point.lon,
      altitude: point.altitude,
      generated_name: generateLandscapeName(
        {
          veg_physiognomy_name: vegetationName,
          veg_physiognomy_complement: "",
          veg_structure: JSON.stringify(vegetation),
          geomorphology_type: geo.geomorphology_type,
          environmental_impacts: toRecordJson(impacts),
        },
        lang,
      ),
      photos: "[]",
      audio_notes: "[]",
      additional_notes: JSON.stringify([t(point.noteKey)]),
      point_size: point.pointSize,
      schema_version: "1.0.0",
      modules: {
        vegetation: serializeVegetation(vegetation),
        geoecological_constraints: serializeGeoecologicalConstraints(geo),
        impacts: serializeImpacts(impacts),
      },
    });
    if (!pointId) return null;
  }

  return projectId;
}
