"use client"

import {Dialog,DialogContent,DialogTitle,DialogTrigger} from "@/components/ui/dialog"
import { useState } from "react"
import { Download, FileText, ImageOff } from "lucide-react"
import { cn } from "@/lib/utils"
import { openDesktopUrl } from "@/lib/desktop-open-url"
import { solutionImageDisplayUrl } from "@/lib/heic-image"
import {
  isMessageImageAttachment,
  isPersistedMessageAttachmentUrl,
} from "@/lib/direct-messages/attachments"
import type { MessageAttachment } from "@/lib/direct-messages/types"

type MessageAttachmentViewProps = {
  attachment: MessageAttachment
  isMine: boolean
}

function MessageImagePreview({ attachment, isMine }: MessageAttachmentViewProps) {
  const sized = solutionImageDisplayUrl(attachment.fileUrl, attachment.mimeType, attachment.fileName)
  const [src, setSrc] = useState(sized)
  const [missing,setMissing]=useState(false)

  return (
    <Dialog><DialogTrigger asChild><button
      type="button"
      className={cn(
        "block max-w-full rounded-lg overflow-hidden border text-left transition-opacity hover:opacity-95",
        isMine ? "border-white/20" : "border-slate-200/80 dark:border-white/10",
      )}
    >
      {missing?<span className="flex items-center gap-2 p-3"><ImageOff size={16}/>Preview unavailable</span>:<img
        src={src}
        alt={attachment.fileName || "Image attachment"}
        className="max-h-72 max-w-full w-auto object-contain bg-black/5 dark:bg-black/20"
        loading="lazy"
        onError={() => {
          if (src !== attachment.fileUrl) setSrc(attachment.fileUrl);else setMissing(true)
        }}
      />}
      {attachment.fileName ? (
        <span
          className={cn(
            "block px-2 py-1 text-[11px] truncate",
            isMine ? "text-white/80" : "text-slate-600 dark:text-slate-300",
          )}
        >
          {attachment.fileName}
        </span>
      ) : null}
    </button></DialogTrigger>
    <DialogContent className="max-w-3xl">
      <DialogTitle className="truncate pr-8">{attachment.fileName}</DialogTitle>
      {!missing&&<img className="max-h-[65dvh] w-full object-contain" src={attachment.fileUrl} alt={attachment.fileName}/>}
      <button className="inline-flex items-center gap-2 text-sm font-medium" onClick={()=>void openDesktopUrl(attachment.fileUrl)}><Download size={16}/>Open original</button>
    </DialogContent></Dialog>
  )
}

export function MessageAttachmentView({ attachment, isMine }: MessageAttachmentViewProps) {
  const valid = isPersistedMessageAttachmentUrl(attachment.fileUrl)
  const isImage = isMessageImageAttachment(attachment.mimeType, attachment.fileName)

  if (!valid) {
    return (
      <p
        className={cn(
          "inline-flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs max-w-full",
          isMine
            ? "bg-white/10 text-white/90"
            : "bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-100 border border-amber-200/80 dark:border-amber-800/50",
        )}
      >
        <ImageOff className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span>Attachment did not upload — ask the sender to resend the file.</span>
      </p>
    )
  }

  if (isImage) {
    return <MessageImagePreview attachment={attachment} isMine={isMine} />
  }

  return (
    <a
      href={attachment.fileUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => {
        e.preventDefault()
        void openDesktopUrl(attachment.fileUrl)
      }}
      className={cn(
        "inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium w-fit max-w-full",
        isMine
          ? "bg-white/15 text-white hover:bg-white/20"
          : "bg-slate-200/80 dark:bg-slate-700/80 text-slate-800 dark:text-slate-100 hover:opacity-90",
      )}
    >
      <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden />
      <span className="truncate">{attachment.fileName || "Download file"}</span>
      <Download className="h-3 w-3 shrink-0 opacity-70" aria-hidden />
    </a>
  )
}
