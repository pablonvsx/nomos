import { guardPress, resolveModalActions } from "../modal-actions";

describe("resolveModalActions", () => {
  it("blocks nothing by default", () => {
    expect(resolveModalActions({})).toEqual({
      confirmBlocked: false,
      cancelBlocked: false,
    });
  });

  it("blocks only the confirm button when confirmDisabled", () => {
    const state = resolveModalActions({ confirmDisabled: true });
    expect(state.confirmBlocked).toBe(true);
    expect(state.cancelBlocked).toBe(false);
  });

  it("blocks both buttons while loading", () => {
    const state = resolveModalActions({ loading: true });
    expect(state.confirmBlocked).toBe(true);
    expect(state.cancelBlocked).toBe(true);
  });
});

describe("guardPress", () => {
  it("calls the handler when not blocked", () => {
    const handler = jest.fn();
    guardPress(handler, false)();
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("ignores presses when blocked", () => {
    const handler = jest.fn();
    guardPress(handler, true)();
    expect(handler).not.toHaveBeenCalled();
  });
});
