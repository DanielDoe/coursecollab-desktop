"use client"

import { useEffect, useState } from "react"
import { studentApiFetch } from "@/lib/auth"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { FIRST_GENERATION, GENDER_IDENTITIES, RACE_ETHNICITY } from "@/lib/student-self-report-options"

const GENDER_LABELS: Record<(typeof GENDER_IDENTITIES)[number], string> = {
  woman: "Woman",
  man: "Man",
  nonbinary: "Nonbinary",
  self_describe: "I use a different term",
  prefer_not_to_say: "Prefer not to say",
}

const RACE_LABELS: Record<(typeof RACE_ETHNICITY)[number], string> = {
  american_indian_or_alaska_native: "American Indian or Alaska Native",
  asian: "Asian",
  black_or_african_american: "Black or African American",
  hispanic_or_latino: "Hispanic or Latino",
  middle_eastern_or_north_african: "Middle Eastern or North African",
  native_hawaiian_or_pacific_islander: "Native Hawaiian or Pacific Islander",
  white: "White",
  another: "Another identity",
  prefer_not_to_say: "Prefer not to say",
}

export function StudentSelfReportForm() {
  const [genderIdentity, setGenderIdentity] = useState("")
  const [genderSelfDescribe, setGenderSelfDescribe] = useState("")
  const [raceEthnicity, setRaceEthnicity] = useState<string[]>([])
  const [raceSelfDescribe, setRaceSelfDescribe] = useState("")
  const [firstGeneration, setFirstGeneration] = useState("")
  const [researchConsent, setResearchConsent] = useState(false)
  const [status, setStatus] = useState("")

  useEffect(() => {
    const studentId = sessionStorage.getItem("studentDatabaseId")
    if (!studentId) return
    studentApiFetch(`/api/student/research-profile?studentId=${studentId}`)
      .then((response) => response.json())
      .then((body) => {
        const profile = body.profile
        if (!profile) return
        setGenderIdentity(profile.gender_identity ?? "")
        setGenderSelfDescribe(profile.gender_self_describe ?? "")
        setRaceEthnicity(profile.race_ethnicity ?? [])
        setRaceSelfDescribe(profile.race_self_describe ?? "")
        setFirstGeneration(profile.first_generation ?? "")
        setResearchConsent(Boolean(profile.research_consent))
      })
      .catch(() => setStatus("The voluntary questions could not be loaded."))
  }, [])

  function toggleRace(value: string) {
    setRaceEthnicity((current) => (current.includes(value) ? current.filter((item) => item !== value) : [...current, value]))
  }

  async function save() {
    const studentId = sessionStorage.getItem("studentDatabaseId")
    setStatus("")
    const response = await studentApiFetch("/api/student/research-profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentId,
        genderIdentity: genderIdentity || null,
        genderSelfDescribe,
        raceEthnicity,
        raceSelfDescribe,
        firstGeneration: firstGeneration || null,
        researchConsent,
      }),
    })
    const body = await response.json()
    setStatus(response.ok ? "Saved. Nothing was guessed from your name." : body.error || "Save failed.")
  }

  return (
    <Card className="border-0 shadow-xl bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm">
      <CardHeader>
        <CardTitle className="text-xl font-bold">Voluntary identity questions</CardTitle>
        <CardDescription>
          Optional and self-reported. CourseCollab does not assign gender or demographics from your name. Answers are not used in research unless you consent and an institutional review approves that use.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="gender-identity">Gender</Label>
          <select id="gender-identity" className="w-full rounded-xl border bg-background px-3 py-2" value={genderIdentity} onChange={(event) => setGenderIdentity(event.target.value)}>
            <option value="">Choose not to answer yet</option>
            {GENDER_IDENTITIES.map((value) => (
              <option key={value} value={value}>{GENDER_LABELS[value]}</option>
            ))}
          </select>
          {genderIdentity === "self_describe" && (
            <Input value={genderSelfDescribe} maxLength={80} onChange={(event) => setGenderSelfDescribe(event.target.value)} placeholder="Your term" />
          )}
        </div>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Race and ethnicity</legend>
          {RACE_ETHNICITY.map((value) => (
            <label key={value} className="flex items-center gap-2 text-sm">
              <Checkbox checked={raceEthnicity.includes(value)} onCheckedChange={() => toggleRace(value)} />
              {RACE_LABELS[value]}
            </label>
          ))}
          {raceEthnicity.includes("another") && (
            <Input value={raceSelfDescribe} maxLength={80} onChange={(event) => setRaceSelfDescribe(event.target.value)} placeholder="How you describe yourself" />
          )}
        </fieldset>
        <div className="space-y-2">
          <Label htmlFor="first-generation">Are you the first in your family to attend college?</Label>
          <select id="first-generation" className="w-full rounded-xl border bg-background px-3 py-2" value={firstGeneration} onChange={(event) => setFirstGeneration(event.target.value)}>
            <option value="">Choose not to answer yet</option>
            {FIRST_GENERATION.map((value) => (
              <option key={value} value={value}>{value === "prefer_not_to_say" ? "Prefer not to say" : value === "yes" ? "Yes" : "No"}</option>
            ))}
          </select>
        </div>
        <label className="flex items-start gap-2 text-sm">
          <Checkbox checked={researchConsent} onCheckedChange={(checked) => setResearchConsent(checked === true)} />
          <span>I agree that an approved institutional study may use these answers. I can leave this unchecked.</span>
        </label>
        <Button type="button" onClick={save}>Save voluntary answers</Button>
        {status && <p className="text-sm">{status}</p>}
      </CardContent>
    </Card>
  )
}
