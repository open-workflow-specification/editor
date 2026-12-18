import{n as e}from"./rolldown-runtime-DUjHZjTj.js";import{n as t}from"./iframe-CwHQW8Kz.js";import{i as n,n as r,r as i,t as a}from"./helpers-CEL9hcBf.js";var o,s,c,l,u,d,f;function p(){return(p=e((()=>{r(),n(),o=t(),s=`document:
  dsl: '1.0.3'
  namespace: examples
  name: accumulate-room-readings
  version: '0.1.0'
  title: "Test Workflow Title"
  summary: "A test workflow with metadata"
  tags:
    iot: Internet of Things
    sensors: Sensor data
    readings: Room readings
do:
  - consumeReading:
      listen:
        to:
          all:
            - with:
                source: https://my.home.com/sensor
                type: my.home.sensors.temperature
              correlate:
                roomId:
                  from: .roomid
            - with:
                source: https://my.home.com/sensor
                type: my.home.sensors.humidity
              correlate:
                roomId:
                  from: .roomid
      output:
        as: .data.reading
  - logReading:
      for:
        each: reading
        in: .readings
      do:
        - callOrderService:
            call: openapi
            with:
              document:
                endpoint: http://myorg.io/ordersservices.json
              operationId: logreading
  - generateReport:
      call: openapi
      with:
        document:
          endpoint: openapi/ordersservices.json
        operationId: produceReport
  - emitEvent:
      emit:
        event:
          with:
            source: https://petstore.com
            type: com.petstore.order.placed.v1
            data:
              client:
                firstName: Cruella
                lastName: de Vil
              items:
                - breed: dalmatian
                  quantity: 101
  - emitCompletion:
      emit:
        event:
          with:
            type: com.petstore.readings.completed.v1
            data:
              roomId: \${ .roomid }
timeout:
  after:
    hours: 1`,c={id:`diagram-editor`,title:`Features/Diagram-Editor`,component:i,tags:[`autodocs`],parameters:{layout:`fullscreen`},render:(e,{globals:t})=>(0,o.jsx)(i,{...e,colorMode:e.colorMode??t.colorMode??`system`})},l=a(s),u=a(s),d={...u,args:{...u.args,isReadOnly:!0}},f=[`Component`,`ReadOnly`],l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`createWorkflowStory(workflowExample)`,...l.parameters?.docs?.source}}},d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  ...readOnlyStory,
  args: { ...readOnlyStory.args, isReadOnly: true },
}`,...d.parameters?.docs?.source}}}})))()}p();export{l as Component,d as ReadOnly,f as __namedExportsOrder,c as default};