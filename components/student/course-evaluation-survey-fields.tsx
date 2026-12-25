"use client"

import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { AnimatedCheckOption } from "@/components/ui/animated-check-option"
import { cn } from "@/lib/utils"
import {
  AI_TUTOR_USAGE_OPTIONS,
  ANOTHER_ETHNICITY,
  ANOTHER_GENDER,
  DEMOGRAPHIC_DISCLOSURE,
  ETHNICITY_OPTIONS,
  FAVORITE_FEATURE_OPTIONS,
  FEATURE_TO_IMPROVE_OPTIONS,
  GENDER_OPTIONS,
  INSTRUCTOR_CLARITY_LIKERT,
  LIKERT_5,
  PLATFORM_HELPFULNESS_LIKERT,
  WORKLOAD_OPTIONS,
  SURVEY_OTHER_OPTION,
} from "@/lib/course-evaluation-survey"

const TITLE = "text-gray-800 dark:text-[var(--cc-text)]"
const BODY = "text-gray-700 dark:text-[var(--cc-text-muted)]"
const LABEL = "text-sm font-medium text-gray-800 dark:text-[var(--cc-text)]"

const FIELDSET = "min-w-0 space-y-3 border-b border-[var(--border)] pb-5 last:border-0"

const OPTION_ROW = cn(
  "flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-transparent bg-[var(--muted)]/60 px-3 py-2.5 text-sm text-[var(--cc-text)] transition-colors hover:border-indigo-400",
  "has-[:checked]:border-indigo-400 has-[:checked]:bg-indigo-500/10 has-[[aria-checked=true]]:border-indigo-400 has-[[aria-checked=true]]:bg-indigo-500/10 focus-within:ring-2 focus-within:ring-indigo-400",
)

const INPUT = cn(
  "flex w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 placeholder:text-gray-500",
  "dark:border-white/15 dark:bg-[var(--muted)] dark:text-[var(--cc-text)] dark:placeholder:text-[var(--cc-text-muted)]",
)

function LikertQuestion({
  id,
  question,
  options,
  value,
  onChange,
}: {
  id: string
  question: string
  options: readonly { value: number; label: string }[]
  value: number
  onChange: (v: number) => void
}) {
  return (
    <fieldset className={FIELDSET}>
      <legend className={cn(LABEL, "px-1")}>{question}</legend>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {options.map((opt) => (
          <div key={opt.value} className={OPTION_ROW}>
            <AnimatedCheckOption
              id={`${id}-${opt.value}`}
              name={id}
              value={String(opt.value)}
              label={opt.label}
              checked={value === opt.value}
              onChange={(v) => onChange(Number.parseInt(v, 10))}
              color="var(--cc-accent)"
            />
          </div>
        ))}
      </div>
    </fieldset>
  )
}

export type SurveyFormState = {
  overallExperience: number
  platformHelpfulness: number
  favoriteFeatures: string[]
  favoriteFeaturesOther: string
  featureToImprove: string
  featureToImproveOther: string
  openFeedback: string
  instructorClarity: number
  workload: string
  aiTutorUsage: string
  npsScore: number | null
  missingFeatures: string
  gender: string
  genderDetail: string
  ethnicity: string
  ethnicityDetail: string
  demographicsConsent: boolean
}

export const emptySurveyFormState = (): SurveyFormState => ({
  overallExperience: 0,
  platformHelpfulness: 0,
  favoriteFeatures: [],
  favoriteFeaturesOther: "",
  featureToImprove: "",
  featureToImproveOther: "",
  openFeedback: "",
  instructorClarity: 0,
  workload: "",
  aiTutorUsage: "",
  npsScore: null,
  missingFeatures: "",
  gender: "",
  genderDetail: "",
  ethnicity: "",
  ethnicityDetail: "",
  demographicsConsent: false,
})

