"use client"

import { BookOpenCheck, Files, ImagePlus, Loader2, Play, Save, Send, Square, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useNativeApp } from "@/hooks/use-native-app"
import { useCodebenchChrome } from "@/hooks/use-codebench-chrome"
import { CODEBENCH_LANGUAGE_OPTIONS, type CodebenchLanguageId } from "@/lib/codebench-languages"
import { cn } from "@/lib/utils"
import type { ReactNode } from "react"

interface ToolbarProps {
  onExplain: () => void
  onDebug: () => void
  onImprove: () => void
  onPseudocode: () => void
  onTutor: () => void
  onPractice: () => void
  onEvaluate?: () => void
  onWalkWithCora?: () => void
  onSubmit: () => void
  activeTool?: string | null
  learningMode?: "beginner" | "intermediate" | "expert"
  onLearningModeChange?: (mode: "beginner" | "intermediate" | "expert") => void
  languageId?: CodebenchLanguageId
  detectedLanguageLabel?: string
  onLanguageChange?: (id: CodebenchLanguageId) => void
  theme?: "light" | "dark"
  isLoading: {
    explain: boolean
    debug: boolean
    improve: boolean
    pseudocode: boolean
    tutor: boolean
    practice: boolean
    evaluate?: boolean
    submit: boolean
  }
  syncStatus?: string
  classroomSubmissions?: { attempted?: boolean; id: string | number; title: string }[]
  classroomSubmissionId?: string
  onAssignmentChange?: (submissionId: string) => void
  assignmentSelectionConfirmed?: boolean
  practiceOnly?: boolean
  onClassroomSubmit?: () => void
  classroomSubmitLoading?: boolean
  showPlotAttach?: boolean
  plotAttached?: boolean
  onAttachPlot?: () => void
  onClearPlot?: () => void
  moreMenu?: ReactNode
  embedded?: boolean
  onLocalRun?: () => void
  onLocalStop?: () => void
  localRunState?: "idle" | "checking" | "compiling" | "running" | "stopping"
  localRunEnabled?: boolean
  /** Shown on Run when disabled (e.g. web app has no compiler). */
  localRunDisabledHint?: string
  explorerOpen?: boolean
  onToggleExplorer?: () => void
  onSave?: () => void
  canSave?: boolean
  projectName?: string
  questionOpen?: boolean
  onToggleQuestion?: () => void
  liveClassroomTitle?: string | null
}

