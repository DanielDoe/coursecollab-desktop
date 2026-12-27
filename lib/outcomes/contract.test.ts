import { test } from "node:test"
import assert from "node:assert/strict"
import { readView, isReview, type Audience, type Decision } from "./contract"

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
