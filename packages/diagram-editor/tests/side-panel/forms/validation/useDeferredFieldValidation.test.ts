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
import { renderHook } from "@testing-library/react";
import { useDeferredFieldValidation } from "../../../../src/side-panel/forms/validation";

type PointerEventType = "pointerdown" | "pointerup" | "pointercancel";

const fire = (target: EventTarget, type: PointerEventType): void => {
  target.dispatchEvent(new Event(type, { bubbles: true }));
};

describe("useDeferredFieldValidation", () => {
  let root: HTMLElement;
  let outside: HTMLElement;
  const press = (type: PointerEventType): void => fire(root, type);

  beforeEach(() => {
    vi.useFakeTimers();
    root = document.createElement("div");
    outside = document.createElement("div");
    document.body.append(root, outside);
  });
  afterEach(() => {
    vi.useRealTimers();
    root.remove();
    outside.remove();
  });

  it("validates at once when no pointer is pressed (keyboard blur)", () => {
    const validate = vi.fn();
    const { result } = renderHook(() => useDeferredFieldValidation(validate, root));

    result.current("a");

    expect(validate).toHaveBeenCalledExactlyOnceWith("a");
  });

  it("holds validation while a pointer is pressed and runs it after the release", () => {
    const validate = vi.fn();
    const { result } = renderHook(() => useDeferredFieldValidation(validate, root));

    press("pointerdown");
    result.current("a");
    expect(validate).not.toHaveBeenCalled();

    press("pointerup");
    // Not before the click the release produces, which is dispatched in the same task.
    expect(validate).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(validate).toHaveBeenCalledExactlyOnceWith("a");
  });

  it("runs each held path once, in order", () => {
    const validate = vi.fn();
    const { result } = renderHook(() => useDeferredFieldValidation(validate, root));

    press("pointerdown");
    result.current("a");
    result.current("b");
    result.current("a");
    press("pointerup");
    vi.runAllTimers();

    expect(validate.mock.calls).toEqual([["a"], ["b"]]);
  });

  it("releases on a cancelled pointer too", () => {
    const validate = vi.fn();
    const { result } = renderHook(() => useDeferredFieldValidation(validate, root));

    press("pointerdown");
    result.current("a");
    press("pointercancel");
    vi.runAllTimers();

    expect(validate).toHaveBeenCalledExactlyOnceWith("a");
  });

  it("releases when the pointer is let go outside the root", () => {
    const validate = vi.fn();
    const { result } = renderHook(() => useDeferredFieldValidation(validate, root));

    press("pointerdown");
    result.current("a");
    fire(outside, "pointerup");
    vi.runAllTimers();

    expect(validate).toHaveBeenCalledExactlyOnceWith("a");
  });

  it("ignores presses outside the root", () => {
    const validate = vi.fn();
    const { result } = renderHook(() => useDeferredFieldValidation(validate, root));

    fire(outside, "pointerdown");
    result.current("a");

    expect(validate).toHaveBeenCalledExactlyOnceWith("a");
  });

  it("holds nothing without a root", () => {
    const validate = vi.fn();
    const { result } = renderHook(() => useDeferredFieldValidation(validate, null));

    fire(root, "pointerdown");
    result.current("a");

    expect(validate).toHaveBeenCalledExactlyOnceWith("a");
  });

  it("runs the held paths with the latest handler", () => {
    const first = vi.fn();
    const latest = vi.fn();
    const { result, rerender } = renderHook(({ fn }) => useDeferredFieldValidation(fn, root), {
      initialProps: { fn: first },
    });

    press("pointerdown");
    result.current("a");
    rerender({ fn: latest });
    press("pointerup");
    vi.runAllTimers();

    expect(first).not.toHaveBeenCalled();
    expect(latest).toHaveBeenCalledExactlyOnceWith("a");
  });

  it("drops held paths and listeners when the form unmounts", () => {
    const validate = vi.fn();
    const { result, unmount } = renderHook(() => useDeferredFieldValidation(validate, root));

    press("pointerdown");
    result.current("a");
    unmount();
    press("pointerup");
    vi.runAllTimers();

    expect(validate).not.toHaveBeenCalled();
  });
});
