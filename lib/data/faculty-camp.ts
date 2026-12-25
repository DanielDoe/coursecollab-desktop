"use client"
import { facultyReadScope, facultyReadQuery } from "./faculty-read"
import { instructorApiFetch } from "@/lib/instructor-api-headers"
import { readJson } from "./fetch-json"
export type CampRow = {
  id: number
  title: string
  status: string
  is_owner: boolean
  training_count: number
  enrollment_count: number
  start_date?: string
  end_date?: string
}
export type TrainingRow = {
  id: number
  camp_id: number
  title: string
  status: string
  camp_title: string
  camp_status: string
  enrollment_count: number
  is_camp_owner: boolean
  faculty_role?: string
}
export const campKey = () => facultyReadScope("faculty-camp")
export function campQuery<T>(path: string, enabled = true, ttl = 45000) {
  return facultyReadQuery<T>("faculty-camp", "instructor/summer-camp/" + path, ttl, enabled)
}
export const tracksQuery = () => campQuery<{ trainings: TrainingRow[] }>("trainings")
export async function campWrite(path: string, method: "POST" | "PATCH", data: object) {
  return readJson(
    await instructorApiFetch("/api/instructor/summer-camp/" + path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),
  )
}
