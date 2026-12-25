"use client"

import { useEffect, useRef } from "react"
import { CheckCircle2, Clock3, Flame, Lightbulb, Zap } from "lucide-react"
import { formatEngineeringQuestionText } from "@/lib/engineering-question-text"
import styles from "./answer-reaction.module.css"

type Outcome = "win" | "miss" | "timeout"

// Each part moves independently so the character stays crisp at any size.
function Pilot({ outcome, hot }: { outcome: Outcome; hot: boolean }) {
  const win = outcome === "win"
  const sleepy = outcome === "timeout"
  return (
    <svg
      viewBox="0 0 180 150"
      aria-hidden
      className={styles.scene}
      stroke="#212040"
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="90" cy="77" r="61" fill={win ? "#235461" : sleepy ? "#39446f" : "#453779"} stroke="none" />
      <g stroke="none">
        {[
          [24, 57],
          [156, 84],
          [45, 112],
          [132, 27],
          [72, 12],
          [13, 102],
          [168, 43],
        ].map(([x, y], i) => (
          <g key={i} transform={`translate(${x} ${y})`}>
            <path
              className={styles.spark}
              style={{ animationDelay: i * 0.09 + "s" }}
              fill={i % 2 ? "#ffdc72" : "#baf7ff"}
              d="M0 -7 Q1 0 6 0 Q0 1 0 7 Q-1 0 -6 0 Q0 -1 0 -7"
            />
          </g>
        ))}
      </g>
      <g className={win ? styles.launch : sleepy ? styles.snooze : styles.sputter}>
        <g className={styles.head}>
          <path
            d="M46 69Q36 43 43 22Q46 16 72 33Q90 28 108 33Q132 14 137 23Q142 41 134 67Q150 109 91 108Q29 109 46 69Z"
            fill="#ffac4b"
          />
          <path d="M47 45L47 28L61 38M119 38L132 28L132 46" fill="#ff8182" stroke="none" />
          <path d="M76 35l3 7M89 34v10M102 35l-3 7" stroke="#d66332" strokeWidth="5" />
          <path
            d="M44 75Q49 69 60 75Q83 60 90 65Q106 60 116 74Q128 70 136 74Q140 106 91 106Q39 107 44 75"
            fill="#fff3d2"
            stroke="none"
          />
          <path d="M42 61L34 57M44 81L31 81M138 61L146 57M136 81L149 81" />
          {win && <path d="M58 62Q66 49 74 62M106 62Q114 49 122 62" strokeWidth="4" fill="none" />}
          <g className={win ? styles.shades : styles.goggles}>
            <path d="M42 54L51 57M81 59Q90 54 99 59M129 56L138 53" fill="none" strokeWidth="6" />
            {[66, 114].map((x) => (
              <g key={x}>
                <circle cx={x} cy="61" r="18" fill="#79dcea" />
                <circle cx={x} cy="61" r="14" fill={win ? "#222242" : "#f5ffff"} strokeWidth="2" />
                {win ? (
                  <path d={`M${x - 8} 61l8 -8m-5 15l12 -12`} stroke="#aaeeff" strokeWidth="4" />
                ) : sleepy ? (
                  <path d={`M${x - 7} 61q7 7 14 0`} fill="none" />
                ) : (
                  <g className={styles.eyes}>
                    <circle cx={x} cy="61" r="6" fill="#212040" />
                    <circle cx={x + 2} cy="59" r="2" fill="white" stroke="none" />
                  </g>
                )}
              </g>
            ))}
          </g>
          <path d="M86 75Q90 72 94 75L90 78Z" fill="#c15152" strokeWidth="2" />
          {win ? (
            <g>
              <path d="M78 81Q90 85 102 81Q99 96 90 96Q81 96 78 81Z" fill="#442441" strokeWidth="2.5" />
              <path d="M84 90Q90 86 96 90Q90 99 84 90" fill="#ff8093" stroke="none" />
            </g>
          ) : (
            <ellipse cx="90" cy="87" rx={sleepy ? 6 : 4} ry={sleepy ? 6 : 5} fill="#914255" />
          )}
          {sleepy ? (
            <g className={styles.clock}>
              <circle cx="139" cy="34" r="19" fill="#ffce67" />
              <circle cx="139" cy="34" r="14" fill="#fff9ed" strokeWidth="2" />
              <path d="M139 25V34L146 37M124 18l-2 2M154 18l2 2" fill="none" />
            </g>
          ) : !win ? (
            <g className={styles.question}>
              <path
                d="M143 28C145 12 168 17 160 30Q151 35 152 40M152 48v1"
                fill="none"
                stroke="#ffe181"
                strokeWidth="6"
              />
            </g>
          ) : null}
        </g>
        {hot && (
          <g className={styles.boost} fill="#ffcd52">
            <path d="M47 103L11 82Q8 105 42 111L20 108Q24 124 61 117Z" />
            <path d="M133 103L169 82Q172 105 138 111L160 108Q156 124 119 117Z" />
          </g>
        )}
        {win ? (
          <g className={styles.jet}>
            <path d="M68 117Q72 137 90 149Q108 136 112 117" fill={hot ? "#ff734e" : "#31d6c2"} />
            <path d="M79 122L90 141L101 122" fill="#fff6a8" stroke="none" />
          </g>
        ) : !sleepy ? (
          <g className={styles.smoke} fill="#ced6f1" stroke="none">
            <circle cx="33" cy="114" r="10" />
            <circle cx="20" cy="108" r="7" />
            <circle cx="14" cy="97" r="4" />
          </g>
        ) : null}
        <path d="M34 99Q90 87 146 99Q134 127 90 127Q46 127 34 99Z" fill="#8983ed" />
        <path d="M29 96Q90 105 151 96Q164 98 153 109Q90 121 27 109Q15 97 29 96" fill="#e4e6ff" />
        {[57, 123].map((x) => (
          <g key={x} transform={`translate(${x} 99)`}>
            <path d="M-11 1C-12 -13 11 -13 11 1Q11 9 0 8Q-11 9 -11 1Z" fill="#fff0cd" />
            <path d="M-3 4v3M3 4v3" strokeWidth="2" />
          </g>
        ))}
        <circle cx="90" cy="110" r="9" fill={win ? "#50ffcf" : "#ffcd66"} />
        <path d="M92 104L86 111H91L88 116L95 109H90Z" stroke="none" fill="#302955" />
      </g>
    </svg>
  )
}

