"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { z } from "zod"
import { CourseCollabLogo } from "@/components/course-collab-logo"
import { Eye, EyeOff, ArrowRight, Lock, User, AlertCircle, Loader2 } from "lucide-react"
import { AuthStatusAlert } from "@/components/auth/AuthStatusAlert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/components/ui/use-toast"
import { setAdminSession } from "@/lib/auth"
import { MfaLoginStep, parseMfaLoginResponse, type MfaLoginState } from "@/components/auth/MfaLoginStep"
import { appendNativeAppQuery } from "@/lib/mobile-native-app"
import { useNativeApp } from "@/hooks/use-native-app"
import { cn } from "@/lib/utils"
import { desktopAuth } from "@/components/auth/desktop-auth-primitives"
import { UniversitySsoLink } from "@/components/auth/UniversitySsoLink"

const loginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
})

type LoginFormData = z.infer<typeof loginSchema>

interface AdminLoginFormProps {
  compact?: boolean
  idPrefix?: string
  className?: string
  nativeApp?: boolean
}

export function AdminLoginForm({ idPrefix = "", className, nativeApp = false }: AdminLoginFormProps) {
  const router = useRouter()
  const detectedNative = useNativeApp()
  const isNative = nativeApp || detectedNative
  const { toast } = useToast()

  const [formData, setFormData] = useState<LoginFormData>({ username: "", password: "" })
  const [errors, setErrors] = useState<Partial<Record<keyof LoginFormData, string>>>({})
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [loginAttempts, setLoginAttempts] = useState(0)
  const [isLocked, setIsLocked] = useState(false)
  const [submitError, setSubmitError] = useState("")
  const [mfaState, setMfaState] = useState<MfaLoginState | null>(null)

  const validateForm = (data: LoginFormData): boolean => {
    try {
      loginSchema.parse(data)
      setErrors({})
      return true
    } catch (error) {
      if (error instanceof z.ZodError) {
        const newErrors: Partial<Record<keyof LoginFormData, string>> = {}
        error.errors.forEach((err) => {
          if (err.path[0]) {
            newErrors[err.path[0] as keyof LoginFormData] = err.message
          }
        })
        setErrors(newErrors)
      }
      return false
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitError("")

    if (isLocked) {
      setSubmitError("Too many failed attempts. Please try again in 15 minutes.")
      return
    }

    if (!validateForm(formData)) return

    setLoading(true)
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      })

      if (response.ok) {
        const data = await response.json()
        const mfa = parseMfaLoginResponse(data as Record<string, unknown>)
        if (mfa) {
          setMfaState(mfa)
          return
        }
        setAdminSession({
          id: String(data.admin.id),
          username: data.admin.username,
          name: data.admin.full_name || data.admin.username,
          platformRole: data.admin.platformRole ?? "PLATFORM_ADMIN",
        })
        router.push(isNative ? appendNativeAppQuery("/admin/dashboard-v2") : "/admin/dashboard-v2")
        return
      }

      const errorData = await response.json()
      setLoginAttempts((prev) => {
        const next = prev + 1
        if (next >= 5) {
          setIsLocked(true)
          setTimeout(() => {
            setIsLocked(false)
            setLoginAttempts(0)
          }, 15 * 60 * 1000)
        }
        return next
      })
      setSubmitError(errorData.error || "Login failed")
    } catch {
      setSubmitError("Network error. Please try again.")
      toast({
        title: "Connection error",
        description: "Could not reach the server. Check your connection and try again.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    if (name in errors) {
      setErrors((prev) => ({ ...prev, [name]: undefined }))
    }
    if (submitError) setSubmitError("")
  }

  const inputClass = cn(desktopAuth.input, "h-11 rounded-xl")
  const labelClass = desktopAuth.label

  if (mfaState) {
    return (
      <div
        data-auth-card
        className={cn(
          "w-full rounded-2xl sm:rounded-3xl border border-[var(--border)] bg-[var(--cc-surface)] p-6 sm:p-8 text-[var(--cc-text)] shadow-[0_8px_32px_rgba(15,10,40,0.08)]",
          className,
        )}
      >
        <MfaLoginStep
          state={mfaState}
          portalLabel="CourseCollab Admin"
          onBack={() => setMfaState(null)}
          onComplete={(data) => {
            setMfaState(null)
            setAdminSession({
              id: String((data.admin as { id: number }).id),
              username: (data.admin as { username: string }).username,
              name: (data.admin as { username: string }).username,
              platformRole: (data.admin as { platformRole?: string }).platformRole ?? "PLATFORM_ADMIN",
            })
            router.push(isNative ? appendNativeAppQuery("/admin/dashboard-v2") : "/admin/dashboard-v2")
          }}
        />
      </div>
    )
  }

  return (
    <div
      data-auth-card
      className={cn(
        "w-full overflow-hidden rounded-2xl sm:rounded-3xl border border-[var(--border)] bg-[var(--cc-surface)] text-[var(--cc-text)] shadow-[0_8px_32px_rgba(15,10,40,0.08)]",
        className,
      )}
    >
      <div className="border-b border-[var(--border)] bg-[var(--cc-background)] px-6 sm:px-8 pt-8 pb-6">
        <div className="mb-4 flex justify-center">
          <CourseCollabLogo size="sm" />
        </div>
        <h1 className="text-center text-xl font-bold sm:text-2xl text-[var(--cc-text)]">Admin sign in</h1>
        <p className="mt-1 text-center text-sm text-[var(--cc-text-secondary)]">
          Secure access to CourseCollab administration
        </p>
      </div>

      <div className="p-6 sm:p-8">
        <form onSubmit={handleSubmit} className="space-y-5">
          {submitError ? (
            <AuthStatusAlert tone="error" title="Couldn't sign in">
              {submitError}
            </AuthStatusAlert>
          ) : null}

          {loginAttempts > 0 && !isLocked && !submitError ? (
            <AuthStatusAlert tone="warning" title="Sign-in attempts">
              {loginAttempts} failed attempt{loginAttempts > 1 ? "s" : ""}.
              {5 - loginAttempts > 0 ? ` ${5 - loginAttempts} attempts remaining.` : ""}
            </AuthStatusAlert>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor={`${idPrefix}username`} className={labelClass}>
              Username
            </Label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--cc-text-muted)]" />
              <Input
                id={`${idPrefix}username`}
                name="username"
                type="text"
                placeholder="Enter your username"
                value={formData.username}
                onChange={handleInputChange}
                disabled={loading || isLocked}
                className={cn(inputClass, "pl-10", errors.username && "border-red-500")}
                required
              />
            </div>
            {errors.username && (
              <p className="text-red-500 text-sm flex items-center gap-1">
                <AlertCircle className="h-4 w-4" />
                {errors.username}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor={`${idPrefix}password`} className={labelClass}>
              Password
            </Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--cc-text-muted)]" />
              <Input
                id={`${idPrefix}password`}
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={formData.password}
                onChange={handleInputChange}
                disabled={loading || isLocked}
                className={cn(inputClass, "pl-10 pr-10", errors.password && "border-red-500")}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--cc-text-muted)] hover:text-[var(--cc-text)]"
                aria-label={showPassword ? "Hide password" : "Show password"}
                disabled={isLocked}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="text-red-500 text-sm flex items-center gap-1">
                <AlertCircle className="h-4 w-4" />
                {errors.password}
              </p>
            )}
          </div>

          <Button
            type="submit"
            disabled={loading || isLocked}
            className="w-full rounded-xl bg-[var(--cc-accent)] py-4 text-base font-semibold text-white shadow-lg shadow-[color-mix(in_srgb,var(--cc-accent)_28%,transparent)] transition-all hover:bg-[var(--cc-accent-hover)]"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Signing in…
              </span>
            ) : (
              <span className="flex items-center justify-center gap-2">
                Continue to Dashboard
                <ArrowRight className="h-4 w-4" />
              </span>
            )}
          </Button>
          <UniversitySsoLink portal="admin" />
        </form>
      </div>
    </div>
  )
}
