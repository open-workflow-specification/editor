import{n as e}from"./rolldown-runtime-BCiCTKAo.js";import{n as t}from"./iframe-C4x3tgmi.js";import{n,t as r}from"./DiagramEditor-CEIMxsK6.js";import{n as i,t as a}from"./helpers-CtZ9NPdR.js";var o,s,c,l,u;function d(){return(d=e((()=>{i(),n(),o=t(),s=`document:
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
    hours: 1`,c={id:`diagram-editor`,title:`Features/Diagram-Editor`,component:r,tags:[`autodocs`],parameters:{layout:`fullscreen`},render:(e,{globals:t})=>(0,o.jsx)(r,{...e,colorMode:e.colorMode??t.colorMode??`system`})},l=a(s),u=[`Component`],l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`createWorkflowStory(workflowExample)`,...l.parameters?.docs?.source}}}})))()}d();export{l as Component,u as __namedExportsOrder,c as default};