import { describe, expect, it } from "vitest";
import { resolveDirectionFromEvent } from "./keyboard";

function fakeKeyEvent(code: string, key: string): KeyboardEvent {
  return { code, key } as KeyboardEvent;
}

describe("resolveDirectionFromEvent", () => {
  it("resolves standard arrow and WASD codes", () => {
    expect(resolveDirectionFromEvent(fakeKeyEvent("ArrowLeft", "ArrowLeft"))).toBe("left");
    expect(resolveDirectionFromEvent(fakeKeyEvent("KeyD", "d"))).toBe("right");
    expect(resolveDirectionFromEvent(fakeKeyEvent("KeyW", "w"))).toBe("up");
    expect(resolveDirectionFromEvent(fakeKeyEvent("ArrowDown", "ArrowDown"))).toBe("down");
    expect(resolveDirectionFromEvent(fakeKeyEvent("Space", " "))).toBeNull();
  });

  it("falls back to Vietnamese Unikey/EVKey characters when code is unknown", () => {
    expect(resolveDirectionFromEvent(fakeKeyEvent("", "ă"))).toBe("left");
    expect(resolveDirectionFromEvent(fakeKeyEvent("", "đ"))).toBe("right");
    expect(resolveDirectionFromEvent(fakeKeyEvent("", "ư"))).toBe("up");
    expect(resolveDirectionFromEvent(fakeKeyEvent("", "s"))).toBe("down");
    expect(resolveDirectionFromEvent(fakeKeyEvent("", " "))).toBeNull();
    expect(resolveDirectionFromEvent(fakeKeyEvent("", "z"))).toBeNull();
  });
});
