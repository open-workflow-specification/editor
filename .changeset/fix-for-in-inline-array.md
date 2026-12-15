---
"@openworkflowspec/diagram-editor": patch
---

Fix the For task's _For In Inline Array_ silently accepting a value that is not an array, or reporting it as "must be string": it now reports "must be array", and a value applied anyway is saved as the text typed under _For In Expression_, where the form then shows it.
