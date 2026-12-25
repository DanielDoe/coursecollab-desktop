"use client"

import { useRefreshLibrary } from "./use-library"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"

import { PlayerTitle } from "./capture-studio"
import { BookOpen as GuideIcon, TextQuote as TranscriptIcon, Download as ExportIcon } from "lucide-react"
import { LectureTutor } from "./lecture-tutor"
import { motion } from "framer-motion"
import {
  ChevronLeft,
  Copy,
  Download,
  Loader2,
  Mic,
  NotebookPen,
  Upload,
  Save,
  Share2,
  Trash2,
  Users,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ClassmateShareDialog } from "@/components/student/digital-notes/classmate-share-dialog"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { NotetakerKeyPoints } from "@/lib/ai-notetaker-process"
import { notetakerNavigationTitle } from "@/lib/ai-notetaker-auto-title"
import { requestMicrophone } from "./microphone"
import { createAudioMediaRecorder } from "@/lib/mediarecorder-audio-mime"
import { getNotetakerRecordingAudioConstraints } from "@/lib/notetaker-recording-audio"
import { createNotetakerMicGainBridge } from "@/lib/notetaker-mic-gain"
import { useMicLevelMeter } from "@/hooks/use-mic-level-meter"
import { LiveSpeechCaptions } from "@/components/ai-notetaker/live-speech-captions"
import { NotetakerFloatingRecordBar } from "@/components/ai-notetaker/notetaker-floating-record-bar"
import { useNotetakerStudent } from "@/hooks/use-notetaker-student"
import { notetakerAuthHeaders } from "@/lib/notetaker-client"
import { formatNotetakerNoteBody, formatNotetakerShareText } from "@/lib/notetaker-export"
import { getStudentAuthHeaders, resolveStudentSection, studentApiFetch } from "@/lib/auth"
import { buildStudentScopedSearchParams, getStudentDatabaseId } from "@/lib/student-session-ids"
import {
  notetakerBorder,
  notetakerCardBg,
  notetakerText,
  notetakerTextMuted,
  notetakerTheme,
} from "@/lib/ai-notetaker-ui-theme"
import { cn } from "@/lib/utils"
import { toast } from "@/lib/app-toast"
import { useDashboardV2 } from "@/components/student/dashboard-v2/DashboardV2Context"

type RosterStudent = {
  id: number
  full_name: string
}

type Note = {
  id: number
  slug: string
  title: string
  course_name: string | null
  lecture_date: string | null
  audio_storage_key: string | null
  audio_mime: string | null
  duration_seconds: number | null
  transcript: string | null
  summary: string | null
  key_points: unknown
  processing_status: string
  failure_reason: string | null
  created_at: string
}

type Limits = {
  tier: string
  maxNoteDurationMinutes: number
  chatEnabled: boolean
  transcriptionMinutes: number
  maxNotesPerMonth: number
}

