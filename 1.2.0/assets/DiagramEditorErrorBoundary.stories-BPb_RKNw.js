import{n as e}from"./rolldown-runtime-BCiCTKAo.js";import{n as t}from"./iframe-C4x3tgmi.js";import{n,t as r}from"./dist-BujvjakY.js";import{n as i,t as a}from"./DiagramEditorErrorBoundary-COFFTHaV.js";var o,s,c,l,u,d,f,p,m;function h(){return(h=e((()=>{i(),n(),o=t(),{spyOn:s}=__STORYBOOK_MODULE_TEST__,c=`Test error message`,l=`Custom error details in snippet`,u=({message:e=c})=>{throw Error(e)},d={beforeEach:()=>{let e=console.error,t=s(console,`error`).mockImplementation((...t)=>{let n=t[1];n instanceof Error&&(n.message===c||n.message===l)||e(...t)});return()=>t.mockRestore()},title:`Features/DiagramEditorErrorBoundary`,component:a,tags:[`autodocs`],parameters:{layout:`fullscreen`},render:(e,{globals:t})=>{let n=e.colorMode??t.colorMode??`system`,i=r(n);return(0,o.jsx)(`div`,{className:`dec-root${i===`dark`?` dark`:``}`,style:{backgroundColor:i===`dark`?`#1a1a1a`:`#fff`,minHeight:`100vh`},children:(0,o.jsx)(a,{title:e.title,message:e.message,resetKey:e.resetKey,children:e.children})})},args:{}},f={args:{children:(0,o.jsx)(u,{})}},p={args:{title:`Custom Error Title`,message:`This is a custom error message`,children:(0,o.jsx)(u,{message:l})}},m=[`WithDefaults`,`WithErrorCustomMessage`],f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
  args: {
    children: <ThrowError />
  }
}`,...f.parameters?.docs?.source}}},p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{
  args: {
    title: "Custom Error Title",
    message: "This is a custom error message",
    children: <ThrowError message={CUSTOM_ERROR_MESSAGE} />
  }
}`,...p.parameters?.docs?.source}}}})))()}h();export{f as WithDefaults,p as WithErrorCustomMessage,m as __namedExportsOrder,d as default};