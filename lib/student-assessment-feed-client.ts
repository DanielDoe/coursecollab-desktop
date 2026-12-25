"use client"

import { getStudentAuthHeaders, getStudentData, studentApiFetch } from "@/lib/auth"
import { cachedFetchJson, invalidateClientCache } from "@/lib/student-client-cache"

export type StudentAssessmentFeed = {
  quizzes: Array<Record<string, unknown>>
  homeworkAssessments: Array<Record<string, unknown>>
  homeworkHistory: Array<Record<string, unknown>>
  midSemesters: Array<Record<string, unknown>>
  finals: Array<Record<string, unknown>>
  missingSubmissions: Array<Record<string, unknown>>
  classroomSubmissions: Array<Record<string, unknown>>
}

/** Retry only the timed-out GET, preserving successful sibling requests. */
export async function readStudentSchedule(url: string, init?: Pick<RequestInit, "headers">) {
  const signal = AbortSignal.timeout(8_000)
  try {
    return await studentApiFetch(url, { ...init, signal })
  } catch (error) {
    if (!signal.aborted) throw error
    return studentApiFetch(url, { ...init, signal: AbortSignal.timeout(6_000) })
  }
}

/** Share each source across the dashboard and timeline. A retry only loads
 * missing sources and never stores a failed read as an empty list. */
export async function getStudentAssessmentFeed(
  dbId: string,
  displayId: string,
  section: string,
  onPartial?: (rows: StudentAssessmentFeed) => void,
): Promise<StudentAssessmentFeed> {
  const studentId = encodeURIComponent(displayId || dbId)
  const session = encodeURIComponent(section)
  const id = encodeURIComponent(dbId)
  const key = "assessment-feed:v3:" + JSON.stringify([dbId,displayId,section,getStudentData()?.courseId])
  const feed: StudentAssessmentFeed = {
    quizzes: [], homeworkAssessments: [], homeworkHistory: [], midSemesters: [],
    finals: [], missingSubmissions: [], classroomSubmissions: [],
  }
  type Payload = Record<string, Array<Record<string,unknown>>>
  async function source(url:string, fields:Partial<Record<keyof StudentAssessmentFeed,string>>, headers=false) {
    const data = await cachedFetchJson(key+url, async ():Promise<Payload> => {
      const response = await readStudentSchedule(url,headers ? {headers:getStudentAuthHeaders()} : undefined)
      if (!response.ok) throw new Error("Assessment dates unavailable")
      const body = await response.json()
      if (!body || body.success === false) throw new Error("Invalid schedule response")
      return body
    },120_000)
    for (const [target,field] of Object.entries(fields)) {
      if (Array.isArray(data[field])) feed[target as keyof StudentAssessmentFeed] = data[field]
    }
    onPartial?.({...feed})
  }
  const results = await Promise.allSettled([
    source(`/api/student/quizzes?studentDatabaseId=${id}&assessmentType=quiz&view=schedule`,{quizzes:"quizzes"}),
    source(`/api/student/quizzes?studentDatabaseId=${id}&assessmentType=homework&view=schedule`,{homeworkAssessments:"quizzes"}),
    section && source(`/api/student/homework-history?studentId=${studentId}&session=${session}`,{homeworkHistory:"homeworkHistory"},true),
    source(`/api/student/mid-semesters?studentId=${studentId}&view=schedule`,{midSemesters:"midSemesters"}),
    section && source(`/api/student/finals?session=${session}&studentId=${studentId}`,{finals:"finals"}),
    section && source(`/api/classroom-points/submissions?session=${session}&studentId=${id}`,{missingSubmissions:"missingSubmissions",classroomSubmissions:"submissions"}),
  ])
  if (results.some(result=>result.status==="rejected") && (onPartial || results.every(result=>result.status==="rejected"))) {
    throw new Error("Incomplete assessment dates")
  }
  return feed
}

if (typeof window !== "undefined") {
  window.addEventListener("student-assessments-updated", () => {
    invalidateClientCache("assessment-feed:")
  })
}
