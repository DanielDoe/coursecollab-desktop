"use client"

import { studentApiFetch } from "@/lib/auth"
import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"

import { StudioWave, StudyTools, DropAudio } from "./capture-studio"
import {
  Captions,
  Clock3,
  Loader2,
  Mic,
  Send,
  Upload,
  X,
  MessageCircle,
  Sparkles,
  ListOrdered,
  ArrowLeft,
} from "lucide-react"
import { toast } from "@/lib/app-toast"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

import { LiveSpeechCaptions } from "@/components/ai-notetaker/live-speech-captions"
import { NotetakerFloatingRecordBar } from "@/components/ai-notetaker/notetaker-floating-record-bar"
import { useDashboardV2 } from "@/components/student/dashboard-v2/DashboardV2Context"
import { requestMicrophone } from "./microphone"
import { createAudioMediaRecorder } from "@/lib/mediarecorder-audio-mime"
import { getNotetakerRecordingAudioConstraints } from "@/lib/notetaker-recording-audio"
import { createNotetakerMicGainBridge } from "@/lib/notetaker-mic-gain"
import { useMicLevelMeter } from "@/hooks/use-mic-level-meter"
import { useNotetakerStudent } from "@/hooks/use-notetaker-student"
import { useLibrary, useRefreshLibrary } from "./use-library"
import { notetakerText, notetakerTextMuted, notetakerTheme } from "@/lib/ai-notetaker-ui-theme"
import { cn } from "@/lib/utils"

type PendingSave = {
  blob: Blob
  durationSec: number
  filename: string
}

function defaultLectureTitle() {
  const d = new Date()
  return `Lecture — ${d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`
}

