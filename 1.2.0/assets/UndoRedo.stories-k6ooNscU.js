import{n as e,o as t}from"./rolldown-runtime-BCiCTKAo.js";import{n,p as r}from"./iframe-C4x3tgmi.js";import{n as i,t as a}from"./DiagramEditor-BPURhXFZ.js";import{n as o,t as s}from"./dist-BujvjakY.js";import{n as c,t as l}from"./authentication-reusable-p4OWc1hQ.js";function u({content:e,colorMode:t,isReadOnly:n,locale:r,onContentChange:i}){let o=(0,d.useRef)(null),c=s(t??`system`),l=c===`dark`?h:m,[u,p]=(0,d.useState)(!1),[_,v]=(0,d.useState)(!1),[y,b]=(0,d.useState)(!1),[x,S]=(0,d.useState)(``),[C,w]=(0,d.useState)(!1),[T,E]=(0,d.useState)(``),[D,O]=(0,d.useState)(!1),k=(0,d.useRef)(!1),A=(0,d.useCallback)(()=>{p(o.current?.canUndo??!1),v(o.current?.canRedo??!1),k.current&&i&&o.current&&i(o.current.getContent()),k.current=!1},[i]);(0,d.useEffect)(()=>{let e=setTimeout(A,0);return()=>clearTimeout(e)},[e,A]),(0,d.useEffect)(()=>(window.diagramEditorRef=o,()=>{delete window.diagramEditorRef}),[]);let j=e=>({...g,...l.button,...e?{opacity:.4,cursor:`not-allowed`,pointerEvents:`none`}:{}}),M=e=>{let t=e.currentTarget;t.style.background=l.buttonPressed.background,t.style.boxShadow=l.buttonPressed.boxShadow,t.style.transform=`translateY(1px)`},N=e=>{let t=e.currentTarget;t.style.background=l.button.background,t.style.boxShadow=l.button.boxShadow,t.style.transform=``},P=()=>{S(o.current?.getContent()??``),b(!0)},F=()=>{o.current?.setContent(x),b(!1),k.current=!0,setTimeout(A,0)},I=()=>{E(o.current?.getContent()??``),O(!1),w(!0)},L=()=>{navigator.clipboard.writeText(T).then(()=>{O(!0),setTimeout(()=>O(!1),2e3)})},R={position:`fixed`,inset:0,background:`rgba(0,0,0,0.45)`,display:`flex`,alignItems:`center`,justifyContent:`center`,zIndex:1e3},z={display:`flex`,flexDirection:`column`,width:`min(660px, 92vw)`,maxHeight:`80vh`,borderRadius:`10px`,overflow:`hidden`,boxShadow:`0 20px 60px rgba(0,0,0,0.3)`,background:c===`dark`?`#1f2937`:`#ffffff`,border:c===`dark`?`1px solid #374151`:`1px solid #d1d5db`},B={padding:`14px 20px`,fontWeight:600,fontSize:`15px`,borderBottom:c===`dark`?`1px solid #374151`:`1px solid #e5e7eb`,color:c===`dark`?`#f3f4f6`:`#111827`,flexShrink:0},V={flex:1,resize:`none`,border:`none`,outline:`none`,padding:`16px 20px`,fontFamily:`"Menlo", "Consolas", "Monaco", monospace`,fontSize:`12.5px`,lineHeight:1.6,background:c===`dark`?`#111827`:`#f7f8fa`,color:c===`dark`?`#e5e7eb`:`#1f2328`,overflowY:`auto`,minHeight:`320px`},H={display:`flex`,justifyContent:`flex-end`,gap:`8px`,padding:`12px 16px`,borderTop:c===`dark`?`1px solid #374151`:`1px solid #e5e7eb`,flexShrink:0};return(0,f.jsxs)(f.Fragment,{children:[C&&(0,f.jsx)(`div`,{style:R,onMouseDown:()=>w(!1),role:`presentation`,children:(0,f.jsxs)(`div`,{style:z,onMouseDown:e=>e.stopPropagation(),role:`none`,children:[(0,f.jsx)(`div`,{style:B,children:`Get Content`}),(0,f.jsx)(`textarea`,{style:{...V,cursor:`default`,userSelect:`text`},value:T,readOnly:!0,spellCheck:!1}),(0,f.jsxs)(`div`,{style:H,children:[(0,f.jsxs)(`button`,{style:j(!1),onClick:L,onPointerDown:M,onPointerUp:N,onPointerLeave:N,children:[(0,f.jsxs)(`svg`,{width:`13`,height:`13`,viewBox:`0 0 16 16`,fill:`none`,"aria-hidden":`true`,children:[(0,f.jsx)(`rect`,{x:`5`,y:`5`,width:`9`,height:`10`,rx:`1.5`,stroke:`currentColor`,strokeWidth:`1.5`}),(0,f.jsx)(`path`,{d:`M11 5V3.5A1.5 1.5 0 0 0 9.5 2h-7A1.5 1.5 0 0 0 1 3.5v7A1.5 1.5 0 0 0 2.5 12H4`,stroke:`currentColor`,strokeWidth:`1.5`,strokeLinecap:`round`})]}),D?`Copied!`:`Copy to Clipboard`]}),(0,f.jsx)(`button`,{style:j(!1),onClick:()=>w(!1),onPointerDown:M,onPointerUp:N,onPointerLeave:N,children:`Close`})]})]})}),y&&(0,f.jsx)(`div`,{style:R,onMouseDown:()=>b(!1),role:`presentation`,children:(0,f.jsxs)(`div`,{style:z,onMouseDown:e=>e.stopPropagation(),role:`none`,children:[(0,f.jsx)(`div`,{style:B,children:`Set Content`}),(0,f.jsx)(`textarea`,{style:V,value:x,onChange:e=>S(e.target.value),spellCheck:!1,autoFocus:!0}),(0,f.jsxs)(`div`,{style:H,children:[(0,f.jsx)(`button`,{style:j(!1),onClick:()=>b(!1),onPointerDown:M,onPointerUp:N,onPointerLeave:N,children:`Cancel`}),(0,f.jsx)(`button`,{style:{...j(!1),background:`#3b82d4`,color:`#fff`,border:`1px solid #2563eb`},onClick:F,onPointerDown:M,onPointerUp:N,onPointerLeave:N,children:`Apply`})]})]})}),(0,f.jsxs)(`div`,{style:{display:`flex`,flexDirection:`column`,height:`100vh`},children:[(0,f.jsxs)(`div`,{style:{display:`flex`,gap:`8px`,padding:`6px 12px`,flexShrink:0,alignItems:`center`,...l.toolbar},children:[(0,f.jsxs)(`button`,{style:j(!u),disabled:!u,onClick:()=>{k.current=!0,o.current?.undo(),setTimeout(A,0)},onPointerDown:M,onPointerUp:N,onPointerLeave:N,"aria-label":`Undo`,children:[(0,f.jsxs)(`svg`,{width:`14`,height:`14`,viewBox:`0 0 16 16`,fill:`none`,"aria-hidden":`true`,children:[(0,f.jsx)(`path`,{d:`M3.5 6H9a4 4 0 0 1 0 8H5`,stroke:`currentColor`,strokeWidth:`1.5`,strokeLinecap:`round`,strokeLinejoin:`round`}),(0,f.jsx)(`path`,{d:`M3.5 3.5 1 6l2.5 2.5`,stroke:`currentColor`,strokeWidth:`1.5`,strokeLinecap:`round`,strokeLinejoin:`round`})]}),`Undo`]}),(0,f.jsxs)(`button`,{style:j(!_),disabled:!_,onClick:()=>{k.current=!0,o.current?.redo(),setTimeout(A,0)},onPointerDown:M,onPointerUp:N,onPointerLeave:N,"aria-label":`Redo`,children:[`Redo`,(0,f.jsxs)(`svg`,{width:`14`,height:`14`,viewBox:`0 0 16 16`,fill:`none`,"aria-hidden":`true`,children:[(0,f.jsx)(`path`,{d:`M12.5 6H7a4 4 0 0 0 0 8h4`,stroke:`currentColor`,strokeWidth:`1.5`,strokeLinecap:`round`,strokeLinejoin:`round`}),(0,f.jsx)(`path`,{d:`M12.5 3.5 15 6l-2.5 2.5`,stroke:`currentColor`,strokeWidth:`1.5`,strokeLinecap:`round`,strokeLinejoin:`round`})]})]}),(0,f.jsxs)(`button`,{style:j(!1),onClick:P,onPointerDown:M,onPointerUp:N,onPointerLeave:N,"aria-label":`Set Content`,children:[(0,f.jsxs)(`svg`,{width:`14`,height:`14`,viewBox:`0 0 16 16`,fill:`none`,"aria-hidden":`true`,children:[(0,f.jsx)(`rect`,{x:`2`,y:`2`,width:`12`,height:`12`,rx:`2`,stroke:`currentColor`,strokeWidth:`1.5`}),(0,f.jsx)(`path`,{d:`M5 6h6M5 9h4`,stroke:`currentColor`,strokeWidth:`1.5`,strokeLinecap:`round`})]}),`Set Content`]}),(0,f.jsxs)(`button`,{style:j(!1),onClick:I,onPointerDown:M,onPointerUp:N,onPointerLeave:N,"aria-label":`Get Content`,children:[(0,f.jsxs)(`svg`,{width:`14`,height:`14`,viewBox:`0 0 16 16`,fill:`none`,"aria-hidden":`true`,children:[(0,f.jsx)(`rect`,{x:`2`,y:`2`,width:`12`,height:`12`,rx:`2`,stroke:`currentColor`,strokeWidth:`1.5`}),(0,f.jsx)(`path`,{d:`M5 6h6M5 9h3`,stroke:`currentColor`,strokeWidth:`1.5`,strokeLinecap:`round`}),(0,f.jsx)(`path`,{d:`M11 10l2 2-2 2`,stroke:`currentColor`,strokeWidth:`1.5`,strokeLinecap:`round`,strokeLinejoin:`round`})]}),`Get Content`]})]}),(0,f.jsx)(`div`,{style:{flex:1,overflow:`hidden`},children:(0,f.jsx)(a,{ref:o,content:e,isReadOnly:n,locale:r,colorMode:t})})]})]})}var d,f,p,m,h,g,_,v,y;function b(){return(b=e((()=>{d=t(r(),1),i(),o(),c(),f=n(),{useArgs:p}=__STORYBOOK_MODULE_PREVIEW_API__,m={toolbar:{borderBottom:`1px solid #e5e7eb`,background:`#f7f8fa`},button:{border:`1px solid #d1d5db`,background:`linear-gradient(to bottom, #ffffff, #f3f4f6)`,color:`#374151`,boxShadow:`0 1px 2px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,0.9)`},buttonPressed:{background:`linear-gradient(to bottom, #e5e7eb, #f3f4f6)`,boxShadow:`0 0 0 rgba(0,0,0,0), inset 0 1px 3px rgba(0,0,0,0.15)`}},h={toolbar:{borderBottom:`1px solid #374151`,background:`#1f2937`},button:{border:`1px solid #4b5563`,background:`linear-gradient(to bottom, #374151, #2d3748)`,color:`#e5e7eb`,boxShadow:`0 1px 2px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.06)`},buttonPressed:{background:`linear-gradient(to bottom, #1f2937, #2d3748)`,boxShadow:`0 0 0 rgba(0,0,0,0), inset 0 2px 4px rgba(0,0,0,0.4)`}},g={display:`inline-flex`,alignItems:`center`,gap:`6px`,padding:`4px 12px`,height:`32px`,fontSize:`13px`,fontFamily:`inherit`,fontWeight:500,lineHeight:1,cursor:`pointer`,borderRadius:`6px`,userSelect:`none`,transition:`background 60ms, box-shadow 60ms, transform 60ms`},_={title:`Features/Undo Redo`,component:a,tags:[`autodocs`],parameters:{layout:`fullscreen`,docs:{description:{component:`
## Undo / Redo

The \`DiagramEditor\` component exposes an imperative \`ref\` API that lets host
applications call \`undo()\`, \`redo()\`, \`getContent()\`, and \`setContent()\`
programmatically, and read \`canUndo\` / \`canRedo\` to drive toolbar or menu state.

### How it works

History recording is **disabled in read-only mode** and starts automatically
the first time a valid workflow model is loaded in **edit mode**
(\`isReadOnly={false}\`).

A new history entry is created whenever the workflow model changes
structurally — for example when the external \`content\` prop is updated by
an addon panel, a text editor, or a \`setContent()\` call. Transient state
such as viewport pan/zoom does **not** create a new entry on its own.

Each snapshot captures three pieces of state atomically:

| Field | Type | Description |
|---|---|---|
| \`model\` | \`Specification.Workflow\` | The full parsed workflow definition |
| \`viewport\` | \`{ x, y, zoom }\` | Pan, scroll, and zoom position |
| \`selectedNodeId\` | \`string \\| null\` | Currently selected node or edge ID |

All three are restored together when \`undo()\` or \`redo()\` is called, so the
diagram, viewport, and side-panel selection are always consistent.

#### Selection persistence across content reloads

When the external \`content\` prop changes (e.g. an addon panel edits the YAML),
the selected node or edge is **preserved** if its ID still exists in the new
model. It is only cleared when the node or edge has been removed by the change.

#### Stack behaviour

The history stack is capped at **10 entries** (\`HISTORY_STACK_SIZE\`).
When that limit is reached the oldest entry is evicted. When a new change
occurs while there are future entries (i.e. the user has previously undone
some steps), all future entries are discarded before the new snapshot is
pushed — producing a strictly linear history with no branches.

### Ref API

\`\`\`tsx
import { useRef } from "react";
import { DiagramEditor, DiagramEditorRef } from "@openworkflowspec/open-workflow-diagram-editor";

const editorRef = useRef<DiagramEditorRef>(null);

<DiagramEditor ref={editorRef} content={yaml} isReadOnly={false} locale="en" />
\`\`\`

| Member | Type | Description |
|---|---|---|
| \`undo()\` | \`() => void\` | Step back one history entry. No-op if nothing to undo. |
| \`redo()\` | \`() => void\` | Step forward one history entry. No-op if nothing to redo. |
| \`canUndo\` | \`boolean\` | \`true\` when there is at least one past entry to undo. |
| \`canRedo\` | \`boolean\` | \`true\` when there is at least one future entry to redo. |
| \`getContent()\` | \`() => string\` | Returns the current workflow serialised to a string. Returns \`""\` when no model is loaded. |
| \`setContent(content)\` | \`(content: string) => void\` | Loads a new workflow from a YAML or JSON string. The format is auto-detected and preserved for future \`getContent()\` calls. Silently ignored if the string cannot be parsed. |

---

### \`getContent()\`

Serialises the current model back to the **same format the editor received
on first load**: if the initial \`content\` prop was JSON it returns JSON; if
it was YAML it returns YAML. The format is fixed at mount time and preserved
for the lifetime of the component, so undo/redo always round-trips in the
original format. Returns \`""\` when no valid model has been loaded yet.

\`\`\`tsx
// Retrieve current content (format matches the original input — YAML or JSON):
const content = editorRef.current?.getContent();
\`\`\`

---

### \`setContent(content)\`

Loads a new workflow definition from a YAML or JSON string, exactly as if
the \`content\` prop had been updated externally. The serialisation format is
**auto-detected** from the supplied string and becomes the new format used by
subsequent \`getContent()\` calls. Silently ignored when the string cannot be
parsed as a valid workflow.

In edit mode, a successful \`setContent()\` call pushes a new entry onto the
history stack, so the change is immediately undoable.

\`\`\`tsx
// Replace the diagram with a new YAML definition:
editorRef.current?.setContent(\`
document: "1.0.0"
name: my-workflow
do:
  - step1:
      call: http
      with:
        method: GET
        endpoint: https://example.com
\`);

// Or load from JSON:
editorRef.current?.setContent(JSON.stringify({
  document: "1.0.0",
  name: "my-workflow",
  do: [{ step1: { call: "http", with: { method: "GET", endpoint: "https://example.com" } } }],
}, null, 2));
\`\`\`

After calling \`setContent()\`, sync \`canUndo\` / \`canRedo\` into local state
(see the deferred-sync pattern below) so toolbar buttons reflect the updated
history stack.

---

### Syncing \`canUndo\` / \`canRedo\` into React state

\`canUndo\` and \`canRedo\` are **plain values on the ref object**, not reactive
state. To drive UI controls such as toolbar buttons, copy them into local state
after each operation and after external content changes:

\`\`\`tsx
const [canUndo, setCanUndo] = useState(false);
const [canRedo, setCanRedo] = useState(false);

const sync = useCallback(() => {
  setCanUndo(editorRef.current?.canUndo ?? false);
  setCanRedo(editorRef.current?.canRedo ?? false);
}, []);

// Sync after external content changes (e.g. addon panel updates the YAML):
useEffect(() => {
  const id = setTimeout(sync, 0); // defer one tick so the ref has settled
  return () => clearTimeout(id);
}, [content, sync]);

// Sync after a button-triggered undo/redo:
const handleUndo = () => {
  editorRef.current?.undo();
  setTimeout(sync, 0);
};

// Sync after a setContent call:
const handleSetContent = (newContent: string) => {
  editorRef.current?.setContent(newContent);
  setTimeout(sync, 0);
};
\`\`\`

> The \`setTimeout(..., 0)\` deferral is necessary because \`useImperativeHandle\`
> updates the ref values one render after the internal state changes.

---

### Story toolbar

The toolbar rendered above the diagram in this story (**Undo**, **Redo**,
**Set Content**, **Get Content**) is implemented entirely in the story's render
function — it is **not** part of the \`DiagramEditor\` component. Its purpose is
to provide an interactive way to exercise the ref API and to show one approach
to wiring up a toolbar in a host application. You are free to implement your
own toolbar or menu in whatever way suits your application.

---

### Calling the API from the browser console

This story publishes the editor ref object on \`window.diagramEditorRef\` so you can
exercise the full API directly from the browser DevTools console **without
writing any code**:

1. Open the Storybook story **Features → Undo Redo → UndoRedo** in a browser.
2. Open the browser DevTools (**F12** or **⌘ ⌥ I**) and navigate to the **Console** tab.
3. Make sure the correct frame is selected — if Storybook runs the story in an
   \`<iframe>\`, switch the console context to that frame using the frame picker
   in the DevTools toolbar.
4. Run any of the following commands:

\`\`\`js
// Step back / forward through history:
diagramEditorRef.current.undo();
diagramEditorRef.current.redo();

// Check whether undo/redo is available:
diagramEditorRef.current.canUndo; // boolean
diagramEditorRef.current.canRedo; // boolean

// Read the current workflow (YAML or JSON, matching the original input):
diagramEditorRef.current.getContent();

// Replace the diagram content programmatically (YAML or JSON):
diagramEditorRef.current.setContent(\`
document: "1.0.0"
name: console-test
do:
  - greet:
      call: http
      with:
        method: GET
        endpoint: https://example.com
\`);
\`\`\`

> **Tip:** The toolbar buttons above the diagram call the same ref methods, so
> you can freely mix toolbar interactions with console calls.
        `}}},render:(e,{globals:t})=>{let[,n]=p(),r=e.colorMode??t.colorMode??`system`;return(0,f.jsx)(u,{content:e.content??``,colorMode:r,isReadOnly:e.isReadOnly,locale:e.locale,onContentChange:e=>n({content:e})})}},v={args:{isReadOnly:!1,locale:`en`,content:l}},y=[`UndoRedo`],v.parameters={...v.parameters,docs:{...v.parameters?.docs,source:{originalSource:`{
  args: {
    isReadOnly: false,
    locale: "en" as const,
    content: authenticationReusable
  }
}`,...v.parameters?.docs?.source}}}})))()}b();export{v as UndoRedo,y as __namedExportsOrder,_ as default};