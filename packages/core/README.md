<!--
   Copyright 2021-Present The Open Workflow Specification Authors

   Licensed under the Apache License, Version 2.0 (the "License");
   you may not use this file except in compliance with the License.
   You may obtain a copy of the License at

   http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
-->

# @openworkflowspec/core

Shared React utilities and types used by the Open Workflow Editor packages.

## Overview

The package currently exposes color mode types, a hook for resolving the active
color mode, and the editor color palette. It is a support package for the other
editor packages rather than a workflow parsing or rendering API.

## Exports

```ts
import {
  EDITOR_PALETTE,
  useResolvedColorMode,
  type ColorMode,
  type ResolvedColorMode,
} from "@openworkflowspec/core";
```

- `ColorMode` is `"light" | "dark" | "system"`.
- `ResolvedColorMode` is `"light" | "dark"`.
- `useResolvedColorMode(mode)` resolves `"system"` using the browser's
  `prefers-color-scheme` setting and keeps the result in sync with changes. In
  server rendering or browsers without `matchMedia`, the system mode resolves
  to light.
- `EDITOR_PALETTE` contains the shared editor color tokens; `EditorPalette`
  describes its type.

```tsx
import { useResolvedColorMode, type ColorMode } from "@openworkflowspec/core";

function Surface({ mode }: { mode: ColorMode }) {
  const resolvedMode = useResolvedColorMode(mode);
  return <div data-theme={resolvedMode}>Editor content</div>;
}
```

`EDITOR_PALETTE.light` and `EDITOR_PALETTE.dark` provide the corresponding
surface, border, text, line-number, and indentation-guide colors.
