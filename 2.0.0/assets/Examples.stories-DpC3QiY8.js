import{n as e}from"./rolldown-runtime-DUjHZjTj.js";import{n as ee}from"./iframe-CwHQW8Kz.js";import{i as te,n as ne,r as re,t}from"./helpers-CEL9hcBf.js";import{n as ie,t as ae}from"./authentication-reusable-Cj4gxZLW.js";var oe;function se(){return(se=e((()=>{oe=`#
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
  name: accumulate-room-readings
  version: "0.1.0"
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
          endpoint: http://myorg.io/ordersservices.json
        operationId: produceReport
timeout:
  after:
    hours: 1
`})))()}var ce;function le(){return(le=e((()=>{ce=`#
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
      if: \${ .apiKey != null }
      input:
        from: \${ .request }
      timeout:
        after: PT30S
  - setContextTask:
      set:
        userId: \${ .users[0].id }
        userName: \${ .users[0].name }
        fetchedAt: \${ now }
        meta:
          source: api.example.com
          version: v2
      output:
        as: \${ .userId }
      export:
        as: "\${ $context + { userId: .userId } }"
      metadata:
        owner: identity-team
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
            # CloudEvents extension attributes: the form shows them under "Custom fields".
            tenantid: acme-eu
            traceparent: \${ $context.trace }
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
`})))()}var ue;function de(){return(de=e((()=>{ue=`#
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
  name: oauth2-authentication
  version: "0.1.0"
do:
  - getPet:
      call: http
      with:
        method: get
        endpoint:
          uri: https://petstore.swagger.io/v2/pet/{petId}
          authentication:
            oauth2:
              authority: http://keycloak/realms/fake-authority
              endpoints: #optional
                token: /auth/token #defaults to /oauth2/token
                introspection: /auth/introspect #defaults to /oauth2/introspect
              grant: client_credentials
              client:
                id: workflow-runtime-id
                secret: workflow-runtime-secret
`})))()}var fe;function pe(){return(pe=e((()=>{fe=`#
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
  name: bearer-auth
  version: "0.1.0"
do:
  - findPet:
      call: asyncapi
      with:
        document:
          endpoint: https://fake.com/docs/asyncapi.json
        operation: findPetsByStatus
        server:
          name: staging
        message:
          payload:
            petId: \${ .pet.id }
        authentication:
          bearer:
            token: \${ .token }
`})))()}var me;function he(){return(he=e((()=>{me=`#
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
  name: bearer-auth
  version: "0.1.0"
do:
  - getNotifications:
      call: asyncapi
      with:
        document:
          endpoint: https://fake.com/docs/asyncapi.json
        operation: getNotifications
        subscription:
          filter: "\${ .correlationId == $context.userId and .payload.from.firstName == $context.contact.firstName and .payload.from.lastName == $context.contact.lastName }"
          consume:
            while: "\${ true }"
          foreach:
            item: message
            do:
              - publishCloudEvent:
                  emit:
                    event:
                      with:
                        source: https://open-workflow-specification.org/samples
                        type: io.serverlessworkflow.samples.asyncapi.message.consumed.v1
                        data:
                          message: "\${ $message }"
`})))()}var ge;function _e(){return(_e=e((()=>{ge=`#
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
  namespace: samples
  name: call-custom-function-cataloged
  version: "0.1.0"
do:
  - log:
      call: https://raw.githubusercontent.com/open-workflow-specification/catalog/main/functions/log/1.0.0/function.yaml
      with:
        message: Hello, world!
        level: information
        timestamp: true
        format: "{TIMESTAMP} [{LEVEL}] ({CONTEXT}): {MESSAGE}"
`})))()}var ve;function ye(){return(ye=e((()=>{ve=`#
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
  namespace: samples
  name: call-custom-function-inline
  version: "0.1.0"
use:
  functions:
    getPetById:
      input:
        schema:
          document:
            type: object
            properties:
              petId:
                type: integer
            required: [petId]
      call: http
      with:
        method: get
        endpoint: https://petstore.swagger.io/v2/pet/{petId}
do:
  - getPet:
      call: getPetById
      with:
        petId: 69
`})))()}var be;function xe(){return(xe=e((()=>{be=`#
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
  namespace: test
  name: grpc-example
  version: "0.1.0"
do:
  - greet:
      call: grpc
      with:
        proto:
          endpoint: file://app/greet.proto
        service:
          name: GreeterApi.Greeter
          host: localhost
          port: 5011
        method: SayHello
        arguments:
          name: \${ .user.preferredDisplayName }
`})))()}var Se;function Ce(){return(Ce=e((()=>{Se=`#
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
# yaml-language-server: $schema=../schema/workflow.yaml
document:
  dsl: "1.0.3"
  namespace: examples
  name: http-query-headers-expressions
  version: "1.0.0"
input:
  schema:
    format: json
    document:
      type: object
      required:
        - searchQuery
      properties:
        searchQuery:
          type: string
do:
  - setQueryAndHeaders:
      set:
        query:
          search: \${.searchQuery}
        headers:
          Accept: application/json
  - searchStarWarsCharacters:
      call: http
      with:
        method: get
        endpoint: https://swapi.dev/api/people/
        headers: \${.headers}
        query: \${.query}
`})))()}var we;function Te(){return(Te=e((()=>{we=`#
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
  namespace: test
  name: mcp-example
  version: "0.1.0"
do:
  - publishMessageToSlack:
      call: mcp
      with:
        method: tools/call
        parameters:
          name: conversations_add_message
          arguments:
            channel_id: "C1234567890"
            thread_ts: "1623456789.123456"
            payload: "Hello, world! :wave:"
            content_type: text/markdown
        transport:
          stdio:
            command: npx
            arguments: [slack-mcp-serverr@latest, --transport, stdio]
            environment:
              SLACK_MCP_XOXP_TOKEN: xoxp-xv6Cv3jKqNW8esm5YnsftKwIzoQHUzAP
`})))()}var Ee;function De(){return(De=e((()=>{Ee=`#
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
  namespace: test
  name: openapi-example
  version: "0.1.0"
do:
  - findPet:
      call: openapi
      with:
        document:
          endpoint: https://petstore.swagger.io/v2/swagger.json
        operationId: findPetsByStatus
        parameters:
          status: available
`})))()}var Oe;function ke(){return(ke=e((()=>{Oe=`#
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
  namespace: default
  name: conditional-task
  version: "0.1.0"
do:
  - raiseErrorIfUnderage:
      if: .customer.age < 18
      raise:
        error:
          type: https://superbet-casinos.com/customer/access-forbidden
          status: 400
          title: Access Forbidden
      then: end
  - placeBet:
      call: http
      with:
        method: post
        endpoint: https://superbet-casinos.com/api/bet/on/football
        body:
          customer: .customer
          bet: .bet
`})))()}var Ae;function je(){return(je=e((()=>{Ae=`#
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
  name: call-http-shorthand-endpoint
  version: "0.1.0"
do:
  - getPet:
      call: http
      with:
        method: get
        endpoint: https://petstore.swagger.io/v2/pet/{petId}
  - buyPet:
      call: http
      with:
        method: put
        endpoint: https://petstore.swagger.io/v2/pet/{petId}
        body: '\${ . + { status: "sold" } }'
`})))()}var Me;function Ne(){return(Ne=e((()=>{Me=`#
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
  name: call-http-shorthand-endpoint
  version: "0.1.0"
do:
  - getPet:
      call: http
      with:
        method: get
        endpoint: https://petstore.swagger.io/v2/pet/{petId}
`})))()}var Pe;function Fe(){return(Fe=e((()=>{Pe=`#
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
  namespace: test
  name: emit
  version: "0.1.0"
do:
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
`})))()}var Ie;function Le(){return(Le=e((()=>{Ie=`#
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
  namespace: test
  name: for-example
  version: "0.1.0"
do:
  - checkup:
      for:
        each: pet
        in: .pets
        at: index
      while: .vet != null
      do:
        - waitForCheckup:
            listen:
              to:
                one:
                  with:
                    type: com.fake.petclinic.pets.checkup.completed.v2
            output:
              as: '.pets + [{ "id": $pet.id }]'
`})))()}var Re;function n(){return(n=e((()=>{Re=`#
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
  namespace: test
  name: fork-example
  version: "0.1.0"
do:
  - raiseAlarm:
      fork:
        compete: true
        branches:
          - callNurse:
              call: http
              with:
                method: put
                endpoint: https://fake-hospital.com/api/v3/alert/nurses
                body:
                  patientId: \${ .patient.fullName }
                  room: \${ .room.number }
          - callDoctor:
              call: http
              with:
                method: put
                endpoint: https://fake-hospital.com/api/v3/alert/doctor
                body:
                  patientId: \${ .patient.fullName }
                  room: \${ .room.number }
`})))()}var r;function i(){return(i=e((()=>{r=`#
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
  namespace: test
  name: listen-to-all
  version: "0.1.0"
do:
  - callDoctor:
      listen:
        to:
          all:
            - with:
                type: com.fake-hospital.vitals.measurements.temperature
                data: \${ .temperature > 38 }
            - with:
                type: com.fake-hospital.vitals.measurements.bpm
                data: \${ .bpm < 60 or .bpm > 100 }
`})))()}var a;function o(){return(o=e((()=>{a=`#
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
  namespace: test
  name: listen-to-one
  version: "0.1.0"
do:
  - waitForStartup:
      listen:
        to:
          one:
            with:
              type: com.virtual-wf-powered-race.events.race.started.v1
  - startup:
      call: http
      with:
        method: post
        endpoint:
          uri: https://virtual-wf-powered-race.com/api/v4/cars/{carId}/start
`})))()}var s;function c(){return(c=e((()=>{s=`#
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
  namespace: test
  name: listen-to-any-while-foreach
  version: "0.1.0"
do:
  - listenToGossips:
      listen:
        to:
          any:
            - with:
                type: com.fake-gossip-api.events.gossip.v1
          until: "\${ false }"
      foreach:
        item: event
        at: i
        do:
          - postToChatApi:
              call: http
              with:
                method: post
                endpoint: https://fake-chat-api.com/room/{roomId}
                body:
                  event: \${ $event }
`})))()}var l;function u(){return(u=e((()=>{l=`#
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
  namespace: test
  name: sample-workflow
  version: 0.1.0
use:
  extensions:
    - mockService:
        extend: call
        when: ($task.with.endpoint != null and ($task.with.endpoint | startswith("https://mocked.service.com"))) or ($task.with.endpoint.uri != null and ($task.with.endpoint.uri | startswith("https://mocked.service.com")))
        before:
          - mockResponse:
              set:
                statusCode: 200
                headers:
                  Content-Type: application/json
                content:
                  foo:
                    bar: baz
              then: exit #using this, we indicate to the workflow we want to exit the extended task, thus just returning what we injected
do:
  - callHttp:
      call: http
      with:
        method: get
        endpoint:
          uri: https://fake.com/sample
`})))()}var d;function f(){return(f=e((()=>{d=`#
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
  namespace: test
  name: raise-not-implemented
  version: "0.1.0"
use:
  errors:
    notImplemented:
      type: https://open-workflow-specification.org/errors/not-implemented
      status: 500
      title: Not Implemented
      detail: \${ "The workflow '\\( $workflow.definition.document.name ):\\( $workflow.definition.document.version )' is a work in progress and cannot be run yet" }
do:
  - notImplemented:
      raise:
        error: notImplemented
`})))()}var p;function m(){return(m=e((()=>{p=`#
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
  namespace: test
  name: run-container-stdin-and-arguments
  version: "0.1.0"
do:
  - setInput:
      set:
        message: Hello World
  - runContainer:
      input:
        from: \${ .message }
      run:
        container:
          image: alpine
          command: |
            input=$(cat)
            echo "STDIN was: $input"
            echo "ARGS are $1 $2"
          stdin: \${ . }
          arguments:
            - Foo
            - Bar
`})))()}var h;function ze(){return(ze=e((()=>{h=`#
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
  namespace: test
  name: run-container
  version: "0.1.0"
do:
  - runContainer:
      run:
        container:
          image: hello-world
        return: all
`})))()}var Be;function Ve(){return(Ve=e((()=>{Be=`#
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
  name: run-script-with-stdin-and-arguments
  version: 1.0.0
do:
  - runScript:
      run:
        script:
          language: javascript
          stdin: "Hello Workflow"
          environment:
            foo: bar
          arguments:
            arg: hello
          code: |
            console.log('stdin > ', readLine()) // Output: stdin > Hello Workflow
            console.log('arg > ', arg) // Output: arg > hello
            const foo = process.env.foo;
            console.log('env > ', foo) // Output: env > bar
`})))()}var He;function Ue(){return(Ue=e((()=>{He=`#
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
  dsl: 1.0.3
  namespace: examples
  name: run-shell-with-stdin-and-arguments
  version: 1.0.0
do:
  - setInput:
      set:
        message: Hello World
  - runShell:
      input:
        from: \${ .message }
      run:
        shell:
          stdin: \${ . }
          command: |
            input=$(cat)
            echo "STDIN was: $input"
            echo "ARGS are $1 $2"
          arguments:
            - Foo
            - Bar
`})))()}var We;function Ge(){return(Ge=e((()=>{We=`#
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
  namespace: test
  name: run-subflow
  version: "0.1.0"
do:
  - registerCustomer:
      run:
        workflow:
          namespace: test
          name: register-customer
          version: "0.1.0"
          input:
            customer: .user
`})))()}var Ke;function qe(){return(qe=e((()=>{Ke=`#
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
  name: cron-schedule
  version: "0.1.0"
schedule:
  cron: 0 0 * * *
do:
  - backup:
      call: http
      with:
        method: post
        endpoint: https://example.com/api/v1/backup/start
`})))()}var g;function Je(){return(Je=e((()=>{g=`#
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
  name: event-driven-schedule
  version: "0.1.0"
schedule:
  on:
    one:
      with:
        type: com.example.hospital.events.patients.heartbeat.low
do:
  - callNurse:
      call: http
      with:
        method: post
        endpoint: https://hospital.example.com/api/v1/notify
        body:
          patientId: \${ $workflow.input[0].data.patient.id }
          patientName: \${ $workflow.input[0].data.patient.name }
          roomNumber: \${ $workflow.input[0].data.patient.room.number }
          vitals:
            heartRate: \${ $workflow.input[0].data.patient.vitals.bpm }
            timestamp: \${ $workflow.input[0].data.timestamp }
          message: "Alert: Patient's heartbeat is critically low. Immediate attention required."
`})))()}var Ye;function Xe(){return(Xe=e((()=>{Ye=`#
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
  namespace: test
  name: set
  version: "0.1.0"
schedule:
  on:
    one:
      with:
        type: io.serverlessworkflow.samples.events.trigger.v1
do:
  - initialize:
      set:
        startEvent: \${ $workflow.input[0] }
`})))()}var Ze;function Qe(){return(Qe=e((()=>{Ze=`#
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
# yaml-language-server: $schema=../schema/workflow.yaml
document:
  dsl: "1.0.3"
  namespace: examples
  name: star-wars-homeplanet
  version: "1.0.0"
input:
  schema:
    format: json
    document:
      type: object
      required:
        - id
      properties:
        id:
          type: integer
          description: The id of the star wars character to get
          minimum: 1
do:
  - getStarWarsCharacter:
      call: http
      with:
        method: get
        endpoint: https://swapi.dev/api/people/{id}
        output: response
      export:
        as:
          homeworld: \${ .content.homeworld }
  - getStarWarsHomeworld:
      call: http
      with:
        method: get
        endpoint: \${ $context.homeworld }
`})))()}var $e;function et(){return(et=e((()=>{$e=`#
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
  namespace: test
  name: sample-workflow
  version: 0.1.0
do:
  - processOrder:
      switch:
        - case1:
            when: .orderType == "electronic"
            then: processElectronicOrder
        - case2:
            when: .orderType == "physical"
            then: processPhysicalOrder
        - default:
            then: handleUnknownOrderType
  - processElectronicOrder:
      set:
        validate: true
        status: fulfilled
      then: exit
  - processPhysicalOrder:
      set:
        inventory: clear
        items: 1
        address: Elmer St
      then: exit
  - handleUnknownOrderType:
      set:
        log: warn
        message: something's wrong
`})))()}var tt;function nt(){return(nt=e((()=>{tt=`#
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
# Exercises the full inline retryPolicy shape inside catch.retry so that:
#  - catch.retry is an inline object (not a named reference)
#  - catch.retry.backoff is present with a concrete variant (exponential)
#  - catch.retry.delay, limit, and jitter are all populated
#  - catch.retry.when and catch.retry.exceptWhen are present
document:
  dsl: "1.0.3"
  namespace: examples
  name: try-catch-retry-inline
  version: "0.1.0"
do:
  - tryGetPet:
      try:
        - getPet:
            call: http
            with:
              method: get
              endpoint: https://petstore.swagger.io/v2/pet/{petId}
      catch:
        errors:
          with:
            type: https://open-workflow-specification.org/spec/1.0.0/errors/communication
            status: 503
        as: error
        when: \${ $error.status == 503 }
        exceptWhen: \${ $error.status == 404 }
        retry:
          when: \${ $attempt.count < 5 }
          exceptWhen: \${ $error.status == 401 }
          delay:
            seconds: 2
          backoff:
            exponential:
              rate: 2.0
              max:
                seconds: 30
          limit:
            attempt:
              count: 5
              duration:
                seconds: 30
            duration:
              minutes: 5
          jitter:
            from:
              milliseconds: 100
            to:
              milliseconds: 500
        do:
          - logError:
              set:
                lastError: \${ $error }
`})))()}var rt;function it(){return(it=e((()=>{rt=`#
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
  namespace: default
  name: try-catch-retry
  version: "0.1.0"
use:
  retries:
    default:
      delay:
        seconds: 3
      backoff:
        exponential: {}
      limit:
        attempt:
          count: 5
do:
  - tryGetPet:
      try:
        - getPet:
            call: http
            with:
              method: get
              endpoint: https://petstore.swagger.io/v2/pet/{petId}
      catch:
        errors:
          with:
            type: https://open-workflow-specification.org/spec/1.0.0/errors/communication
            status: 503
        retry: default
`})))()}var at;function ot(){return(ot=e((()=>{at=`#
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
  namespace: default
  name: try-catch
  version: "0.1.0"
do:
  - tryGetPet:
      try:
        - getPet:
            call: http
            with:
              method: get
              endpoint: https://petstore.swagger.io/v2/pet/{petId}
      catch:
        errors:
          with:
            type: https://open-workflow-specification.org/spec/1.0.0/errors/communication
            status: 404
        as: error
        do:
          - notifySupport:
              emit:
                event:
                  with:
                    source: https://petstore.swagger.io
                    type: io.swagger.petstore.events.pets.not-found.v1
                    data: \${ $error }
          - setError:
              set:
                error: $error
              export:
                as: "$context + { error: $error }"
  - buyPet:
      if: $context.error == null
      call: http
      with:
        method: put
        endpoint: https://petstore.swagger.io/v2/pet/{petId}
        body: '\${ . + { status: "sold" } }'
`})))()}var st;function ct(){return(ct=e((()=>{st=`#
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
  namespace: test
  name: wait-duration-inline
  version: "0.1.0"
do:
  - wait30Seconds:
      wait:
        seconds: 30
`})))()}var lt,ut,_,v,y,b,x,S,C,w,T,E,D,O,k,A,j,M,N,P,F,I,L,R,z,B,V,H,U,W,G,K,q,J,Y,X,Z,Q,$,dt;function ft(){return(ft=e((()=>{te(),ne(),se(),le(),de(),ie(),pe(),he(),_e(),ye(),xe(),Ce(),Te(),De(),ke(),je(),Ne(),Fe(),Le(),n(),i(),o(),c(),u(),f(),m(),ze(),Ve(),Ue(),Ge(),qe(),Je(),Xe(),Qe(),et(),nt(),it(),ot(),ct(),lt=ee(),ut={title:`Examples/Workflows`,component:re,parameters:{layout:`fullscreen`},render:(e,{globals:ee})=>(0,lt.jsx)(re,{...e,colorMode:e.colorMode??ee.colorMode??`system`})},_=t(oe),v=t(ce),y=t(ue),b=t(ae),x=t(fe),S=t(me),C=t(ge),w=t(ve),T=t(be),E=t(Se),D=t(we),O=t(Ee),k=t(Oe),A=t(Ae),j=t(Me),M=t(Pe),N=t(Ie),P=t(Re),F=t(r),I=t(a),L=t(s),R=t(l),z=t(d),B=t(p),V=t(h),H=t(Be),U=t(He),W=t(We),G=t(Ke),K=t(g),q=t(Ye),J=t(Ze),Y=t($e),X=t(tt),Z=t(rt),Q=t(at),$=t(st),dt=`AccumulateRoomReadings.AllTaskTypes.AuthenticationOAuth2.AuthenticationReusable.CallAsyncAPIPublish.CallAsyncAPISubscribe.CallCustomFunctionCataloged.CallCustomFunctionInline.CallGrpc.CallHttpQueryHeadersExpressions.CallMCP.CallOpenAPI.ConditionalTask.DoMultiple.DoSingle.Emit.For.Fork.ListenToAll.ListenToOne.ListenToAnyForeverForeach.MockServiceExtension.RaiseReusable.RunContainerStdinAndArguments.RunReturnAll.RunScriptWithStdinAndArguments.RunShellStdinAndArguments.RunSubflow.ScheduleCron.ScheduleEventDriven.SetExample.StarWarsHomeworld.SwitchThenString.TryCatchRetryInline.TryCatchRetryReusable.TryCatchThen.WaitDurationInline`.split(`.`),_.parameters={..._.parameters,docs:{..._.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.accumulateRoomReadings)`,..._.parameters?.docs?.source}}},v.parameters={...v.parameters,docs:{...v.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.allTaskTypes)`,...v.parameters?.docs?.source}}},y.parameters={...y.parameters,docs:{...y.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.authenticationOAuth2)`,...y.parameters?.docs?.source}}},b.parameters={...b.parameters,docs:{...b.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.authenticationReusable)`,...b.parameters?.docs?.source}}},x.parameters={...x.parameters,docs:{...x.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.callAsyncAPIPublish)`,...x.parameters?.docs?.source}}},S.parameters={...S.parameters,docs:{...S.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.callAsyncAPISubscribe)`,...S.parameters?.docs?.source}}},C.parameters={...C.parameters,docs:{...C.parameters?.docs,source:{originalSource:`createWorkflowStory(
  workflows.callCustomFunctionCataloged,
)`,...C.parameters?.docs?.source}}},w.parameters={...w.parameters,docs:{...w.parameters?.docs,source:{originalSource:`createWorkflowStory(
  workflows.callCustomFunctionInline,
)`,...w.parameters?.docs?.source}}},T.parameters={...T.parameters,docs:{...T.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.callGrpc)`,...T.parameters?.docs?.source}}},E.parameters={...E.parameters,docs:{...E.parameters?.docs,source:{originalSource:`createWorkflowStory(
  workflows.callHttpQueryHeadersExpressions,
)`,...E.parameters?.docs?.source}}},D.parameters={...D.parameters,docs:{...D.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.callMCP)`,...D.parameters?.docs?.source}}},O.parameters={...O.parameters,docs:{...O.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.callOpenApi)`,...O.parameters?.docs?.source}}},k.parameters={...k.parameters,docs:{...k.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.conditionalTask)`,...k.parameters?.docs?.source}}},A.parameters={...A.parameters,docs:{...A.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.doMultiple)`,...A.parameters?.docs?.source}}},j.parameters={...j.parameters,docs:{...j.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.doSingle)`,...j.parameters?.docs?.source}}},M.parameters={...M.parameters,docs:{...M.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.emit)`,...M.parameters?.docs?.source}}},N.parameters={...N.parameters,docs:{...N.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.forExample)`,...N.parameters?.docs?.source}}},P.parameters={...P.parameters,docs:{...P.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.fork)`,...P.parameters?.docs?.source}}},F.parameters={...F.parameters,docs:{...F.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.listenToAll)`,...F.parameters?.docs?.source}}},I.parameters={...I.parameters,docs:{...I.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.listenToOne)`,...I.parameters?.docs?.source}}},L.parameters={...L.parameters,docs:{...L.parameters?.docs,source:{originalSource:`createWorkflowStory(
  workflows.listenToAnyForeverForeach,
)`,...L.parameters?.docs?.source}}},R.parameters={...R.parameters,docs:{...R.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.mockServiceExtension)`,...R.parameters?.docs?.source}}},z.parameters={...z.parameters,docs:{...z.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.raiseReusable)`,...z.parameters?.docs?.source}}},B.parameters={...B.parameters,docs:{...B.parameters?.docs,source:{originalSource:`createWorkflowStory(
  workflows.runContainerStdinAndArguments,
)`,...B.parameters?.docs?.source}}},V.parameters={...V.parameters,docs:{...V.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.runReturnAll)`,...V.parameters?.docs?.source}}},H.parameters={...H.parameters,docs:{...H.parameters?.docs,source:{originalSource:`createWorkflowStory(
  workflows.runScriptWithStdinAndArguments,
)`,...H.parameters?.docs?.source}}},U.parameters={...U.parameters,docs:{...U.parameters?.docs,source:{originalSource:`createWorkflowStory(
  workflows.runShellStdinAndArguments,
)`,...U.parameters?.docs?.source}}},W.parameters={...W.parameters,docs:{...W.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.runSubflow)`,...W.parameters?.docs?.source}}},G.parameters={...G.parameters,docs:{...G.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.scheduleCron)`,...G.parameters?.docs?.source}}},K.parameters={...K.parameters,docs:{...K.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.scheduleEventDriven)`,...K.parameters?.docs?.source}}},q.parameters={...q.parameters,docs:{...q.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.set)`,...q.parameters?.docs?.source}}},J.parameters={...J.parameters,docs:{...J.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.starWarsHomeworld)`,...J.parameters?.docs?.source}}},Y.parameters={...Y.parameters,docs:{...Y.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.switchThenString)`,...Y.parameters?.docs?.source}}},X.parameters={...X.parameters,docs:{...X.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.tryCatchRetryInline)`,...X.parameters?.docs?.source}}},Z.parameters={...Z.parameters,docs:{...Z.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.tryCatchRetryReusable)`,...Z.parameters?.docs?.source}}},Q.parameters={...Q.parameters,docs:{...Q.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.tryCatchThen)`,...Q.parameters?.docs?.source}}},$.parameters={...$.parameters,docs:{...$.parameters?.docs,source:{originalSource:`createWorkflowStory(workflows.waitDurationInline)`,...$.parameters?.docs?.source}}}})))()}ft();export{_ as AccumulateRoomReadings,v as AllTaskTypes,y as AuthenticationOAuth2,b as AuthenticationReusable,x as CallAsyncAPIPublish,S as CallAsyncAPISubscribe,C as CallCustomFunctionCataloged,w as CallCustomFunctionInline,T as CallGrpc,E as CallHttpQueryHeadersExpressions,D as CallMCP,O as CallOpenAPI,k as ConditionalTask,A as DoMultiple,j as DoSingle,M as Emit,N as For,P as Fork,F as ListenToAll,L as ListenToAnyForeverForeach,I as ListenToOne,R as MockServiceExtension,z as RaiseReusable,B as RunContainerStdinAndArguments,V as RunReturnAll,H as RunScriptWithStdinAndArguments,U as RunShellStdinAndArguments,W as RunSubflow,G as ScheduleCron,K as ScheduleEventDriven,q as SetExample,J as StarWarsHomeworld,Y as SwitchThenString,X as TryCatchRetryInline,Z as TryCatchRetryReusable,Q as TryCatchThen,$ as WaitDurationInline,dt as __namedExportsOrder,ut as default};