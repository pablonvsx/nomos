import { useWindowDimensions } from "react-native";

import { columnsFor, type Columns } from "@/core/ui/grid";
import { windowClass, type WindowClass } from "@/core/ui/window-class";

/** The class of the window, updated on rotation, split screen and folding. */
export function useWindowClass(): WindowClass {
  const { width } = useWindowDimensions();
  return windowClass(width);
}

/** How many columns the lists and cards of the window take. */
export function useColumns(): Columns {
  return columnsFor(useWindowClass());
}
