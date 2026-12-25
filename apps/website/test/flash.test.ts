import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { flash } from "../src/lib/flash";

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("window", globalThis);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("a button pressed twice in a row gets its own words back", () => {
  const button = { textContent: "Copy link" } as unknown as Node;
  flash(button, "Copied");
  vi.advanceTimersByTime(900);
  flash(button, "Copied");
  vi.advanceTimersByTime(900);
  // The second press keeps the word on for its own full time.
  expect(button.textContent).toBe("Copied");
  vi.advanceTimersByTime(700);
  expect(button.textContent).toBe("Copy link");
});
