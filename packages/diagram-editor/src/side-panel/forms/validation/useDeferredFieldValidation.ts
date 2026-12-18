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

import * as React from "react";
import type { FieldValidationHandler } from "./useFieldLevelValidation";

/**
 * Holds field validation while a pointer is pressed, and runs it once the click is over.
 *
 * A field validates when it loses focus. Pressing a button below it blurs the field first, and
 * the error that appears pushes the button down before the press is released, so the click lands
 * elsewhere (an "add field" chip, a drill row, a remove button). Holding the validation until the
 * pointer is released keeps the layout still for the whole click. A blur without a pointer
 * (keyboard) validates at once.
 *
 * Only presses inside `root` (the editor's `.dec-root`) are tracked, so the host application's
 * pointer events never hold validation. The release is listened for on the document, and only
 * for the length of a press, since it can happen outside `root`. Without a `root`, nothing is held.
 */
export function useDeferredFieldValidation(
  validateField: FieldValidationHandler,
  root: HTMLElement | null,
): FieldValidationHandler {
  const latest = React.useRef(validateField);
  React.useLayoutEffect(() => {
    latest.current = validateField;
  }, [validateField]);
  const pointerDown = React.useRef(false);
  const pending = React.useRef(new Set<string>());

  React.useEffect(() => {
    if (!root) return;
    const doc = root.ownerDocument;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stopListeningForRelease = (): void => {
      doc.removeEventListener("pointerup", onUp, true);
      doc.removeEventListener("pointercancel", onUp, true);
    };
    function onUp(): void {
      pointerDown.current = false;
      stopListeningForRelease();
      // After the click this release produces: `click` is dispatched in the same task.
      clearTimeout(timer);
      timer = setTimeout(() => {
        const paths = [...pending.current];
        pending.current.clear();
        for (const path of paths) latest.current(path);
      }, 0);
    }
    const onDown = (): void => {
      pointerDown.current = true;
      doc.addEventListener("pointerup", onUp, true);
      doc.addEventListener("pointercancel", onUp, true);
    };
    root.addEventListener("pointerdown", onDown, true);
    return () => {
      clearTimeout(timer);
      pointerDown.current = false;
      root.removeEventListener("pointerdown", onDown, true);
      stopListeningForRelease();
    };
  }, [root]);

  return React.useCallback<FieldValidationHandler>((path) => {
    if (pointerDown.current) pending.current.add(path);
    else latest.current(path);
  }, []);
}
