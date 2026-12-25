import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  pickDefaultPlaygroundLeaderboardSessionId,
  playgroundRankedStudentCount,
  playgroundSessionHasLeaderboard,
} from "./playground-leaderboard-utils"

describe("playground ranked session counts", () => {
  it("prefers ranked_student_count when present", () => {
    assert.equal(
      playgroundRankedStudentCount({
        ranked_student_count: "8",
        participant_count: 12,
        waiting_count: 12,
      }),
      8,
    )
  })

  it("falls back to participants minus waiting", () => {
    assert.equal(
      playgroundRankedStudentCount({
        participant_count: 5,
        waiting_count: 2,
      }),
      3,
    )
    assert.equal(playgroundSessionHasLeaderboard({ participant_count: 2, waiting_count: 2 }), false)
  })

  it("picks a session with rankings when none is selected", () => {
    const sessions = [
      { id: 140, ranked_student_count: 0 },
      { id: 116, ranked_student_count: 9 },
      { id: 115, ranked_student_count: 4 },
    ]
    assert.equal(pickDefaultPlaygroundLeaderboardSessionId(sessions, null), "116")
    assert.equal(pickDefaultPlaygroundLeaderboardSessionId(sessions, "140"), "140")
  })
})
