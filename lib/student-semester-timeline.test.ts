/**
 * Run: npx tsx --test lib/student-semester-timeline.test.ts
 */
import { describe, it } from "node:test"
import assert from "node:assert/strict"
import {
  buildSemesterTimeline,
  bulkFutureClassroomDueDays,
  filterTimelineByLane,
  isCatchAllLiveClassroomTitle,
} from "./student-semester-timeline"

const now = new Date("2026-11-08T18:00:00.000Z")

describe("isCatchAllLiveClassroomTitle", () => {
  it("skips the open live classroom catch-all", () => {
    assert.equal(isCatchAllLiveClassroomTitle("Open Live Classroom — Fall 2026"), true)
    assert.equal(isCatchAllLiveClassroomTitle("Nested If — Loan Approval"), false)
  })
})

describe("bulkFutureClassroomDueDays", () => {
  it("flags a future problem-bank due date shared by many items", () => {
    const rows = Array.from({ length: 12 }, (_, i) => ({
      due_at: "2026-12-01T11:59:59.000Z",
      id: i,
    }))
    const bulk = bulkFutureClassroomDueDays(rows, now)
    assert.equal(bulk.has("2026-12-01"), true)
  })

  it("keeps past assigned classroom batches", () => {
    const rows = Array.from({ length: 12 }, () => ({ due_at: "2026-09-18T09:59:59.000Z" }))
    const bulk = bulkFutureClassroomDueDays(rows, now)
    assert.equal(bulk.size, 0)
  })
})

describe("buildSemesterTimeline", () => {
  it("does not place duration-only classroom work on a fabricated future due date", () => {
    const items = buildSemesterTimeline({
      quizzes: [
        {
          id: 535,
          title: "Quiz 1 Fall 2026",
          available_from: "2026-09-16T22:50:00.000Z",
          available_until: "2026-09-17T00:30:00.000Z",
        },
      ],
      homeworkAssessments: [],
      homeworkHistory: [],
      midSemesters: [],
      finals: [],
      missingSubmissions: [
        {
          id: 847,
          title: "Nested If — Loan Approval with Income and Credit Score",
          created_at: "2026-10-01T21:08:57.698Z",
          due_at: "2027-02-01T12:00:00.000Z",
          expires_at: "2027-02-01T12:00:00.000Z",
          is_active: true,
        },
        {
          id: 673,
          title: "Classroom Points (MATLAB): Element-by-Element Operations",
          due_at: "2026-12-01T11:59:59.000Z",
          expires_at: "2026-12-01T11:59:59.000Z",
        },
        {
          id: 769,
          title: "Open Live Classroom — Fall 2026",
          due_at: "2026-12-16T11:59:59.000Z",
        },
      ],
      classroomSubmissions: Array.from({ length: 12 }, (_, i) => ({
        id: 670 + i,
        title: `MATLAB bank ${i}`,
        due_at: "2026-12-01T11:59:59.000Z",
      })),
      classMeetings: [
        {
          id: 20972,
          classTitle: "ELEG1304P03 Structured CourseCollab Session",
          startTime: "2026-10-01T04:00:00.000Z",
          sessionType: "STRUCTURED_COURSECOLLAB",
        },
      ],
      syllabusDeadlines: [
        {
          key: "aug-24|intro",
          title: "Complete the syllabus, course introduction discussion",
          dateText: "Aug 24",
          source: "Weekly Schedule",
          parsedDate: new Date("2026-08-24T05:00:00.000Z"),
        },
        {
          key: "aug-26|empty",
          title: "—",
          dateText: "Aug 26",
          source: "Weekly Schedule",
          parsedDate: new Date("2026-08-26T05:00:00.000Z"),
        },
        {
          key: "nov-25|holiday",
          title: "Thanksgiving Holiday — No Class",
          dateText: "Nov 25",
          source: "Academic Calendar",
          parsedDate: new Date("2026-11-25T05:00:00.000Z"),
        },
      ],
      now,
    })

    assert.equal(
      items.some((item) => /Nested If/i.test(item.title)),
      false,
    )
    assert.equal(
      items.some((item) => /MATLAB/i.test(item.title)),
      false,
    )
    assert.equal(
      items.some((item) => /Open Live Classroom/i.test(item.title)),
      false,
    )
    assert.equal(
      items.some((item) => item.title === "Quiz 1 Fall 2026"),
      true,
    )
    const meeting = items.find((item) => item.type === "class")
    assert.ok(meeting)
    assert.equal(meeting?.sortAt, "2026-10-01T04:00:00.000Z")
    const attempted = buildSemesterTimeline({
      quizzes: [],
      homeworkAssessments: [],
      homeworkHistory: [],
      midSemesters: [],
      finals: [],
      missingSubmissions: [],
      classroomSubmissions: [
        {
          id: 847,
          title: "Nested If — Loan Approval with Income and Credit Score",
          created_at: "2026-10-01T21:08:57.698Z",
          due_at: "2027-02-01T12:00:00.000Z",
          attempted: true,
        },
      ],
      classMeetings: [],
      syllabusDeadlines: [],
      now,
    })
    assert.equal(attempted.length, 1)
    assert.equal(attempted[0]?.sortAt, "2026-10-01T21:08:57.698Z")
    assert.equal(attempted[0]?.status, "completed")
    const weekly = items.find((item) => item.title.startsWith("Complete the syllabus"))
    assert.ok(weekly)
    assert.equal(weekly?.dueDate, undefined)
    assert.equal(weekly?.lane, "planned")
    assert.equal(
      items.some((item) => item.title === "—"),
      false,
    )
    const holiday = items.find((item) => /Thanksgiving/i.test(item.title))
    assert.ok(holiday?.dueDate)
    assert.equal(holiday?.lane, "planned")
    const happened = filterTimelineByLane(items, "happened")
    const planned = filterTimelineByLane(items, "planned")
    assert.equal(
      happened.some((item) => item.title === "Quiz 1 Fall 2026"),
      true,
    )
    assert.equal(
      happened.some((item) => item.type === "class"),
      true,
    )
    assert.equal(
      happened.some((item) => item.lane === "planned"),
      false,
    )
    assert.equal(
      planned.some((item) => item.type === "quiz" || item.type === "class"),
      false,
    )
  })
})
