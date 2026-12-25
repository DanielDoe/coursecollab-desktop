"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { campQuery, campWrite, campKey, tracksQuery, type CampRow } from "@/lib/data/faculty-camp"
import { LecturePagination } from "@/components/instructor/lectures/lecture-pagination"
import { useSearchParams } from "next/navigation"
import dynamic from "next/dynamic"
import { toast } from "sonner"
import { RefreshCw } from "lucide-react"
import { useState } from "react"
import Link from "next/link"
import { BookOpen, Users, ChevronRight, Plus } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { buildInstructorApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import { CampStatusBadge } from "@/components/summer-camp/CampPublishControls"
import { FacultyIntegratedToolbar } from "@/components/instructor/dashboard-v2/FacultyIntegratedToolbar"
import { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"

import { FACULTY_DASHBOARD_BASE } from "@/lib/faculty-portal-nav-config"

import { cn } from "@/lib/utils"

const Canvas = dynamic(
  () => import("@/components/instructor/lectures/lecture-canvas").then((m) => m.LectureCanvas),
  { loading: () => <Skeleton className="h-40 rounded-xl" /> },
)
export function InstructorSummerCampHub() {
  const { solid } = facultyEmbedChrome("summer-camp")
  const canvas = useSearchParams().get("tab") === "ecourses"
  const client = useQueryClient(),
    scope = campKey()
  const programs = useQuery(campQuery<{ camps: CampRow[] }>("camps"))
  const tracks = useQuery(tracksQuery())
  const camps = programs.data?.camps ?? [],
    trainings = tracks.data?.trainings ?? []
  const load = () => client.invalidateQueries({ queryKey: scope })
  const [filter, setFilter] = useState("all")
  const [page, setPage] = useState(1)
  const [programPage, setProgramPage] = useState(1)
  const [pending, confirm] = useState<{
    kind: "camps" | "trainings"
    id: number
    title: string
    status: string
  } | null>(null)
  const [seed, setSeed] = useState("")
  const [campDialogOpen, setCampDialogOpen] = useState(false)
  const [trainingDialogOpen, setTrainingDialogOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")

  const [campForm, setCampForm] = useState({
    title: "",
    description: "",
    start_date: "",
    end_date: "",
  })
  const [trainingForm, setTrainingForm] = useState({
    camp_id: "",
    title: "",
    description: "",
  })

  const headers = () => ({
    ...buildInstructorApiHeaders(),
    "Content-Type": "application/json",
  })

  const ownedCamps = camps.filter((c) => c.is_owner)
  const query = search.trim().toLowerCase()
  const filteredCamps = ownedCamps.filter((c) => c.title.toLowerCase().includes(query))
  const filteredTrainings = trainings.filter(
    (t) =>
      (filter === "all" || String(t.camp_id) === filter) &&
      (t.title + " " + t.camp_title).toLowerCase().includes(query),
  )
  const current = Math.min(page, Math.max(1, Math.ceil(filteredTrainings.length / 8)))
  const programCurrent = Math.min(programPage, Math.max(1, Math.ceil(filteredCamps.length / 4)))
  function startTrack(title = "", id = ownedCamps.length === 1 ? String(ownedCamps[0].id) : "") {
    setError("")
    setTrainingForm({ title, camp_id: id, description: "" })
    setTrainingDialogOpen(true)
  }
  function startProgram(title = "") {
    setSeed(title)
    setError("")
    setCampDialogOpen(true)
  }
  const createCamp = async () => {
    if (!campForm.title.trim() || saving) return
    if (campForm.start_date && campForm.end_date && campForm.end_date < campForm.start_date) {
      setError("End date must be on or after the start date.")
      return
    }
    setSaving(true)
    setError("")
    try {
      const res = await instructorApiFetch("/api/instructor/summer-camp/camps", {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({
          title: campForm.title,
          description: campForm.description || null,
          start_date: campForm.start_date || null,
          end_date: campForm.end_date || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to create camp")
      setCampDialogOpen(false)
      setCampForm({ title: "", description: "", start_date: "", end_date: "" })
      await load()
      const camp = data.camp as { id: number }
      startTrack(seed, String(camp.id))
      setSeed("")
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create camp")
    } finally {
      setSaving(false)
    }
  }

  const createTraining = async () => {
    if (saving || !trainingForm.camp_id || !trainingForm.title.trim()) return
    setSaving(true)
    setError("")
    try {
      const res = await instructorApiFetch("/api/instructor/summer-camp/trainings", {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({
          camp_id: Number(trainingForm.camp_id),
          title: trainingForm.title,
          description: trainingForm.description || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to create training")
      setTrainingDialogOpen(false)
      setPage(1)
      setSearch("")
      setFilter("all")
      toast.success("Draft track created")
      setTrainingForm({ camp_id: "", title: "", description: "" })
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create training")
    } finally {
      setSaving(false)
    }
  }

  async function changeStatus() {
    if (!pending || saving) return
    setSaving(true)
    setError("")
    try {
      const { kind, id, status } = pending
      await campWrite(kind, "PATCH", { [kind === "camps" ? "camp_id" : "training_id"]: id, status })
      confirm(null)
      toast.success(status === "published" ? "Published" : "Moved to drafts")
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed")
    } finally {
      setSaving(false)
    }
  }
  const busy = programs.isFetching || tracks.isFetching
  const secondary = "text-[var(--cc-text-secondary)]"
  const list =
    "overflow-hidden rounded-2xl border border-[var(--border)] [&>*+*]:border-t [&>*+*]:border-[color-mix(in_srgb,var(--cc-text)_10%,transparent)]"
  const row =
    "flex flex-wrap items-center gap-3 p-3 sm:p-4 transition-colors hover:bg-[color-mix(in_srgb,var(--cc-text)_4%,transparent)]"
  const action = (kind: "camps" | "trainings", item: { id: number; status: string; title: string }) => (
    <Button
      size="sm"
      variant="outline"
      className="h-8 rounded-lg shadow-none"
      disabled={saving}
      onClick={() => {
        setError("")
        confirm({
          kind,
          id: item.id,
          title: item.title,
          status: item.status === "published" ? "draft" : "published",
        })
      }}
    >
      {item.status === "published" ? "Unpublish" : "Publish"}
    </Button>
  )
  if (programs.isError || tracks.isError)
    return (
      <div role="alert" className="p-4 text-sm">
        Could not load Summer Camp.{" "}
        <Button variant="outline" onClick={() => void load()}>
          Retry
        </Button>
      </div>
    )
  if (programs.isLoading || tracks.isLoading)
    return (
      <div className="space-y-3" aria-label="Loading Summer Camp">
        <Skeleton className="h-10 w-48" />
        {[1, 2, 3].map((n) => (
          <Skeleton key={n} className="h-24 rounded-xl" />
        ))}
      </div>
    )
  return (
    <div className="space-y-5 text-[var(--cc-text)]">
      {canvas ? (
        <Canvas
          camp
          rows={trainings}
          copy={({ title }) => (ownedCamps.length ? startTrack(title) : startProgram(title))}
        />
      ) : (
        <>
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-semibold tracking-tight">Summer Camp</h1>
              <p className={cn("mt-1 text-sm", secondary)}>
                {camps.length} programs · {trainings.filter((t) => t.status === "published").length} published
                tracks · {trainings.filter((t) => t.status === "draft").length} drafts
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Button size="sm" variant="outline" onClick={() => startProgram()}>
                New program
              </Button>
              <Button size="sm" className={solid} disabled={!ownedCamps.length} onClick={() => startTrack()}>
                <Plus className="size-4" />
                Add track
              </Button>
            </div>
          </header>
          <FacultyIntegratedToolbar
            moduleId="summer-camp"
            embedded
            wrapControls
            searchFill
            search={search}
            searchPlaceholder="Search programs or tracks"
            onSearchChange={(v) => {
              setSearch(v)
              setPage(1)
              setProgramPage(1)
            }}
            onSearchClear={() => {
              setSearch("")
              setPage(1)
              setProgramPage(1)
            }}
            filters={
              <Select
                value={filter}
                onValueChange={(v) => {
                  setFilter(v)
                  setPage(1)
                }}
              >
                <SelectTrigger aria-label="Filter by program" className="w-44 max-w-full h-9 shadow-none">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All programs</SelectItem>
                  {camps.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {c.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            }
            trailing={
              <Button
                size="sm"
                variant="outline"
                aria-label="Refresh Summer Camp"
                disabled={busy}
                onClick={() => void load()}
              >
                <RefreshCw className={cn("size-4", busy && "animate-spin")} />
              </Button>
            }
          />
          {filter === "all" && filteredCamps.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-sm font-semibold">My programs</h2>
              <div className={list}>
                {filteredCamps.slice((programCurrent - 1) * 4, programCurrent * 4).map((c) => (
                  <div key={c.id} className={row}>
                    <button
                      type="button"
                      className="min-w-0 flex-1 basis-40 text-left text-sm hover:underline"
                      onClick={() => {
                        setFilter(String(c.id))
                        setPage(1)
                        setSearch("")
                      }}
                    >
                      <strong className="block break-words font-semibold">{c.title}</strong>
                      <span className={cn("mt-1 block text-xs", secondary)}>
                        {c.training_count} {Number(c.training_count) === 1 ? "track" : "tracks"} ·{" "}
                        {c.enrollment_count} campers
                      </span>
                    </button>
                    <CampStatusBadge status={c.status} />
                    {c.status === "draft" && action("camps", c)}
                  </div>
                ))}
              </div>
              <LecturePagination
                count={filteredCamps.length}
                size={4}
                page={programCurrent}
                change={setProgramPage}
                label="Programs"
              />
            </section>
          )}
          <section className="space-y-2">
            <h2 className="text-sm font-semibold">
              Training tracks <span className={secondary}>({filteredTrainings.length})</span>
            </h2>
            <div className={list}>
              {!filteredTrainings.length && (
                <p className={cn("p-6 text-center text-sm", secondary)}>
                  {query || filter !== "all"
                    ? "No tracks match this filter."
                    : "Create a program and add your first training track."}
                </p>
              )}
              {filteredTrainings.slice((current - 1) * 8, current * 8).map((t) => (
                <div className={row} key={t.id}>
                  <Link
                    prefetch={false}
                    className="flex min-w-0 flex-1 basis-52 items-center gap-3 text-sm"
                    href={FACULTY_DASHBOARD_BASE + "/summer-camp/training/" + t.id}
                  >
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--cc-accent-soft)]">
                      <BookOpen className="size-4 text-[var(--primary)]" />
                    </span>
                    <div className="min-w-0">
                      <strong className="block break-words font-semibold hover:underline">{t.title}</strong>
                      <span className={cn("mt-1 flex flex-wrap items-center gap-1.5 text-xs", secondary)}>
                        <Users size={13} />
                        {t.enrollment_count} enrolled · {t.camp_title}
                        {t.camp_status === "draft" ? " (draft)" : ""}
                      </span>
                    </div>
                    <ChevronRight className="ml-auto size-4 shrink-0" />
                  </Link>
                  <CampStatusBadge status={t.status} />
                  {t.is_camp_owner && action("trainings", t)}
                </div>
              ))}
            </div>
            <LecturePagination
              count={filteredTrainings.length}
              size={8}
              page={current}
              change={setPage}
              label="Training tracks"
            />
          </section>
        </>
      )}
      <Dialog
        open={!!pending}
        onOpenChange={(open) => {
          if (!open && !saving) confirm(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {pending?.status === "published" ? "Publish" : "Unpublish"} {pending?.title}?
            </DialogTitle>
            <DialogDescription>
              {pending?.status === "published"
                ? "This changes visibility for campers."
                : "This returns the track to draft status."}
            </DialogDescription>
          </DialogHeader>
          {error && <p role="alert">{error}</p>}
          <DialogFooter>
            <Button variant="outline" disabled={saving} onClick={() => confirm(null)}>
              Cancel
            </Button>
            <Button disabled={saving} className={solid} onClick={() => void changeStatus()}>
              {saving ? "Updating…" : "Confirm"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={campDialogOpen} onOpenChange={setCampDialogOpen}>
        <DialogContent className="rounded-2xl max-w-md max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create summer program</DialogTitle>
            <DialogDescription>
              A program groups one or more training tracks campers can enroll in.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="camp-program-title">Program title</Label>
              <Input
                id="camp-program-title"
                value={campForm.title}
                onChange={(e) => setCampForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Summer Camp 2026"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="camp-description">Description</Label>
              <Textarea
                id="camp-description"
                value={campForm.description}
                onChange={(e) => setCampForm((f) => ({ ...f, description: e.target.value }))}
                rows={3}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="camp-start-date">Start date</Label>
                <Input
                  id="camp-start-date"
                  type="date"
                  value={campForm.start_date}
                  onChange={(e) => setCampForm((f) => ({ ...f, start_date: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="camp-end-date">End date</Label>
                <Input
                  id="camp-end-date"
                  type="date"
                  value={campForm.end_date}
                  onChange={(e) => setCampForm((f) => ({ ...f, end_date: e.target.value }))}
                />
              </div>
            </div>
            {error ? <p className="text-sm text-red-700 dark:text-red-300">{error}</p> : null}
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={saving} onClick={() => setCampDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              className={cn("rounded-lg", solid)}
              onClick={() => void createCamp()}
              disabled={saving || !campForm.title.trim()}
            >
              {saving ? "Creating…" : "Create program"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={trainingDialogOpen} onOpenChange={setTrainingDialogOpen}>
        <DialogContent className="rounded-2xl max-w-md max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add training track</DialogTitle>
            <DialogDescription>
              Published tracks appear on the public summer camp page for camper enrollment.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label>Summer program</Label>
              <Select
                value={trainingForm.camp_id}
                onValueChange={(v) => setTrainingForm((f) => ({ ...f, camp_id: v }))}
              >
                <SelectTrigger aria-label="Summer program" className="w-full">
                  <SelectValue placeholder="Select a program you created" />
                </SelectTrigger>
                <SelectContent>
                  {ownedCamps.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {c.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="camp-track-title">Track title</Label>
              <Input
                id="camp-track-title"
                value={trainingForm.title}
                onChange={(e) => setTrainingForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="AI & Edge Computing"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="camp-description">Description</Label>
              <Textarea
                id="camp-description"
                value={trainingForm.description}
                onChange={(e) => setTrainingForm((f) => ({ ...f, description: e.target.value }))}
                rows={3}
              />
            </div>
            {error ? <p className="text-sm text-red-700 dark:text-red-300">{error}</p> : null}
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={saving} onClick={() => setTrainingDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              className={cn("rounded-lg", solid)}
              onClick={() => void createTraining()}
              disabled={saving || !trainingForm.camp_id || !trainingForm.title.trim()}
            >
              {saving ? "Creating…" : "Create track"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
