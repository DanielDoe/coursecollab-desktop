/// <reference types="node" />
import { test } from "node:test"
import assert from "node:assert/strict"
import { liveBrief, serviceSections, reviewTitle, pilotDetails as detailsFor, requestOutcome, isStop, gates, pilotDetails, isCommand, isExportRequest, sections, readView, isReview, type Audience, type Decision } from "./contract"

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

test("only faculty receive optional recommendations, with scoped single-case commands",()=>{
  const suggestion="356920b6-2192-4397-9630-4b5f7442bb64"
  const command={id:"a",revision:1,version:0,assignment:null,attempt:null,action:"adopt",suggestion}
  assert.ok(isCommand(command,"faculty"))
  for (const role of ["student","institution"] as const) assert.equal(isCommand(command,role),false)
  for (const patch of [{suggestion:null},{suggestion:""},{action:"change"},{probability:0.2}]) {
    assert.equal(isCommand({...command,...patch},"faculty"),false)
  }
  const guide={priority:1,heading:"Review",lines:[],advice:["Draft"],controls:[]}
  const item={id:"a",revision:1,title:"Review",subtitle:"1",next:"Review",actions:[],evidence:[],guide}
  const view={state:"ready",items:[item]}
  assert.equal(readView(view,"faculty"),view)
  assert.throws(()=>readView(view,"student"))
  const program={expires:"2099-01-01",canExport:true,mapping:["Held"],manifest:["Frozen"],review:["Review"]}
  assert.ok(sections({...program,comparison:["Standard rule"]}).some(row=>row.title==="Support comparison"))
  assert.ok(!sections(program).some(row=>row.title==="Support comparison"))
})

test("pilot stops are role-bound and cannot authorize a restart or identify a learner", () => {
  const token = "356920b6-2192-4397-9630-4b5f7442bb64"
  const pause = { operation: "pause", token }
  const leave = { operation: "leave", token }
  for (const role of ["faculty", "student", "institution"] as const) {
    assert.equal(isStop(pause, role), role === "faculty")
    assert.equal(isStop(leave, role), role === "student")
    for (const patch of [{ operation: "resume" }, { token: null }, { token: 7 }, { learner: 1 }]) {
      assert.equal(isStop({ ...leave, ...patch }, role), false)
    }
  }
  const active = { status: "active", anchor: 1000, until: 1500, shift: token, stop: pause, approvals: Object.keys(gates) }
  const view = (supervision: unknown) => ({ state: "empty", items: [], supervision })
  const result = readView(view(active), "faculty")
  assert.ok(pilotDetails(result.supervision!).includes("Verified · Three-platform rehearsal"))
  assert.throws(() => readView(view(active), "student"))
  assert.throws(() => readView(view(active), "institution"))
  for (const patch of [{ approvals: [] }, { until: null }, { stop: leave }, { status: "paused" }]) {
    assert.throws(() => readView(view({ ...active, ...patch }), "faculty"))
  }
  const withdrawn = { status: "withdrawn", anchor: 1000 }
  assert.ok(readView(view(withdrawn), "student"))
  assert.throws(() => readView({ state: "ready", items: [{}], supervision: withdrawn }, "student"))
})

test("a stale write refreshes exactly once without resubmitting or reusing the old shift", async () => {
  const calls: unknown[] = []
  const write = { id: "a", revision: 1, decision: "confirm" } as const
  const signal = new AbortController().signal
  const fresh = { state: "empty", items: [], supervision: { status: "paused", approvals: [], anchor: 5 } }
  const result = await requestOutcome(async (op, body, shift) => {
    assert.equal(op, signal)
    calls.push([body, shift])
    if (body) throw Object.assign(new Error("stale"), { status: 409 })
    return fresh
  }, "faculty", signal, write, "old")
  assert.deepEqual(result, { conflict: true, view: fresh })
  assert.deepEqual(calls, [[write, "old"], [undefined, undefined]])
})

test("scope changes, failed reads and permission failures never retry a mutation", async () => {
  const write = { id: "a", revision: 1, decision: "confirm" } as const
  for (const status of [403, 409, 503]) {
    const op = new AbortController()
    let calls = 0
    await assert.rejects(requestOutcome(async () => {
      calls++
      if (status === 409) op.abort()
      throw { status }
    }, "faculty", op.signal, write))
    assert.equal(calls, 1)
  }
  let calls = 0
  await assert.rejects(requestOutcome(async () => {
    calls++
    throw { status: 409 }
  }, "faculty", new AbortController().signal))
  assert.equal(calls, 1)
})

test("service validation stays institution-only, current and complete", () => {
  const report = { version: 2, decision: "review", expires: "2099-01-01", checks: ["Held for review"],
    services: { mastery: ["Transfer"], recovery: ["Support"], productivity: ["Time"], evidence: ["Map"] } }
  const view = (validation: unknown) => ({ state: "empty", items: [],
    supervision: { status: "closed", anchor: 1, approvals: [], objective: "linear-equations/v1", validation } })
  const pilot = readView(view(report), "institution").supervision!
  assert.match(detailsFor(pilot)[0], /Linear equations/)
  assert.equal(serviceSections(pilot.validation!).length, 4)
  assert.equal(reviewTitle(pilot.validation!), "Ready for committee review")
  for (const role of ["faculty", "student"] as const) assert.throws(() => readView(view(report), role))
  for (const patch of [{ version: 0 }, { expires: "2001-01-01" }, { checks: [] }, { decision: "expand" },
    { services: { ...report.services, mastery: [] } }, { learner: 1 }]) {
    assert.throws(() => readView(view({ ...report, ...patch }), "institution"))
  }
})

test("live readiness covers every service and client and limits the learner view", () => {
  const anchor = 1800000000000, now = anchor - 60000, until = anchor + 60000
  const verified = ["mastery", "recovery", "productivity", "evidence", "web", "desktop", "mobile"]
  const live = { now, verified, renewBy: until }
  const base = { anchor, status: "active", objective: "loop-bounds/v1", approvals: Object.keys(gates), until, live }
  function parse(change: object, role: Audience = "institution") {
    return liveBrief(readView({ state: "empty", items: [], supervision: { ...base, ...change } }, role).supervision!)!
  }
  const ready = parse({})
  assert.equal(ready.services?.length, 4)
  assert.match(ready.clients!, /Web verified · Desktop verified · Mobile verified/)
  for (const patch of [{ verified: verified.slice(1) }, { verified: [...verified,"web"] },
    { verified: [...verified.slice(1),"learner"] }, { now: until }, { renewBy: until - 1 }, { receipt: "hidden" }]) {
    assert.throws(() => parse({ live: { ...live, ...patch } }))
  }
  const stopped = { status: "pending", until: undefined, live: { ...live, verified: ["web"] } }
  assert.equal(parse(stopped).services?.filter(s => s.status === "Pending").length, 4)
  assert.match(parse(stopped).next, /Resolve pending/)
  const student = { ...stopped, approvals: undefined, stop: { operation: "leave", token: "abc12345-aaaa-4aaa-baaa-123456789012" } }
  assert.throws(() => parse(student, "student"))
  assert.equal(parse({ ...student, live: { now } }, "student").services, undefined)
  const day = 86400000
  for (const [delta, label] of [[-7 * day - 1, "Before the starting check"],
    [-1, "Starting check and practice"], [2 * day, "Independent transfer"],
    [2 * day + 1, "Between checks"], [7 * day, "Retention check"], [14 * day, "Retention check"],
    [14 * day + 1, "Evidence review"]] as const) {
    assert.equal(parse({ ...student, live: { now: anchor + delta } }, "student").window, label)
  }
})
