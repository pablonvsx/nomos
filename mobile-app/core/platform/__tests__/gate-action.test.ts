import { gateAction } from "../gate-action";

const options = { note: "Not available in Expo Go", iconColor: "disabled", labelColor: "outline" };

describe("gateAction", () => {
  it("returns an available action untouched", () => {
    const action = { icon: "send", label: "Send", color: "primary", onPress: jest.fn() };
    expect(gateAction(action, true, options)).toBe(action);
  });

  it("mutes an unavailable action, says why and ignores the press", () => {
    const onPress = jest.fn();
    const gated = gateAction({ icon: "send", label: "Send", color: "primary", onPress }, false, options);
    expect(gated).toMatchObject({
      icon: "send",
      label: "Send (Not available in Expo Go)",
      color: "disabled",
      labelTextColor: "outline",
    });
    gated.onPress();
    expect(onPress).not.toHaveBeenCalled();
  });
});
