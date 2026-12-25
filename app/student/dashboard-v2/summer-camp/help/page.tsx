import { Navigate } from "react-router-dom"
import { campRoute } from "@/lib/summer-camp/camper-nav"

export default function HelpLegacyRedirect() {
  return <Navigate replace to={campRoute("/support")} />
}
