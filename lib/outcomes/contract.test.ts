import { test } from "node:test"
import assert from "node:assert/strict"
import { isExportRequest, sections, readView, isReview, type Audience, type Decision } from "./contract"

test("only the correct role has actions for a case", () => {
  const roles: Audience[] = ["student", "faculty", "institution"]
  const choices: Decision[] = ["return", "confirm", "dispute"]
  for (const role of roles) {
    for (const decision of choices) {
      const view = { state: "ready", items: [{ title: "Trace", subtitle: "v1", id: "c1", revision: 1,
        next: "Check", evidence: ["0%"], actions: [decision] }] }
      if ((role === "faculty" && decision !== "dispute") || (role === "student" && decision === "dispute")) {
        assert.equal(readView(view, role), view)
      } else assert.throws(() => readView(view, role))
    }
  }
})

test("empty, disabled, malformed and unavailable stay distinct", () => {
  for (const state of ["disabled", "empty"]) {
    assert.equal(readView({state, items: []}, "student").state, state)
  }
  for (const value of [{state:"ready",items:[]}, {state:"empty",items:[null]}, {}, null]) {
    assert.throws(() => readView(value, "faculty"))
  }
  assert.equal(isReview({id:"abc",revision:1,decision:"dispute"}),true)
  assert.equal(isReview({id:"abc",revision:1,decision:"confirm",earned:5}),false)
})

test("program packets are institution-only with explicit export scope", () => {
  const program = {expires:"2099-01-01",canExport:false,mapping:["No linked cohort"],
    manifest:["Frozen roster"],review:["Review evidence"]}
  const item = {id:"pilot",revision:2,title:"Program",subtitle:"Release 2",next:"Review",actions:[],evidence:[],program}
  const view = {state:"ready",items:[item]}
  assert.equal(readView(view,"institution"),view)
  assert.throws(()=>readView(view,"student"))
  assert.throws(()=>readView(view,"faculty"))
  assert.equal(sections(program).length,3)
  assert.equal(sections({...program,finance:["Held"]}).length,4)
  for (const patch of [{export:{receipt:"test",csv:"Section,Finding"}},{expires:"unknown"},{mapping:[]}]) {
    assert.throws(()=>readView({...view,items:[{...item,program:{...program,...patch}}]},"institution"))
  }
  const request={id:"pilot",revision:2,purpose:"program_review"}
  assert.ok(isExportRequest(request))
  assert.equal(isExportRequest({...request,fields:["finance"]}),false)
  assert.equal(isExportRequest({...request,purpose:"other"}),false)
})
