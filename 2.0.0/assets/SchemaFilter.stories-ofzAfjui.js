import{n as e,o as t}from"./rolldown-runtime-DUjHZjTj.js";import{N as n,n as r}from"./iframe-CwHQW8Kz.js";import{a as i,n as a,r as o}from"./schemaFilter-CiNXT1GW.js";function s(){let[e,t]=(0,c.useState)(`callTask`),[n,r]=(0,c.useState)(``),[i,s]=(0,c.useState)(``),[b,x]=(0,c.useState)(``),[S,C]=(0,c.useState)(!1),w=a(e),T=e=>{let n=e.target.value;t(n),r(``),s(``),x(``)},E=e=>{r(e.target.value),s(``),x(``)},D=()=>{x(``),s(``);try{let t=o(n||e);s(JSON.stringify(t,null,2))}catch(e){x(e instanceof Error?e.message:String(e))}},O=async()=>{try{await navigator.clipboard.writeText(i),C(!0),setTimeout(()=>C(!1),2e3)}catch(e){x(e instanceof Error?e.message:String(e))}};return(0,l.jsxs)(`div`,{style:d,children:[(0,l.jsxs)(`div`,{style:f,children:[(0,l.jsx)(`label`,{style:p,htmlFor:`task-select`,children:`Task`}),(0,l.jsx)(`select`,{id:`task-select`,style:m,value:e,onChange:T,children:u.map(e=>(0,l.jsx)(`option`,{value:e,children:e},e))})]}),(0,l.jsxs)(`div`,{style:f,children:[(0,l.jsx)(`label`,{style:p,htmlFor:`subtype-select`,children:`Sub-type`}),(0,l.jsxs)(`select`,{id:`subtype-select`,style:{...m,color:w.length===0?`#9ca3af`:m.color},value:n,onChange:E,disabled:w.length===0,children:[(0,l.jsx)(`option`,{value:``,children:`— full task schema —`}),w.map(e=>(0,l.jsx)(`option`,{value:e,children:e},e))]})]}),w.length>0&&(0,l.jsxs)(`p`,{style:y,children:[`Select a sub-type to resolve only that definition's schema, or leave empty to get the full`,` `,(0,l.jsx)(`strong`,{children:e}),` schema.`]}),(0,l.jsx)(`div`,{style:f,children:(0,l.jsx)(`button`,{style:h,onClick:D,children:`Get Schema`})}),b&&(0,l.jsxs)(`p`,{style:v,children:[`Error: `,b]}),(0,l.jsx)(`textarea`,{readOnly:!0,style:_,value:i,placeholder:`Resolved JSON schema will appear here…`,"aria-label":`Resolved JSON schema output`}),(0,l.jsx)(`div`,{style:f,children:(0,l.jsx)(`button`,{style:i?h:g,onClick:O,disabled:!i,children:S?`Copied!`:`Copy to Clipboard`})})]})}var c,l,u,d,f,p,m,h,g,_,v,y,b,x,S;function C(){return(C=e((()=>{c=t(n(),1),i(),l=r(),u=[`callTask`,`doTask`,`emitTask`,`forTask`,`forkTask`,`listenTask`,`raiseTask`,`runTask`,`setTask`,`switchTask`,`tryTask`,`waitTask`],d={fontFamily:`inherit`,fontSize:`14px`,padding:`24px`,display:`flex`,flexDirection:`column`,gap:`16px`,maxWidth:`860px`},f={display:`flex`,alignItems:`center`,gap:`12px`,flexWrap:`wrap`},p={fontWeight:600,minWidth:`80px`},m={padding:`6px 10px`,borderRadius:`6px`,border:`1px solid #d1d5db`,fontSize:`14px`,fontFamily:`inherit`,background:`#fff`,color:`#1f2328`,minWidth:`220px`,cursor:`pointer`},h={padding:`6px 16px`,height:`34px`,fontSize:`13px`,fontFamily:`inherit`,fontWeight:600,cursor:`pointer`,borderRadius:`6px`,border:`1px solid #d1d5db`,background:`linear-gradient(to bottom, #ffffff, #f3f4f6)`,color:`#374151`,transition:`opacity 60ms`},g={...h,opacity:.4,cursor:`not-allowed`},_={width:`100%`,minHeight:`420px`,padding:`12px`,fontSize:`12px`,fontFamily:`ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`,lineHeight:1.6,borderRadius:`6px`,border:`1px solid #d1d5db`,background:`#f7f8fa`,color:`#1f2328`,resize:`vertical`,boxSizing:`border-box`},v={color:`#dc2626`,fontSize:`13px`},y={fontSize:`12px`,color:`#6b7280`,marginTop:`-8px`},b={title:`Features/Schema Filter`,component:s,tags:[`autodocs`],parameters:{layout:`padded`,docs:{description:{component:`
## Schema Filter — \`getSchemaForDefinition\`

\`getSchemaForDefinition\` resolves any named definition from the bundled
\`workflow.json\` schema into a **fully formed, self-contained JSON Schema
object**. Every \`allOf\` composition is merged — including the shared
\`taskBase\` fields inherited by all tasks — and all transitive \`$ref\`
dependencies are bundled inline, so the result can be handed directly to
a validator or documentation renderer with no further processing.

---

## Usage

The function is **synchronous**. The full schema merge is computed once on the
first call and cached at module level; all subsequent calls are O(1) lookups.

\`\`\`ts
// Resolve the full schema for the "setTask" definition
const schema = getSchemaForDefinition("setTask");

// schema is a plain Record<string, unknown> — no allOf remaining.
// Every field is inlined, including the inherited taskBase properties:
// schema.properties => { if, input, output, export, timeout, then, metadata, set }
\`\`\`

---

## Resolving a sub-definition

\`getReferencedDefinitions\` returns the names of all \`$defs\` entries that a
given task directly references (excluding structural scaffolding like
\`taskBase\` and \`taskList\`). Pass any of those names back to
\`getSchemaForDefinition\` to get a fully resolved, standalone schema for that
sub-definition.

\`\`\`ts
// Which named sub-definitions does tryTask reference?
const subDefs = getReferencedDefinitions("tryTask");
// => ["errorFilter", "retryPolicy"]

// Resolve the retryPolicy schema on its own
const retryPolicySchema = getSchemaForDefinition("retryPolicy");
\`\`\`

This pattern is also useful for \`callTask\`, which references \`endpoint\`,
\`externalResource\`, \`asyncApiServer\`, and more:

\`\`\`ts
const subDefs = getReferencedDefinitions("callTask");
// => ["asyncApiServer", "asyncApiSubscription", "duration",
//     "endpoint", "externalResource", "referenceableAuthenticationPolicy",
//     "runtimeExpression"]

const endpointSchema = getSchemaForDefinition("endpoint");
\`\`\`

---

## How it works

1. **Import** — the workflow schema is imported from the \`@openworkflowspec/sdk\`
   package as a static ES module at build time — no file I/O at runtime.

2. **Merge** — on the first call, \`allof-merge\` runs a single pass over the
   full schema. This resolves every \`$ref\` inside \`allOf\` compositions and
   flattens them into the parent object — including the shared \`taskBase\` fields
   inherited by all tasks. The result is stored in a module-level cache.

3. **Extract & bundle** — the requested entry is looked up from \`$defs\` of the
   merged schema. Its transitive \`$ref\` dependencies are collected and
   deep-cloned into a \`$defs\` block on the result, so the output is fully
   self-contained without requiring access to the original full schema.

`}}}},x={},S=[`SchemaFilter`],x.parameters={...x.parameters,docs:{...x.parameters?.docs,source:{originalSource:`{}`,...x.parameters?.docs?.source}}}})))()}C();export{x as SchemaFilter,S as __namedExportsOrder,b as default};