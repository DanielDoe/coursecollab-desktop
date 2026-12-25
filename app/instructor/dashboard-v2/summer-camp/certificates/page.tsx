"use client"

import { useSearchParams } from "next/navigation"
import { useQuery } from "@tanstack/react-query"
import { Award } from "lucide-react"
import { CampCertificateTemplateEditor } from "@/components/summer-camp/CampCertificateTemplateEditor"
import { tracksQuery } from "@/lib/data/faculty-camp"

import { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"
import { PORTAL_TEXT, PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

export default function InstructorCampCertificatesPage() {
  const { iconBadge, card } = facultyEmbedChrome("summer-camp")
  const requested = Number(useSearchParams()?.get("trainingId"))
  const tracks = useQuery(tracksQuery())
  const trainings = tracks.data?.trainings ?? [],
    loading = tracks.isLoading
  if (tracks.isError) return <button onClick={() => void tracks.refetch()}>Unable to load tracks. Retry</button>
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <span className={iconBadge("md")}>
          <Award className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h1 className={cn("text-lg font-semibold sm:text-xl", PORTAL_TEXT)}>Certificate templates</h1>
          <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>
            Customize PDF certificates — signatories, sections, and branding per track.
          </p>
        </div>
      </div>
      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full rounded-2xl" />
          <div className="grid gap-4 xl:grid-cols-2">
            <Skeleton className="h-80 w-full rounded-2xl" />
            <Skeleton className="h-80 w-full rounded-2xl" />
          </div>
        </div>
      ) : trainings.length === 0 ? (
        <div className={cn(card, "p-8 text-center")}>
          <Award className={cn("mx-auto mb-2 h-8 w-8", PORTAL_TEXT_MUTED)} />
          <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>
            No training tracks yet. Create a track under Programs & tracks to design its certificate.
          </p>
        </div>
      ) : (
        <CampCertificateTemplateEditor
          key={requested}
          initialTrainingId={trainings.find((t) => Number(t.id) === requested)?.id}
          trainings={trainings}
        />
      )}
    </div>
  )
}
