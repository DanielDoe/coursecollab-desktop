"use client"

import { useQueryClient } from "@tanstack/react-query"
import { practiceQuery } from "@/lib/data/faculty-practice"
import { useCallback, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { buildInstructorAuthorizedApiHeaders, instructorApiFetch } from "@/lib/instructor-api-headers"
import { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"
import { cn } from "@/lib/utils"
import { Loader2, Sparkles } from "lucide-react"
import { toast } from "@/lib/app-toast"

type Props = {
  session?: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onGenerated: (deckId: number) => Promise<void>
}

export function InstructorFlashcardGenerateDialog({ session, open, onOpenChange, onGenerated }: Props) {
  const chrome = facultyEmbedChrome("flashcards")
  const [topicName, setTopicName] = useState("")
  const [topicNames, setTopicNames] = useState<string[]>([])
  const [loadingTopics, setLoadingTopics] = useState(false)
  const [generating, setGenerating] = useState(false)

  const qc = useQueryClient()
  const [failed, fail] = useState(false)
  const loadTopics = useCallback(async () => {
    setLoadingTopics(true)
    try {
      fail(false)
      const data = await qc.fetchQuery(practiceQuery<{ topics: { name: string }[] }>("topics"))
      const names = (data.topics || []).map((t: { name: string }) => t.name).filter(Boolean)
      setTopicNames(names)
      setTopicName(names[0] ?? "")
    } catch (err: unknown) {
      toast.error("Could not load question bank topics", {
        description: err instanceof Error ? err.message : undefined,
      })
      fail(true)
      setTopicNames([])
      setTopicName("")
    } finally {
      setLoadingTopics(false)
    }
  }, [qc])

  useEffect(() => {
    if (open) void loadTopics()
  }, [open, loadTopics])

  const generate = async () => {
    if (!topicName.trim()) {
      toast.error("Select a question bank topic")
      return
    }
    setGenerating(true)
    try {
      const res = await instructorApiFetch("/api/instructor/flashcards/generate-from-bank", {
        method: "POST",
        headers: buildInstructorAuthorizedApiHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ session, topicName: topicName.trim() }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Generate failed")
      toast.success(`Added ${data.cardsAdded} cards`, {
        description: data.skipped > 0 ? `${data.skipped} duplicates skipped` : `Deck ready for ${topicName}`,
      })
      onOpenChange(false)
      if (data.deckId) await onGenerated(Number(data.deckId))
    } catch (err: unknown) {
      toast.error("Generate failed", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setGenerating(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className={cn("h-4 w-4", chrome.p.iconText)} />
            Generate from question bank
          </DialogTitle>
          <DialogDescription>
            Creates or updates an unpublished draft with up to 20 cards from questions in the selected topic.
          </DialogDescription>
        </DialogHeader>

        {loadingTopics ? (
          <div className="flex min-h-[4rem] items-center justify-center">
            <Loader2 className={cn("h-5 w-5 animate-spin", chrome.p.iconText)} />
          </div>
        ) : failed ? (
          <Button variant="outline" onClick={() => void loadTopics()}>
            Retry topics
          </Button>
        ) : topicNames.length === 0 ? (
          <p className="text-sm text-muted-foreground">Add questions in Assessments → Question Bank first.</p>
        ) : (
          <div className="space-y-2">
            <Label htmlFor="generate-topic">Question bank topic</Label>
            <Select value={topicName} onValueChange={setTopicName}>
              <SelectTrigger id="generate-topic" className="h-9">
                <SelectValue placeholder="Select topic" />
              </SelectTrigger>
              <SelectContent className="max-h-[min(16rem,var(--radix-select-content-available-height))] w-[var(--radix-select-trigger-width)]">
                {topicNames.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={generating}>
            Cancel
          </Button>
          <Button
            className={chrome.cta}
            onClick={() => void generate()}
            disabled={generating || loadingTopics || topicNames.length === 0 || !topicName}
          >
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : "Generate deck"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
