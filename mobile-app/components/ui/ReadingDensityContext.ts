import { createContext } from "react";

/**
 * True inside a screen that is only read, where texts and cards are tighter.
 * Buttons and modal sheets turn it off again for themselves.
 */
export const ReadingDensityContext = createContext(false);
