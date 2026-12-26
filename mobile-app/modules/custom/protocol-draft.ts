import type { CustomSection } from "@/types/database";

/** What the protocol builder lets the user edit. */
export interface ProtocolDraft {
  name: string;
  theme: string;
  description: string;
  collectionInstructions: string;
  sections: CustomSection[];
}

/**
 * A text form of the draft, to tell whether it changed. The order of the keys
 * does not matter, and an empty text or an unchecked flag count as absent (a
 * field that was only focused writes "" where there was nothing).
 */
export function serializeProtocolDraft(draft: ProtocolDraft): string {
  return JSON.stringify(draft, (_key, value) => {
    if (value === "" || value === false || value === null) return undefined;
    if (typeof value !== "object" || Array.isArray(value)) return value;
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, value[key]]),
    );
  });
}
