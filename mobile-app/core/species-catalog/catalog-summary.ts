// The numbers of the species catalog card of a project. Pure.

import type { CustomFieldConfig, CustomSection, PointModule } from "@/types/database";

export interface SpeciesName {
  scientific_name?: string | null;
  common_names?: string[] | null;
}

export interface FamilySlice {
  /** null is the rest of the catalog, the species without a family included. */
  family: string | null;
  count: number;
}

export interface SpeciesSummary {
  inCatalog: number;
  families: number;
  /** Distinct species registered in the points. */
  inPoints: number;
  /** The largest families and the rest. Empty when no species has a family. */
  slices: FamilySlice[];
}

const TOP_FAMILIES = 3;

/** The scientific name or, without one, the common name; case does not tell two apart. */
function nameKey({ scientific_name, common_names }: SpeciesName): string {
  const common = common_names?.find((name) => typeof name === "string" && name.trim());
  return (scientific_name?.trim() || common?.trim() || "").toLocaleLowerCase();
}

export function summarizeSpecies(
  catalog: readonly { family?: string | null }[],
  pointSpecies: readonly SpeciesName[],
): SpeciesSummary {
  const families = new Map<string, { family: string; count: number }>();
  for (const species of catalog) {
    const family = species.family?.trim();
    if (!family) continue;
    const key = family.toLocaleLowerCase();
    const known = families.get(key);
    if (known) known.count += 1;
    else families.set(key, { family, count: 1 });
  }

  const top = Array.from(families.values())
    .sort((a, b) => b.count - a.count || a.family.localeCompare(b.family))
    .slice(0, TOP_FAMILIES);
  const rest = catalog.length - top.reduce((sum, slice) => sum + slice.count, 0);

  return {
    inCatalog: catalog.length,
    families: families.size,
    inPoints: new Set(pointSpecies.map(nameKey).filter(Boolean)).size,
    slices: top.length > 0 && rest > 0 ? [...top, { family: null, count: rest }] : top,
  };
}

function parseJson(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function asObjects(value: unknown): Record<string, unknown>[] {
  const list = parseJson(value);
  if (!Array.isArray(list)) return [];
  return list.filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null);
}

/** The species lists in the values of some fields, those of repeatable groups included. */
function speciesInFields(fields: readonly CustomFieldConfig[], values: Record<string, unknown>): SpeciesName[] {
  return fields.flatMap((field) => {
    if (field.type === "species_list") return asObjects(values[field.key]) as SpeciesName[];
    if (field.type !== "repeatable_group") return [];
    return asObjects(values[field.key]).flatMap((item) => speciesInFields(field.itemFields ?? [], item));
  });
}

/**
 * Custom protocols keep the species of a point inside the data of its section, not in the
 * species table.
 */
export function speciesInCustomModules(
  sections: readonly CustomSection[],
  modules: readonly Pick<PointModule, "module_id" | "data_json">[],
): SpeciesName[] {
  return modules.flatMap((module) => {
    const section = sections.find((s) => s.id === module.module_id && !s.moduleRef);
    const values = section ? parseJson(module.data_json) : null;
    if (!section || typeof values !== "object" || values === null) return [];
    return speciesInFields(section.fields, values as Record<string, unknown>);
  });
}
