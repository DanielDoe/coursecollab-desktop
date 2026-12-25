import { memo, useState } from "react"
import { BookOpen, MessagesSquare, TextQuote, Upload, AudioLines } from "lucide-react"

const bars = Array.from({ length: 115 }, (_, i) => {
  const x = i / 114
  const peak = (center: number, width: number) => Math.exp(-Math.pow((x - center) / width, 2))
  const h =
    3 +
    (peak(0.16, 0.061) * 33 +
      peak(0.32, 0.05) * 63 +
      peak(0.55, 0.09) * 90 +
      peak(0.73, 0.045) * 46 +
      peak(0.86, 0.034) * 24) *
      (0.32 + 0.68 * Math.abs(Math.cos(i * 4.2) * Math.sin(i * 1.49)))
  return <path key={i} d={`M${3 + i * 5} ${50 - h / 2}v${h}`} stroke={i < 62 ? "#aaa0ff" : "#65dfcd"} />
})
export const StudioWave = memo(function StudioWave() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 576 100"
      preserveAspectRatio="none"
      className="block h-full w-full"
      strokeWidth="2.8"
      strokeLinecap="round"
    >
      {bars}
    </svg>
  )
})

export function AudioFileArt() {
  return (
    <svg className="mx-auto h-24 w-40" viewBox="0 0 160 96" aria-hidden>
      <g fill="none" stroke="currentColor" opacity=".16">
        <circle cx="80" cy="48" r="46" />
        <circle cx="80" cy="48" r="38" />
      </g>
      <rect x="48" y="18" width="54" height="67" rx="8" transform="rotate(-14 75 52)" fill="#63d8c3" />
      <rect x="59" y="13" width="54" height="68" rx="8" transform="rotate(12 86 47)" fill="#aaa2ff" />
      <rect x="53" y="12" width="54" height="68" rx="8" fill="#5345df" stroke="#e7e5ff" strokeWidth="2" />
      <path
        d="M64 44v5m5-10v15m5-22v28m6-24v18m6-25v32m5-22v15m5-10v5"
        stroke="white"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M128 14l2 7 7 2-7 2-2 7-2-7-7-2 7-2zM28 57l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#9182ff" />
    </svg>
  )
}
export function DropAudio({
  pick,
  acceptFile,
  disabled,
}: {
  pick: () => void
  acceptFile: (f?: File) => void
  disabled: boolean
}) {
  const [over, setOver] = useState(false)
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={pick}
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        if (!disabled) acceptFile(e.dataTransfer.files[0])
      }}
      className={
        "group flex min-h-72 w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-5 text-center transition-colors hover:border-indigo-500 focus-visible:ring-2 [&>*]:pointer-events-none " +
        (over ? "border-indigo-500 bg-indigo-500/15" : "border-indigo-400/50 bg-indigo-500/5")
      }
    >
      <AudioFileArt />
      <span className="text-lg font-semibold">{over ? "Drop to review" : "Drop your audio here"}</span>
      <span className="text-xs opacity-75">MP3, WAV, M4A, WebM, OGG, FLAC and more</span>
      <span className="mt-2 inline-flex h-11 items-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white shadow-sm group-hover:bg-indigo-700">
        <Upload size={17} />
        Choose audio
      </span>
    </button>
  )
}
export function StudyTools({ chat }: { chat: boolean }) {
  return (
    <aside className="flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-sm sm:p-6">
      <h2 className="mb-5 text-lg font-semibold tracking-tight">Your study kit</h2>
      {[
        {
          icon: TextQuote,
          title: "Transcript",
          copy: "Read along as you replay the lecture.",
          color: "bg-teal-500/10 text-teal-700 dark:text-teal-300",
        },
        {
          icon: BookOpen,
          title: "Study guide",
          copy: "Review key ideas, definitions and practice questions.",
          color: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
        },
        ...(chat
          ? [
              {
                icon: MessagesSquare,
                title: "Ask Cora",
                copy: "Get explanations based on what was said in class.",
                color: "bg-orange-500/10 text-orange-700 dark:text-orange-300",
              },
            ]
          : []),
      ].map(({ icon: Icon, title, copy, color }) => (
        <div
          key={title}
          className="flex flex-1 items-center gap-3 border-t border-[var(--border)] py-5 lg:py-4"
        >
          <span className={"grid size-10 shrink-0 place-items-center rounded-xl " + color}>
            <Icon size={20} />
          </span>
          <div>
            <h3 className="text-sm font-semibold">{title}</h3>
            <p className="mt-1 text-sm leading-relaxed opacity-75">{copy}</p>
          </div>
        </div>
      ))}
    </aside>
  )
}
export function PlayerTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="relative isolate overflow-hidden rounded-xl bg-[#191938] p-4 text-white sm:p-5">
      <div className="absolute inset-y-0 right-0 -z-10 w-1/3 opacity-70">
        <StudioWave />
      </div>
      <div className="flex items-center gap-2 text-xs font-medium text-[#8ce5d6]">
        <AudioLines size={16} />
        {subtitle || "Lecture audio"}
      </div>
      <h1 className="mt-2 w-2/3 text-xl font-semibold tracking-tight [overflow-wrap:anywhere] sm:text-2xl">
        {title}
      </h1>
    </div>
  )
}
