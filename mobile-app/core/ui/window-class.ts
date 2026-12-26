// Window size classes of the design system (section 8). Pure, so the limits are
// testable under plain Node.

import { breakpoint } from "@/constants/tokens";

export type WindowClass = "compact" | "medium" | "expanded";

export function windowClass(width: number): WindowClass {
  if (width < breakpoint.medium) return "compact";
  return width < breakpoint.expanded ? "medium" : "expanded";
}

/** Phones stay in portrait: told apart by the smallest side of the screen, however it is held. */
export function locksPortrait(width: number, height: number): boolean {
  return windowClass(Math.min(width, height)) === "compact";
}
