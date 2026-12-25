import {
  Atom,
  Binary,
  Braces,
  CircuitBoard,
  CodeXml,
  Compass,
  FunctionSquare,
  Network,
  Sigma,
  Terminal,
  WandSparkles,
  ChartSpline,
  Grid3X3,
  Workflow,
  MemoryStick,
  FolderCode,
  GitBranch,
  Repeat2,
  Blocks,
  Activity,
  type LucideIcon,
} from "lucide-react"

const palettes = [
  ["#e6e3ff", "#5241b7", "#ad9eff"],
  ["#d3f5ec", "#096761", "#5dd7bf"],
  ["#ffebce", "#963d19", "#ffa867"],
  ["#d9ecff", "#23529a", "#82bfff"],
  ["#fce2ee", "#932d62", "#f790bd"],
  ["#eef1c8", "#566513", "#c0d454"],
]
const symbols = [
  Compass,
  CodeXml,
  Braces,
  Binary,
  Network,
  Terminal,
  FunctionSquare,
  CircuitBoard,
  Atom,
  Sigma,
]
function topic(title: string, index: number): LucideIcon {
  if (/project/i.test(title)) return Workflow
  if (/plotting/i.test(title)) return ChartSpline
  if (/simulation/i.test(title)) return Activity
  if (/matrix/i.test(title)) return Grid3X3
  if (/memory/i.test(title)) return MemoryStick
  if (/file i/i.test(title)) return FolderCode
  if (/branch/i.test(title)) return GitBranch
  if (/modular/i.test(title)) return Blocks
  if (/recursion/i.test(title)) return Repeat2
  if (/loop|iteration/i.test(title)) return Network
  if (/function/i.test(title)) return FunctionSquare
  if (/array|pointer/i.test(title)) return Braces
  if (/matlab/i.test(title)) return Sigma
  return symbols[index % symbols.length]
}
export function DeckCover({
  title,
  number,
  personal,
  count,
  list,
}: {
  title: string
  number?: string
  personal: boolean
  count: number
  list: boolean
}) {
  const i = number
    ? Math.max(0, Number(number.slice(-6)) - 1)
    : Array.from(title).reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 997, 0)
  const [paper, ink, accent] = palettes[i % palettes.length]
  const Icon = personal ? WandSparkles : topic(title, i)
  const label = number ? "Lecture " + number.padStart(2, "0") : personal ? "My deck" : "Course"
  if (list)
    return (
      <div className="flex items-center gap-3 text-sm font-semibold">
        <span
          className="grid size-11 place-items-center rounded-xl"
          style={{ background: paper, color: ink }}
        >
          <Icon size={22} />
        </span>
        <span>
          {label}
          <span className="block text-xs font-normal opacity-80">
            {count} {count === 1 ? "card" : "cards"}
          </span>
        </span>
      </div>
    )
  return (
    <div
      className="relative -mx-2 -mt-2 flex h-[108px] flex-col justify-center overflow-hidden rounded-xl px-4"
      style={{ background: paper, color: ink }}
    >
      <span className="relative z-[1] w-fit text-base font-bold tracking-tight">{label}</span>
      <span className="mt-1 w-fit text-xs font-medium">
        {count} {count === 1 ? "card" : "cards"}
      </span>
      <svg aria-hidden className="absolute right-0 top-0 h-full w-[54%] max-w-48" viewBox="0 0 180 108">
        <g stroke={ink} strokeOpacity=".18" fill="none" transform="rotate(-28 93 54)">
          {[28, 37, 46, 55, 64, 73].map((r) => (
            <ellipse key={r} cx="93" cy="54" rx={r * 1.4} ry={r * 0.81} />
          ))}
        </g>
        <g className="origin-center motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:-translate-y-1 motion-safe:group-hover:rotate-6">
          <rect x="55" y="19" width="61" height="75" rx="9" fill={ink} transform="rotate(-15 85 56)" />
          <rect x="64" y="16" width="61" height="75" rx="9" fill={accent} stroke={ink} strokeWidth="1.5" />
          <g transform="rotate(12 103 54)">
            <rect x="73" y="16" width="61" height="75" rx="9" fill={ink} />
            <rect x="73" y="13" width="61" height="75" rx="9" fill="#fffefa" stroke={ink} strokeWidth="1.6" />
            <path d="M81 23h7m31 55h7" stroke={ink} strokeLinecap="round" strokeWidth="2" />
            <Icon x="86" y="33" size={35} strokeWidth={1.8} color={ink} />
          </g>
        </g>
        <path fill={ink} d="M31 16l3 8 8 3-8 3-3 8-3-8-8-3 8-3zM151 68l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" />
        <circle cx="36" cy="82" r="4" fill={accent} />
      </svg>
    </div>
  )
}

export function CardOrbit({ back }: { back: boolean }) {
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-0 h-full w-full"
      preserveAspectRatio="none"
      viewBox="0 0 600 320"
    >
      <g fill="none" stroke={back ? "#70edc8" : "#b3a6ff"} strokeWidth="1.2" opacity=".32">
        {Array.from({ length: 10 }, (_, i) => (
          <path
            key={i}
            d={`M${350 + i * 13} -20Q${520 + i * 6} ${25 + i * 10} 630 ${166 - i * 13} M-30 ${144 + i * 13}Q${80 - i * 6} ${295 - i * 10} ${250 - i * 13} 340`}
          />
        ))}
      </g>
      <path
        fill={back ? "#88ead5" : "#ffd593"}
        d="M565 88l3 9 9 3-9 3-3 9-3-9-9-3 9-3zM35 213l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"
      />
    </svg>
  )
}
