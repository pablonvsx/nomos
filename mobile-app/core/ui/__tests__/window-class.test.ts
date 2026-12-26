import { useWindowDimensions } from "react-native";

import { useWindowClass } from "@/hooks/use-window-class";
import { locksPortrait, windowClass } from "../window-class";

// The hook only reads the window, so it runs as a plain function.
jest.mock("react-native", () => ({ useWindowDimensions: jest.fn() }));

describe("windowClass", () => {
  it("is compact under 600", () => {
    expect(windowClass(360)).toBe("compact");
    expect(windowClass(599)).toBe("compact");
  });

  it("is medium from 600 to 839", () => {
    expect(windowClass(600)).toBe("medium");
    expect(windowClass(839)).toBe("medium");
  });

  it("is expanded from 840", () => {
    expect(windowClass(840)).toBe("expanded");
    expect(windowClass(1280)).toBe("expanded");
  });
});

describe("locksPortrait", () => {
  it("keeps a phone in portrait, however it is held", () => {
    expect(locksPortrait(360, 800)).toBe(true);
    expect(locksPortrait(800, 360)).toBe(true);
  });

  it("lets a screen with 600 or more on its smallest side rotate", () => {
    expect(locksPortrait(600, 960)).toBe(false);
    expect(locksPortrait(1280, 800)).toBe(false);
  });
});

describe("useWindowClass", () => {
  it("follows the window width", () => {
    const dimensions = jest.mocked(useWindowDimensions);

    dimensions.mockReturnValue({ width: 411, height: 891, scale: 1, fontScale: 1 });
    expect(useWindowClass()).toBe("compact");

    dimensions.mockReturnValue({ width: 891, height: 411, scale: 1, fontScale: 1 });
    expect(useWindowClass()).toBe("expanded");
  });
});