export function AnswerReaction({
  correct,
  unanswered,
  points,
  letters,
  options,
  streak,
  duration,
  index,
}: {
  correct: boolean
  unanswered: boolean
  points: number
  letters: string[]
  options: string[]
  streak: number
  duration: number
  index: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (el && el.getBoundingClientRect().bottom > window.innerHeight - 12)
      el.scrollIntoView({
        block: "nearest",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      })
  }, [])
  const outcome = correct ? "win" : unanswered ? "timeout" : "miss"
  const hot = correct && streak >= 2
  const Icon = correct ? CheckCircle2 : unanswered ? Clock3 : Lightbulb
  const line = hot
    ? "Mission control wants your notes."
    : correct
      ? ["Houston, we have a genius.", "The calculator just took a day off.", "That landing deserves a replay."][
          index % 3
        ]
      : unanswered
        ? "The clock won this round."
        : ["That wasn’t the landing gear.", "Who put gravity back on?", "The autopilot has some explaining to do."][
            index % 3
          ]
  return (
    <div role="status" aria-atomic="true" ref={ref} className={styles.panel} data-outcome={outcome}>
      <div aria-hidden className={styles.stage}>
        {correct &&
          Array.from({ length: 12 }, (_, i) => (
            <i
              key={i}
              className={styles.confetti}
              style={{ left: ((i * 37) % 94) + "%", animationDelay: (i % 5) * 0.095 + "s" }}
            />
          ))}
        <Pilot outcome={outcome} hot={hot} />
      </div>
      <div className={styles.copy}>
        <div className={styles.verdict}>
          <Icon size={18} />
          {correct ? "Correct" : unanswered ? "Time’s up" : "Not quite"}
          {hot && (
            <span>
              <Flame size={14} />
              {streak} in a row
            </span>
          )}
          <span>
            <Zap size={14} />
            {points > 0 ? "+" : ""}
            {points} pts
          </span>
        </div>
        <p className={styles.quip}>{line}</p>
        {letters.length > 0 && (
          <div className={styles.answers}>
            <strong>{letters.length === 1 ? "Answer" : "Answers"}</strong>
            {letters.map((letter) => (
              <span key={letter}>
                <b>{letter}</b>
                {formatEngineeringQuestionText(options[letter.charCodeAt(0) - 65] ?? "")}
              </span>
            ))}
          </div>
        )}
      </div>
      <div className={styles.track} aria-hidden style={{ animationDuration: duration + "ms" }} />
    </div>
  )
}
