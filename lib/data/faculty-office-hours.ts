import { facultyReadQuery, facultyReadScope } from "./faculty-read"
import type { InstructorDoorQrBundle } from "@/lib/office-hours-public-profile"
import type { OfficeHoursRequest } from "./office-requests"
export type Appointment = Omit<OfficeHoursRequest, "attachments"> & {
  student_code: string
  full_name: string
  email: string
  created_at: string
  revision: string
  attachment_count: number
  attachments: Array<{ file_name?: string; content_type: string; content: string | null }>
}
export const officeKey = "faculty-office-hours"
export const officeScope = () => facultyReadScope(officeKey)
export const inboxQuery = () =>
  facultyReadQuery<{ requests: Appointment[] }>(officeKey, "instructor/office-hours?view=summary", 20000)
export const detailQuery = (id: number) =>
  facultyReadQuery<{ requests: Appointment[] }>(officeKey, "instructor/office-hours?requestId=" + id, 15000, !!id)
export const doorQuery = () =>
  facultyReadQuery<InstructorDoorQrBundle>(officeKey, "instructor/office-hours/door-qr", 60000)