export function NotetakerNewSession() {
  const searchParams = useSearchParams()
  const mode = searchParams.get("mode") === "upload" ? "upload" : "record"
  const { setAiNotetakerBreadcrumbTitle } = useDashboardV2()
  const { studentDbId, isNativeApp, navPath, replaceTo } = useNotetakerStudent()

  const library = useLibrary(studentDbId)
  const refresh = useRefreshLibrary(studentDbId)
  const { limits, tierBlockedMessage } = library.data?.pages[0] ?? {}
  const loading = library.isPending
  const [starting, setStarting] = useState(false)
  const [captions, setCaptions] = useState(false)
  const [preview, setPreview] = useState("")
  const draft = useRef<string | null>(null)
  const submitting = useRef(false)
  const mounted = useRef(false)
  const [processing, setProcessing] = useState(false)
  const [infoDialog, setInfoDialog] = useState<{ title: string; description: string } | null>(null)

  const [recording, setRecording] = useState(false)
  const [recordingMeterStream, setRecordingMeterStream] = useState<MediaStream | null>(null)
  const [paused, setPaused] = useState(false)
  const [supportsPause, setSupportsPause] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [liveCaptionContext, setLiveCaptionContext] = useState("")
  const [liveChatMessages, setLiveChatMessages] = useState<{ role: "user" | "assistant"; text: string }[]>([])
  const [liveChatInput, setLiveChatInput] = useState("")
  const [liveChatSending, setLiveChatSending] = useState(false)
  /** Narrow layout only (<880px). Wide uses a single grid row so we must not mount two workspace trees (breaks Web Speech). */
  const [mobileNotetakerPanel, setMobileNotetakerPanel] = useState<"workspace" | "chat">("workspace")

  const [pendingSave, setPendingSave] = useState<PendingSave | null>(null)
  const [saveTitleInput, setSaveTitleInput] = useState("")

  const recordingMeterStreamRef = useRef<MediaStream | null>(null)
  /** Raw `getUserMedia` stream; stopped after recording so the mic is released. */
  const rawMicStreamRef = useRef<MediaStream | null>(null)
  const micGainReleaseRef = useRef<(() => void) | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const maxRecordingSecondsRef = useRef(90 * 60)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const stopRecordingRef = useRef<(durationOverride?: number) => Promise<void>>(async () => {})

  const resolvedRecordingMeterStream = recordingMeterStream ?? recordingMeterStreamRef.current
  const recordingMicLevel = useMicLevelMeter(
    resolvedRecordingMeterStream,
    recording && !paused && Boolean(resolvedRecordingMeterStream),
  )

  useEffect(() => {
    setAiNotetakerBreadcrumbTitle(mode === "upload" ? "Upload audio" : "Record lecture")
    return () => setAiNotetakerBreadcrumbTitle(null)
  }, [mode, setAiNotetakerBreadcrumbTitle])

  useEffect(() => {
    if (!pendingSave) return
    const url = URL.createObjectURL(pendingSave.blob)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [pendingSave])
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
  useEffect(() => {
    maxRecordingSecondsRef.current = (limits?.maxNoteDurationMinutes ?? 90) * 60
  }, [limits?.maxNoteDurationMinutes])

  useEffect(() => {
    if (typeof document === "undefined") return
    document.title = mode === "upload" ? "Upload lecture · AI Notetaker" : "Record lecture · AI Notetaker"
  }, [mode])

  const createNoteAndUpload = useCallback(
    async (blob: Blob, durationSec: number, filename: string, lectureTitle: string) => {
      if (!studentDbId) return
      const trimmed = lectureTitle.trim().slice(0, 200)
      const title = trimmed || (mode === "upload" ? "Uploaded lecture" : "Voice lecture")

      if (submitting.current) return
      submitting.current = true
      setProcessing(true)
      try {
        if (!draft.current) {
          const createRes = await studentApiFetch("/api/student/ai-notetaker", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              studentDatabaseId: studentDbId,
              title,
            }),
          })
          const createData = await createRes.json()
          if (!createRes.ok) throw new Error(createData.error || "Could not save lecture")
          draft.current = String(createData.note?.id ?? "") || null
          if (!draft.current) throw new Error("Missing lecture ID")
        }
        const slug = draft.current
        const fd = new FormData()
        fd.append("studentDatabaseId", studentDbId)
        fd.append("displayTitle", title)
        fd.append("file", blob, filename)
        fd.append("durationSeconds", String(durationSec))
        const audioRes = await studentApiFetch(
          `/api/student/ai-notetaker/${encodeURIComponent(slug)}/audio`,
          {
            method: "POST",
            body: fd,
          },
        )
        const audioData = await audioRes.json()
        if (!audioRes.ok) throw new Error(audioData.error || "Upload failed")

        toast.success("Lecture transcribed and summarized")
        setPendingSave(null)
        replaceTo("/student/dashboard-v2/ai-notetaker/" + encodeURIComponent(audioData.note?.slug || slug))
      } catch (e: unknown) {
        setInfoDialog({
          title: "Could not save lecture",
          description: e instanceof Error ? e.message : "Something went wrong. Please try again.",
        })
      } finally {
        submitting.current = false
        setProcessing(false)
        void refresh()
      }
    },
    [studentDbId, mode, replaceTo, refresh],
  )

  const openSaveDialog = (blob: Blob, durationSec: number, filename: string, suggestedTitle: string) => {
    setPendingSave({ blob, durationSec, filename })
    setSaveTitleInput(suggestedTitle.trim() || defaultLectureTitle())
  }

  const confirmSaveRecording = () => {
    if (!pendingSave) return
    const t = saveTitleInput.trim()
    if (!t) {
      toast.error("Enter a name for this lecture.")
      return
    }
    void createNoteAndUpload(pendingSave.blob, pendingSave.durationSec, pendingSave.filename, t)
  }

  const discardPendingSave = () => {
    if (processing) return
    draft.current = null
    chunksRef.current = []
    setPendingSave(null)
    setSaveTitleInput("")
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
      setMobileNotetakerPanel("workspace")
      setRecording(false)
      recordingMeterStreamRef.current = null
      setRecordingMeterStream(null)
      setPaused(false)
      setSupportsPause(false)
      setLiveCaptionContext("")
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
      chunksRef.current = []
      openSaveDialog(
        blob,
        dur,
        blob.type.includes("mp4") ? "lecture.m4a" : "lecture.webm",
        defaultLectureTitle(),
      )
    },
    [seconds],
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
      setLiveChatMessages([])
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
            "Allow microphone access for this site in your browser settings, or use the upload option instead.",
        })
        return
      }
      if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setInfoDialog({
          title: "No microphone found",
          description: "Connect a microphone or upload an audio file instead.",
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

  const sendLiveChat = async () => {
    if (liveChatSending || !studentDbId || !limits?.chatEnabled || !liveChatInput.trim()) return
    if (liveCaptionContext.trim().length < 8) {
      toast.error("Wait for a few words of captions first.")
      return
    }
    const text = liveChatInput.trim()
    setLiveChatInput("")
    setLiveChatMessages((m) => [...m, { role: "user", text }])
    setLiveChatSending(true)
    try {
      const res = await studentApiFetch("/api/student/ai-notetaker/live-caption-chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-student-database-id": studentDbId,
        },
        body: JSON.stringify({ message: text, context: liveCaptionContext }),
      })
      const data = await res.json()
      if (!res.ok) {
        setLiveChatMessages((m) => [
          ...m,
          {
            role: "assistant",
            text: data.upgrade
              ? "Upgrade to Trailblazer to ask questions during recording."
              : data.error || "Something went wrong.",
          },
        ])
        return
      }
      setLiveChatMessages((m) => [...m, { role: "assistant", text: data.reply || "" }])
    } catch {
      setLiveChatMessages((m) => m.slice(0, -1))
      setLiveChatInput(text)
      toast.error("Couldn’t reach the tutor. Try again.")
    } finally {
      setLiveChatSending(false)
    }
  }

  const acceptFile = (f?: File) => {
    if (!f) return
    if (
      !f.size ||
      f.size > 25 * 1024 * 1024 ||
      !/[.](mp3|wav|webm|mp4|m4a|mpga|mpeg|ogg|flac)$/i.test(f.name)
    ) {
      setInfoDialog({
        title: "Choose another file",
        description: "Use a nonempty audio file up to 25 MB, such as MP3, WAV or M4A.",
      })
      return
    }
    const base =
      (f.name || "lecture")
        .replace(/\.[^/.]+$/, "")
        .replace(/[_-]+/g, " ")
        .trim() || "Uploaded lecture"
    openSaveDialog(f, 0, f.name || "lecture.webm", base.slice(0, 200))
  }

  if (!studentDbId || loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <div
          role="status"
          aria-label="Loading workspace"
          className="h-60 w-full rounded-3xl bg-[var(--muted)] motion-safe:animate-pulse"
        />
      </div>
    )
  }

  if (tierBlockedMessage) {
    return (
      <div className="mx-auto max-w-lg space-y-6 py-8">
        <Button variant="ghost" size="sm" className="gap-2 rounded-full" asChild data-notetaker-native-back>
          <Link href={navPath("/student/dashboard-v2/ai-notetaker")}>
            <X className="h-4 w-4" />
            Close
          </Link>
        </Button>
        <Card className={cn(notetakerTheme.page.border, notetakerTheme.page.softBg)}>
          <CardHeader>
            <CardTitle className={cn("text-lg", notetakerText)}>AI Notetaker</CardTitle>
            <CardDescription className={notetakerTextMuted}>{tierBlockedMessage}</CardDescription>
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

  if (!limits) {
    return (
      <div className={cn("mx-auto max-w-lg py-12 text-center", notetakerTextMuted)}>
        Could not load your plan.{" "}
        <Link
          href={navPath("/student/dashboard-v2/ai-notetaker")}
          className="font-medium text-[var(--cc-accent-dark)] underline"
        >
          Return to AI Notetaker
        </Link>
      </div>
    )
  }

  const maxSec = maxRecordingSecondsRef.current

  const upload = mode === "upload"
  const workspaceColumn = (
    <section className="mx-auto w-full max-w-6xl space-y-4 text-[var(--cc-text)]">
      {!recording && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            className="inline-flex min-h-10 items-center gap-2 text-sm font-medium hover:underline"
            href={navPath("/student/dashboard-v2/ai-notetaker")}
          >
            <ArrowLeft size={16} />
            Lecture library
          </Link>
          {!starting && !processing && !pendingSave && (
            <nav
              aria-label="Audio source"
              className="grid w-full grid-cols-2 rounded-xl border border-[var(--border)] bg-[var(--card)] p-1 sm:w-64"
            >
              {(["record", "upload"] as const).map((value) => (
                <Link
                  key={value}
                  replace
                  href={navPath("/student/dashboard-v2/ai-notetaker/new?mode=" + value)}
                  aria-current={mode === value ? "page" : undefined}
                  className={cn(
                    "flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-semibold",
                    mode === value ? "bg-indigo-600 text-white" : "hover:bg-[var(--muted)]",
                  )}
                >
                  {value === "upload" ? (
                    <>
                      <Upload size={16} />
                      Upload
                    </>
                  ) : (
                    <>
                      <Mic size={16} />
                      Record
                    </>
                  )}
                </Link>
              ))}
            </nav>
          )}
        </div>
      )}
      <div
        className={cn(
          "grid items-stretch gap-5",
          !recording && "lg:grid-cols-[minmax(0,1fr)_minmax(17rem,31%)]",
        )}
      >
        <div className="min-w-0 space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-sm sm:p-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {recording ? "Live lecture" : upload ? "Upload a recording" : "Record a lecture"}
            </h1>
            <p className="mt-1 text-sm leading-relaxed opacity-75">
              {upload
                ? "Preview your file and give it a title before transcription."
                : recording
                  ? "Stop to review your recording before transcription."
                  : "Get permission before recording. You can listen back before saving."}
            </p>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".webm,.mp3,.mp4,.m4a,.wav,.ogg,.flac,.mpga,.mpeg"
            className="hidden"
            onChange={(e) => {
              void acceptFile(e.target.files?.[0])
              e.target.value = ""
            }}
          />
          {upload && !recording ? (
            <DropAudio
              pick={() => fileInputRef.current?.click()}
              acceptFile={acceptFile}
              disabled={processing || !!pendingSave}
            />
          ) : (
            <>
              <div
                className="overflow-hidden rounded-2xl bg-[#191938] py-5 text-center text-white"
                style={{
                  backgroundImage: "radial-gradient(#ffffff12 1px, transparent 1px)",
                  backgroundSize: "14px 14px",
                }}
              >
                <div
                  role="status"
                  className="inline-flex items-center gap-2 text-xs font-medium tracking-wide text-[#dedcff]"
                >
                  <span
                    className={cn(
                      "size-2 rounded-full",
                      recording && !paused ? "bg-rose-400 motion-safe:animate-pulse" : "bg-teal-300",
                    )}
                  />
                  {recording
                    ? paused
                      ? "Paused"
                      : "Recording"
                    : starting
                      ? "Connecting microphone"
                      : "Ready to record"}
                </div>
                <div className="mt-2 font-mono text-4xl font-medium tracking-tight tabular-nums sm:text-5xl">
                  {[Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
                    .map((v) => String(v).padStart(2, "0"))
                    .join(":")}
                </div>
                {recording ? (
                  <div className="mx-auto my-6 h-2 w-2/3 overflow-hidden rounded-full bg-white/15">
                    <div
                      className="h-full bg-teal-300"
                      style={{ width: (paused ? 0 : recordingMicLevel * 100) + "%" }}
                    />
                  </div>
                ) : (
                  <>
                    <div className="my-2 h-16 px-3 sm:h-20">
                      <StudioWave />
                    </div>
                    <button
                      className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#f9f9ff] px-5 text-sm font-semibold text-[#191938] shadow-sm transition hover:bg-indigo-100 disabled:opacity-60"
                      disabled={starting || processing || !!pendingSave}
                      onClick={() => void startRecording()}
                    >
                      <span className="size-3 rounded-full bg-rose-500 ring-4 ring-rose-100 mr-1" />
                      {starting ? "Connecting…" : "Start recording"}
                    </button>
                  </>
                )}
              </div>
              {!recording && (
                <label className="flex cursor-pointer items-start gap-3">
                  <Captions className="mt-0.5 shrink-0 text-indigo-500" size={21} />
                  <span className="flex-1 text-sm">
                    <strong>{limits.chatEnabled ? "Live captions and Ask live" : "Live captions"}</strong>
                    <span className="mt-1 block text-xs leading-relaxed opacity-75">
                      Supported browsers may send speech to their recognition service.
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    role="switch"
                    className="peer sr-only"
                    checked={captions}
                    disabled={starting}
                    onChange={(e) => setCaptions(e.target.checked)}
                  />
                  <span
                    aria-hidden
                    className="flex h-6 w-11 shrink-0 items-center rounded-full bg-slate-400 p-1 peer-checked:bg-indigo-600 peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-400 peer-focus-visible:ring-offset-2 peer-checked:[&>span]:translate-x-5"
                  >
                    <span className="size-4 rounded-full bg-[#f9f9ff] shadow-sm motion-safe:transition-transform" />
                  </span>
                </label>
              )}
            </>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-4 text-xs font-medium opacity-75">
            <span className="flex items-center gap-2">
              <Clock3 size={15} />
              {limits.maxNoteDurationMinutes} min per lecture
            </span>
            <span>25 MB maximum</span>
          </div>
          {recording && captions && (
            <LiveSpeechCaptions
              active={!paused}
              className="mt-4 w-full"
              meterStream={recordingMeterStream}
              meterStreamRef={recordingMeterStreamRef}
              studentDatabaseId={studentDbId}
              onTranscriptChange={setLiveCaptionContext}
            />
          )}
        </div>
        {!recording && <StudyTools chat={!!limits.chatEnabled} />}
      </div>
      <NotetakerFloatingRecordBar
        recording={recording}
        paused={paused}
        seconds={seconds}
        maxSeconds={maxSec}
        supportsPause={supportsPause}
        onPauseToggle={togglePause}
        onStop={() => void stopRecording()}
        stopLabel="Stop and review"
        micLevel={recording ? recordingMicLevel : undefined}
      />
    </section>
  )
  const chatColumn = (
    <div className="flex min-h-0 min-w-0 flex-col border-t border-[var(--border)] bg-[var(--card)] min-[880px]:border-t-0 min-[880px]:border-l">
      <Tabs defaultValue="chat" className="flex h-full min-h-0 flex-1 flex-col gap-0">
        <div className="rounded-t-xl bg-[#191938] p-3 text-white">
          <TabsList className="h-12 w-full gap-1 rounded-xl bg-white/10 p-1">
            <TabsTrigger
              value="chat"
              className="h-10 flex-1 gap-1.5 rounded-lg text-white data-[state=active]:bg-indigo-600 data-[state=active]:text-white dark:data-[state=active]:bg-indigo-600"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Ask live
            </TabsTrigger>
            <TabsTrigger
              value="tips"
              className="h-10 flex-1 gap-1.5 rounded-lg text-white data-[state=active]:bg-indigo-600 data-[state=active]:text-white dark:data-[state=active]:bg-indigo-600"
            >
              <ListOrdered className="h-3.5 w-3.5" />
              Tips
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent
          value="chat"
          className="mt-0 flex min-h-0 flex-1 flex-col px-3 pb-3 pt-2 data-[state=inactive]:hidden"
        >
          {!limits.chatEnabled ? (
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Trailblazer can ask questions about live captions while recording.{" "}
              <Link
                href="/student/dashboard-v2/membership"
                className="font-medium text-indigo-600 underline dark:text-indigo-400"
              >
                View plans
              </Link>
            </p>
          ) : mode !== "record" ? (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              After upload, open your note to chat with the full AI transcript.
            </p>
          ) : !recording ? (
            <div className="flex min-h-[14rem] flex-1 flex-col gap-4 py-4">
              <div className="rounded-xl border border-indigo-200/70 bg-gradient-to-b from-indigo-50/90 to-white px-3 py-3 dark:border-indigo-900/50 dark:from-indigo-950/40 dark:to-slate-900/80">
                <p className="text-center text-[11px] font-semibold uppercase tracking-wide text-indigo-800 dark:text-indigo-200">
                  Example prompts
                </p>
                <ul className="mt-2 space-y-2 text-left text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  <li className="flex gap-2 rounded-lg bg-white/70 px-2 py-1.5 dark:bg-slate-950/50">
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-500" aria-hidden />
                    <span>&quot;What definition did they just give?&quot;</span>
                  </li>
                  <li className="flex gap-2 rounded-lg bg-white/70 px-2 py-1.5 dark:bg-slate-950/50">
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-500" aria-hidden />
                    <span>&quot;Summarize the last few minutes in bullet points.&quot;</span>
                  </li>
                  <li className="flex gap-2 rounded-lg bg-white/70 px-2 py-1.5 dark:bg-slate-950/50">
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-500" aria-hidden />
                    <span>&quot;What should I review before the exam based on this?&quot;</span>
                  </li>
                </ul>
              </div>
              <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-slate-200/80 bg-white/60 px-3 py-5 text-center dark:border-slate-700 dark:bg-slate-900/40">
                <Sparkles className="h-8 w-8 text-indigo-400" aria-hidden />
                <p className="max-w-[240px] text-sm text-slate-600 dark:text-slate-400">
                  Start recording on the left—live captions fill in here, then you can ask in plain English.
                </p>
              </div>
            </div>
          ) : (
            <>
              <ScrollArea className="min-h-[12rem] flex-1 rounded-xl border border-slate-200/90 bg-white dark:border-slate-700 dark:bg-slate-900/80">
                <div className="space-y-3 p-3">
                  {liveChatMessages.length === 0 && (
                    <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      e.g. &quot;What definition did they just give?&quot;
                    </p>
                  )}
                  {liveChatMessages.map((m, i) => (
                    <div
                      key={i}
                      className={`rounded-xl px-3 py-2 text-sm leading-relaxed ${
                        m.role === "user"
                          ? "ml-2 bg-indigo-600 text-white"
                          : "mr-2 bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100"
                      }`}
                    >
                      {m.text}
                    </div>
                  ))}
                  {liveChatSending && (
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <Loader2 className="h-3 w-3 animate-spin" /> Thinking…
                    </div>
                  )}
                </div>
              </ScrollArea>
              <div className="mt-2 shrink-0 rounded-xl border border-slate-200/90 bg-white p-2 dark:border-slate-600 dark:bg-slate-900/80">
                <Textarea
                  value={liveChatInput}
                  onChange={(e) => setLiveChatInput(e.target.value)}
                  placeholder="Ask about this lecture…"
                  rows={2}
                  className="min-h-0 resize-none border-0 bg-transparent p-2 text-sm shadow-none focus-visible:ring-0"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault()
                      void sendLiveChat()
                    }
                  }}
                />
                <div className="flex items-center justify-end border-t border-slate-100 pt-2 dark:border-slate-800">
                  <Button
                    type="button"
                    size="icon"
                    className="h-9 w-9 rounded-full bg-indigo-600 hover:bg-indigo-700"
                    disabled={liveChatSending || !liveChatInput.trim()}
                    onClick={() => void sendLiveChat()}
                    aria-label="Send"
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </TabsContent>

        <TabsContent
          value="tips"
          className="mt-0 flex-1 px-3 pb-4 pt-2 text-sm leading-relaxed text-slate-600 data-[state=inactive]:hidden dark:text-slate-400"
        >
          <ul className="list-disc space-y-2 pl-4">
            <li>Quiet room or headset helps live captions.</li>
            <li>Pause when supported—timer holds while paused.</li>
            <li>Stop when finished; you&apos;ll name the lecture, then we upload and transcribe.</li>
          </ul>
        </TabsContent>
      </Tabs>
    </div>
  )

  return (
    <div className={cn("mx-auto w-full max-w-[1400px] px-0", isNativeApp && "min-h-[calc(100dvh-1rem)]")}>
      {/*
        One workspace + one chat in the tree. Do not render workspaceColumn twice: both were in the DOM
        before (CSS hid one), so two LiveSpeechCaptions fought over Web Speech and captions looked “replaced”.
      */}
      {!recording || !captions ? (
        workspaceColumn
      ) : (
        <div
          className={cn(
            "flex min-h-[calc(100dvh-6rem)] flex-col",
            isNativeApp && "min-h-[calc(100dvh-1.5rem)]",
            "min-[880px]:grid min-[880px]:min-h-[calc(100dvh-5.75rem)] min-[880px]:grid-cols-[minmax(0,1fr)_400px] min-[880px]:divide-x min-[880px]:divide-[var(--border)] min-[880px]:rounded-2xl min-[880px]:border min-[880px]:border-[var(--border)] min-[880px]:bg-[var(--card)] min-[880px]:shadow-sm",
          )}
        >
          <div
            className="mx-3 mt-2 grid h-11 shrink-0 grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800 min-[880px]:hidden"
            role="tablist"
            aria-label="Workspace or live chat"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mobileNotetakerPanel === "workspace"}
              className={cn(
                "inline-flex h-9 items-center justify-center rounded-lg text-sm font-medium transition-colors",
                mobileNotetakerPanel === "workspace"
                  ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white",
              )}
              onClick={() => setMobileNotetakerPanel("workspace")}
            >
              Workspace
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileNotetakerPanel === "chat"}
              className={cn(
                "inline-flex h-9 items-center justify-center rounded-lg text-sm font-medium transition-colors",
                mobileNotetakerPanel === "chat"
                  ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white",
              )}
              onClick={() => setMobileNotetakerPanel("chat")}
            >
              Ask live
            </button>
          </div>

          <div
            className={cn(
              "min-h-0 min-w-0 overflow-y-auto overflow-x-hidden",
              mobileNotetakerPanel === "workspace" ? "flex min-h-0 flex-1 flex-col" : "hidden",
              "min-[880px]:flex min-[880px]:min-h-0 min-[880px]:min-w-0 min-[880px]:overflow-y-auto",
            )}
          >
            {workspaceColumn}
          </div>
          <div
            className={cn(
              "min-h-0 min-w-0 overflow-hidden",
              mobileNotetakerPanel === "chat" ? "flex min-h-0 flex-1 flex-col" : "hidden",
              "min-[880px]:flex min-[880px]:min-h-0 min-[880px]:min-w-0",
            )}
          >
            {chatColumn}
          </div>
        </div>
      )}
      <Dialog open={!!pendingSave}>
        <DialogContent
          className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl sm:max-w-md"
          showCloseButton={false}
        >
          <DialogHeader>
            <DialogTitle className="text-xl">Review lecture</DialogTitle>
            <DialogDescription className="break-all">
              {pendingSave?.filename} · {((pendingSave?.blob.size ?? 0) / 1048576).toFixed(2)} MB
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            {preview && (
              <div className="mb-4 rounded-xl bg-[#191938] p-3">
                <div className="mb-2 h-12">
                  <StudioWave />
                </div>
                <audio className="h-11 w-full" aria-label="Review recording" controls src={preview} />
              </div>
            )}
            <label
              htmlFor="notetaker-save-title"
              className="text-sm font-medium text-slate-800 dark:text-slate-200"
            >
              Lecture title
            </label>
            <Input
              id="notetaker-save-title"
              disabled={processing}
              value={saveTitleInput}
              onChange={(e) => setSaveTitleInput(e.target.value)}
              placeholder="e.g. ELEG 4031 — Exam review"
              className="rounded-xl"
              maxLength={200}
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  confirmSaveRecording()
                }
              }}
            />
          </div>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-xl"
              onClick={discardPendingSave}
              disabled={processing}
            >
              Discard
            </Button>
            <Button
              type="button"
              className="h-11 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700"
              onClick={confirmSaveRecording}
              disabled={processing || !saveTitleInput.trim()}
            >
              {processing ? <span role="status">Transcribing…</span> : "Save & transcribe"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!infoDialog} onOpenChange={(open) => !open && setInfoDialog(null)}>
        <DialogContent className="rounded-xl sm:max-w-md" showCloseButton>
          <DialogHeader>
            <DialogTitle>{infoDialog?.title ?? "Notice"}</DialogTitle>
            <DialogDescription className="text-slate-600 dark:text-slate-300">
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
    </div>
  )
}
