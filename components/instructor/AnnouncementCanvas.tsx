"use client"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Command, CommandInput, CommandList, CommandEmpty, CommandItem } from "@/components/ui/command"
import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Check, ChevronsUpDown, ExternalLink, ChevronLeft, ChevronRight } from "lucide-react"
import { instructorApiFetch } from "@/lib/instructor-api-headers"
import { readJson } from "@/lib/data/fetch-json"
import type { Scope } from "@/hooks/data/use-faculty-announcements-query"
import { ModuleListSkeleton } from "@/components/data/module-list-skeleton"
type Course = { label: string; id: number; linked: boolean }
type Topic = {
  title: string
  id: number
  text: string
  date?: string
  href: string
  unread?: boolean
  replies?: number
  pinned?: boolean
  published?: boolean
}
async function fetchCanvas<T>(params: string, signal: AbortSignal, inbox = false) {
  const res = await instructorApiFetch(
    (inbox ? "/api/messages/ecourses" : "/api/instructor/announcements/ecourses") + params,
    {
      signal,
      cache: "no-store",
    },
  )
  return readJson<T>(res)
}
export default function AnnouncementCanvas({
  scope,
  existing = [],
  inbox = false,
  discussions = false,
  initialView,
  onViewChange,
  onCopy,
}: {
  scope: Scope
  existing?: string[]
  inbox?: boolean
  discussions?: boolean
  initialView?: { choice: string; page: number }
  onViewChange?: (view: { choice: string; page: number }) => void
  onCopy?: (item: { title: string; content: string }) => void
}) {
  const [open, setOpen] = useState(false)
  const [choice, setChoice] = useState(initialView?.choice ?? "")
  const [page, setPage] = useState(initialView?.page ?? 1)
  function changePage(page: number) {
    setPage(page)
    onViewChange?.({ choice, page })
  }
  const common = {
    meta: { persist: false },
    staleTime: 120000,
    gcTime: 300000,
    retry: false,
    refetchOnWindowFocus: false,
  }
  const key = [...scope.key, "canvas"]
  const courses = useQuery({
    ...common,
    queryKey: [...key, "courses"],
    queryFn: ({ signal }) => fetchCanvas<{ courses: Course[] }>("", signal),
  })
  const options = courses.data?.courses ?? []
  const linked = options.filter((c) => c.linked)
  const source = options.find((c) => String(c.id) === choice) ?? (linked.length === 1 ? linked[0] : undefined)
  const feed = useQuery({
    ...common,
    enabled: !!source,
    queryKey: [...key, inbox ? "conversations" : discussions ? "discussions" : "posts", source?.id, page],
    queryFn: ({ signal }) =>
      fetchCanvas<{ items: Topic[]; hasNext: boolean }>(
        "?source=" + source!.id + "&page=" + page + (discussions ? "&feed=discussions" : ""),
        signal,
        inbox,
      ),
  })
  if (courses.isPending) return <ModuleListSkeleton rows={2} />
  if (courses.isError)
    return (
      <div role="alert" className="space-y-3 text-sm">
        <p>Couldn’t load teaching courses. Check the eCourses connection in My Courses.</p>
        <Button variant="outline" onClick={() => void courses.refetch()}>
          Retry courses
        </Button>
      </div>
    )
  if (!options.length) return <p>No eCourses teaching courses found.</p>
  return (
    <div className="min-w-0 space-y-3 text-sm">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-label="Canvas course"
            aria-expanded={open}
            className="w-full justify-between gap-2 rounded-xl"
          >
            <span className="truncate">
              {source?.linked ? "Linked · " : ""}
              {source?.label ?? "Choose a teaching course"}
            </span>
            <ChevronsUpDown className="size-4 shrink-0" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] p-1">
          <Command>
            <CommandInput placeholder="Search by course or term" aria-label="Find a Canvas course" />
            <CommandList className="max-h-[min(18rem,45dvh)] overflow-y-auto overscroll-contain">
              <CommandEmpty>No matching courses</CommandEmpty>
              {[...linked, ...options.filter((c) => !c.linked)].map((c) => (
                <CommandItem
                  key={c.id}
                  value={c.id + " " + c.label}
                  onSelect={() => {
                    setChoice(String(c.id))
                    setPage(1)
                    onViewChange?.({ choice: String(c.id), page: 1 })
                    setOpen(false)
                  }}
                  className="cursor-pointer gap-2 rounded-lg py-2"
                >
                  <span className="flex-1 min-w-0 [overflow-wrap:anywhere]">
                    {c.linked ? "Linked · " : ""}
                    {c.label}
                  </span>
                  {source?.id === c.id && <Check className="size-4 shrink-0" />}
                </CommandItem>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {!source?.linked && (
        <p className="text-xs text-[var(--cc-text-muted)]">
          {source
            ? "Preview only. This source is separate from the selected CourseCollab section."
            : "Choose a teaching course to preview. This does not link courses."}
        </p>
      )}
      {source && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-1">
            <Button size="sm" variant="outline" disabled={feed.isFetching} onClick={() => void feed.refetch()}>
              {discussions
                ? feed.isError
                  ? "Retry discussions"
                  : "Refresh discussions"
                : inbox
                  ? feed.isError
                    ? "Retry inbox"
                    : "Refresh inbox"
                  : feed.isError
                    ? "Retry posts"
                    : "Refresh posts"}
            </Button>
            <div className="flex items-center gap-2">
              <Button
                size="icon"
                aria-label="Previous Canvas page"
                variant="ghost"
                disabled={page === 1}
                onClick={() => changePage(page - 1)}
              >
                <ChevronLeft />
              </Button>
              Page {page}
              <Button
                size="icon"
                aria-label="Next Canvas page"
                variant="ghost"
                disabled={!feed.data?.hasNext}
                onClick={() => changePage(page + 1)}
              >
                <ChevronRight />
              </Button>
            </div>
          </div>
          {feed.isPending ? (
            <ModuleListSkeleton rows={3} />
          ) : feed.isError ? (
            <p role="alert">Couldn’t refresh Canvas. Check your connection and permissions.</p>
          ) : !feed.data.items.length ? (
            <p className="rounded-xl border p-6 text-center">
              No {inbox ? "conversations" : discussions ? "discussions" : "announcements"} in this Canvas course.
            </p>
          ) : null}
          <div className="divide-y">
            {feed.data?.items.map((item) => (
              <article key={item.id} className="space-y-2 py-4">
                <h3 className="break-words font-semibold">
                  {item.unread && <span className="text-xs text-[var(--cc-accent)] mr-2">Unread</span>}
                  {item.title}
                </h3>
                {discussions && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {item.pinned && (
                      <span className="rounded-full bg-[var(--cc-accent-soft)] px-2 py-1">Pinned</span>
                    )}
                    {item.published === false && (
                      <span className="rounded-full bg-[var(--muted)] px-2 py-1">Draft</span>
                    )}
                    {item.replies != null && (
                      <span>
                        {item.replies} {item.replies === 1 ? "reply" : "replies"}
                      </span>
                    )}
                  </div>
                )}
                {item.date && (
                  <time className="text-xs text-[var(--cc-text-muted)]">
                    {new Date(item.date).toLocaleDateString("en-US", { timeZone: "America/Chicago" })}
                  </time>
                )}
                <p className="line-clamp-3 break-words">{item.text}</p>
                {existing.some((t) => t.trim().toLowerCase() === item.title.trim().toLowerCase()) && (
                  <p className="text-xs text-amber-700 dark:text-amber-300">
                    A post with this title already exists.
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-3">
                  {onCopy && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        onCopy({
                          title: item.title,
                          content:
                            "<p>" +
                            item.text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;") +
                            "</p>",
                        })
                      }
                    >
                      Copy to draft
                    </Button>
                  )}
                  <a
                    href={item.href}
                    className="inline-flex items-center gap-1 text-xs font-medium underline"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open in eCourses
                    <ExternalLink size={13} />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
