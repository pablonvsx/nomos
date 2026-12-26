import * as ScreenOrientation from "expo-screen-orientation";
import { useEffect } from "react";
import { Dimensions, useWindowDimensions } from "react-native";

import { locksPortrait } from "@/core/ui/window-class";

/** Keeps phones in portrait and lets tablets rotate freely. */
export function useOrientationLock() {
  // Changes with rotation, split screen and folding, when the screen is read again.
  const { width, height } = useWindowDimensions();

  useEffect(() => {
    // The screen, not the window: a tablet in split screen has a narrow window and still rotates.
    const screen = Dimensions.get("screen");
    const change = locksPortrait(screen.width, screen.height)
      ? ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP)
      : ScreenOrientation.unlockAsync();
    change.catch((error) => console.warn("Could not set the screen orientation:", error));
  }, [width, height]);
}
