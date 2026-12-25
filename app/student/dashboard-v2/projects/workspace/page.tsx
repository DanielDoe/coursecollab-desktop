import { Navigate } from "react-router-dom"

export default function StudentProjectWorkspaceIndexPage() {
  return <Navigate replace to={"/student/dashboard-v2/projects"} />
}
