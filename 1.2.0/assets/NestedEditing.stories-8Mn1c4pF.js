import{n as e}from"./rolldown-runtime-BCiCTKAo.js";import{n as t}from"./iframe-C4x3tgmi.js";import{n,t as r}from"./DiagramEditor-CEIMxsK6.js";var i;function a(){return(a=e((()=>{i=`#
# Copyright 2021-Present The Open Workflow Specification Authors
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
# http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.
#
document:
  dsl: "1.1.0"
  namespace: examples
  name: all-task-types
  version: "0.1.0"
use:
  errors:
    notFound:
      type: https://example.com/errors/not-found
      status: 404
      title: Resource Not Found
do:
  - callHttpTask:
      call: http
      with:
        method: get
        endpoint: https://api.example.com/users
        headers:
          Accept: application/json
          X-Api-Key: \${ .apiKey }
        query:
          page: "1"
          limit: "20"
  - setContextTask:
      set:
        userId: \${ .users[0].id }
        userName: \${ .users[0].name }
        fetchedAt: \${ now }
        meta:
          source: api.example.com
          version: v2
  - runScriptTask:
      run:
        script:
          language: javascript
          arguments:
            userId: \${ .userId }
          environment:
            NODE_ENV: production
          code: |
            console.log(JSON.stringify({ processed: userId }));
  - waitTask:
      wait:
        seconds: 5
  - forkTask:
      fork:
        compete: false
        branches:
          - notifyEmail:
              call: http
              with:
                method: post
                endpoint: https://api.example.com/notifications/email
                body:
                  userId: \${ .userId }
          - notifySlack:
              call: http
              with:
                method: post
                endpoint: https://api.example.com/notifications/slack
                body:
                  userId: \${ .userId }
  - listenTask:
      listen:
        to:
          any:
            - with:
                type: com.example.user.verified
              correlate:
                userId:
                  from: .subject
            - with:
                type: com.example.user.rejected
              correlate:
                userId:
                  from: .subject
  - emitTask:
      emit:
        event:
          with:
            source: https://api.example.com
            type: com.example.user.processed.v1
            data:
              userId: \${ .userId }
              userName: \${ .userName }
  - forTask:
      for:
        each: role
        in: \${ .roles }
        at: index
      do:
        - assignRole:
            call: http
            with:
              method: post
              endpoint: \${ "https://api.example.com/users/\\(.userId)/roles" }
              body:
                role: \${ .role }
  - tryTask:
      try:
        - fetchPreferences:
            call: http
            with:
              method: get
              endpoint: \${ "https://api.example.com/users/\\(.userId)/preferences" }
      catch:
        errors:
          with:
            type: https://open-workflow-specification.org/spec/1.0.0/errors/communication
            status: 404
        as: error
        do:
          - setDefaultPreferences:
              set:
                preferences:
                  theme: default
                  language: en
  - switchTask:
      switch:
        - verified:
            when: \${ .eventType == "com.example.user.verified" }
            then: doNestedTask
        - rejected:
            when: \${ .eventType == "com.example.user.rejected" }
            then: raiseErrorTask
        - default:
            then: raiseErrorTask
  - doNestedTask:
      do:
        - enrichProfile:
            call: http
            with:
              method: get
              endpoint: \${ "https://api.example.com/profile/\\(.userId)" }
        - storeProfile:
            set:
              profile: \${ .body }
              enrichedAt: \${ now }
      then: exit
  - raiseErrorTask:
      raise:
        error: notFound
`})))()}var o;function s(){return(s=e((()=>{o=`#
# Copyright 2021-Present The Open Workflow Specification Authors
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
# http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.
#
# Nested editing focus: endpoint union — the endpoint field can be a plain string URI
# or a structured object with uri + authentication. Both forms appear here so the
# editor can be tested switching between union variants inside nested do containers.
document:
  dsl: "1.0.3"
  namespace: examples
  name: call-endpoint-union
  version: "0.1.0"
do:
  - prepareRequest:
      set:
        serviceToken: \${ .auth.token }
        inputData: \${ .payload }
  - callServices:
      do:
        - callPublicApi:
            call: http
            with:
              method: get
              endpoint: https://public.api.example.com/catalogue
              query:
                category: \${ .category }
        - callSecureApi:
            call: http
            with:
              method: post
              endpoint:
                uri: https://secure.api.example.com/process
                authentication:
                  bearer:
                    token: \${ .serviceToken }
              body:
                payload: \${ .inputData }
        - callOAuthApi:
            call: http
            with:
              method: get
              endpoint:
                uri: https://oauth.api.example.com/data
                authentication:
                  oauth2:
                    authority: https://auth.example.com
                    grant: client_credentials
                    client:
                      id: \${ .clientId }
                      secret: \${ .clientSecret }
  - mergeResults:
      set:
        catalogue: \${ .catalogue }
        processed: \${ .processed }
        data: \${ .data }
`})))()}var c;function l(){return(l=e((()=>{c=`#
# Copyright 2021-Present The Open Workflow Specification Authors
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
# http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.
#
# Nested editing focus: fixed-key headers map on a call task inside a do container.
# The editor must handle drilling into the do block, then into the call task,
# then into the nested headers map — three levels of nesting.
document:
  dsl: "1.0.3"
  namespace: examples
  name: call-headers-map
  version: "0.1.0"
do:
  - authenticate:
      call: http
      with:
        method: post
        endpoint: https://auth.example.com/token
        headers:
          Content-Type: application/x-www-form-urlencoded
          Accept: application/json
        body:
          grant_type: client_credentials
          client_id: \${ .clientId }
          client_secret: \${ .clientSecret }
  - fetchUserData:
      do:
        - getProfile:
            call: http
            with:
              method: get
              endpoint: \${ "https://api.example.com/users/\\(.userId)" }
              headers:
                Accept: application/json
                Authorization: Bearer \${ .accessToken }
                X-Correlation-Id: \${ .correlationId }
                X-Request-Source: workflow-engine
        - getPermissions:
            call: http
            with:
              method: get
              endpoint: \${ "https://api.example.com/users/\\(.userId)/permissions" }
              headers:
                Accept: application/json
                Authorization: Bearer \${ .accessToken }
  - storeResult:
      set:
        profile: \${ .profile }
        permissions: \${ .permissions }
        fetchedAt: \${ now }
`})))()}var u;function d(){return(d=e((()=>{u=`#
# Copyright 2021-Present The Open Workflow Specification Authors
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
# http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.
#
# Nested editing focus: listen task with deeply nested correlate maps inside
# a to.any array, followed by a foreach block containing its own nested do tasks.
# Tests drill-in navigation: top level -> listen config -> event filter array ->
# correlate map, and separately: foreach -> do -> nested call task.
document:
  dsl: "1.0.3"
  namespace: examples
  name: listen-deep-nesting
  version: "0.1.0"
do:
  - awaitReadings:
      listen:
        to:
          any:
            - with:
                source: https://sensors.example.com
                type: com.example.sensors.temperature
                data: \${ .value > 37.5 }
              correlate:
                deviceId:
                  from: .device.id
                roomId:
                  from: .location.room
            - with:
                source: https://sensors.example.com
                type: com.example.sensors.humidity
                data: \${ .percent > 80 }
              correlate:
                deviceId:
                  from: .device.id
                roomId:
                  from: .location.room
            - with:
                source: https://sensors.example.com
                type: com.example.sensors.pressure
                data: \${ .hpa < 980 }
              correlate:
                deviceId:
                  from: .device.id
                roomId:
                  from: .location.room
          until: \${ .readingCount >= 10 }
      foreach:
        item: reading
        at: i
        do:
          - logReading:
              call: http
              with:
                method: post
                endpoint: https://ingest.example.com/readings
                headers:
                  Content-Type: application/json
                  X-Device-Id: \${ .reading.deviceId }
                body:
                  reading: \${ .reading }
                  index: \${ .i }
          - updateState:
              set:
                lastReading: \${ .reading }
                readingCount: \${ .i + 1 }
      output:
        as: .latestReadings
  - processReadings:
      do:
        - summarise:
            set:
              total: \${ .latestReadings | length }
              avgTemp: \${ [ .latestReadings[] | select(.type == "temperature") | .value ] | add / length }
        - notifyAlert:
            call: http
            with:
              method: post
              endpoint: https://alerts.example.com/notify
              headers:
                Content-Type: application/json
              body:
                summary: \${ .summary }
                avgTemp: \${ .avgTemp }
`})))()}var f;function p(){return(p=e((()=>{f=`#
# Copyright 2021-Present The Open Workflow Specification Authors
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
# http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.
#
document:
  dsl: "1.0.3"
  namespace: examples
  name: nested-validation
  version: "0.1.0"
do:
  - validStep:
      set:
        status: starting
  - httpCall:
      call: http
      with:
        method: post
        endpoint: https://api.example.com/process
  - processItems:
      for:
        each: item
        in: \${ .items }
      do:
        - nestedCall:
            call: http
            with:
              method: get
              endpoint: \${ "https://api.example.com/items/\\(.item.id)" }
`})))()}var m;function h(){return(h=e((()=>{m=`#
# Copyright 2021-Present The Open Workflow Specification Authors
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
# http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.
#
# Nested editing focus: run task with an arguments map and environment map,
# inside a do container alongside a for loop that also contains a run task.
# Tests editing the arguments and environment maps
# at multiple nesting levels.
document:
  dsl: "1.1.0"
  namespace: examples
  name: run-task-array
  version: "0.1.0"
do:
  - prepare:
      set:
        fileContents: \${ .input.files }
        outputDir: \${ .input.outputDir }
  - processFiles:
      do:
        - validateInput:
            run:
              script:
                language: python
                arguments:
                  mode: validate
                  strict: true
                environment:
                  LOG_LEVEL: info
                  TIMEOUT: "30"
                code: |
                  import sys, json
                  data = json.loads(sys.stdin.read())
                  assert data, "empty input"
                  print(json.dumps({"valid": True}))
        - transformFiles:
            run:
              script:
                language: python
                stdin: \${ .fileContents }
                arguments:
                  output_format: json
                  verbose: true
                  max_retries: 3
                environment:
                  LOG_LEVEL: info
                  TIMEOUT: "60"
                  OUTPUT_DIR: \${ .outputDir }
                code: |
                  import sys, json
                  data = json.loads(sys.stdin.read())
                  print(json.dumps({"processed": data, "format": output_format}))
  - reportResults:
      run:
        script:
          language: javascript
          arguments:
            summary: true
            output: \${ .outputDir }
          environment:
            NODE_ENV: production
          code: |
            console.log(JSON.stringify({ summary, dir: output }));
`})))()}var g;function _(){return(_=e((()=>{g=`#
# Copyright 2021-Present The Open Workflow Specification Authors
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
# http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.
#
# Nested editing focus: open map (set task) inside a for loop container.
# The editor must handle adding/removing arbitrary keys in the set map
# while navigating into the for loop's nested do block — two nesting levels.
document:
  dsl: "1.0.3"
  namespace: examples
  name: set-open-map
  version: "0.1.0"
do:
  - initContext:
      set:
        requestedAt: \${ now }
        environment: production
        featureFlags:
          betaEditor: true
          darkMode: false
  - processItems:
      for:
        each: item
        in: \${ .items }
        at: index
      do:
        - enrichItem:
            set:
              id: \${ .item.id }
              label: \${ .item.name }
              index: \${ .index }
              processedAt: \${ now }
              meta:
                source: workflow
                version: v2
        - tagItem:
            set:
              tagged: true
              taggedBy: \${ $workflow.definition.document.name }
              taggedAt: \${ now }
  - finalise:
      set:
        completedAt: \${ now }
        status: done
`})))()}var v;function y(){return(y=e((()=>{v=`#
# Copyright 2021-Present The Open Workflow Specification Authors
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
# http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.
#
document:
  dsl: "1.0.3"
  namespace: examples
  name: switch-locked-cases
  version: "0.1.0"
do:
  - routeOrder:
      switch:
        - electronicOrder:
            when: \${ .orderType == "electronic" }
            then: fulfillElectronic
        - physicalOrder:
            when: \${ .orderType == "physical" }
            then: fulfillPhysical
        - subscriptionOrder:
            when: \${ .orderType == "subscription" }
            then: fulfillSubscription
        - anythingElse:
            then: rejectUnknownOrder
  - fulfillElectronic:
      set:
        deliveryMethod: email
        status: queued
      then: exit
  - fulfillPhysical:
      set:
        deliveryMethod: courier
        status: queued
      then: exit
  - fulfillSubscription:
      set:
        deliveryMethod: recurring
        status: active
      then: exit
  - rejectUnknownOrder:
      raise:
        error:
          type: https://example.com/errors/unknown-order-type
          status: 400
          title: Unknown Order Type
`})))()}var b,x,S,C,w,T,E,D,O,k,A,j,M;function N(){return(N=e((()=>{n(),a(),s(),l(),d(),p(),h(),_(),y(),b=t(),x={title:`Nested Editing/Workflows`,component:r,parameters:{layout:`fullscreen`},render:(e,{globals:t})=>(0,b.jsx)(r,{...e,colorMode:e.colorMode??t.colorMode??`system`})},S={isReadOnly:!1,locale:`en`},C=e=>({args:{...S,content:e}}),w=C(i),T=C(o),E=C(c),D=C(u),O=C(f),k=C(m),A=C(g),j={args:{...S,isReadOnly:!0,content:v}},M=[`AllTaskTypes`,`CallEndpointUnion`,`CallHeadersMap`,`ListenDeepNesting`,`NestedValidation`,`RunTaskArray`,`SetOpenMap`,`SwitchLockedCases`],w.parameters={...w.parameters,docs:{...w.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.allTaskTypes)`,...w.parameters?.docs?.source}}},T.parameters={...T.parameters,docs:{...T.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.callEndpointUnion)`,...T.parameters?.docs?.source}}},E.parameters={...E.parameters,docs:{...E.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.callHeadersMap)`,...E.parameters?.docs?.source}}},D.parameters={...D.parameters,docs:{...D.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.listenDeepNesting)`,...D.parameters?.docs?.source}}},O.parameters={...O.parameters,docs:{...O.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.nestedValidation)`,...O.parameters?.docs?.source}}},k.parameters={...k.parameters,docs:{...k.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.runTaskArray)`,...k.parameters?.docs?.source}}},A.parameters={...A.parameters,docs:{...A.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.setOpenMap)`,...A.parameters?.docs?.source}}},j.parameters={...j.parameters,docs:{...j.parameters?.docs,source:{originalSource:`{
  args: {
    ...DEFAULT_STORY_ARGS,
    isReadOnly: true,
    content: workflows.switchLockedCases
  }
}`,...j.parameters?.docs?.source}}}})))()}N();export{w as AllTaskTypes,T as CallEndpointUnion,E as CallHeadersMap,D as ListenDeepNesting,O as NestedValidation,k as RunTaskArray,A as SetOpenMap,j as SwitchLockedCases,M as __namedExportsOrder,x as default};