export function NotetakerNoteDetail({ noteRef }: { noteRef: string }) {
  const [showChat, setShowChat] = useState(false)
  const [captions, setCaptions] = useState(false)
  const { setAiNotetakerBreadcrumbTitle } = useDashboardV2()
  const { studentDbId, navPath, goTo, replaceTo } = useNotetakerStudent()
  const mounted = useRef(false)
  const [starting, setStarting] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const recordingMeterStreamRef = useRef<MediaStream | null>(null)
  const rawMicStreamRef = useRef<MediaStream | null>(null)
  const micGainReleaseRef = useRef<(() => void) | null>(null)
  const pathNoteRef = useRef<Note | null>(null)

  const [note, setNote] = useState<Note | null>(null)
  const [limits, setLimits] = useState<Limits | null>(null)
  const [accessDeniedMessage, setAccessDeniedMessage] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [savingMeta, setSavingMeta] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [title, setTitle] = useState("")
  const [course, setCourse] = useState("")
  const [lectureDate, setLectureDate] = useState("")

  const [recording, setRecording] = useState(false)
  const [recordingMeterStream, setRecordingMeterStream] = useState<MediaStream | null>(null)
  const [paused, setPaused] = useState(false)
  const [supportsPause, setSupportsPause] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const maxRecordingSecondsRef = useRef(90 * 60)
  const stopRecordingRef = useRef<(durationOverride?: number) => Promise<void>>(async () => {})

  const resolvedRecordingMeterStream = recordingMeterStream ?? recordingMeterStreamRef.current
  const recordingMicLevel = useMicLevelMeter(
    resolvedRecordingMeterStream,
    recording && !paused && Boolean(resolvedRecordingMeterStream),
  )

  const [chatMessages, setChatMessages] = useState<{ role: "user" | "assistant"; text: string }[]>([])
  const [chatInput, setChatInput] = useState("")
  const [chatSending, setChatSending] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [infoDialog, setInfoDialog] = useState<{ title: string; description: string } | null>(null)
  const [pendingAudioSave, setPendingAudioSave] = useState<{
    blob: Blob
    durationSec: number
    fileName: string
  } | null>(null)
  const [audioSaveTitle, setAudioSaveTitle] = useState("")
  const [movedDigitalNoteId, setMovedDigitalNoteId] = useState<number | null>(null)
  const [moving, setMoving] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [shareLoading, setShareLoading] = useState(false)
  const [shareSaving, setShareSaving] = useState(false)
  const [roster, setRoster] = useState<RosterStudent[]>([])
  const [selectedShareIds, setSelectedShareIds] = useState<number[]>([])
  const [unsavedDialogOpen, setUnsavedDialogOpen] = useState(false)
  const [exporting, setExporting] = useState(false)
  const allowLeaveRef = useRef(false)

  const refresh = useRefreshLibrary(studentDbId)
  pathNoteRef.current = note

  const pathSegmentEncoded = useCallback(
    () => encodeURIComponent((pathNoteRef.current?.slug as string | undefined) ?? noteRef),
    [noteRef],
  )

  const [loadFailed, setLoadFailed] = useState(false)
  const [retry, setRetry] = useState(0)
  const fetchNote = useCallback(
    async (poll = false): Promise<boolean> => {
      if (!studentDbId) return false
      const res = await fetch(
        `/api/student/ai-notetaker/${pathSegmentEncoded()}?studentDatabaseId=${encodeURIComponent(studentDbId)}`,
        { headers: notetakerAuthHeaders(studentDbId), cache: "no-store", signal: AbortSignal.timeout(20000) },
      )
      const data = await res.json()
      if (res.status === 403 && (data.code === "NOTETAKER_TIER" || data.error)) {
        setAccessDeniedMessage(data.error || "This feature requires Explorer or Trailblazer.")
        return false
      }
      if (!res.ok) throw new Error(data.error || "Failed")
      setAccessDeniedMessage(null)
      const n = data.note as Note
      setNote(n)
      setLimits(data.limits as Limits)
      if (poll) return true
      setTitle(n.title || "")
      setCourse(n.course_name || "")
      setLectureDate(n.lecture_date ? String(n.lecture_date).slice(0, 10) : "")
      if (n.slug && n.slug !== noteRef) {
        replaceTo(`/student/dashboard-v2/ai-notetaker/${encodeURIComponent(n.slug)}`)
      }
      return true
    },
    [noteRef, studentDbId, replaceTo, pathSegmentEncoded],
  )

  useEffect(() => {
    if (!studentDbId) return
    let cancelled = false
    ;(async () => {
      setLoadFailed(false)
      setLoading(true)
      try {
        const ok = await fetchNote()
        if (!ok && !cancelled) return
      } catch {
        if (!cancelled) setLoadFailed(true)
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [studentDbId, fetchNote, retry])

  useEffect(() => {
    if (!note || !studentDbId) return
    if (note.processing_status !== "transcribing" && note.processing_status !== "summarizing") return
    let pending = false
    const t = setInterval(() => {
      if (pending || document.hidden) return
      pending = true
      void fetchNote(true)
        .catch(() => {})
        .finally(() => {
          pending = false
        })
    }, 3000)
    return () => clearInterval(t)
  }, [note?.processing_status, studentDbId, fetchNote, note, noteRef])

  useEffect(() => {
    maxRecordingSecondsRef.current = (limits?.maxNoteDurationMinutes ?? 90) * 60
  }, [limits?.maxNoteDurationMinutes])

  useEffect(() => {
    if (accessDeniedMessage) {
      setAiNotetakerBreadcrumbTitle(null)
      return
    }
    if (!note) return
    setAiNotetakerBreadcrumbTitle(notetakerNavigationTitle(note.id, title, note.title))
    return () => setAiNotetakerBreadcrumbTitle(null)
  }, [accessDeniedMessage, note, title, setAiNotetakerBreadcrumbTitle])

  useEffect(() => {
    if (typeof document === "undefined" || !note || accessDeniedMessage) return
    document.title = `${notetakerNavigationTitle(note.id, title, note.title)} · AI Notetaker`
  }, [note, title, accessDeniedMessage])

  const isMetaDirty = useMemo(() => {
    if (!note) return false
    return (
      title.trim() !== (note.title || "").trim() ||
      course.trim() !== (note.course_name || "").trim() ||
      lectureDate !== String(note.lecture_date || "").slice(0, 10)
    )
  }, [note, title, course, lectureDate])

  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!isMetaDirty || allowLeaveRef.current) return
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("beforeunload", onBeforeUnload)
    return () => window.removeEventListener("beforeunload", onBeforeUnload)
  }, [isMetaDirty])

  const saveMeta = async (): Promise<boolean> => {
    if (!studentDbId) return false
    setSavingMeta(true)
    try {
      const res = await fetch(
        `/api/student/ai-notetaker/${pathSegmentEncoded()}?studentDatabaseId=${encodeURIComponent(studentDbId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: title.trim() || "Untitled lecture",
            course_name: course.trim() || null,
            lecture_date: lectureDate || null,
          }),
        },
      )
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(typeof data.error === "string" ? data.error : "Could not save details")
      }
      if (data.note?.slug && data.note.slug !== noteRef) {
        replaceTo(`/student/dashboard-v2/ai-notetaker/${encodeURIComponent(data.note.slug)}`)
      }
      setNote(data.note)
      setTitle(data.note.title)
      setCourse(data.note.course_name ?? "")
      void refresh()
      toast.success("Details saved")
      return true
    } catch (e: unknown) {
      setInfoDialog({
        title: "Could not save",
        description: e instanceof Error ? e.message : "Something went wrong while saving.",
      })
      return false
    } finally {
      setSavingMeta(false)
    }
  }

  const leaveToHome = useCallback(() => {
    allowLeaveRef.current = true
    goTo("/student/dashboard-v2/ai-notetaker")
  }, [goTo])

  const requestLeaveHome = useCallback(() => {
    if (!isMetaDirty || allowLeaveRef.current) {
      leaveToHome()
      return
    }
    setUnsavedDialogOpen(true)
  }, [isMetaDirty, leaveToHome])

  const ensureDigitalNote = useCallback(async (): Promise<number> => {
    if (!note) throw new Error("Note not loaded")
    if (movedDigitalNoteId) return movedDigitalNoteId
    const bodyText = formatNotetakerNoteBody({
      ...note,
      course_name: course.trim() || note.course_name,
      lecture_date: lectureDate || note.lecture_date,
      summary: note.summary,
      transcript: note.transcript,
      key_points: note.key_points,
    })
    const res = await studentApiFetch("/api/student/digital-notes", {
      method: "POST",
      headers: {
        ...getStudentAuthHeaders(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        title: title.trim() || note.title,
        bodyText,
      }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || "Could not save to My Notes")
    const digitalId = Number(data.note?.id)
    if (!Number.isFinite(digitalId)) throw new Error("Could not save to My Notes")
    setMovedDigitalNoteId(digitalId)
    return digitalId
  }, [note, movedDigitalNoteId, title, course, lectureDate])

  const moveToMyNotes = useCallback(async () => {
    if (!note) return
    if (note.processing_status !== "completed") {
      toast.error("Still processing", {
        description: "Wait until transcription and summarization finish.",
      })
      return
    }
    setMoving(true)
    try {
      const digitalId = await ensureDigitalNote()
      toast.success("Saved in My Notes")
      goTo(`/student/dashboard-v2/notes?noteId=${digitalId}`)
    } catch (err: unknown) {
      toast.error("Copy failed", {
        description: err instanceof Error ? err.message : "Could not save to My Notes.",
      })
    } finally {
      setMoving(false)
    }
  }, [note, ensureDigitalNote, goTo])

  const exportNoteText = useCallback(
    async (mode: "copy" | "download") => {
      if (!note || note.processing_status !== "completed") {
        toast.error("Still processing", { description: "Notes aren't ready to export yet." })
        return
      }
      setExporting(true)
      try {
        const text = formatNotetakerShareText(title.trim() || note.title, {
          ...note,
          course_name: course.trim() || note.course_name,
          lecture_date: lectureDate || note.lecture_date,
        })
        if (mode === "copy") {
          await navigator.clipboard.writeText(text)
          toast.success("Copied to clipboard")
          return
        }
        const blob = new Blob([text], { type: "text/plain;charset=utf-8" })
        const url = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = `${(title.trim() || note.title || "lecture-note").replace(/[^\w\-]+/g, "_").slice(0, 80)}.txt`
        a.click()
        URL.revokeObjectURL(url)
        toast.success("Download started")
      } catch (err: unknown) {
        toast.error("Export failed", {
          description: err instanceof Error ? err.message : undefined,
        })
      } finally {
        setExporting(false)
      }
    },
    [note, title, course, lectureDate],
  )

  const openClassmateShare = useCallback(async () => {
    if (!note) return
    if (note.processing_status !== "completed") {
      toast.error("Still processing", { description: "Notes aren't ready to share yet." })
      return
    }
    setShareOpen(true)
    setShareLoading(true)
    try {
      const digitalId = movedDigitalNoteId
      const studentDatabaseId = Number(getStudentDatabaseId() ?? 0)
      const rosterParams = buildStudentScopedSearchParams({
        section: resolveStudentSection(),
      })
      const [rosterRes, sharesRes] = await Promise.all([
        studentApiFetch(`/api/student/roster?${rosterParams}`),
        digitalId
          ? studentApiFetch(`/api/student/digital-notes/${digitalId}/share`, {
              headers: getStudentAuthHeaders(),
            })
          : null,
      ])
      const rosterData = await rosterRes.json()
      const sharesData = sharesRes ? await sharesRes.json() : { shares: [] }
      if (!rosterRes.ok) throw new Error(rosterData.error || "Failed to load classmates")
      if (sharesRes && !sharesRes.ok) throw new Error(sharesData.error || "Failed to load shares")
      setRoster(
        ((rosterData.students || []) as RosterStudent[]).filter(
          (student) => student.id !== studentDatabaseId,
        ),
      )
      setSelectedShareIds(
        ((sharesData.shares || []) as Array<{ studentDatabaseId: number }>).map(
          (share) => share.studentDatabaseId,
        ),
      )
    } catch (err: unknown) {
      setShareOpen(false)
      toast.error("Share failed", {
        description: err instanceof Error ? err.message : "Could not load classmates.",
      })
    } finally {
      setShareLoading(false)
    }
  }, [note, movedDigitalNoteId])

  const saveClassmateShares = useCallback(async () => {
    if (!movedDigitalNoteId && !selectedShareIds.length) return
    setShareSaving(true)
    try {
      const digitalId = await ensureDigitalNote()
      const res = await studentApiFetch(`/api/student/digital-notes/${digitalId}/share`, {
        method: "PUT",
        headers: {
          ...getStudentAuthHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ studentDatabaseIds: selectedShareIds }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Share update failed")
      toast.success(
        selectedShareIds.length > 0
          ? `Shared with ${selectedShareIds.length} classmate${selectedShareIds.length === 1 ? "" : "s"}`
          : "Sharing removed",
      )
      setShareOpen(false)
    } catch (err: unknown) {
      toast.error("Share failed", {
        description: err instanceof Error ? err.message : "Try again.",
      })
    } finally {
      setShareSaving(false)
    }
  }, [movedDigitalNoteId, selectedShareIds, ensureDigitalNote])

  const deleteNote = async () => {
    if (!studentDbId) return
    setDeleteDialogOpen(false)
    setDeleting(true)
    try {
      const res = await fetch(
        `/api/student/ai-notetaker/${pathSegmentEncoded()}?studentDatabaseId=${encodeURIComponent(studentDbId)}`,
        { method: "DELETE" },
      )
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || "Delete failed")
      }
      void refresh()
      goTo("/student/dashboard-v2/ai-notetaker")
    } catch (e: unknown) {
      setInfoDialog({
        title: "Could not delete",
        description: e instanceof Error ? e.message : "Delete failed",
      })
    } finally {
      setDeleting(false)
    }
  }

  const uploadBlob = useCallback(
    async (blob: Blob, durationSec: number, fileName = "lecture.webm", displayTitle?: string) => {
      if (!studentDbId) return
      setProcessing(true)
      const trimmedTitle = displayTitle?.trim()
      try {
        const fd = new FormData()
        fd.append("studentDatabaseId", studentDbId)
        fd.append("file", blob, fileName)
        fd.append("durationSeconds", String(durationSec))
        if (trimmedTitle) fd.append("displayTitle", trimmedTitle.slice(0, 200))
        const res = await studentApiFetch(`/api/student/ai-notetaker/${pathSegmentEncoded()}/audio`, {
          method: "POST",
          body: fd,
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || "Upload failed")
        setPendingAudioSave(null)
        setChatMessages([])
        setNote(data.note as Note)
        const saved = data.note as Note
        if (trimmedTitle) setTitle(String((saved as Note).title ?? trimmedTitle))
        toast.success("Audio saved", {
          description: "Your transcript and study guide are ready.",
        })
        if (saved?.slug && saved.slug !== noteRef) {
          replaceTo(`/student/dashboard-v2/ai-notetaker/${encodeURIComponent(saved.slug)}`)
        }
      } catch (e: unknown) {
        setInfoDialog({
          title: "Upload failed",
          description: e instanceof Error ? e.message : "We could not upload your audio. Please try again.",
        })
        await fetchNote()
      } finally {
        setProcessing(false)
        void refresh()
      }
    },
    [studentDbId, noteRef, fetchNote, replaceTo, pathSegmentEncoded, refresh],
  )

  const confirmAudioSave = async () => {
    const p = pendingAudioSave
    if (processing || !p || !studentDbId) return
    const t = audioSaveTitle.trim()
    if (!t) {
      toast.error("Enter a name for this lecture.")
      return
    }
    try {
      await uploadBlob(p.blob, p.durationSec, p.fileName, t)
    } catch (e: unknown) {
      setInfoDialog({
        title: "Could not save",
        description: e instanceof Error ? e.message : "Something went wrong.",
      })
    }
  }

  const discardAudioSave = () => {
    setPendingAudioSave(null)
    setAudioSaveTitle("")
  }

  const stopRecording = useCallback(
    async (durationOverride?: number) => {
      const mr = mediaRecorderRef.current
      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
      if (!mr) return
      const dur = durationOverride ?? seconds
      setRecording(false)
      recordingMeterStreamRef.current = null
      setRecordingMeterStream(null)
      setPaused(false)
      setSupportsPause(false)
      const blob = await new Promise<Blob>((resolve) => {
        mr.onstop = () => {
          mr.stream.getTracks().forEach((t) => t.stop())
          micGainReleaseRef.current?.()
          micGainReleaseRef.current = null
          rawMicStreamRef.current?.getTracks().forEach((t) => {
            try {
              t.stop()
            } catch {
              /* ignore */
            }
          })
          rawMicStreamRef.current = null
          resolve(new Blob(chunksRef.current, { type: mr.mimeType || "audio/webm" }))
        }
        mr.stop()
      })
      mediaRecorderRef.current = null
      setSeconds(0)
      setPendingAudioSave({
        blob,
        durationSec: dur,
        fileName: blob.type.includes("mp4") ? "lecture.m4a" : "lecture.webm",
      })
      setAudioSaveTitle(title.trim() || "Lecture")
    },
    [seconds, title],
  )

  stopRecordingRef.current = stopRecording

  useEffect(() => {
    if (!recording || paused) {
      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
      return
    }
    timerRef.current = setInterval(() => {
      setSeconds((s) => {
        const next = s + 1
        const cap = maxRecordingSecondsRef.current
        if (next >= cap) {
          if (timerRef.current) {
            clearInterval(timerRef.current)
            timerRef.current = null
          }
          queueMicrotask(() => void stopRecordingRef.current(cap))
          return cap
        }
        return next
      })
    }, 1000)
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
    }
  }, [recording, paused])

  const togglePause = () => {
    const mr = mediaRecorderRef.current
    if (!mr || !supportsPause) return
    try {
      if (paused) {
        mr.resume()
        setPaused(false)
      } else {
        mr.pause()
        setPaused(true)
      }
    } catch {
      setInfoDialog({
        title: "Pause unavailable",
        description: "Your browser may not support pausing this recording format.",
      })
    }
  }

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      if (timerRef.current) clearInterval(timerRef.current)
      const mr = mediaRecorderRef.current
      if (mr && mr.state !== "inactive") mr.stop()
      mr?.stream.getTracks().forEach((t) => t.stop())
      rawMicStreamRef.current?.getTracks().forEach((t) => t.stop())
      micGainReleaseRef.current?.()
    }
  }, [])
  const startRecording = async () => {
    if (starting || mediaRecorderRef.current) return
    setStarting(true)
    let rawStream: MediaStream | null = null
    try {
      rawStream = await requestMicrophone(getNotetakerRecordingAudioConstraints())
      if (!mounted.current) {
        rawStream.getTracks().forEach((t) => t.stop())
        return
      }
      rawMicStreamRef.current = rawStream
      const { gainedStream, release } = await createNotetakerMicGainBridge(rawStream)
      if (!mounted.current) {
        release()
        return
      }
      micGainReleaseRef.current = release
      recordingMeterStreamRef.current = gainedStream
      setRecordingMeterStream(gainedStream)
      const mr = createAudioMediaRecorder(gainedStream)
      chunksRef.current = []
      let bytes = 0
      mr.ondataavailable = (e) => {
        if (!e.data.size) return
        chunksRef.current.push(e.data)
        bytes += e.data.size
        // Some browsers ignore the requested bit rate. Leave room for the final chunk.
        if (bytes >= 24 * 1024 * 1024 && mr.state === "recording" && mounted.current) {
          toast.info("Recording stopped near the upload limit. Review your audio before saving.")
          void stopRecordingRef.current()
        }
      }
      mr.start(800)
      mediaRecorderRef.current = mr
      setSupportsPause(typeof mr.pause === "function")
      setPaused(false)
      setRecording(true)
      setSeconds(0)
    } catch (e: unknown) {
      micGainReleaseRef.current?.()
      micGainReleaseRef.current = null
      rawStream?.getTracks().forEach((t) => t.stop())
      rawMicStreamRef.current = null
      recordingMeterStreamRef.current = null
      setRecordingMeterStream(null)
      const name = e && typeof e === "object" && "name" in e ? String((e as Error).name) : ""
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setInfoDialog({
          title: "Microphone blocked",
          description:
            "Allow microphone access for this site in your browser settings, use HTTPS, or try uploading a file instead.",
        })
        return
      }
      if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setInfoDialog({
          title: "No microphone found",
          description: "Connect a microphone or use the upload option to add a recording file.",
        })
        return
      }
      setInfoDialog({
        title: "Could not start recording",
        description:
          e instanceof Error
            ? e.message
            : "Your browser may not support this format. Try Chrome, Edge, or upload an audio file.",
      })
    } finally {
      setStarting(false)
    }
  }

  const onPickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = ""
    if (!f) return
    const base =
      (f.name || "lecture")
        .replace(/\.[^/.]+$/, "")
        .replace(/[_-]+/g, " ")
        .trim() || "Uploaded lecture"
    setPendingAudioSave({ blob: f, durationSec: 0, fileName: f.name || "lecture.webm" })
    setAudioSaveTitle(base)
  }

  const sendChat = async () => {
    if (chatSending || !studentDbId || !chatInput.trim() || !limits?.chatEnabled) return
    const text = chatInput.trim()
    setChatInput("")
    setChatMessages((m) => [...m, { role: "user", text }])
    setChatSending(true)
    try {
      const res = await studentApiFetch(`/api/student/ai-notetaker/${pathSegmentEncoded()}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-student-database-id": studentDbId,
        },
        body: JSON.stringify({ message: text, history: chatMessages.slice(-6) }),
      })
      const data = await res.json()
      if (!res.ok) {
        setChatMessages((m) => [
          ...m,
          {
            role: "assistant",
            text: data.upgrade
              ? "Upgrade to Trailblazer to use AI chat with your lecture notes."
              : data.error || "Something went wrong.",
          },
        ])
        return
      }
      setChatMessages((m) => [...m, { role: "assistant", text: data.reply || "" }])
    } catch {
      setChatInput(text)
      setChatMessages((m) => m.slice(0, -1))
      toast.error("Couldn’t reach the tutor. Try again.")
    } finally {
      setChatSending(false)
    }
  }

  const audioSrc =
    studentDbId && note?.processing_status === "completed" && note.audio_storage_key
      ? `/api/student/ai-notetaker/${pathSegmentEncoded()}/audio?studentDatabaseId=${encodeURIComponent(studentDbId)}`
      : null

  const kp = useMemo((): NotetakerKeyPoints | null => {
    const raw = note?.key_points
    if (raw == null) return null
    if (typeof raw === "string") {
      try {
        return JSON.parse(raw) as NotetakerKeyPoints
      } catch {
        return null
      }
    }
    return raw as NotetakerKeyPoints
  }, [note?.key_points])

  if (accessDeniedMessage) {
    return (
      <div className="mx-auto max-w-lg space-y-6 py-12">
        <Button
          variant="ghost"
          size="sm"
          className="gap-2 rounded-full"
          asChild
          aria-label="Lecture library"
          data-notetaker-native-back
        >
          <Link href={navPath("/student/dashboard-v2/ai-notetaker")}>
            <ChevronLeft className="h-4 w-4" />
            Back to Learning Center
          </Link>
        </Button>
        <Card className={cn(notetakerTheme.page.border, notetakerTheme.page.softBg)}>
          <CardHeader>
            <CardTitle className={cn("text-lg", notetakerText)}>AI Notetaker</CardTitle>
            <CardDescription className={notetakerTextMuted}>{accessDeniedMessage}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild className={cn("rounded-full", notetakerTheme.page.cta)}>
              <Link href={navPath("/student/dashboard-v2/membership")}>View membership options</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (loadFailed)
    return (
      <div role="alert" className="space-y-3 rounded-2xl border bg-[var(--card)] p-6">
        <h2 className="font-semibold">Couldn’t open this lecture</h2>
        <p>Check your connection or return to your library to see available lectures.</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setRetry((n) => n + 1)}>Retry</Button>
          <Button variant="outline" onClick={leaveToHome}>
            Lecture library
          </Button>
        </div>
      </div>
    )
  if (loading || !note) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div
          role="status"
          aria-label="Loading lecture"
          className="h-72 w-full rounded-2xl bg-[var(--muted)] motion-safe:animate-pulse"
        />
      </div>
    )
  }

  const maxRecordingSec = maxRecordingSecondsRef.current

  const replacement = (
    <motion.div
      animate={
        recording && !paused
          ? {
              boxShadow: [
                "0 0 0 1px rgba(139, 92, 246, 0.35)",
                "0 0 0 6px rgba(99, 102, 241, 0.12)",
                "0 0 0 1px rgba(139, 92, 246, 0.35)",
              ],
            }
          : { boxShadow: "0 0 0 0px transparent" }
      }
      transition={{ duration: 2.2, repeat: recording && !paused ? Infinity : 0, ease: "easeInOut" }}
      className="rounded-2xl"
    >
      <Card className={cn(notetakerTheme.page.border, notetakerTheme.page.softBg)}>
        <CardHeader>
          <CardTitle className="text-lg">Audio</CardTitle>
          <CardDescription className="space-y-2">
            <span className="block">
              Record in the browser or upload a file (WebM, M4A, MP3). Your plan allows up to{" "}
              {limits?.maxNoteDurationMinutes ?? "—"} minutes per lecture.
            </span>
            <span className="block text-slate-600 dark:text-slate-400">
              Use the floating bar to pause or stop. Optional live captions work in Chrome or Edge on a
              computer (not Safari). After you stop we always run a full AI transcript and summary on the
              server.
            </span>
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,.webm,.mp3,.m4a,.wav"
            className="hidden"
            onChange={onPickFile}
          />
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            {!recording ? (
              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                <Button
                  type="button"
                  className={cn("h-10 rounded-xl gap-2 px-4 shadow-md", notetakerTheme.page.cta)}
                  onClick={() => void startRecording()}
                  disabled={
                    starting ||
                    processing ||
                    note.processing_status === "transcribing" ||
                    note.processing_status === "summarizing"
                  }
                >
                  <Mic className="h-4 w-4" />
                  {starting ? "Connecting…" : "Start recording"}
                </Button>
              </motion.div>
            ) : null}
            <Button
              variant="outline"
              className="h-10 rounded-xl gap-2 px-4"
              onClick={() => fileInputRef.current?.click()}
              disabled={
                starting ||
                processing ||
                recording ||
                note.processing_status === "transcribing" ||
                note.processing_status === "summarizing"
              }
            >
              <Upload className="h-4 w-4" />
              Upload file
            </Button>
            {processing && (
              <motion.span
                className="flex items-center gap-2 text-sm text-indigo-800 dark:text-indigo-200"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                <Loader2 className="h-4 w-4 animate-spin" />
                Transcribing &amp; summarizing… this can take a few minutes.
              </motion.span>
            )}
          </div>
          {!recording && (
            <label className="text-sm">
              <input type="checkbox" checked={captions} onChange={(e) => setCaptions(e.target.checked)} />{" "}
              Live captions may send speech to your browser’s recognition service.
            </label>
          )}
          {recording && captions ? (
            <LiveSpeechCaptions
              active={recording && !paused}
              className="w-full"
              meterStream={recordingMeterStream}
              meterStreamRef={recordingMeterStreamRef}
              studentDatabaseId={studentDbId}
            />
          ) : null}
        </CardContent>
      </Card>
    </motion.div>
  )
  return (
    <>
      <div className="mx-auto max-w-[1400px] text-[var(--cc-text)]">
        <div className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-[var(--muted)] p-1 lg:hidden">
          {["Study guide", "Ask Cora"].map((name, i) => (
            <button
              key={name}
              aria-pressed={showChat === !!i}
              onClick={() => setShowChat(!!i)}
              className={cn(
                "h-10 rounded-lg text-sm font-semibold",
                showChat === !!i && "bg-[var(--card)] shadow-sm",
              )}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(320px,34%)]">
          <div className={cn("min-w-0 space-y-4 [overflow-wrap:anywhere] lg:block", showChat && "hidden")}>
            <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] pb-3 sm:gap-3">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className={cn("h-10 min-w-10 gap-1.5 rounded-xl px-3", notetakerTextMuted)}
                aria-label="Lecture library"
                data-notetaker-native-back
                onClick={requestLeaveHome}
              >
                <ChevronLeft className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">All notes</span>
              </Button>
              <Badge variant="outline" className="h-7 rounded-lg px-2 text-xs capitalize">
                {note.processing_status.replace(/_/g, " ")}
              </Badge>
              {isMetaDirty ? (
                <Badge variant="secondary" className="h-7 rounded-lg px-2 text-xs">
                  Unsaved
                </Badge>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="ml-auto h-10 gap-2 rounded-xl px-3 border-red-200 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/40"
                disabled={deleting}
                onClick={() => setDeleteDialogOpen(true)}
              >
                {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                Delete
              </Button>
            </div>

            <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-sm sm:p-5">
              <PlayerTitle title={note.title} subtitle={note.course_name || "Lecture"} />
              {audioSrc && (
                <audio
                  aria-label="Lecture playback"
                  controls
                  className="h-11 w-full min-w-0"
                  src={audioSrc}
                  preload="metadata"
                />
              )}
              <details>
                <summary className="cursor-pointer rounded-lg px-2 py-2 text-sm font-medium hover:bg-[var(--muted)]">
                  Edit lecture details
                </summary>
                <CardContent className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2 sm:col-span-2">
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Title</label>
                    <Input
                      aria-label="Title"
                      maxLength={200}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="h-10 rounded-xl"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Course</label>
                    <Input
                      aria-label="Course"
                      maxLength={200}
                      value={course}
                      onChange={(e) => setCourse(e.target.value)}
                      placeholder="e.g. CS 4343"
                      className="h-10 rounded-xl"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      Lecture date
                    </label>
                    <Input
                      type="date"
                      aria-label="Lecture date"
                      value={lectureDate}
                      onChange={(e) => setLectureDate(e.target.value)}
                      className="h-10 rounded-xl"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Button
                      type="button"
                      variant="secondary"
                      className="h-10 rounded-xl gap-2 px-4"
                      onClick={() => void saveMeta()}
                      disabled={savingMeta || !title.trim() || !isMetaDirty}
                    >
                      {savingMeta ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Save className="h-4 w-4" />
                      )}
                      Save details
                    </Button>
                  </div>
                </CardContent>
              </details>
            </div>
            {!audioSrc && replacement}
            <NotetakerFloatingRecordBar
              recording={recording}
              paused={paused}
              seconds={seconds}
              maxSeconds={maxRecordingSec}
              supportsPause={supportsPause}
              onPauseToggle={togglePause}
              onStop={() => void stopRecording()}
              stopLabel="Stop and transcribe"
              micLevel={recording ? recordingMicLevel : undefined}
            />

            {note.processing_status === "failed" && note.failure_reason && (
              <Card className="border-red-200 bg-red-50/80 dark:border-red-900 dark:bg-red-950/30">
                <CardHeader>
                  <CardTitle className="text-base text-red-900 dark:text-red-200">
                    Processing failed
                  </CardTitle>
                  <CardDescription className="text-red-800 dark:text-red-300">
                    {note.failure_reason}
                  </CardDescription>
                </CardHeader>
              </Card>
            )}

            {note.summary && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.05 }}
              >
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-3 text-lg">
                      <span className="grid size-9 place-items-center rounded-xl bg-indigo-500/10 text-indigo-700 dark:text-indigo-300">
                        <GuideIcon size={18} />
                      </span>
                      Summary &amp; study guide
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="whitespace-pre-wrap border-l-2 border-indigo-400 pl-4 text-[15px] leading-7 [overflow-wrap:anywhere]">
                      {kp?.shortSummary || note.summary}
                    </p>
                    {kp && (
                      <div className="mt-5 grid gap-4 xl:grid-cols-2 [&>div]:rounded-xl [&>div]:border [&>div]:border-[var(--border)] [&>div:nth-child(1)]:bg-indigo-500/5 [&>div:nth-child(2)]:bg-teal-500/5 [&>div:nth-child(3)]:bg-amber-500/5 [&>div:nth-child(4)]:bg-sky-500/5 [&_li]:marker:text-indigo-400 [overflow-wrap:anywhere] [&>div]:p-4 [&_li]:mb-2 [&_li]:leading-relaxed">
                        <div>
                          <h4 className="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
                            Key concepts
                          </h4>
                          <ul className="list-disc pl-5 text-sm text-[var(--cc-text)] opacity-85">
                            {kp.keyConcepts?.map((c, i) => (
                              <li key={i}>{c}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <h4 className="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
                            Definitions
                          </h4>
                          <ul className="list-disc pl-5 text-sm text-[var(--cc-text)] opacity-85">
                            {kp.importantDefinitions?.map((c, i) => (
                              <li key={i}>{c}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <h4 className="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
                            Review / action items
                          </h4>
                          <ul className="list-disc pl-5 text-sm text-[var(--cc-text)] opacity-85">
                            {kp.actionItems?.map((c, i) => (
                              <li key={i}>{c}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <h4 className="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
                            Possible quiz questions
                          </h4>
                          <ul className="list-disc pl-5 text-sm text-[var(--cc-text)] opacity-85">
                            {kp.possibleQuizQuestions?.map((c, i) => (
                              <li key={i}>{c}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            )}
            {note.transcript && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35 }}
              >
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-3 text-lg">
                      <span className="grid size-9 place-items-center rounded-xl bg-indigo-500/10 text-indigo-700 dark:text-indigo-300">
                        <TranscriptIcon size={18} />
                      </span>
                      Transcript
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="rounded-lg border border-slate-200 bg-white/50 p-4 text-sm leading-relaxed dark:border-slate-700 dark:bg-slate-900/40">
                      {note.transcript}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}

            {note.processing_status === "completed" ? (
              <Card className={cn(notetakerBorder, notetakerCardBg)}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-3 text-lg">
                    <span className="grid size-9 place-items-center rounded-xl bg-indigo-500/10 text-indigo-700 dark:text-indigo-300">
                      <ExportIcon size={18} />
                    </span>
                    Save &amp; export
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-2 sm:grid-cols-2 [&_button]:w-full">
                  <Button
                    type="button"
                    className={cn("h-10 rounded-xl gap-2 px-4", notetakerTheme.page.cta)}
                    disabled={moving}
                    onClick={() => void moveToMyNotes()}
                  >
                    {moving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <NotebookPen className="h-4 w-4" />
                    )}
                    {movedDigitalNoteId ? "Open in My Notes" : "Copy to My Notes"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 rounded-xl gap-2 px-4"
                    onClick={() => void openClassmateShare()}
                  >
                    <Users className="h-4 w-4" />
                    Share with classmates
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 rounded-xl gap-2 px-4"
                    disabled={exporting}
                    onClick={() => void exportNoteText("copy")}
                  >
                    <Copy className="h-4 w-4" />
                    Copy text
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 rounded-xl gap-2 px-4"
                    disabled={exporting}
                    onClick={() => void exportNoteText("download")}
                  >
                    <Download className="h-4 w-4" />
                    Download .txt
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 rounded-xl gap-2 px-4"
                    disabled={exporting}
                    onClick={() => {
                      void (async () => {
                        const text = formatNotetakerShareText(title.trim() || note.title, {
                          ...note,
                          course_name: course.trim() || note.course_name,
                          lecture_date: lectureDate || note.lecture_date,
                        })
                        try {
                          if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
                            await navigator.share({
                              title: title.trim() || note.title,
                              text,
                            })
                            return
                          }
                          await navigator.clipboard.writeText(text)
                          toast.success("Copied to clipboard")
                        } catch {
                          /* dismissed / unsupported */
                        }
                      })()
                    }}
                  >
                    <Share2 className="h-4 w-4" />
                    Share…
                  </Button>
                </CardContent>
              </Card>
            ) : null}

            {audioSrc && (
              <details>
                <summary className="cursor-pointer p-3 text-sm">Replace recording and study guide</summary>
                {replacement}
              </details>
            )}
          </div>
          <div className={cn("min-w-0 lg:sticky lg:top-4 lg:block", !showChat && "hidden")}>
            <LectureTutor
              title={note.title}
              ready={note.processing_status === "completed"}
              enabled={!!limits?.chatEnabled}
              summary={note.summary}
              outline={kp}
              planUrl={navPath("/student/dashboard-v2/membership")}
              messages={chatMessages}
              input={chatInput}
              setInput={setChatInput}
              sending={chatSending}
              onSend={() => void sendChat()}
            />
          </div>
        </div>{" "}
      </div>

      <Dialog open={!!pendingAudioSave}>
        <DialogContent className="rounded-2xl sm:max-w-md" showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Name this lecture</DialogTitle>
            <DialogDescription>
              {audioSrc
                ? "Saving replaces this lecture’s audio, transcript and study guide."
                : "Choose a title for your lecture."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <label
              htmlFor="notetaker-detail-save-title"
              className="text-sm font-medium text-slate-800 dark:text-slate-200"
            >
              Lecture title
            </label>
            <Input
              id="notetaker-detail-save-title"
              value={audioSaveTitle}
              onChange={(e) => setAudioSaveTitle(e.target.value)}
              placeholder="e.g. ELEG 4031 — Week 6"
              className="rounded-xl"
              maxLength={200}
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  void confirmAudioSave()
                }
              }}
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              onClick={discardAudioSave}
              disabled={processing}
            >
              Discard
            </Button>
            <Button
              type="button"
              className="rounded-full"
              onClick={() => void confirmAudioSave()}
              disabled={processing || !audioSaveTitle.trim()}
            >
              {processing ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save & transcribe"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="rounded-xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this lecture note?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the note and its audio from your account. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">Cancel</AlertDialogCancel>
            <Button
              type="button"
              className="rounded-full bg-red-600 text-white hover:bg-red-700"
              disabled={deleting}
              onClick={() => void deleteNote()}
            >
              {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Delete"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={!!infoDialog} onOpenChange={(open) => !open && setInfoDialog(null)}>
        <DialogContent className="rounded-xl sm:max-w-md" showCloseButton>
          <DialogHeader>
            <DialogTitle>{infoDialog?.title ?? "Notice"}</DialogTitle>
            <DialogDescription className="text-[var(--cc-text)] opacity-85">
              {infoDialog?.description}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" className="rounded-full" onClick={() => setInfoDialog(null)}>
              OK
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ClassmateShareDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        title="Share with classmates"
        description="Copies this lecture into My Notes (if needed) and shares a read-only copy with selected classmates."
        subjectLabel={title || note?.title || "Lecture note"}
        roster={roster}
        selectedIds={selectedShareIds}
        onSelectedIdsChange={setSelectedShareIds}
        loading={shareLoading}
        saving={shareSaving}
        onSave={saveClassmateShares}
        saveDisabled={!movedDigitalNoteId && !selectedShareIds.length}
      />

      <AlertDialog open={unsavedDialogOpen} onOpenChange={setUnsavedDialogOpen}>
        <AlertDialogContent className="rounded-xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Unsaved changes</AlertDialogTitle>
            <AlertDialogDescription>
              Title, course, or date have not been saved. Save before leaving, or discard your edits.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col gap-2 sm:flex-row">
            <AlertDialogCancel className="rounded-full">Keep editing</AlertDialogCancel>
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              onClick={() => {
                setUnsavedDialogOpen(false)
                leaveToHome()
              }}
            >
              Discard
            </Button>
            <Button
              type="button"
              className="rounded-full"
              disabled={savingMeta || !title.trim() || !isMetaDirty}
              onClick={() => {
                void (async () => {
                  const ok = await saveMeta()
                  if (!ok) return
                  setUnsavedDialogOpen(false)
                  leaveToHome()
                })()
              }}
            >
              {savingMeta ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save & leave"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
