"use client"

import { PortalSignIn } from "@/components/auth/PortalSignIn"
import { SummerCamperAuthForm } from "@/components/summer-camp/SummerCamperAuthForm"
import { useNativeApp } from "@/hooks/use-native-app"
import { isNativeAppSearchParams } from "@/lib/mobile-native-app"
import { useSearchParams } from "next/navigation"

export default function SummerCamperLoginPage() {
  const searchParams = useSearchParams()
  const uaNative = useNativeApp()
  const isNativeApp = isNativeAppSearchParams(searchParams) || uaNative

  if (isNativeApp) {
    return (
      <div className="native-app-shell min-h-[100dvh] w-full bg-[#F8FAFC] dark:bg-slate-950 flex items-center justify-center">
        <div className="w-full max-w-md mx-auto px-4 py-6">
          <SummerCamperAuthForm nativeApp />
        </div>
      </div>
    )
  }

  return (
    <PortalSignIn portal="camp">
      <SummerCamperAuthForm />
    </PortalSignIn>
  )
}