export function CourseEvaluationSurveyFields({
  value,
  onChange,
}: {
  value: SurveyFormState
  onChange: (next: SurveyFormState) => void
}) {
  const favoriteFeatures = Array.isArray(value.favoriteFeatures) ? value.favoriteFeatures : []
  const patch = (partial: Partial<SurveyFormState>) => onChange({ ...value, favoriteFeatures, ...partial })

  const toggleFeature = (feature: string, checked: boolean) => {
    const set = new Set(favoriteFeatures)
    if (checked) set.add(feature)
    else set.delete(feature)
    const next: Partial<SurveyFormState> = { favoriteFeatures: Array.from(set) }
    if (feature === SURVEY_OTHER_OPTION && !checked) next.favoriteFeaturesOther = ""
    patch(next)
  }

  return (
    <div className="space-y-4">
      <fieldset className={FIELDSET}>
        <legend className={cn(LABEL, "px-1")}>What is your gender?</legend>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {GENDER_OPTIONS.map((opt) => (
            <div key={opt} className={OPTION_ROW}>
              <AnimatedCheckOption
                id={`gender-${opt}`}
                name="gender"
                value={opt}
                label={opt}
                checked={value.gender === opt}
                onChange={(v) => patch({ gender: v, genderDetail: v === ANOTHER_GENDER ? value.genderDetail : "" })}
                color="var(--cc-accent)"
              />
            </div>
          ))}
        </div>
        {value.gender === ANOTHER_GENDER ? (
          <div className="space-y-1.5 pt-1">
            <Label htmlFor="gender-detail" className={LABEL}>Describe your gender</Label>
            <input id="gender-detail" type="text" required value={value.genderDetail} onChange={(e) => patch({ genderDetail: e.target.value })} className={INPUT} />
          </div>
        ) : null}
      </fieldset>

      <fieldset className={FIELDSET}>
        <legend className={cn(LABEL, "px-1")}>What is your ethnicity?</legend>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {ETHNICITY_OPTIONS.map((opt) => (
            <div key={opt} className={OPTION_ROW}>
              <AnimatedCheckOption
                id={`ethnicity-${opt}`}
                name="ethnicity"
                value={opt}
                label={opt}
                checked={value.ethnicity === opt}
                onChange={(v) => patch({ ethnicity: v, ethnicityDetail: v === ANOTHER_ETHNICITY ? value.ethnicityDetail : "" })}
                color="var(--cc-accent)"
              />
            </div>
          ))}
        </div>
        {value.ethnicity === ANOTHER_ETHNICITY ? (
          <div className="space-y-1.5 pt-1">
            <Label htmlFor="ethnicity-detail" className={LABEL}>Describe your ethnicity</Label>
            <input id="ethnicity-detail" type="text" required value={value.ethnicityDetail} onChange={(e) => patch({ ethnicityDetail: e.target.value })} className={INPUT} />
          </div>
        ) : null}
      </fieldset>

      <fieldset className={FIELDSET}>
        <legend className={cn(LABEL, "px-1")}>Demographic disclosure</legend>
        <p className={cn("text-sm leading-relaxed", BODY)}>{DEMOGRAPHIC_DISCLOSURE}</p>
        <label htmlFor="demographics-consent" className={OPTION_ROW}>
          <Checkbox
            id="demographics-consent"
            checked={value.demographicsConsent}
            onCheckedChange={(checked) => patch({ demographicsConsent: checked === true })}
          />
          <span>I agree. This is required before I can submit.</span>
        </label>
      </fieldset>

      <LikertQuestion
        id="overall-experience"
        question="Overall, how would you rate your experience in this course?"
        options={LIKERT_5}
        value={value.overallExperience}
        onChange={(v) => patch({ overallExperience: v })}
      />

      <LikertQuestion
        id="platform-helpfulness"
        question="How much did CourseCollab improve your learning experience throughout the semester?"
        options={PLATFORM_HELPFULNESS_LIKERT}
        value={value.platformHelpfulness}
        onChange={(v) => patch({ platformHelpfulness: v })}
      />

      <fieldset className={FIELDSET}>
        <legend className={cn(LABEL, "px-1")}>
          Which CourseCollab features did you find most valuable? (Select all that apply.)
        </legend>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {FAVORITE_FEATURE_OPTIONS.map((feature) => (
            <label
              key={feature}
              htmlFor={`feature-${feature}`}
              className={OPTION_ROW}
            >
              <Checkbox
                id={`feature-${feature}`}
                checked={favoriteFeatures.includes(feature)}
                onCheckedChange={(checked) => toggleFeature(feature, checked === true)}
              />
              <span>{feature}</span>
            </label>
          ))}
        </div>
        {favoriteFeatures.includes(SURVEY_OTHER_OPTION) && (
          <div className="space-y-1.5 pt-1">
            <Label htmlFor="favorite-features-other" className={LABEL}>
              Please specify other valuable features
            </Label>
            <input
              id="favorite-features-other"
              type="text"
              value={value.favoriteFeaturesOther}
              onChange={(e) => patch({ favoriteFeaturesOther: e.target.value })}
              placeholder="Describe the other feature(s)"
              className={INPUT}
            />
          </div>
        )}
      </fieldset>

      <fieldset className={FIELDSET}>
        <legend className={cn(LABEL, "px-1")}>
          If you could improve one part of CourseCollab, which would you choose first?
        </legend>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURE_TO_IMPROVE_OPTIONS.map((opt) => (
            <div key={opt} className={OPTION_ROW}>
              <AnimatedCheckOption
                id={`improve-${opt}`}
                name="feature-to-improve"
                value={opt}
                label={opt}
                checked={value.featureToImprove === opt}
                onChange={(v) =>
                  patch({
                    featureToImprove: v,
                    featureToImproveOther: v === SURVEY_OTHER_OPTION ? value.featureToImproveOther : "",
                  })
                }
                color="var(--cc-accent)"
              />
            </div>
          ))}
        </div>
        {value.featureToImprove === SURVEY_OTHER_OPTION && (
          <div className="space-y-1.5 pt-1">
            <Label htmlFor="feature-to-improve-other" className={LABEL}>
              Please specify what you would improve
            </Label>
            <input
              id="feature-to-improve-other"
              type="text"
              value={value.featureToImproveOther}
              onChange={(e) => patch({ featureToImproveOther: e.target.value })}
              placeholder="Describe the area to improve"
              className={INPUT}
            />
          </div>
        )}
      </fieldset>

      <div className={FIELDSET}>
        <Label htmlFor="open-feedback" className={LABEL}>
          What is one thing we should improve in this course or in CourseCollab before the next semester?
        </Label>
        <textarea
          id="open-feedback"
          value={value.openFeedback}
          onChange={(e) => patch({ openFeedback: e.target.value })}
          placeholder="Your feedback helps us improve future classes and the platform."
          rows={4}
          className={cn(INPUT, "mt-2 min-h-[100px] resize-y")}
        />
      </div>

      <div
        className={cn(
          "space-y-4 rounded-xl border border-dashed border-gray-300 bg-white p-4",
          "dark:border-white/20 dark:bg-transparent",
        )}
      >
        <p className={cn("text-base font-semibold", TITLE)}>Required</p>

        <LikertQuestion
          id="instructor-clarity"
          question="The instructor explained concepts clearly."
          options={INSTRUCTOR_CLARITY_LIKERT}
          value={value.instructorClarity}
          onChange={(v) => patch({ instructorClarity: v })}
        />

        <fieldset className={FIELDSET}>
          <legend className={cn(LABEL, "px-1")}>How would you describe the workload?</legend>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {WORKLOAD_OPTIONS.map((opt) => (
              <div key={opt} className={OPTION_ROW}>
                <AnimatedCheckOption
                  id={`workload-${opt}`}
                  name="workload"
                  value={opt}
                  label={opt}
                  checked={value.workload === opt}
                  onChange={(v) => patch({ workload: v })}
                  color="var(--cc-accent)"
                />
              </div>
            ))}
          </div>
        </fieldset>

        <fieldset className={FIELDSET}>
          <legend className={cn(LABEL, "px-1")}>How often did you use the AI Tutor?</legend>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {AI_TUTOR_USAGE_OPTIONS.map((opt) => (
              <div key={opt} className={OPTION_ROW}>
                <AnimatedCheckOption
                  id={`ai-tutor-${opt}`}
                  name="ai-tutor-usage"
                  value={opt}
                  label={opt}
                  checked={value.aiTutorUsage === opt}
                  onChange={(v) => patch({ aiTutorUsage: v })}
                  color="var(--cc-accent)"
                />
              </div>
            ))}
          </div>
        </fieldset>

        <div className={FIELDSET}>
          <Label className={LABEL}>
            How likely are you to recommend CourseCollab to another student? (0–10)
          </Label>
          <p className={cn("mt-1 text-sm", BODY)}>
            {value.npsScore == null ? "Choose one score, including 0." : `Selected: ${value.npsScore} / 10`}
          </p>
          <div role="group" aria-label="Recommendation score" className="my-2 grid grid-cols-6 gap-1 sm:grid-cols-[repeat(11,minmax(0,1fr))]">
            {Array.from({length:11},(_,score) => (
              <button key={score} type="button" aria-pressed={value.npsScore === score}
                onClick={() => patch({npsScore: score})}
                className={cn("min-h-11 rounded-xl border text-sm font-semibold tabular-nums transition-colors",
                  value.npsScore === score ? "border-[var(--cc-accent)] bg-[var(--cc-accent)] text-white" : "border-[var(--border)] hover:bg-[var(--muted)]")}>
                {score}
              </button>
            ))}
          </div>
          <div className={cn("flex justify-between text-xs", BODY)}>
            <span>0 — Not likely</span>
            <span>10 — Extremely likely</span>
          </div>
        </div>

        <div className={FIELDSET}>
          <Label htmlFor="missing-features" className={LABEL}>
            Is there a feature you wish CourseCollab had that would improve your learning experience?
          </Label>
          <textarea
            id="missing-features"
            value={value.missingFeatures}
            onChange={(e) => patch({ missingFeatures: e.target.value })}
            placeholder="Required"
            rows={3}
            className={cn(INPUT, "mt-2 resize-y")}
          />
        </div>
      </div>
    </div>
  )
}
