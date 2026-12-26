import { createContext } from "react";
import type { ViewStyle } from "react-native";

/** The width a card takes as a cell of a two-column screen; null outside of one. */
export const GridCellContext = createContext<ViewStyle | null>(null);
