import { facultyReadQuery } from "./faculty-read"
import { instructorQuizzesAssessmentTypeParam } from "../instructor-quizzes-api-params"

export function assessmentQueries<Q, S>(kind: string) {
  const type = instructorQuizzesAssessmentTypeParam(kind)
  return {
    list: facultyReadQuery<{ quizzes: Q[] }>(
      "faculty-assessments",
      "instructor/quizzes?assessmentType=" + encodeURIComponent(type),
      45000,
    ),
    sections: facultyReadQuery<{ sessions: S[]; course?: { course_code?: string } }>(
      "faculty-assessments",
      "instructor/sessions",
      120000,
    ),
  }
}

export function assessmentBankPicker<T>() {
  return facultyReadQuery<{ questions: T[] }>("assessment-bank", "instructor/question-bank?view=picker", 90000)
}
