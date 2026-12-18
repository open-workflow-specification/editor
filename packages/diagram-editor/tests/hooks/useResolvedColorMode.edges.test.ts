/*
 * Copyright 2021-Present The Open Workflow Specification Authors
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { useResolvedColorMode, type ColorMode } from "@openworkflowspec/core";
import { renderHook } from "@testing-library/react";

type Listener = (e: MediaQueryListEvent) => void;

describe("useResolvedColorMode edge cases", () => {
  const originalMatchMedia = window.matchMedia;
  let listeners: Listener[] = [];
  let matchesDark = false;
  const addSpy = vi.fn();
  const removeSpy = vi.fn();

  beforeEach(() => {
    listeners = [];
    matchesDark = false;
    addSpy.mockReset();
    removeSpy.mockReset();

    vi.mocked(window.matchMedia).mockImplementation(
      (query: string) =>
        ({
          matches: matchesDark,
          media: query,
          addEventListener: (_event: string, handler: Listener) => {
            addSpy(handler);
            listeners.push(handler);
          },
          removeEventListener: (_event: string, handler: Listener) => {
            removeSpy(handler);
            listeners = listeners.filter((h) => h !== handler);
          },
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          dispatchEvent: vi.fn(),
        }) as MediaQueryList,
    );
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    vi.mocked(window.matchMedia).mockReset();
  });

  describe("without window.matchMedia", () => {
    it('resolves "system" to light and does not throw on mount/unmount', () => {
      // Simulate environments lacking the API (older browsers, some test runners).
      Reflect.deleteProperty(window, "matchMedia");
      expect(typeof window.matchMedia).toBe("undefined");

      const { result, unmount } = renderHook(() => useResolvedColorMode("system"));
      expect(result.current).toBe("light");
      expect(() => unmount()).not.toThrow();
    });

    it("still returns fixed modes as-is", () => {
      Reflect.deleteProperty(window, "matchMedia");
      const { result } = renderHook(() => useResolvedColorMode("dark"));
      expect(result.current).toBe("dark");
    });
  });

  describe("fixed modes", () => {
    it.each<ColorMode>(["light", "dark"])("%s never subscribes nor queries the media", (mode) => {
      const { result, unmount } = renderHook(() => useResolvedColorMode(mode));
      expect(result.current).toBe(mode);
      expect(addSpy).not.toHaveBeenCalled();
      expect(window.matchMedia).not.toHaveBeenCalled();
      unmount();
      expect(removeSpy).not.toHaveBeenCalled();
    });

    it("ignores system preference when a fixed mode is set", () => {
      matchesDark = true;
      const { result } = renderHook(() => useResolvedColorMode("light"));
      expect(result.current).toBe("light");
    });
  });

  describe("switching modes", () => {
    it("removes the listener when switching system -> fixed and re-adds it on the way back", () => {
      const { result, rerender } = renderHook(
        ({ mode }: { mode: ColorMode }) => useResolvedColorMode(mode),
        { initialProps: { mode: "system" } },
      );
      expect(listeners).toHaveLength(1);
      const first = listeners[0];

      rerender({ mode: "dark" });
      expect(result.current).toBe("dark");
      expect(listeners).toHaveLength(0);
      expect(removeSpy).toHaveBeenCalledWith(first);

      matchesDark = false;
      rerender({ mode: "system" });
      expect(result.current).toBe("light");
      expect(listeners).toHaveLength(1);
      expect(addSpy).toHaveBeenCalledTimes(2);
    });

    it("re-reads the system preference after switching back to system", () => {
      const { result, rerender } = renderHook(
        ({ mode }: { mode: ColorMode }) => useResolvedColorMode(mode),
        { initialProps: { mode: "light" } },
      );
      matchesDark = true;
      rerender({ mode: "system" });
      expect(result.current).toBe("dark");
    });

    it("keeps a single listener when re-rendered with the same system mode", () => {
      const { rerender } = renderHook(
        ({ mode }: { mode: ColorMode }) => useResolvedColorMode(mode),
        { initialProps: { mode: "system" } },
      );
      rerender({ mode: "system" });
      rerender({ mode: "system" });
      expect(addSpy).toHaveBeenCalledTimes(1);
      expect(listeners).toHaveLength(1);
    });
  });

  describe("server snapshot", () => {
    function Probe({ mode }: { mode: ColorMode }) {
      return createElement("span", null, useResolvedColorMode(mode));
    }

    it('renders "light" for system even when the client prefers dark', () => {
      matchesDark = true;
      expect(renderToString(createElement(Probe, { mode: "system" }))).toBe("<span>light</span>");
    });

    it.each<ColorMode>(["light", "dark"])("renders the fixed mode %s", (mode) => {
      expect(renderToString(createElement(Probe, { mode }))).toBe(`<span>${mode}</span>`);
    });
  });
});
