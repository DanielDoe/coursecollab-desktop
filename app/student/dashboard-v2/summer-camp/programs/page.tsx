import { Navigate } from "react-router-dom"
import { campRoute } from "@/lib/summer-camp/camper-nav"

export default function ProgramsLegacyRedirect() {
  return <Navigate replace to={campRoute("/browse")} />
}
