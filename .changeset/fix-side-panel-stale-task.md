---
"@openworkflowspec/diagram-editor": patch
---

Fix the side panel showing the previous task, and dropping edits made meanwhile, when a task is selected right after Apply, undo/redo or a content change: the panel now reads the task from the workflow instead of the diagram node, which is only updated after the layout.
