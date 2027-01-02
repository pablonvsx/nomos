// The species of a PAISAGEO point live in their own table, not inside the
// point's module data, so the points package and the Drive backup have to carry
// them explicitly. This is the shape they travel in, and the checks for what
// comes back from a file.

import { normalizeCommonNames, validateSpeciesNames } from "@/db/mappers/species.mapper";
import type { Species } from "@/types/database";

export interface PackageSpecies {
  scientific_name?: string;
  common_names?: string[];
  genus?: string;
  family?: string;
  /** null = not recorded. */
  abundance: number | null;
}

type SpeciesFields = Pick<Species, "scientific_name" | "common_names" | "genus" | "family" | "abundance">;

function packageEntry(species: SpeciesFields): PackageSpecies {
  const commonNames = normalizeCommonNames(species.common_names);
  return {
    ...(species.scientific_name ? { scientific_name: species.scientific_name } : {}),
    ...(commonNames.length > 0 ? { common_names: commonNames } : {}),
    ...(species.genus ? { genus: species.genus } : {}),
    ...(species.family ? { family: species.family } : {}),
    abundance: species.abundance ?? null,
  };
}

/**
 * The species of one point as they are written to a package, in an order that
 * does not depend on the row ids: editing a point deletes and recreates its rows,
 * and that alone must not look like a change.
 */
export function toPackageSpecies(species: SpeciesFields[]): PackageSpecies[] {
  return species
    .map(packageEntry)
    .map((entry) => ({ entry, key: JSON.stringify(entry) }))
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
    .map(({ entry }) => entry);
}

export function groupSpeciesByPoint<T extends { point_id: number }>(species: T[]): Map<number, T[]> {
  const byPoint = new Map<number, T[]>();
  for (const entry of species) {
    const list = byPoint.get(entry.point_id) ?? [];
    list.push(entry);
    byPoint.set(entry.point_id, list);
  }
  return byPoint;
}

const isOptionalText = (value: unknown): value is string | null | undefined =>
  value === undefined || value === null || typeof value === "string";

function sanitizeEntry(value: unknown): PackageSpecies | null {
  if (!value || typeof value !== "object") return null;
  const { scientific_name, common_names, genus, family, abundance } = value as Record<string, unknown>;
  if (!isOptionalText(scientific_name) || !isOptionalText(genus) || !isOptionalText(family)) return null;
  if (common_names !== undefined && common_names !== null) {
    if (!Array.isArray(common_names) || !common_names.every((name) => typeof name === "string")) return null;
  }
  if (abundance !== undefined && abundance !== null) {
    if (typeof abundance !== "number" || !Number.isFinite(abundance)) return null;
  }

  const names = (common_names ?? undefined) as string[] | undefined;
  if (!validateSpeciesNames(scientific_name ?? undefined, names)) return null;

  return packageEntry({
    scientific_name: scientific_name ?? undefined,
    common_names: names,
    genus: genus ?? undefined,
    family: family ?? undefined,
    abundance: (abundance ?? null) as number | null,
  });
}

/**
 * The `species` field of a point read from a file. `undefined` means the file
 * does not say anything about species (it was written before they were carried),
 * so what the device already has must be kept; an empty list means the point has
 * none. Invalid entries are dropped, and a list with nothing valid in it says
 * nothing either.
 */
export function sanitizePackageSpecies(value: unknown): PackageSpecies[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const valid = value.map(sanitizeEntry).filter((entry): entry is PackageSpecies => entry !== null);
  return valid.length === 0 && value.length > 0 ? undefined : valid;
}
