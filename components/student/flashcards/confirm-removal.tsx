"use client"

import type { ReactElement } from "react"
import { Trash2 } from "lucide-react"
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog"

export function ConfirmRemoval({
  children,
  title,
  subject,
  onConfirm,
}: {
  children: ReactElement
  title: string
  subject: string
  onConfirm: () => Promise<void>
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{children}</AlertDialogTrigger>
      <AlertDialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-3xl p-5 text-[var(--cc-text)] sm:rounded-3xl">
        <AlertDialogHeader className="gap-2 text-left">
          <span className="grid size-11 place-items-center rounded-2xl bg-red-500/10 text-red-600 dark:text-red-300">
            <Trash2 size={21} />
          </span>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription className="text-sm leading-relaxed text-[var(--cc-text)]/80">
            <span className="mb-2 block max-h-28 overflow-auto rounded-xl bg-[var(--muted)] p-3 font-medium [overflow-wrap:anywhere]">
              {subject}
            </span>
            This action is permanent and cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="grid grid-cols-2 gap-2 sm:space-x-0">
          <AlertDialogCancel className="mt-0 h-11 rounded-xl">Cancel</AlertDialogCancel>
          <AlertDialogAction
            className="h-11 rounded-xl bg-red-600 text-white hover:bg-red-700"
            onClick={() => void onConfirm()}
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
