# @openworkflowspec/diagram-editor

## 2.0.0

### Major Changes

- [#640](https://github.com/open-workflow-specification/editor/pull/640) [`e781509`](https://github.com/open-workflow-specification/editor/commit/e781509ce809d2b0cb51411a7a9c5e7b8cb34fde) Thanks [@lornakelly](https://github.com/lornakelly)! - Node editing. With `isReadOnly={false}` the side panel now edits tasks: changes are applied to the workflow, with undo/redo and validation.

  New: `setOnChangeCallback` on the ref and the `onHistoryChange` prop.

### Minor Changes

- [#494](https://github.com/open-workflow-specification/editor/pull/494) [`218410d`](https://github.com/open-workflow-specification/editor/commit/218410dfbffb755f1ce9c0a5451d3e8f79754205) Thanks [@handreyrc](https://github.com/handreyrc)! - Add add field level validation to side-panel forms in edit mode.

- [#531](https://github.com/open-workflow-specification/editor/pull/531) [`1ba5706`](https://github.com/open-workflow-specification/editor/commit/1ba57061a55f270e4fe0332dea11ebd9343306b7) Thanks [@lornakelly](https://github.com/lornakelly)! - Edit form shows only the fields a task has or needs. Other optional fields are listed under "Fields you can add"; each set optional field can be removed. Adding a nested field opens it, and Apply drops optional fields left empty.

- [#439](https://github.com/open-workflow-specification/editor/pull/439) [`6d87652`](https://github.com/open-workflow-specification/editor/commit/6d87652a2ec63d1758558db44f5e429fe8964ba0) Thanks [@lornakelly](https://github.com/lornakelly)! - Add navigation guard for dirty form draft

- [#534](https://github.com/open-workflow-specification/editor/pull/534) [`34ca5f8`](https://github.com/open-workflow-specification/editor/commit/34ca5f80f5c2557b7cecc6da148949abdffbda6f) Thanks [@handreyrc](https://github.com/handreyrc)! - Add `setOnChangeCallback` to the editor ref API to receive the latest content after changes made inside the editor

- [#501](https://github.com/open-workflow-specification/editor/pull/501) [`353b9c5`](https://github.com/open-workflow-specification/editor/commit/353b9c578d9542e205d4cdb2879eec10d209e89b) Thanks [@handreyrc](https://github.com/handreyrc)! - Add task-level validation on Apply in side-panel task editing forms with live re-validation and Apply anyway option.

- [#511](https://github.com/open-workflow-specification/editor/pull/511) [`dc3acce`](https://github.com/open-workflow-specification/editor/commit/dc3acce8939a457fb35c7a371507542c01e4e1ea) Thanks [@handreyrc](https://github.com/handreyrc)! - Show workflow-level validation errors in the side-panel edit form: field and level highlights, footer counter, and only unplaced errors in the errors section. `validateWorkflow` now also validates every top-level task against its task schema, so errors in tasks the SDK does not reach are reported.

- [#452](https://github.com/open-workflow-specification/editor/pull/452) [`f06f607`](https://github.com/open-workflow-specification/editor/commit/f06f6070abdcc3ef41228f12b90efa6032070162) Thanks [@handreyrc](https://github.com/handreyrc)! - Add full field support to callTask form generation.

- [#519](https://github.com/open-workflow-specification/editor/pull/519) [`68ab7e1`](https://github.com/open-workflow-specification/editor/commit/68ab7e1b3c93cb90d6ae1957471ca7034d7a559a) Thanks [@lornakelly](https://github.com/lornakelly)! - Add change field indicator

- [#591](https://github.com/open-workflow-specification/editor/pull/591) [`a2163e6`](https://github.com/open-workflow-specification/editor/commit/a2163e6a2db2f32ebeb740f51fcae77018f4a6b2) Thanks [@handreyrc](https://github.com/handreyrc)! - Show one text input instead of separate URI and Expression options, for endpoints and other string fields. The URI and Expression labels now come from the schema (a URI `format`, a runtime-expression pattern) and not from a list of titles, so error `type` and duration expressions read `URI` and `Expression` too.

- [#517](https://github.com/open-workflow-specification/editor/pull/517) [`3d793fc`](https://github.com/open-workflow-specification/editor/commit/3d793fcd93dbcb48f784b569fc06b2d0ae889585) Thanks [@lornakelly](https://github.com/lornakelly)! - Consolidate and simplify editing logic

- [#336](https://github.com/open-workflow-specification/editor/pull/336) [`a3deea8`](https://github.com/open-workflow-specification/editor/commit/a3deea8a604b2e44e22fcf37055747a1104ea7b0) Thanks [@handreyrc](https://github.com/handreyrc)! - Add core editing API for updating, replacing, adding and deleting tasks in the model.

- [#542](https://github.com/open-workflow-specification/editor/pull/542) [`832093f`](https://github.com/open-workflow-specification/editor/commit/832093f5b83e27ed524e78a7074d39b50ddbf3c4) Thanks [@lornakelly](https://github.com/lornakelly)! - Edit form shows the keys an object allows beyond its own properties as "Custom fields", e.g. CloudEvents extension attributes on an emit event. They can be edited, added and removed like any map; before, they were kept but never shown.

- [#469](https://github.com/open-workflow-specification/editor/pull/469) [`5b4d191`](https://github.com/open-workflow-specification/editor/commit/5b4d191a6a4e7491d2736970fd9dae929f4ddfc9) Thanks [@lornakelly](https://github.com/lornakelly)! - Add stories and tests for the doTask form.

- [#478](https://github.com/open-workflow-specification/editor/pull/478) [`253dac6`](https://github.com/open-workflow-specification/editor/commit/253dac66e8528348b8b96d4450c75f5daf08834c) Thanks [@lornakelly](https://github.com/lornakelly)! - Add drill in component part 1 and minor improvements

- [#481](https://github.com/open-workflow-specification/editor/pull/481) [`35eed45`](https://github.com/open-workflow-specification/editor/commit/35eed45c7bd0e282e03b2eb7474838a4d8a1e9cc) Thanks [@lornakelly](https://github.com/lornakelly)! - Add drill in component part 2: objects and maps

- [#482](https://github.com/open-workflow-specification/editor/pull/482) [`c222286`](https://github.com/open-workflow-specification/editor/commit/c2222864951d3d6fd2ec0c412bc38d90cf2ed349) Thanks [@lornakelly](https://github.com/lornakelly)! - Add drill in component part 3: one-ofs and group headings

- [#433](https://github.com/open-workflow-specification/editor/pull/433) [`55aea95`](https://github.com/open-workflow-specification/editor/commit/55aea95cac62f626a896a7e784149448bfce2e81) Thanks [@handreyrc](https://github.com/handreyrc)! - Add full field support to emitTask form generation.

- [#473](https://github.com/open-workflow-specification/editor/pull/473) [`45588d5`](https://github.com/open-workflow-specification/editor/commit/45588d54b0ddd7a1f8140878ad348dcd9dafbe49) Thanks [@lornakelly](https://github.com/lornakelly)! - Add stories and tests for the forkTask form.

- [#414](https://github.com/open-workflow-specification/editor/pull/414) [`dfd7379`](https://github.com/open-workflow-specification/editor/commit/dfd7379ebf4bca3d00f67eab7920b919e5ff4433) Thanks [@handreyrc](https://github.com/handreyrc)! - Add dynamic task form generation driven by JSON schema.

- [#367](https://github.com/open-workflow-specification/editor/pull/367) [`95127b3`](https://github.com/open-workflow-specification/editor/commit/95127b37f671615c6c9722d9f8a1a80952d59bdf) Thanks [@lornakelly](https://github.com/lornakelly)! - Add react-hook-form and split node properties into separate read only and editable branches

- [#570](https://github.com/open-workflow-specification/editor/pull/570) [`e17eb78`](https://github.com/open-workflow-specification/editor/commit/e17eb78cd2071453d8423e6b3f77ad66d70c7959) Thanks [@lornakelly](https://github.com/lornakelly)! - Bump sdk and handle nested foreach

- [#566](https://github.com/open-workflow-specification/editor/pull/566) [`c824bf6`](https://github.com/open-workflow-specification/editor/commit/c824bf64986f044e79e2cfc1980f55f569a3e94f) Thanks [@handreyrc](https://github.com/handreyrc)! - Hide node handles in edit and read only modes.

- [#547](https://github.com/open-workflow-specification/editor/pull/547) [`f149d02`](https://github.com/open-workflow-specification/editor/commit/f149d025bc5dc102722aa3396ab898ed712b3479) Thanks [@lornakelly](https://github.com/lornakelly)! - Listen task event filters now support full editing: each filter opens as a drill row showing all eight CloudEvents attributes (unset ones as chips). Correlate keys now have editable

- [#463](https://github.com/open-workflow-specification/editor/pull/463) [`34a9535`](https://github.com/open-workflow-specification/editor/commit/34a9535062a89a6ef8cd4cf45bc63d417fe26e18) Thanks [@handreyrc](https://github.com/handreyrc)! - Add full field support to listenTask form generation and event filter consumption strategies.

- [#540](https://github.com/open-workflow-specification/editor/pull/540) [`172163f`](https://github.com/open-workflow-specification/editor/commit/172163fd4c31f57e19445491f3c57d84b1eb0bef) Thanks [@lornakelly](https://github.com/lornakelly)! - Outer try catch task shows same panel as inner as it is all considered one task

- [#443](https://github.com/open-workflow-specification/editor/pull/443) [`5d7d5a5`](https://github.com/open-workflow-specification/editor/commit/5d7d5a5884cb9948abe2f34d63a46f8c1573e4e2) Thanks [@lornakelly](https://github.com/lornakelly)! - Add full field support to raiseTask form generation.

- [#537](https://github.com/open-workflow-specification/editor/pull/537) [`826e001`](https://github.com/open-workflow-specification/editor/commit/826e001651754351b4bcf6bdc11696bd0100350a) Thanks [@lornakelly](https://github.com/lornakelly)! - Add read only display

- [#510](https://github.com/open-workflow-specification/editor/pull/510) [`f5bee34`](https://github.com/open-workflow-specification/editor/commit/f5bee343fb3ce9cf351be79f46e525c7b9c8f6b1) Thanks [@lornakelly](https://github.com/lornakelly)! - Refactor draft tracking

- [#535](https://github.com/open-workflow-specification/editor/pull/535) [`b8fa98e`](https://github.com/open-workflow-specification/editor/commit/b8fa98e659a58ec861941df364fd73662b0d2cbc) Thanks [@kumaradityaraj](https://github.com/kumaradityaraj)! - Add full field support to runTask form generation.

- [#373](https://github.com/open-workflow-specification/editor/pull/373) [`61bcb95`](https://github.com/open-workflow-specification/editor/commit/61bcb9576cb5fde5c655dee2699e51d5f624ffd6) Thanks [@cheryl7114](https://github.com/cheryl7114)! - Add filter schema by definiton capabilities.

- [#555](https://github.com/open-workflow-specification/editor/pull/555) [`60c94eb`](https://github.com/open-workflow-specification/editor/commit/60c94eb01064f62fcb142762eed6e4ebcd4830d5) Thanks [@lornakelly](https://github.com/lornakelly)! - Updates for sdk version changes

- [#475](https://github.com/open-workflow-specification/editor/pull/475) [`e061336`](https://github.com/open-workflow-specification/editor/commit/e0613363ba582633eec3cc347f8bfdf7c3268877) Thanks [@lornakelly](https://github.com/lornakelly)! - Small improvements to naming, tests and redundant checks

- [#554](https://github.com/open-workflow-specification/editor/pull/554) [`4fe41c1`](https://github.com/open-workflow-specification/editor/commit/4fe41c15c3c0f408f567ac3cab49df0b527e1db2) Thanks [@lornakelly](https://github.com/lornakelly)! - Styling and ux improvements

- [#451](https://github.com/open-workflow-specification/editor/pull/451) [`4b41266`](https://github.com/open-workflow-specification/editor/commit/4b41266d8a0cd869d12f0304c4bef7aa5f2701b7) Thanks [@lornakelly](https://github.com/lornakelly)! - Add full field support to switchTask form generation.

- [#535](https://github.com/open-workflow-specification/editor/pull/535) [`b8fa98e`](https://github.com/open-workflow-specification/editor/commit/b8fa98e659a58ec861941df364fd73662b0d2cbc) Thanks [@kumaradityaraj](https://github.com/kumaradityaraj)! - Add full field support to tryTask form generation.

### Patch Changes

- [#458](https://github.com/open-workflow-specification/editor/pull/458) [`a5ea227`](https://github.com/open-workflow-specification/editor/commit/a5ea227b3f0376ef7f94ddd86a4d5a1079738165) Thanks [@lornakelly](https://github.com/lornakelly)! - Add foundation for edit form

- [#577](https://github.com/open-workflow-specification/editor/pull/577) [`9ebd99c`](https://github.com/open-workflow-specification/editor/commit/9ebd99ccf79522b7a249c4cf6a518f6c5808eea4) Thanks [@handreyrc](https://github.com/handreyrc)! - Disable the `then` custom field in edit mode forms to prevent modifying node connections from the form.

- [#551](https://github.com/open-workflow-specification/editor/pull/551) [`37a9e08`](https://github.com/open-workflow-specification/editor/commit/37a9e08239d0640df3889262d3cb335fd93dd5e2) Thanks [@handreyrc](https://github.com/handreyrc)! - Build one form variant per key combination for required-only `oneOf` schemas whose combinations are mutually exclusive, such as Call AsyncAPI `with`. Other required-only `oneOf`/`anyOf` schemas keep plain fields.

- [#628](https://github.com/open-workflow-specification/editor/pull/628) [`1cbe089`](https://github.com/open-workflow-specification/editor/commit/1cbe089d394940ba5a3c443d8d226b3b49d0f5b2) Thanks [@lornakelly](https://github.com/lornakelly)! - Saved auth secrets (`use`) should open on the Secret option, not Properties.

- [#599](https://github.com/open-workflow-specification/editor/pull/599) [`0a5cd22`](https://github.com/open-workflow-specification/editor/commit/0a5cd22a219144132d8b8bb07e4846563a2dae7c) Thanks [@lornakelly](https://github.com/lornakelly)! - Fixes to call task form

- [#601](https://github.com/open-workflow-specification/editor/pull/601) [`4333156`](https://github.com/open-workflow-specification/editor/commit/43331560f5ca8722fb4ad3e8c61c7cb822b9d99a) Thanks [@lornakelly](https://github.com/lornakelly)! - Emit task fixes: `with` is required, so removing it no longer drops the required `event`

- [#543](https://github.com/open-workflow-specification/editor/pull/543) [`28c3b14`](https://github.com/open-workflow-specification/editor/commit/28c3b1408cba0ca5cefb5cc9656aaa32f364f138) Thanks [@handreyrc](https://github.com/handreyrc)! - Fix the footer error counter to present correct error amount caught by form validation.

- [#534](https://github.com/open-workflow-specification/editor/pull/534) [`34ca5f8`](https://github.com/open-workflow-specification/editor/commit/34ca5f80f5c2557b7cecc6da148949abdffbda6f) Thanks [@handreyrc](https://github.com/handreyrc)! - Fix validation errors staying stale after undo, redo or `setContent`: the errors now always describe the workflow currently shown

- [#637](https://github.com/open-workflow-specification/editor/pull/637) [`aa5ce61`](https://github.com/open-workflow-specification/editor/commit/aa5ce619acf2f5a3f17535779ab8f23d4598092d) Thanks [@handreyrc](https://github.com/handreyrc)! - Fix the For task's _For In Inline Array_ silently accepting a value that is not an array, or reporting it as "must be string": it now reports "must be array", and a value applied anyway is saved as the text typed under _For In Expression_, where the form then shows it.

- [#536](https://github.com/open-workflow-specification/editor/pull/536) [`5e9bffb`](https://github.com/open-workflow-specification/editor/commit/5e9bffba2ba3a705b5c177f0f3750c22d0128d8d) Thanks [@lornakelly](https://github.com/lornakelly)! - Fix for key value map entries saving correctly

- [#621](https://github.com/open-workflow-specification/editor/pull/621) [`46f6e4e`](https://github.com/open-workflow-specification/editor/commit/46f6e4ed27c0a322666610db80038c847887fe4f) Thanks [@lornakelly](https://github.com/lornakelly)! - Fixes to listen task form

- [#627](https://github.com/open-workflow-specification/editor/pull/627) [`93ee6ea`](https://github.com/open-workflow-specification/editor/commit/93ee6ea807b1ef2c7da27e2efb55931321bd2e41) Thanks [@lornakelly](https://github.com/lornakelly)! - Edit task `metadata` as a YAML/JSON value instead of key/value rows. Remove the doubled plus sign from the Add item button.

- [#630](https://github.com/open-workflow-specification/editor/pull/630) [`8acbe5d`](https://github.com/open-workflow-specification/editor/commit/8acbe5dcd9d05e5e2b4d92654b8603b55bb1848d) Thanks [@lornakelly](https://github.com/lornakelly)! - Validate object fields, set string as default option

- [#636](https://github.com/open-workflow-specification/editor/pull/636) [`8ead847`](https://github.com/open-workflow-specification/editor/commit/8ead847997afd1ddc12c479b0186db49913a14a8) Thanks [@handreyrc](https://github.com/handreyrc)! - Fix a retry policy backoff chosen in the form not being saved, and the retry policy's other fields being lost when it was switched from a reference to a definition.

- [#632](https://github.com/open-workflow-specification/editor/pull/632) [`aa238f5`](https://github.com/open-workflow-specification/editor/commit/aa238f5cb9e178eb517d30f50b4d87056192efb3) Thanks [@lornakelly](https://github.com/lornakelly)! - Fix run task editing: Keep number keys in key/value maps and ask for a container lifetime's `after` only while `cleanup` is `eventually`: it is required then, and otherwise neither offered nor saved

- [#634](https://github.com/open-workflow-specification/editor/pull/634) [`d5494c3`](https://github.com/open-workflow-specification/editor/commit/d5494c3db623bf6dc4b08b06b0f485f4e5407b3c) Thanks [@lornakelly](https://github.com/lornakelly)! - Fix the edit form keeping the previous task's options when the workflow is replaced (`setContent()`, a new `content` prop or undo) while a task is open

- [#600](https://github.com/open-workflow-specification/editor/pull/600) [`31408a7`](https://github.com/open-workflow-specification/editor/commit/31408a79aebc280b9c189f3e3e511e3fd715887d) Thanks [@lornakelly](https://github.com/lornakelly)! - Set task fixes

- [#636](https://github.com/open-workflow-specification/editor/pull/636) [`8ead847`](https://github.com/open-workflow-specification/editor/commit/8ead847997afd1ddc12c479b0186db49913a14a8) Thanks [@handreyrc](https://github.com/handreyrc)! - Fix the side panel showing the previous task, and dropping edits made meanwhile, when a task is selected right after Apply, undo/redo or a content change: the panel now reads the task from the workflow instead of the diagram node, which is only updated after the layout.

- [#502](https://github.com/open-workflow-specification/editor/pull/502) [`5beabb4`](https://github.com/open-workflow-specification/editor/commit/5beabb4c0d49f134890920f358aa3999d9f86f5f) Thanks [@lornakelly](https://github.com/lornakelly)! - Task base fields and auth fixes

- [#487](https://github.com/open-workflow-specification/editor/pull/487) [`8df7bbe`](https://github.com/open-workflow-specification/editor/commit/8df7bbe459f11cd9ce957d2611dba51a73703ed2) Thanks [@lornakelly](https://github.com/lornakelly)! - fix for textarea saving correctly and dirty count

- [#596](https://github.com/open-workflow-specification/editor/pull/596) [`ab2662d`](https://github.com/open-workflow-specification/editor/commit/ab2662d3feba9906701bf905f9510aa6406509b1) Thanks [@handreyrc](https://github.com/handreyrc)! - Fix undo to the initial state not restoring the viewport and node selection the user had before the first change.

- [#514](https://github.com/open-workflow-specification/editor/pull/514) [`a406474`](https://github.com/open-workflow-specification/editor/commit/a4064746d1c4d764d87bebc8115090739639a9f6) Thanks [@lornakelly](https://github.com/lornakelly)! - Fix dirty tracking after an Apply Anyway

- [#521](https://github.com/open-workflow-specification/editor/pull/521) [`7ee9d90`](https://github.com/open-workflow-specification/editor/commit/7ee9d9042bed41b9ddb9505bc83a83e67b36b5a3) Thanks [@handreyrc](https://github.com/handreyrc)! - Reduce noisy task validation errors by dropping `oneOf` branches that were never candidates, resolved `oneOf`/`anyOf` summaries and equivalent duplicates, reduce noise traced back to forms.
- Updated dependencies []:
  - @openworkflowspec/core@2.0.0
  - @openworkflowspec/i18n@2.0.0

## 1.2.0

### Minor Changes

- [#553](https://github.com/open-workflow-specification/editor/pull/553) [`bebb7c6`](https://github.com/open-workflow-specification/editor/commit/bebb7c699fef81bc4aaf7a7e339d4dc0249c440e) Thanks [@lornakelly](https://github.com/lornakelly)! - Support DSL 1.1.0: bump `@openworkflowspec/sdk` to 1.1.0-alpha1 and remove the temporary validation workarounds for spec changes the SDK now includes.

- [#490](https://github.com/open-workflow-specification/editor/pull/490) [`786b5a3`](https://github.com/open-workflow-specification/editor/commit/786b5a361bd7a2c2dc551773e56f3bdd530a84b3) Thanks [@kumaradityaraj](https://github.com/kumaradityaraj)! - Core package implementation

- [#535](https://github.com/open-workflow-specification/editor/pull/535) [`b8fa98e`](https://github.com/open-workflow-specification/editor/commit/b8fa98e659a58ec861941df364fd73662b0d2cbc) Thanks [@kumaradityaraj](https://github.com/kumaradityaraj)! - Handle blank canvas in diagram editor

- [#333](https://github.com/open-workflow-specification/editor/pull/333) [`5e558b7`](https://github.com/open-workflow-specification/editor/commit/5e558b7a62da35530381c613ae51c20f37c3e6ea) Thanks [@cheryl7114](https://github.com/cheryl7114)! - add nested editing sample workflows

- [#569](https://github.com/open-workflow-specification/editor/pull/569) [`0522f4e`](https://github.com/open-workflow-specification/editor/commit/0522f4e6bdc7a5ca6b4da3eec1f8d603fc364772) Thanks [@lornakelly](https://github.com/lornakelly)! - Add an optional `parseErrorDisplay` prop to `DiagramEditor`. The default, `"page"`, keeps today's behaviour, `"last-valid"` (dual editor) keeps the last diagram that parsed, shows a notice that it is out of date.

- [#373](https://github.com/open-workflow-specification/editor/pull/373) [`61bcb95`](https://github.com/open-workflow-specification/editor/commit/61bcb9576cb5fde5c655dee2699e51d5f624ffd6) Thanks [@cheryl7114](https://github.com/cheryl7114)! - add png export button for react flow diagram

- [#324](https://github.com/open-workflow-specification/editor/pull/324) [`b91db89`](https://github.com/open-workflow-specification/editor/commit/b91db8947ec347cefee05f2993ec164db6668f04) Thanks [@handreyrc](https://github.com/handreyrc)! - Add state management, undo / redo capabilities and component API.

- [#442](https://github.com/open-workflow-specification/editor/pull/442) [`93e8bc9`](https://github.com/open-workflow-specification/editor/commit/93e8bc9a4c1ae53cd349bc6a1d5204342fb5117c) Thanks [@kumaradityaraj](https://github.com/kumaradityaraj)! - Toast notification removed for side panel buttons

### Patch Changes

- [#466](https://github.com/open-workflow-specification/editor/pull/466) [`d1abafd`](https://github.com/open-workflow-specification/editor/commit/d1abafde2cd8b6c76c53096f13046e52bb89690c) Thanks [@fantonangeli](https://github.com/fantonangeli)! - Suppress Rolldown module-level directive warnings

- [#560](https://github.com/open-workflow-specification/editor/pull/560) [`750950b`](https://github.com/open-workflow-specification/editor/commit/750950b0852b36fab223f98e27bb583daf97a138) Thanks [@lornakelly](https://github.com/lornakelly)! - The error page now fills the editor with the canvas colour, so its text stays readable in dark mode.

- [#458](https://github.com/open-workflow-specification/editor/pull/458) [`a5ea227`](https://github.com/open-workflow-specification/editor/commit/a5ea227b3f0376ef7f94ddd86a4d5a1079738165) Thanks [@lornakelly](https://github.com/lornakelly)! - Fit diagram to view fix

- [#477](https://github.com/open-workflow-specification/editor/pull/477) [`43bc9ab`](https://github.com/open-workflow-specification/editor/commit/43bc9ab78dce99739cf914ed4a53bcf88923e8f6) Thanks [@lornakelly](https://github.com/lornakelly)! - Fix vulnerabilities

- [#453](https://github.com/open-workflow-specification/editor/pull/453) [`3fd59a9`](https://github.com/open-workflow-specification/editor/commit/3fd59a9383527ae64f5550e01703243654e0cca0) Thanks [@lornakelly](https://github.com/lornakelly)! - Fix switch default edge to render when no 'when' specified

- [#468](https://github.com/open-workflow-specification/editor/pull/468) [`cab3e89`](https://github.com/open-workflow-specification/editor/commit/cab3e89f3ceb6ac96c217a2e931bd5a2e5b08e47) Thanks [@fantonangeli](https://github.com/fantonangeli)! - Typecheck test files during workspace builds and fix existing test type errors.

- [#389](https://github.com/open-workflow-specification/editor/pull/389) [`79d4bcc`](https://github.com/open-workflow-specification/editor/commit/79d4bcccb88101f98445a957122605db07db89ef) Thanks [@lornakelly](https://github.com/lornakelly)! - Update oxlint and apply fixes
- Updated dependencies [[`055d3ac`](https://github.com/open-workflow-specification/editor/commit/055d3ac6802d8e87154186bdfe717cfc4d260c8e), [`786b5a3`](https://github.com/open-workflow-specification/editor/commit/786b5a361bd7a2c2dc551773e56f3bdd530a84b3), [`017638f`](https://github.com/open-workflow-specification/editor/commit/017638f7f13167c92e0e70985c853c0813518c85), [`9c3cae3`](https://github.com/open-workflow-specification/editor/commit/9c3cae3c810aff9b4ebc5bb7c16753c1b75be49c), [`cab3e89`](https://github.com/open-workflow-specification/editor/commit/cab3e89f3ceb6ac96c217a2e931bd5a2e5b08e47)]:
  - @openworkflowspec/core@1.2.0
  - @openworkflowspec/i18n@1.2.0

## 1.1.0

### Minor Changes

- [#280](https://github.com/open-workflow-specification/editor/pull/280) [`d988d0e`](https://github.com/open-workflow-specification/editor/commit/d988d0ea18d0b8ab84c63d6e4ef25c34df69e680) Thanks [@handreyrc](https://github.com/handreyrc)! - Fix bad routing / overlaps for feedback edges.

- [#305](https://github.com/open-workflow-specification/editor/pull/305) [`f060c52`](https://github.com/open-workflow-specification/editor/commit/f060c529339852efc7154b746156b160336c5f4a) Thanks [@lornakelly](https://github.com/lornakelly)! - Use new sdk task reference for validation errors

- [#307](https://github.com/open-workflow-specification/editor/pull/307) [`a216248`](https://github.com/open-workflow-specification/editor/commit/a216248b8592d02157e36463cd331d69a16beb47) Thanks [@lornakelly](https://github.com/lornakelly)! - Temporary validation workaround before updated specification is published

### Patch Changes

- [#288](https://github.com/open-workflow-specification/editor/pull/288) [`643d578`](https://github.com/open-workflow-specification/editor/commit/643d5783db2e0115b49357d99a1529395a43476f) Thanks [@fantonangeli](https://github.com/fantonangeli)! - Validate colorMode input in useResolvedColorMode, falling back to "system" for unknown values.

- Updated dependencies []:
  - @openworkflowspec/i18n@1.1.0

## 1.0.0

### Major Changes

- [#271](https://github.com/open-workflow-specification/editor/pull/271) [`66c53df`](https://github.com/open-workflow-specification/editor/commit/66c53df8f5a823d9c5b31e16adb3e80bb026f52e) Thanks [@fantonangeli](https://github.com/fantonangeli)! - Release the first stable version under the @openworkflowspec namespace.

### Minor Changes

- [#243](https://github.com/open-workflow-specification/editor/pull/243) [`b331928`](https://github.com/open-workflow-specification/editor/commit/b3319280dad1c0d1a5040f9935532b0e89e8a08d) Thanks [@lornakelly](https://github.com/lornakelly)! - Migrate from serverlessworkflow to openworkflow

- [#265](https://github.com/open-workflow-specification/editor/pull/265) [`cd34b22`](https://github.com/open-workflow-specification/editor/commit/cd34b2235b39646dc7ac1a26caebc4c6d5d876e7) Thanks [@lornakelly](https://github.com/lornakelly)! - Update sdk package to new openworkflowspec package

### Patch Changes

- [#261](https://github.com/open-workflow-specification/editor/pull/261) [`91d2e7b`](https://github.com/open-workflow-specification/editor/commit/91d2e7b05859c846a744bbc8d7c290d7ce9834d2) Thanks [@fantonangeli](https://github.com/fantonangeli)! - Fix Start/End node styling when the Diagram Editor is embedded inside Shadow DOM hosts.

- Updated dependencies [[`b331928`](https://github.com/open-workflow-specification/editor/commit/b3319280dad1c0d1a5040f9935532b0e89e8a08d), [`66c53df`](https://github.com/open-workflow-specification/editor/commit/66c53df8f5a823d9c5b31e16adb3e80bb026f52e)]:
  - @openworkflowspec/i18n@1.0.0

## 0.1.0

### Minor Changes

- [#205](https://github.com/serverlessworkflow/editor/pull/205) [`b9c501e`](https://github.com/serverlessworkflow/editor/commit/b9c501e3f1d128e5cefa015fda227568ec959731) Thanks [@lornakelly](https://github.com/lornakelly)! - Bump sdk typescript package

- [#159](https://github.com/serverlessworkflow/editor/pull/159) [`7e0212b`](https://github.com/serverlessworkflow/editor/commit/7e0212be622b796264a84c00559f6e46d9d3d615) Thanks [@handreyrc](https://github.com/handreyrc)! - Add containment support integrated with auto-layout.

- [#182](https://github.com/serverlessworkflow/editor/pull/182) [`ff054c5`](https://github.com/serverlessworkflow/editor/commit/ff054c5135003e5f8c58b12177e02fcc8e9283d7) Thanks [@kumaradityaraj](https://github.com/kumaradityaraj)! - Implementation of tooltip

- [#196](https://github.com/serverlessworkflow/editor/pull/196) [`974bc4b`](https://github.com/serverlessworkflow/editor/commit/974bc4b9553b0ddf23942e5e9eec0745b87ea34e) Thanks [@handreyrc](https://github.com/handreyrc)! - Add edge path highlighting on selection.

- [#181](https://github.com/serverlessworkflow/editor/pull/181) [`a80f319`](https://github.com/serverlessworkflow/editor/commit/a80f319183a27fd89a48da76c2b253d4f4aca6d6) Thanks [@handreyrc](https://github.com/handreyrc)! - Apply auto-layout calculated waypoints to edges defined into parent nodes. Add explicit north / south fixed ports to nodes defined in ELK graph.

- [#176](https://github.com/serverlessworkflow/editor/pull/176) [`63d97d9`](https://github.com/serverlessworkflow/editor/commit/63d97d9255c9602241bb17ea34ab7aef683dcf34) Thanks [@lornakelly](https://github.com/lornakelly)! - Add entry/exit container nodes

- [#188](https://github.com/serverlessworkflow/editor/pull/188) [`42ecb3e`](https://github.com/serverlessworkflow/editor/commit/42ecb3e6e5042ab1d33eb517e366eddfb7c520d6) Thanks [@fantonangeli](https://github.com/fantonangeli)! - Fix ESM compatibility by keeping use-sync-external-store external in the build and declaring it as a runtime dependency.

- [#198](https://github.com/serverlessworkflow/editor/pull/198) [`aa60e66`](https://github.com/serverlessworkflow/editor/commit/aa60e66fc74a2ea670b1299601ca5e73a8d27b22) Thanks [@cheryl7114](https://github.com/cheryl7114)! - Audit and improve accessibility

- [#174](https://github.com/serverlessworkflow/editor/pull/174) [`25e3352`](https://github.com/serverlessworkflow/editor/commit/25e3352173067223bd71797de7fd67c66e3e02d9) Thanks [@cheryl7114](https://github.com/cheryl7114)! - Add mermaid export functionality

- [#172](https://github.com/serverlessworkflow/editor/pull/172) [`2139249`](https://github.com/serverlessworkflow/editor/commit/2139249101a4a4eb45fcc122ad25a95459babb53) Thanks [@lornakelly](https://github.com/lornakelly)! - Update node container styling and other small styling fixes

- [#173](https://github.com/serverlessworkflow/editor/pull/173) [`41e464a`](https://github.com/serverlessworkflow/editor/commit/41e464ad7dda5e30a0209ce9ab1f48e032b7120c) Thanks [@handreyrc](https://github.com/handreyrc)! - Parse SDK validation errors into an array and update it in the store.

- [#165](https://github.com/serverlessworkflow/editor/pull/165) [`0f05720`](https://github.com/serverlessworkflow/editor/commit/0f057201b4eaf403a5750c112bec5445b8f22135) Thanks [@handreyrc](https://github.com/handreyrc)! - Enable read-only mode locking nodes and edges on the canvas.

- [#168](https://github.com/serverlessworkflow/editor/pull/168) [`8115c33`](https://github.com/serverlessworkflow/editor/commit/8115c33ad3cb79d28111df1c1756904a2fbe57e1) Thanks [@lornakelly](https://github.com/lornakelly)! - Add selected node details to sidepanel

- [#154](https://github.com/serverlessworkflow/editor/pull/154) [`a3a4566`](https://github.com/serverlessworkflow/editor/commit/a3a456643c04c38cf9396ea812e2260691426db2) Thanks [@fantonangeli](https://github.com/fantonangeli)! - Setup changeset for first minor release

- [#215](https://github.com/serverlessworkflow/editor/pull/215) [`4efd35c`](https://github.com/serverlessworkflow/editor/commit/4efd35c7cd6df87ae3916b3bc5a3f363f5ee2f5f) Thanks [@lornakelly](https://github.com/lornakelly)! - Small styling changes

- [#164](https://github.com/serverlessworkflow/editor/pull/164) [`ae77f2c`](https://github.com/serverlessworkflow/editor/commit/ae77f2c387a297c043e4cbd102378810c2e4d20a) Thanks [@cheryl7114](https://github.com/cheryl7114)! - Implemented Storybook enhancements including color theme selector, folder restructuring, test setup, collapsible sections, and removed boilerplate code.

- [#202](https://github.com/serverlessworkflow/editor/pull/202) [`60d0e05`](https://github.com/serverlessworkflow/editor/commit/60d0e059318556897a232275f99d9dba28da0830) Thanks [@kumaradityaraj](https://github.com/kumaradityaraj)! - Styled Start/End nodes as Mermaid-like start/end circles.

- [#210](https://github.com/serverlessworkflow/editor/pull/210) [`86bc2dd`](https://github.com/serverlessworkflow/editor/commit/86bc2ddd94f571fc0b6f94308e402fa21fa826e8) Thanks [@cheryl7114](https://github.com/cheryl7114)! - add toast alert system through shadcn Sonner

- [#164](https://github.com/serverlessworkflow/editor/pull/164) [`ae77f2c`](https://github.com/serverlessworkflow/editor/commit/ae77f2c387a297c043e4cbd102378810c2e4d20a) Thanks [@cheryl7114](https://github.com/cheryl7114)! - Add workflow examples to Storybook

### Patch Changes

- [#183](https://github.com/serverlessworkflow/editor/pull/183) [`0f9bba0`](https://github.com/serverlessworkflow/editor/commit/0f9bba0b88d26c4fe90b7c741351be99bc025502) Thanks [@lornakelly](https://github.com/lornakelly)! - Renders SDK validation errors on the diagram and in the sidepanel

- [#206](https://github.com/serverlessworkflow/editor/pull/206) [`b2b64e8`](https://github.com/serverlessworkflow/editor/commit/b2b64e8d5b50be1c8b5ae6b64a2ec83af1052f8d) Thanks [@lornakelly](https://github.com/lornakelly)! - Small styling tweaks to minimap and buttons

- Updated dependencies [[`a3a4566`](https://github.com/serverlessworkflow/editor/commit/a3a456643c04c38cf9396ea812e2260691426db2)]:
  - @serverlessworkflow/i18n@0.1.0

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
