"use client"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowLeft } from "lucide-react"
import { letterDetailQuery, letterInboxQuery } from "@/components/instructor/recommendations/use-letter-inbox"
import { InstructorRequestWorkspace } from "@/components/instructor/recommendations/instructor-request-workspace"
import { Button } from "@/components/ui/button"

export default function InstructorRecommendationDetailPage() {
  const requestId = String(useParams().requestId ?? ""),
    id = Number(requestId)
  const client = useQueryClient(),
    router = useRouter(),
    q = useQuery(letterDetailQuery(id))
  const refresh = async () => {
    await Promise.all(
      [letterInboxQuery(), letterDetailQuery(id, true), letterDetailQuery(id)].map(({ queryKey }) =>
        client.invalidateQueries({ queryKey }),
      ),
    )
  }
  const home = "/faculty/dashboard/recommendations/all"
  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
        <div>
          <h1 className="text-lg font-semibold">Request workspace</h1>
          <p className="text-xs text-[var(--cc-text-secondary)]">Request {requestId}</p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href={home}>
            <ArrowLeft />
            All letters
          </Link>
        </Button>
      </header>
      {q.data && q.isError && (
        <div role="alert">
          Couldn’t refresh the letter. Your edits are still open.{" "}
          <Button variant="outline" onClick={() => void q.refetch()}>
            Retry
          </Button>
        </div>
      )}
      {!Number.isSafeInteger(id) || id < 1 ? (
        <p role="alert">Invalid request.</p>
      ) : q.isError && !q.data ? (
        <div role="alert">
          {q.error.message}{" "}
          <Button variant="outline" onClick={() => void q.refetch()}>
            Retry
          </Button>
        </div>
      ) : !q.data ? (
        <p role="status">Loading letter…</p>
      ) : (
        <InstructorRequestWorkspace
          key={requestId}
          requestId={requestId}
          bundle={q.data}
          showDetailLink={false}
          onAfterMutation={refresh}
          onRequestDeleted={() => {
            client.removeQueries({ queryKey: letterDetailQuery(id, true).queryKey })
            void client.invalidateQueries({ queryKey: letterInboxQuery().queryKey })
            router.replace(home)
            client.removeQueries({ queryKey: letterDetailQuery(id).queryKey })
          }}
        />
      )}
    </div>
  )
}
