"use client"

import { Check } from "lucide-react"
import { AssessmentAiModelPicker } from "@/components/assessment-ai-model-picker"
import { Input } from "@/components/ui/input"
import { AI_EVALUATION_MODES, type EvaluationModeConfig } from "@/lib/config/ai-evaluation-modes"
import type { ProjectAiGradingSettings, ProjectAiStrictness } from "@/lib/projects/project-integrity-types"
import { cn } from "@/lib/utils"
import { PORTAL_TEXT, PORTAL_TEXT_MUTED } from "@/lib/appearance/portal-nav-classes"
import type { FacultyEmbedChrome } from "@/lib/faculty-embed-chrome"
import { facultyEmbedChrome } from "@/lib/faculty-embed-chrome"
import {
  ProjectFormField,
  ProjectFormSegmented,
  ProjectFormSwitchPanel,
  ProjectFormSwitchRow,
  projectFormInputClass,
} from "@/components/instructor/projects/project-form-ui"

export function ProjectAiGradingSettingsForm({
  value,
  onChange,
  disabled,
  chrome: chromeProp,
}: {
  value: ProjectAiGradingSettings
  onChange: (next: ProjectAiGradingSettings) => void
  disabled?: boolean
  chrome?: FacultyEmbedChrome
}) {
  const chrome = chromeProp ?? facultyEmbedChrome("projects")
  const patch = (p: Partial<ProjectAiGradingSettings>) => onChange({ ...value, ...p })

  return (
    <div className="space-y-6">
      <AssessmentAiModelPicker
        portalTheme
        showPerTaskOverrides={false}
        switchCheckedClass={chrome.switchChecked}
        sliderClass={chrome.slider}
        value={{
          ai_model: value.ai_model || "auto",
          ai_model_by_task: value.ai_model_by_task,
          ai_enable_opus_fallback: value.ai_enable_opus_fallback,
          ai_opus_confidence_threshold: value.ai_opus_confidence_threshold,
        }}
        onChange={(next) => patch(next)}
      />

      <div className="space-y-2">
        <p className={cn("text-sm font-medium", PORTAL_TEXT)}>Grading strictness</p>
        <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>How hard the model scores report sections against the rubric.</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(Object.values(AI_EVALUATION_MODES) as EvaluationModeConfig[]).map((mode) => {
            const selected = (value.strictness || "standard") === mode.id
            return (
              <button
                key={mode.id}
                type="button"
                disabled={disabled}
                onClick={() => patch({ strictness: mode.id as ProjectAiStrictness })}
                className={cn(
                  "relative rounded-xl border p-4 text-left transition-colors",
                  selected
                    ? cn(chrome.p.border, chrome.p.softBg, "ring-2 ring-[var(--cc-accent)]/35")
                    : "border-[var(--border)] bg-[var(--card)] hover:bg-muted/40",
                )}
              >
                {selected ? (
                  <span
                    className={cn(
                      "absolute top-3 right-3 flex size-5 items-center justify-center rounded-full bg-[var(--cc-accent)] text-white",
                    )}
                  >
                    <Check className="h-3 w-3" strokeWidth={3} />
                  </span>
                ) : null}
                <p className={cn("mb-1 text-sm font-semibold", selected ? chrome.p.iconText : PORTAL_TEXT)}>
                  {mode.label}
                </p>
                <p className={cn("mb-2 text-xs leading-relaxed", PORTAL_TEXT_MUTED)}>{mode.description}</p>
                <span className="inline-block rounded-md bg-muted px-2 py-0.5 text-[11px] text-[var(--cc-text-muted)]">
                  {mode.bestFor}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="space-y-3">
        <p className={cn("text-sm font-medium", PORTAL_TEXT)}>When AI runs</p>
        <ProjectFormSegmented
          chrome={chrome}
          disabled={disabled}
          value={value.scope}
          onChange={(v) => patch({ scope: v as ProjectAiGradingSettings["scope"] })}
          options={[
            { value: "section_by_section", label: "Each section" },
            { value: "whole_project", label: "Whole report" },
          ]}
        />
        <ProjectFormSwitchPanel>
          <ProjectFormSwitchRow
            chrome={chrome}
            disabled={disabled}
            label="Grade automatically when the group submits"
            description="AI scores every section right away. Students see a provisional report until you finalize it."
            checked={value.auto_run_on_submit}
            onCheckedChange={(c) => patch({ auto_run_on_submit: c })}
          />
        </ProjectFormSwitchPanel>
        <div className="max-w-xs">
          <ProjectFormField label="Hold for review below confidence" hint="0–1. Lower = fewer holds.">
            <Input
              type="number"
              min={0}
              max={1}
              step={0.05}
              disabled={disabled}
              className={projectFormInputClass}
              value={value.require_review_below_confidence}
              onChange={(e) => patch({ require_review_below_confidence: Number(e.target.value) || 0 })}
            />
          </ProjectFormField>
        </div>
      </div>

      <div className="space-y-3">
        <p className={cn("text-sm font-medium", PORTAL_TEXT)}>Grading profile</p>
        <ProjectFormSegmented
          chrome={chrome}
          disabled={disabled}
          value={value.grading_profile || "balanced"}
          onChange={(v) =>
            patch({
              grading_profile: v as ProjectAiGradingSettings["grading_profile"],
              strictness: v === "strict" ? "strict" : v === "balanced" ? "standard" : value.strictness,
            })
          }
          options={[
            { value: "balanced", label: "Balanced" },
            { value: "strict", label: "Strict" },
            { value: "custom", label: "Instructor custom" },
          ]}
        />
        <p className={cn("text-sm font-medium", PORTAL_TEXT)}>Course level</p>
        <ProjectFormSegmented
          chrome={chrome}
          disabled={disabled}
          value={value.course_level || "intermediate"}
          onChange={(v) => patch({ course_level: v as ProjectAiGradingSettings["course_level"] })}
          options={[
            { value: "introductory", label: "Introductory" },
            { value: "intermediate", label: "Intermediate" },
            { value: "advanced", label: "Advanced" },
          ]}
        />
      </div>

      <ProjectFormSwitchPanel>
        <ProjectFormSwitchRow chrome={chrome} disabled={disabled} label="Include relevant section attachments" checked={value.include_section_attachments !== false} onCheckedChange={(c) => patch({ include_section_attachments: c })} />
        <ProjectFormSwitchRow chrome={chrome} disabled={disabled} label="Include figures and screenshots" checked={value.include_figures !== false} onCheckedChange={(c) => patch({ include_figures: c })} />
        <ProjectFormSwitchRow chrome={chrome} disabled={disabled} label="Include available code and evidence" checked={value.include_code_evidence !== false} onCheckedChange={(c) => patch({ include_code_evidence: c })} />
        <ProjectFormSwitchRow chrome={chrome} disabled={disabled} label="Cross-reference relevant sections" checked={value.cross_reference_sections !== false} onCheckedChange={(c) => patch({ cross_reference_sections: c })} />
        <ProjectFormSwitchRow chrome={chrome} disabled={disabled} label="Apply approved solo expectations" checked={value.apply_solo_expectations !== false} onCheckedChange={(c) => patch({ apply_solo_expectations: c })} />
        <ProjectFormSwitchRow chrome={chrome} disabled={disabled} label="Apply approved group expectations" checked={value.apply_group_expectations !== false} onCheckedChange={(c) => patch({ apply_group_expectations: c })} />
      </ProjectFormSwitchPanel>

      <div className="space-y-3">
        <p className={cn("text-sm font-medium", PORTAL_TEXT)}>Contribution adjustment</p>
        <ProjectFormSegmented
          chrome={chrome}
          disabled={disabled}
          value={value.contribution_mode || "contribution_adjusted"}
          onChange={(v) => patch({ contribution_mode: v as ProjectAiGradingSettings["contribution_mode"] })}
          options={[
            { value: "equal", label: "Equal group grade" },
            { value: "contribution_adjusted", label: "Contribution-adjusted" },
            { value: "manual", label: "Manual individual grades" },
          ]}
        />
        <p className={cn("text-xs", PORTAL_TEXT_MUTED)}>
          Suggested grade is the project percentage plus {value.contribution_sensitivity ?? 0.4} times the member's distance from the group average, limited to +{value.contribution_max_up ?? 8} and -{value.contribution_max_down ?? 12}. A solo project keeps the project grade. These settings do not change scores until a grade is saved.
        </p>
      </div>

      <ProjectFormSwitchPanel>
        <ProjectFormSwitchRow chrome={chrome} disabled={disabled} label="Review low-confidence grades" checked={value.review_low_confidence !== false} onCheckedChange={(c) => patch({ review_low_confidence: c })} />
        <ProjectFormSwitchRow chrome={chrome} disabled={disabled} label="Review major deductions" checked={value.review_major_deductions !== false} onCheckedChange={(c) => patch({ review_major_deductions: c })} />
        <ProjectFormSwitchRow chrome={chrome} disabled={disabled} label="Require instructor approval before released grades change" checked={value.require_approval_before_release !== false} onCheckedChange={(c) => patch({ require_approval_before_release: c })} />
      </ProjectFormSwitchPanel>
    </div>
  )
}