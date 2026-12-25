"use client"


import { instructorApiFetch } from "@/lib/instructor-api-headers"
import { studentApiFetch } from "@/lib/auth"
import { useEffect, useRef, useState } from "react"
import { formatCentralDateTime } from "@/lib/timezone"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Eye, Pin, Calendar, User, FileText, Image, Video, X, Maximize2, Minimize2, Lock, Sparkles } from "lucide-react"
import { ReactionBar } from "./reaction-bar"
import { AnnouncementComments } from "./announcement-comments"
import { Separator } from "@/components/ui/separator"
import { motion } from "framer-motion"
import { ScrollArea } from "@/components/ui/scroll-area"
import { AnnouncementContent } from "@/components/announcements/AnnouncementContent"
import { AnnouncementAttachmentActions } from "@/components/announcements/AnnouncementAttachmentActions"
import { ANNOUNCEMENT_STUDENT_LOCKED_MESSAGE } from "@/lib/announcement-student-lock"
import { cn } from "@/lib/utils"

interface Announcement {
  id: number
  title: string
  content: string
  author_name?: string
  author_email?: string
  pinned: boolean
  allow_reactions: boolean
  allow_comments: boolean
  views_count: number
  reactions_count: number
  reactions_breakdown?: Record<string, number>
  my_reaction?: string | null
  created_at: string
  updated_at: string
  attachments?: Array<{ name: string; url: string; type: string }>
  student_content_locked?: boolean
  attachment_count?: number
  ai_summary?: string | null
}

interface AnnouncementDetailModalProps {
  announcement: Announcement | null
  studentId?: string
  instructorId?: string
  detailsLoaded?: boolean
  viewerMode?: "student" | "instructor"
  isOpen: boolean
  onClose: () => void
  onReactionChange?: (reaction: string | null) => void
  onCommentCountChange?: (count: number) => void
  onViewCountChange?: (announcementId: number, totalViews: number) => void
}

const getFileIcon = (type: string) => {
  if (type.startsWith('image/')) return Image
  if (type.startsWith('video/')) return Video
  return FileText
}

