import { createContext } from "react";

/**
 * Lets the scroll container (Screen, ModalSheet) bring the focused field above
 * the keyboard. Fields pass their focus event to it.
 */
export const FieldFocusContext = createContext<((event: unknown) => void) | undefined>(undefined);
