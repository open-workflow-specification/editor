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

import { describe, expect, it, vi } from "vitest";
import type * as monaco from "monaco-editor/editor";
import { registerYamlEnterRules, YAML_ON_ENTER_RULES } from "../../src/yamlEnterRules";

const MONACO_YAML_CONF = vi.hoisted(() => ({
  comments: { lineComment: "#" },
  onEnterRules: [{ beforeText: /:\s*$/, action: { indentAction: 1 } }],
}));

vi.mock("monaco-editor/languages/definitions/yaml/yaml", () => ({ conf: MONACO_YAML_CONF }));

/** What pressing Enter at the end of `line` does: Monaco applies the first rule that matches. */
const onEnter = (line: string) =>
  YAML_ON_ENTER_RULES.find((rule) => rule.beforeText.test(line))?.action;

const INDENT = 1;

describe("YAML Enter rules", () => {
  it("indents inside a list item's key, past the `- `", () => {
    // `  - hello:` + Enter lands under `hello`'s value, not level with `hello`.
    expect(onEnter("  - hello:")).toEqual({ indentAction: INDENT, appendText: "  " });
  });

  it("indents after any other key, as Monaco's own rule does", () => {
    expect(onEnter("    with:")).toEqual({ indentAction: INDENT });
  });

  it.each(["  - hello: world", "    method: get", "  - "])("leaves %j to Monaco", (line) => {
    expect(onEnter(line)).toBeUndefined();
  });

  it("sets its Enter rules after Monaco's own YAML configuration, keeping Monaco's other fields", async () => {
    vi.useFakeTimers();
    const listeners: (() => void)[] = [];
    // Monaco merges configurations per field, last set wins.
    let configuration: monaco.languages.LanguageConfiguration = {};
    const languages = {
      onLanguageEncountered: vi.fn((_: string, listener: () => void) => {
        listeners.push(listener);
        return { dispose: vi.fn() };
      }),
      setLanguageConfiguration: vi.fn(
        (_: string, conf: monaco.languages.LanguageConfiguration) =>
          void (configuration = { ...configuration, ...conf }),
      ),
    };
    // Monaco's own registration (`languages/definitions/_.contribution.js`), made first by
    // `yaml/register`: its lazy loader resolves a promise of its own from the import.
    languages.onLanguageEncountered("yaml", async () => {
      const mod = await new Promise<{ conf: monaco.languages.LanguageConfiguration }>((resolve) => {
        void import("monaco-editor/languages/definitions/yaml/yaml").then(resolve);
      });
      languages.setLanguageConfiguration("yaml", mod.conf);
    });
    registerYamlEnterRules(languages as unknown as typeof monaco.languages);

    listeners.forEach((listener) => listener());
    await vi.runAllTimersAsync();

    expect(configuration).toEqual({ ...MONACO_YAML_CONF, onEnterRules: YAML_ON_ENTER_RULES });
    vi.useRealTimers();
  });
});
