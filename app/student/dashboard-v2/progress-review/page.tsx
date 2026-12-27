"use client"

import { OutcomePanel } from "@/components/outcomes/OutcomePanel"
import Link from "next/link"
import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowUpRight,
  Award,
  BookOpen,
  Calendar,
  Check,
  ClipboardCheck,
  GraduationCap,
  RefreshCw,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react"
import { ModuleListSkeleton, StaleRefreshHint } from "@/components/data/module-list-skeleton"
import { useClientScope, scopeToken } from "@/lib/data/scope"
import { progressReviewOptions, type ReviewPayload } from "@/lib/data/resources/student-reads"
import { periodBadgeLabel, type ProgressReviewPeriod } from "@/lib/midterm-progress-review/review-period"
import { formatCentralDate } from "@/lib/timezone"

const panel = "min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5"
const secondary = "text-[var(--cc-text-secondary)]"
const labels: Record<string, string> = {
  "codebench-analyze": "CodeBench analysis",
  "codebench-learning-plan": "CodeBench learning plan",
  "codebench-debug": "CodeBench debugging",
  "codebench-error-spotting": "CodeBench error spotting",
}
function display(text: string) {
  return text.replace(/\bcodebench-[a-z-]+\b/g, (key) => labels[key] ?? key)
}
function Plan({ items, storageKey }: { items: string[]; storageKey: string }) {
  const [done, setDone] = useState<number[]>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "[]")
      return items.flatMap((_, i) => (Array.isArray(saved) && saved.includes(i) ? [i] : []))
    } catch {
      return []
    }
  })
  const [temporary, setTemporary] = useState(false)
  function update(next: number[]) {
    setDone(next)
    try {
      if (next.length) sessionStorage.setItem(storageKey, JSON.stringify(next))
      else sessionStorage.removeItem(storageKey)
    } catch {
      setTemporary(true)
    }
  }
  return (
    <section className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <ClipboardCheck className="size-5 text-[var(--cc-accent)]" />
          Your action plan
        </h2>
        <span
          role="status"
          className="rounded-full bg-[var(--muted)] px-3 py-1 text-xs font-semibold tabular-nums"
        >
          {done.length} of {items.length} done
        </span>
      </div>
      <div className="my-4 flex gap-1.5" aria-hidden>
        {items.map((_, i) => (
          <div
            key={i}
            className={
              "h-1.5 flex-1 rounded-full motion-safe:transition-colors " +
              (done.includes(i) ? "bg-teal-500" : "bg-[var(--muted)]")
            }
          />
        ))}
      </div>
      <ol className="divide-y divide-[var(--border)]">
        {items.map((item, i) => {
          const checked = done.includes(i)
          return (
            <li key={i}>
              <label className="flex cursor-pointer gap-3 rounded-lg py-3 text-sm leading-6 hover:bg-[var(--muted)]/40">
                <input
                  className="peer sr-only"
                  type="checkbox"
                  checked={checked}
                  onChange={() => update(checked ? done.filter((x) => x !== i) : [...done, i])}
                />
                <span
                  aria-hidden
                  className={
                    "grid size-7 shrink-0 place-items-center rounded-lg text-xs font-bold peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-500 " +
                    (checked
                      ? "bg-teal-700 text-white"
                      : "bg-indigo-50 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-200")
                  }
                >
                  {checked ? <Check size={16} /> : i + 1}
                </span>
                <span className={checked ? secondary + " line-through" : ""}>{display(item)}</span>
              </label>
            </li>
          )
        })}
      </ol>
      <div
        className={
          "flex flex-wrap items-center justify-between gap-x-2 border-t border-[var(--border)] pt-3 text-xs " +
          secondary
        }
      >
        <span>
          {temporary
            ? "Checks last until you leave this page."
            : "Checks stay in this tab and don’t affect your grade."}
        </span>
        {done.length > 0 && (
          <button className="min-h-11 font-semibold text-[var(--cc-accent)]" onClick={() => update([])}>
            Reset checks
          </button>
        )}
      </div>
    </section>
  )
}
function ReviewBody({
  review,
  scope,
  refresh,
  fetching,
}: {
  review: ReviewPayload
  scope: string
  refresh: () => void
  fetching: boolean
}) {
  const s = review.sections
  const gb = review.progressData?.gradebook
  const practice = review.reviewPeriod === "targeted_practice"
  const period = practice
    ? "Targeted practice"
    : periodBadgeLabel(review.reviewPeriod as ProgressReviewPeriod, review.asOfDate)
  const tasks = s?.actionPlan?.filter(Boolean) ?? []
  const focus = s?.areasToImprove?.filter(Boolean) ?? []
  const strengths = s?.strengths?.filter(Boolean) ?? []
  const practiceText = (s?.practiceFeedback ?? "")
    .split("\n")
    .filter((line) => !tasks.includes(line.trim()))
    .join("\n")
    .trim()
  const title = practice && practiceText ? practiceText : period
  const feedback = [
    { name: "Assessments", icon: BookOpen, text: s?.assessmentFeedback },
    { name: "Practice", icon: TrendingUp, text: practice ? null : practiceText },
    { name: "Attendance", icon: Calendar, text: s?.attendanceFeedback },
    { name: "Classroom participation", icon: Award, text: s?.classroomFeedback },
  ].filter((row) => row.text?.trim())
  const scores = gb
    ? ([
        ["Quizzes", gb.quizScore, gb.categoryStatus?.quiz],
        ["Homework", gb.homeworkScore, gb.categoryStatus?.homework],
        ["Midterm", gb.midtermScore, gb.categoryStatus?.midterm],
        ["Final", gb.finalScore, gb.categoryStatus?.final],
        ["Project", gb.projectScore, gb.categoryStatus?.project],
        ["Attendance", gb.attendanceScore, gb.categoryStatus?.attendance],
        ["Classroom", gb.classroomScore, gb.categoryStatus?.classroom],
        ["Engagement", gb.engagementCredits, gb.categoryStatus?.engagement],
      ] as const)
    : []
  return (
    <>
      <header className="relative rounded-2xl bg-[#171b38] p-5 text-white sm:p-7">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-indigo-100">
            <span className="flex items-center gap-2 font-semibold text-teal-200">
              <Target size={17} />
              {practice ? "Targeted practice" : "Progress review"}
            </span>
            <span>· Published {formatCentralDate(review.createdAt)}</span>
          </div>
          <button
            aria-label="Refresh review"
            title="Refresh review"
            disabled={fetching}
            onClick={refresh}
            className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10 hover:bg-white/20"
          >
            <RefreshCw className={fetching ? "motion-safe:animate-spin" : ""} size={17} />
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-5">
          <div className="min-w-0 flex-[1_1_28rem]">
            <h1 className="text-balance text-xl font-semibold leading-tight tracking-tight sm:text-3xl">
              {display(title)}
            </h1>
            {s?.overallSummary && (
              <p className="mt-3 max-w-[75ch] whitespace-pre-line text-sm leading-6 text-indigo-100">
                {display(s.overallSummary)}
              </p>
            )}
          </div>
          {gb && (
            <div className="rounded-2xl bg-white/10 px-5 py-4">
              <span className="text-xs text-indigo-100">Overall score</span>
              <p className="text-3xl font-semibold tabular-nums">{gb.totalScore.toFixed(1)}</p>
              <p className="text-sm text-teal-200">
                {gb.gradeIsProvisional ? "In progress" : gb.letterGrade}
              </p>
            </div>
          )}
        </div>
      </header>
      {gb && (
        <section className={panel}>
          <h2 className="flex items-center gap-2 font-semibold">
            <GraduationCap size={19} />
            Grade snapshot
          </h2>
          {gb.gradeIsProvisional && (
            <p className={"mt-2 text-sm " + secondary}>
              Only graded work is included.{" "}
              {gb.pendingCategories?.length
                ? "Pending work includes " + gb.pendingCategories.join(", ") + "."
                : ""}
            </p>
          )}
          <dl className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {scores.map(([label, value, status]) => (
              <div key={label} className="rounded-xl bg-[var(--muted)]/65 p-3">
                <dt className={"text-xs " + secondary}>{label}</dt>
                <dd className="mt-1 font-semibold">
                  {status === "pending" || !Number.isFinite(value)
                    ? "Pending"
                    : value.toFixed(1) + (label === "Engagement" ? " cr" : "%")}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <div
        className={
          "grid min-w-0 gap-4 " +
          (tasks.length && (strengths.length || focus.length || s?.encouragement)
            ? "lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]"
            : "")
        }
      >
        {tasks.length > 0 && (
          <Plan items={tasks} storageKey={"cc:review:" + scope + ":" + review.id + ":" + review.createdAt} />
        )}
        {(focus.length > 0 || strengths.length > 0 || s?.encouragement) && (
          <div className="flex min-w-0 flex-col gap-4">
            {strengths.length > 0 && (
              <section className={panel}>
                <h2 className="flex items-center gap-2 font-semibold">
                  <Award size={18} className="text-teal-600 dark:text-teal-300" />
                  Strengths
                </h2>
                <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 marker:text-teal-500">
                  {strengths.map((item, i) => (
                    <li key={i}>{display(item)}</li>
                  ))}
                </ul>
              </section>
            )}
            {focus.length > 0 && (
              <section className={panel + " flex-1"}>
                <h2 className="flex items-center gap-2 font-semibold">
                  <Target size={18} className="text-[var(--cc-accent)]" />
                  Focus areas
                </h2>
                <ul
                  className={
                    practice ? "mt-3 flex flex-wrap gap-2" : "mt-3 list-disc space-y-2 pl-5 text-sm leading-6"
                  }
                >
                  {focus.map((item, i) => (
                    <li
                      key={i}
                      className={
                        practice
                          ? "rounded-xl bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-800 dark:bg-indigo-400/10 dark:text-indigo-200"
                          : ""
                      }
                    >
                      {display(item)}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {s?.encouragement && (
              <section className="rounded-2xl bg-teal-50 p-5 text-teal-950 dark:bg-teal-400/10 dark:text-teal-100">
                <h2 className="flex items-center gap-2 font-semibold">
                  <Sparkles size={18} />
                  Encouragement
                </h2>
                <p className="mt-2 text-sm leading-6">{display(s.encouragement)}</p>
              </section>
            )}
          </div>
        )}
      </div>
      {feedback.length > 0 && (
        <section className={panel + " divide-y divide-[var(--border)]"}>
          {feedback.map(({ name, icon: Icon, text }) => (
            <div key={name} className="py-4 first:pt-0 last:pb-0">
              <h2 className="flex items-center gap-2 font-semibold">
                <Icon className="text-[var(--cc-accent)]" size={18} />
                {name}
              </h2>
              <p className="mt-2 max-w-[85ch] whitespace-pre-line text-sm leading-6">{display(text!)}</p>
            </div>
          ))}
        </section>
      )}
      {!tasks.length &&
        !feedback.length &&
        !focus.length &&
        !strengths.length &&
        !s?.overallSummary &&
        review.contentMarkdown && <p className={panel + " whitespace-pre-wrap"}>{review.contentMarkdown}</p>}
      <nav aria-label="Continue studying" className="flex flex-wrap gap-2">
        {[
          [
            practice && JSON.stringify(focus).includes("codebench-") ? "codebench" : "practice",
            practice && JSON.stringify(focus).includes("codebench-") ? "Open CodeBench" : "Practice Hub",
          ],
          ["grades", "View grades"],
          ["quiz-history", "Review attempts"],
        ].map(([path, label], i) => (
          <Link
            key={path}
            href={"/student/dashboard-v2/" + path}
            className={
              "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium " +
              (i === 0
                ? "bg-[var(--cc-accent)] text-white hover:bg-[var(--cc-accent-hover)]"
                : "border border-[var(--border)] hover:bg-[var(--muted)]")
            }
          >
            {label}
            <ArrowUpRight size={15} />
          </Link>
        ))}
      </nav>
    </>
  )
}

export default function ProgressReviewPage() {
  const scope = useClientScope()
  const enabled = Boolean(scope.userId && (scope.role === "student" || scope.role === "guest"))
  const { data, isFetching, isError, refetch, isPending } = useQuery({
    ...progressReviewOptions(scope),
    enabled,
  })
  const refresh = () => void refetch({ cancelRefetch: false })
  if (!enabled)
    return (
      <Link className={panel + " block underline"} href="/auth/student">
        Sign in to view your review
      </Link>
    )
  if (isPending) return <ModuleListSkeleton rows={5} />
  return (
    <article className={panel + " space-y-4 text-[var(--cc-text)] [overflow-wrap:anywhere]"}>
      {scope.role === "student" ? <OutcomePanel audience="student" /> : null}
      {data ? (
        <>
          <StaleRefreshHint visible={isError} onRetry={refresh} />
          <ReviewBody
            key={data.id}
            review={data}
            scope={scopeToken(scope)}
            refresh={refresh}
            fetching={isFetching}
          />
        </>
      ) : (
        <div className="py-12 text-center">
          <ClipboardCheck className="mx-auto mb-4 text-[var(--cc-accent)]" size={34} />
          <h1 className="text-xl font-semibold">
            {isError ? "Couldn’t load your review" : "No progress review yet"}
          </h1>
          <p className={"my-3 text-sm " + secondary}>
            {isError
              ? "Check your connection and try again."
              : "Your review will appear here when your instructor publishes it."}
          </p>
          <button disabled={isFetching} className="min-h-11 rounded-xl border px-4" onClick={refresh}>
            {isFetching ? "Checking…" : isError ? "Try again" : "Check for updates"}
          </button>
        </div>
      )}
    </article>
  )
}
