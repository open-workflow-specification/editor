import{n as e}from"./rolldown-runtime-DUjHZjTj.js";import{F as t,P as n,n as r}from"./iframe-CwHQW8Kz.js";import{n as i,t as a}from"./dist-BYwpBn2U.js";import{n as o,t as s}from"./DiagramEditorErrorBoundary-Dnkgv3Iu.js";var c,l,u,d,f,p,m,h,g;function _(){return(_=e((()=>{n(),o(),i(),c=r(),t(),{spyOn:l}=__STORYBOOK_MODULE_TEST__,u=`Test error message`,d=`Custom error details in snippet`,f=({message:e=u})=>{throw Error(e)},p={beforeEach:()=>{let e=console.error,t=l(console,`error`).mockImplementation((...t)=>{let n=t[1];n instanceof Error&&(n.message===u||n.message===d)||e(...t)});return()=>t.mockRestore()},title:`Features/DiagramEditorErrorBoundary`,component:s,tags:[`autodocs`],parameters:{layout:`fullscreen`},render:(e,{globals:t})=>{let n=e.colorMode??t.colorMode??`system`,r=a(n);return(0,c.jsx)(`div`,{className:`dec-root${r===`dark`?` dark`:``}`,style:{backgroundColor:r===`dark`?`#1a1a1a`:`#fff`,minHeight:`100vh`},children:(0,c.jsx)(s,{title:e.title,message:e.message,resetKey:e.resetKey,children:e.children})})},args:{}},m={args:{children:(0,c.jsx)(f,{})}},h={args:{title:`Custom Error Title`,message:`This is a custom error message`,children:(0,c.jsx)(f,{message:d})}},g=[`WithDefaults`,`WithErrorCustomMessage`],m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{
  args: {
    children: <ThrowError />,
  },
}`,...m.parameters?.docs?.source}}},h.parameters={...h.parameters,docs:{...h.parameters?.docs,source:{originalSource:`{
  args: {
    title: "Custom Error Title",
    message: "This is a custom error message",
    children: <ThrowError message={CUSTOM_ERROR_MESSAGE} />,
  },
}`,...h.parameters?.docs?.source}}}})))()}_();export{m as WithDefaults,h as WithErrorCustomMessage,g as __namedExportsOrder,p as default};