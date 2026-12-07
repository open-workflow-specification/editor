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

import type {
  CompletionList,
  LanguageServicePlugin,
  LanguageServicePluginInstance,
} from "@volar/language-service";

/** `provideCompletionItems`'s own parameters: no dependency on the document package needed. */
type ProvideParameters = Parameters<
  NonNullable<LanguageServicePluginInstance["provideCompletionItems"]>
>;

/**
 * Where a list was asked for, the plugin that gave it (to ask it more, e.g. diagnostics), and the
 * request's token (a rule doing more work can stop once Monaco cancels it).
 */
export type CompletionSite = {
  document: ProvideParameters[0];
  position: ProvideParameters[1];
  instance: LanguageServicePluginInstance;
  token: ProvideParameters[3];
};

/**
 * `plugin` with `transform` applied to every non-empty completion list it gives. The way each
 * completion feature (task types first…) changes what a schema service offers; each feature is
 * then just its rule.
 */
export function transformCompletions(
  plugin: LanguageServicePlugin,
  transform: (
    list: CompletionList,
    site: CompletionSite,
  ) => CompletionList | Promise<CompletionList>,
): LanguageServicePlugin {
  return {
    ...plugin,
    create(context) {
      const instance = plugin.create(context);
      const provide = instance.provideCompletionItems;
      if (!provide) return instance;
      return {
        ...instance,
        async provideCompletionItems(document, position, completionContext, token) {
          const list = await provide.call(instance, document, position, completionContext, token);
          if (!list?.items.length) return list;
          return transform(list, { document, position, instance, token });
        },
      };
    },
  };
}