export function AnnouncementDetailModal({ 
  announcement, 
  studentId,
  instructorId,
  detailsLoaded = false,
  viewerMode = studentId ? "student" : "instructor",
  isOpen,
  onClose,
  onReactionChange,
  onCommentCountChange,
  onViewCountChange,
}: AnnouncementDetailModalProps) {
  const [localAnnouncement, setLocalAnnouncement] = useState<Announcement | null>(announcement)
  const [isExpanded, setIsExpanded] = useState(false)

  const isInstructorView = viewerMode === "instructor"
  const actorId = isInstructorView ? instructorId : studentId

  // Update local state when announcement prop changes
  useEffect(() => {
    setLocalAnnouncement(announcement)
  }, [announcement])

  useEffect(() => {
    if (!isOpen) {
      setIsExpanded(false)
    }
  }, [isOpen])

  const announcementId = announcement?.id
  useEffect(() => {
    if (detailsLoaded || !isOpen || !announcementId || !actorId) return
    let active = true
    const fetchAnnouncementDetails = async () => {
      try {
        const query = isInstructorView
          ? `instructorId=${encodeURIComponent(actorId)}`
          : `studentId=${encodeURIComponent(actorId)}`
        const response = await (isInstructorView ? instructorApiFetch : studentApiFetch)(`/api/announcements/${announcementId}?${query}`)
        const data = await response.json()
        if (active && response.ok && data.announcement) {
          setLocalAnnouncement({
            ...data.announcement,
            views_count: Number(data.announcement.views_count ?? 0),
            reactions_count: Number(data.announcement.reactions_count ?? 0),
          })
        }
      } catch (error) {
        console.error('Error fetching announcement details:', error)
      }
    }
    void fetchAnnouncementDetails()
    return () => { active = false }
  }, [isOpen, announcementId, actorId, isInstructorView, detailsLoaded])

  const viewedId = localAnnouncement?.id
  const callback = useRef(onViewCountChange)
  const recorded = useRef<string | null>(null)
  useEffect(() => { callback.current = onViewCountChange }, [onViewCountChange])
  // A count update rerenders the parent. Record each opening once, including in Strict Mode.
  useEffect(() => {
    if (!isOpen) recorded.current = null
    if (isOpen && viewedId && studentId && !isInstructorView) {
      const key = studentId + ":" + viewedId
      if (recorded.current === key) return
      recorded.current = key
      const recordView = async () => {
        try {
          const response = await studentApiFetch(`/api/announcements/${viewedId}/view`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ studentId })
          })
          const data = await response.json()
          if (response.ok && typeof data.totalViews === "number") {
            setLocalAnnouncement((prev) =>
              prev?.id === viewedId ? { ...prev, views_count: data.totalViews } : prev,
            )
            if (recorded.current === key) callback.current?.(viewedId, data.totalViews)
          }
        } catch (error) {
          console.error('Error recording view:', error)
        }
      }

      recordView()
    }
  }, [isOpen, viewedId, studentId, isInstructorView])

  if (!localAnnouncement) return null

  const isLockedForStudents =
    !isInstructorView && localAnnouncement.student_content_locked === true
  const lockedAttachmentCount = Number(
    localAnnouncement.attachment_count ??
      localAnnouncement.attachments?.length ??
      0,
  )

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent
        className={cn(
          "p-0 overflow-hidden flex flex-col gap-0",
          "w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)]",
          "h-[calc(100dvh-1rem)] max-h-[calc(100dvh-1rem)]",
          "sm:w-[min(60rem,calc(100vw-2rem))] sm:max-w-[min(60rem,calc(100vw-2rem))]",
          "sm:h-[90vh] sm:max-h-[90vh]",
          isExpanded &&
            "!max-w-[calc(100vw-0.5rem)] !w-[calc(100vw-0.5rem)] h-[calc(100dvh-0.5rem)] max-h-[calc(100dvh-0.5rem)] sm:!max-w-[98vw] sm:!w-[98vw] sm:h-[96vh] sm:max-h-[96vh]",
          "bg-[var(--card)] text-[var(--cc-text)] motion-safe:transition-colors",
        )}
        showCloseButton={false}

      >
        <div className="flex flex-col h-full min-h-0">
          {/* Header */}
          <DialogHeader className="px-4 sm:px-4 md:px-6 pt-4 sm:pt-4 md:pt-6 pb-3 sm:pb-3 md:pb-4 border-b border-slate-200 dark:border-slate-700 flex-shrink-0 max-h-[42dvh] overflow-y-auto text-left [overflow-wrap:anywhere]">
            <div className="flex items-start justify-between gap-2 sm:gap-3 md:gap-4">
              <div className="flex-1 min-w-0 mx-auto sm:mx-0">
                {/* Pinned Badge */}
                {localAnnouncement.pinned && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mb-2 sm:mb-3 flex justify-center sm:justify-start"
                  >
                    <Badge className="bg-sky-600 dark:bg-sky-600 text-white text-xs sm:text-sm px-2 sm:px-3 py-0.5 sm:py-1 border-0 shadow-sm shadow-sky-600/20">
                      <Pin className="w-3 h-3 mr-1 shrink-0" />
                      Pinned
                    </Badge>
                  </motion.div>
                )}
                {isInstructorView && localAnnouncement.student_content_locked && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mb-2 sm:mb-3 flex justify-center sm:justify-start"
                  >
                    <Badge className="bg-amber-500/15 text-amber-900 ring-1 ring-inset ring-amber-500/30 dark:bg-amber-500/15 dark:text-amber-100 text-xs sm:text-sm px-2 sm:px-3 py-0.5 sm:py-1">
                      <Lock className="w-3 h-3 mr-1 shrink-0" />
                      Locked for students
                    </Badge>
                  </motion.div>
                )}
                {isLockedForStudents && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mb-2 sm:mb-3 flex justify-center sm:justify-start"
                  >
                    <Badge className="bg-amber-500/15 text-amber-900 ring-1 ring-inset ring-amber-500/30 dark:bg-amber-500/15 dark:text-amber-100 text-xs sm:text-sm px-2 sm:px-3 py-0.5 sm:py-1">
                      <Lock className="w-3 h-3 mr-1 shrink-0" />
                      Locked
                    </Badge>
                  </motion.div>
                )}

                {/* Title */}
                <DialogTitle className="text-lg sm:text-xl md:text-2xl font-bold text-slate-900 dark:text-slate-100 leading-tight mb-2 sm:mb-3 break-words">
                  {localAnnouncement.title}
                </DialogTitle>

                {/* Metadata */}
                <div className="flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 md:gap-3 text-xs sm:text-sm text-slate-500 dark:text-slate-400 flex-wrap">
                  {localAnnouncement.author_name && (
                    <>
                      <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
                        <User className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                        <span className="font-medium break-words">{localAnnouncement.author_name}</span>
                      </div>
                      <span className="shrink-0">•</span>
                    </>
                  )}
                  <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
                    <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                    <span className="break-words">{formatCentralDateTime(localAnnouncement.created_at)}</span>
                  </div>
                  {localAnnouncement.updated_at !== localAnnouncement.created_at && (
                    <>
                      <span className="shrink-0">•</span>
                      <Badge variant="secondary" className="text-[10px] sm:text-xs px-1.5 sm:px-2 py-0 shrink-0">Edited</Badge>
                    </>
                  )}
                  <span className="shrink-0">•</span>
                  <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
                    <Eye className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                    <span className="break-words">{Number(localAnnouncement.views_count)} {Number(localAnnouncement.views_count)===1?"view":"views"}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsExpanded((prev) => !prev)}
                  className="size-11 rounded-xl hover:bg-[var(--muted)]"
                  aria-label={isExpanded?"Exit expanded view":"Expand for wider view"} title={isExpanded ? "Exit expanded view" : "Expand for wider view"}
                >
                  {isExpanded ? (
                    <Minimize2 className="w-4 h-4 sm:w-5 sm:h-5" />
                  ) : (
                    <Maximize2 className="w-4 h-4 sm:w-5 sm:h-5" />
                  )}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Close announcement"
                  onClick={onClose}
                  className="size-11 rounded-xl hover:bg-[var(--muted)]"
                >
                  <X className="w-4 h-4 sm:w-5 sm:h-5" />
                </Button>
              </div>
            </div>
          </DialogHeader>

          {/* Scrollable Content */}
          <div className="flex-1 min-h-0 overflow-hidden">
            <ScrollArea className="h-full w-full">
              <div
                className={cn(
                  "mx-auto w-full px-4 sm:px-5 md:px-6 py-4 sm:py-5 md:py-6 space-y-5 sm:space-y-6",
                  isExpanded ? "max-w-5xl" : "max-w-2xl",
                )}
              >
            {!isInstructorView && !isLockedForStudents && localAnnouncement.ai_summary?.trim() ? (
              <div className="rounded-xl border border-sky-200/70 bg-sky-50/60 px-4 py-3 dark:border-sky-500/25 dark:bg-sky-950/25">
                <div className="mb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-300">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  AI Summary
                </div>
                <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                  {localAnnouncement.ai_summary}
                </p>
              </div>
            ) : null}

            {/* Main Content */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.15 }}
              className="w-full"
            >
              {isLockedForStudents ? (
                <div className="flex items-start gap-3 rounded-xl bg-amber-500/10 p-4 text-left text-sm leading-6 text-amber-900 dark:text-amber-100">
                  <Lock className="mt-1 size-5 shrink-0" />
                  <p>{ANNOUNCEMENT_STUDENT_LOCKED_MESSAGE}</p>
                </div>
              ) : (
                <AnnouncementContent
                  content={localAnnouncement.content}
                  className="text-sm sm:text-base leading-relaxed break-words overflow-x-auto max-w-full text-left"
                />
              )}
            </motion.div>

            {/* Attachments */}
            {isLockedForStudents && lockedAttachmentCount > 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.15 }}
                className="space-y-3 sm:space-y-4"
              >
                <Separator />
                <div className="rounded-xl border border-amber-200/60 bg-amber-50/40 p-4 text-center dark:border-amber-500/20 dark:bg-amber-950/20 sm:text-left">
                  <div className="flex flex-col items-center gap-2 sm:flex-row sm:items-start">
                    <Lock className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
                    <div>
                      <p className="text-sm font-semibold text-amber-900 dark:text-amber-100">
                        {lockedAttachmentCount} attachment{lockedAttachmentCount === 1 ? "" : "s"} locked
                      </p>
                      <p className="text-xs text-amber-800/80 dark:text-amber-200/80">
                        Files will be available after your instructor unlocks this announcement.
                      </p>
                    </div>
                  </div>
                </div>
              </motion.div>
            ) : localAnnouncement.attachments && localAnnouncement.attachments.length > 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.15 }}
                className="space-y-3 sm:space-y-4"
              >
                <Separator />
                
                <div className="space-y-2 sm:space-y-3">
                  <div className="flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2">
                    <FileText className="w-4 h-4 sm:w-5 sm:h-5 text-slate-600 dark:text-slate-400 shrink-0" />
                    <h4 className="text-base sm:text-lg font-semibold text-slate-800 dark:text-slate-200 break-words">
                      Attachments ({localAnnouncement.attachments.length})
                    </h4>
                  </div>
                  
                  <div className="grid gap-2 sm:gap-3">
                    {localAnnouncement.attachments.map((attachment, index) => {
                      const Icon = getFileIcon(attachment.type || "")
                      return (
                        <motion.div
                          key={index}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.15 }}
                          className="group flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between p-3 sm:p-4 rounded-lg sm:rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 hover:bg-sky-50 dark:hover:bg-sky-950/20 hover:border-sky-300 dark:hover:border-sky-700 bg-[var(--card)] text-[var(--cc-text)] motion-safe:transition-colors"
                        >
                          <div className="flex items-center gap-2 sm:gap-3 md:gap-4 min-w-0 flex-1 w-full">
                            <div className="p-2 sm:p-3 rounded-lg bg-white dark:bg-slate-700 shadow-sm group-hover:shadow-md transition-shadow duration-200 shrink-0">
                              <Icon className="w-5 h-5 sm:w-6 sm:h-6 text-slate-600 dark:text-slate-400" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm sm:text-base font-semibold text-slate-800 dark:text-slate-200 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors duration-200 break-words">
                                {attachment.name}
                              </p>
                              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-500 break-words">
                                {attachment.type}
                              </p>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center justify-center gap-2 w-full sm:w-auto sm:self-auto">
                            <AnnouncementAttachmentActions attachment={attachment} />
                          </div>
                        </motion.div>
                      )
                    })}
                  </div>
                </div>
              </motion.div>
            ) : null}

            {!isLockedForStudents && <Separator />}

            {/* Reaction Section — students only */}
            {!isInstructorView && !isLockedForStudents && localAnnouncement.allow_reactions && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.15 }}
                className="space-y-3 sm:space-y-4 text-center sm:text-left"
              >
                <h4 className="text-base sm:text-lg font-semibold text-slate-800 dark:text-slate-200 break-words">
                  <span className="sm:hidden">How do you feel?</span>
                  <span className="hidden sm:inline">How do you feel about this announcement?</span>
                </h4>
                <div className="flex justify-center sm:justify-start">
                <ReactionBar
                  announcementId={localAnnouncement.id}
                  studentId={studentId!}
                  currentReaction={localAnnouncement.my_reaction}
                  reactionsBreakdown={localAnnouncement.reactions_breakdown}
                  onReactionChange={(reaction) => {
                    if (localAnnouncement) {
                      setLocalAnnouncement({
                        ...localAnnouncement,
                        my_reaction: reaction
                      })
                    }
                    onReactionChange?.(reaction)
                  }}
                />
                </div>
              </motion.div>
            )}

            {/* Separator between reactions and comments */}
            {!isInstructorView && !isLockedForStudents && localAnnouncement.allow_reactions && localAnnouncement.allow_comments && <Separator />}

            {/* Comments Section */}
            {!isLockedForStudents && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.15 }}
              className="text-center sm:text-left"
            >
              <AnnouncementComments
                announcementId={localAnnouncement.id}
                studentId={studentId || ""}
                onCountChange={onCommentCountChange}
                allowComments={localAnnouncement.allow_comments}
                readOnly={isInstructorView}
              />
            </motion.div>
            )}
              </div>
            </ScrollArea>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
