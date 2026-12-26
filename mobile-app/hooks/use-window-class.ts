import { useWindowDimensions } from "react-native";

import { windowClass, type WindowClass } from "@/core/ui/window-class";

/** The class of the window, updated on rotation, split screen and folding. */
export function useWindowClass(): WindowClass {
  const { width } = useWindowDimensions();
  return windowClass(width);
}