export function Toolbar({
  languageId = "cpp",
  detectedLanguageLabel,
  onLanguageChange,
  theme = "dark",
  moreMenu,
  embedded,
  onLocalRun,
  onLocalStop,
  localRunState = "idle",
  localRunEnabled = true,
  localRunDisabledHint,
  explorerOpen = false,
  onToggleExplorer,
  onSave,
  canSave = false,
  projectName,
  syncStatus,
  classroomSubmissions = [],
  classroomSubmissionId = "",
  onAssignmentChange,
  onClassroomSubmit,
  practiceOnly = false,
  classroomSubmitLoading = false,
  showPlotAttach = false,
  plotAttached = false,
  onAttachPlot,
  onClearPlot,
  questionOpen = false,
  onToggleQuestion,
  liveClassroomTitle,
}: ToolbarProps) {
  const isNative = useNativeApp()
  const { roles } = useCodebenchChrome()
  const compact = Boolean(embedded || isNative)
  const currentLanguage = CODEBENCH_LANGUAGE_OPTIONS.find((l) => l.id === languageId)
  const subtitleLanguage = detectedLanguageLabel || currentLanguage?.label || "C++"
  const busy = localRunState === "compiling" || localRunState === "running" || localRunState === "stopping"

  const selectTrigger = cn(
    "h-9 min-w-0 w-[6.1rem] rounded-md border shadow-none text-xs font-medium gap-1 px-2",
    "border-[var(--border)] bg-[var(--card)] text-[var(--cc-text)]",
  )
  const selectContent =
    "border-[var(--border)] bg-[var(--popover)] text-[var(--cc-text)] [&_[data-slot=select-item]]:text-[var(--cc-text)]"
  const selectItemClass =
    "text-[var(--cc-text)] focus:text-[var(--cc-text)] data-[highlighted]:text-[var(--cc-text)]"

  const submitted = classroomSubmissions.some((s) => String(s.id) === classroomSubmissionId && s.attempted)
  return (
    <div
      data-codebench-toolbar={compact ? "compact" : "full"}
      className="min-w-0 shrink-0 border-b border-[var(--border)] bg-[var(--card)]"
    >
      <div
        data-codebench-toolbar-top
        className="cb-editor-bar flex min-h-10 min-w-0 flex-wrap items-center gap-1.5 px-2 py-1.5"
      >
        {onToggleExplorer ? (
          <button
            type="button"
            className={cn(
              "inline-flex h-9 shrink-0 items-center gap-1 rounded-md px-1.5 text-[12px] font-medium",
              explorerOpen
                ? "bg-[var(--muted)] text-[var(--cc-text)]"
                : "text-[var(--cc-text-muted)] hover:bg-[var(--muted)] hover:text-[var(--cc-text)]",
            )}
            aria-label={explorerOpen ? "Hide files" : "Show files"}
            aria-pressed={explorerOpen}
            onClick={onToggleExplorer}
          >
            <Files className="h-3.5 w-3.5" />
            Files
          </button>
        ) : (
          <div className="min-w-0 max-w-[160px] shrink">
            <p className="truncate text-sm font-semibold text-[var(--cc-text)]">CodeBench</p>
            <p className="truncate text-[10px] text-[var(--cc-text-muted)]">{subtitleLanguage}</p>
          </div>
        )}

        {syncStatus && (
          <span role="status" className="text-xs text-[var(--cc-text-muted)]">
            {syncStatus}
          </span>
        )}
        {projectName ? (
          <span className="hidden min-w-0 max-w-[7rem] truncate text-[12px] font-medium text-[var(--cc-text-muted)] xl:inline">
            {projectName}
          </span>
        ) : null}

        {liveClassroomTitle ? (
          <span className="hidden min-w-0 max-w-[10rem] truncate rounded-md bg-[color-mix(in_srgb,var(--cc-accent)_10%,var(--card))] px-1.5 py-0.5 text-[10px] font-medium text-[var(--cc-accent)] lg:inline">
            {liveClassroomTitle}
          </span>
        ) : null}

        <div className="mx-0.5 h-4 w-px shrink-0 bg-[var(--border)]" aria-hidden />

        {onLanguageChange ? (
          <Select
            value={languageId}
            onValueChange={(value) => onLanguageChange(value as CodebenchLanguageId)}
          >
            <SelectTrigger className={selectTrigger} aria-label="Language">
              <SelectValue placeholder="Language" />
            </SelectTrigger>
            <SelectContent className={selectContent}>
              {CODEBENCH_LANGUAGE_OPTIONS.map((lang) => (
                <SelectItem key={lang.id} value={lang.id} className={selectItemClass}>
                  {lang.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}

        {onAssignmentChange ? (
          <Select
            key={classroomSubmissionId || `empty-${classroomSubmissions.length}`}
            value={classroomSubmissionId || undefined}
            onValueChange={onAssignmentChange}
            disabled={classroomSubmitLoading}
          >
            <SelectTrigger className={cn(selectTrigger, "w-[11rem]")} aria-label="Classroom assignment">
              <SelectValue placeholder={classroomSubmissions.length ? "Assignment" : "No assignments"} />
            </SelectTrigger>
            <SelectContent className={selectContent}>
              {classroomSubmissions.length === 0 ? (
                <SelectItem value="none" disabled className={selectItemClass}>
                  No open code assignments
                </SelectItem>
              ) : (
                classroomSubmissions.map((sub) => (
                  <SelectItem key={String(sub.id)} value={String(sub.id)} className={selectItemClass}>
                    {sub.title}
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
        ) : null}

        <div className="flex min-w-0 flex-wrap items-center gap-1">
          {showPlotAttach && onAttachPlot ? (
            <Button
              type="button"
              variant="outline"
              onClick={plotAttached ? onClearPlot : onAttachPlot}
              disabled={classroomSubmitLoading}
              className="h-9 rounded-md border-[var(--border)] bg-[var(--card)] px-2 text-[12px] font-semibold text-[var(--cc-text)]"
              title={plotAttached ? "Remove the attached plot" : "Attach a plot image (PNG or JPEG)"}
            >
              {plotAttached ? <X className="h-3.5 w-3.5" /> : <ImagePlus className="h-3.5 w-3.5" />}
              {plotAttached ? "Plot added" : "Plot"}
            </Button>
          ) : null}
          {practiceOnly ? (
            <span
              className="rounded-md bg-muted px-2 py-1.5 text-xs font-medium text-muted-foreground"
              title="Live sharing is available. This session has no points deadline."
            >
              Practice only
            </span>
          ) : onClassroomSubmit ? (
            <Button
              type="button"
              variant="outline"
              onClick={onClassroomSubmit}
              disabled={submitted || !classroomSubmissionId || classroomSubmitLoading}
              className="h-9 rounded-md border-[var(--border)] bg-[var(--card)] px-2 text-[12px] font-semibold text-[var(--cc-text)]"
              title="Submit editor code to the selected classroom assignment"
            >
              {classroomSubmitLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              {submitted ? "Submitted" : "Submit"}
            </Button>
          ) : null}
          {onSave ? (
            <Button
              type="button"
              variant="outline"
              onClick={onSave}
              disabled={!canSave}
              className="h-9 rounded-md border-[var(--border)] bg-[var(--card)] px-2 text-[12px] font-semibold text-[var(--cc-text)]"
            >
              <Save className="h-3.5 w-3.5" />
              Save
            </Button>
          ) : null}
          {onLocalRun ? (
            <>
              <Button
                onClick={onLocalRun}
                disabled={!localRunEnabled || busy}
                title={
                  !localRunEnabled && localRunDisabledHint
                    ? localRunDisabledHint
                    : localRunState === "compiling"
                      ? "Building…"
                      : "Run locally"
                }
                aria-disabled={!localRunEnabled || busy}
                className="h-9 rounded-md border-0 px-2.5 text-[12px] font-semibold shadow-none hover:opacity-90 disabled:opacity-50"
                style={{ backgroundColor: roles.cta.fill, color: roles.cta.icon }}
              >
                {localRunState === "compiling" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="mr-1 h-3.5 w-3.5" />
                )}
                {localRunState === "compiling" ? "Build" : "Run"}
              </Button>
              {busy ? (
                <Button
                  variant="outline"
                  onClick={onLocalStop}
                  disabled={localRunState === "stopping"}
                  className="h-9 rounded-md border-[var(--border)] bg-[var(--card)] px-2 text-[12px] font-semibold"
                >
                  <Square className="h-3 w-3" />
                </Button>
              ) : null}
            </>
          ) : null}
          {onToggleQuestion ? (
            <Button
              type="button"
              variant={questionOpen ? "secondary" : "outline"}
              onClick={onToggleQuestion}
              className="h-9 rounded-md px-2 text-[12px] font-semibold text-[var(--cc-text)]"
            >
              <BookOpenCheck className="mr-1 h-3.5 w-3.5" />
              Question
            </Button>
          ) : null}
        </div>

        <div className="min-w-0 flex-1" />

        {moreMenu ? (
          <div data-codebench-xp-slot className="shrink-0">
            {moreMenu}
          </div>
        ) : null}
      </div>
    </div>
  )
}
