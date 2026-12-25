"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { tradeRules } from "@/lib/data/faculty-trades"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import * as Slider from "@radix-ui/react-slider"
import { Save, RefreshCw } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { buildInstructorApiHeaders } from "@/lib/instructor-api-headers"
import type { TradeCenterConfigRow } from "@/lib/trade-center-shared"
import { cn } from "@/lib/utils"
import {
  TC_DESC,
  TC_DIVIDER,
  TC_INPUT,
  TC_PANEL,
  TC_PANEL_INNER,
  TC_SPINNER,
  TC_TITLE,
  PORTAL_TEXT,
  PORTAL_TEXT_MUTED,
  tcCtaClass,
  tcOutlineClass,
  tcSwitchClass,
} from "@/lib/trade-center/trade-center-instructor-ui"

export function InstructorTradeCenterConfig() {
  const { toast } = useToast()
  const options = tradeRules()
  const client = useQueryClient(),
    rules = useQuery(options)
  const [saving, setSaving] = useState(false)
  const [draft, setConfig] = useState<TradeCenterConfigRow | null>(null)
  const fetchConfig = async () => {
    const result = await rules.refetch()
    if (result.isSuccess) setConfig(null)
  }
  const config = draft ?? rules.data?.config
  const handleSave = async () => {
    if (!config || saving) return
    setSaving(true)
    try {
      const response = await fetch("/api/trade-center/config", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...buildInstructorApiHeaders(),
        },
        body: JSON.stringify(config),
      })

      const data = await response.json()
      if (response.ok) {
        await client.invalidateQueries({ queryKey: ["faculty-trades"], refetchType: "none" })
        client.setQueryData(options.queryKey, { config: data.config })
        setConfig(null)

        toast({
          title: "Success",
          description: "Trade Center configuration saved successfully",
        })
      } else {
        toast({
          title: "Error",
          description: data.error || "Failed to save configuration",
          variant: "destructive",
        })
      }
    } catch {
      toast({
        title: "Error",
        description: "Failed to save configuration",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  if (rules.isError) return <Button onClick={fetchConfig}>Retry settings</Button>
  if (!config) {
    return (
      <div className={cn(TC_PANEL, "flex flex-col items-center justify-center p-12")}>
        <div className={cn("h-8 w-8", TC_SPINNER)} />
        <p className={cn("mt-4 text-sm", PORTAL_TEXT_MUTED)}>Loading configuration…</p>
      </div>
    )
  }

  const pointsPerEc = Math.max(1, Math.round(1 / (config.ec_conversion_multiplier || 0.01)))

  return (
    <div className={cn(TC_PANEL, TC_PANEL_INNER, "space-y-6")}>
      <div>
        <h2 className={TC_TITLE}>Conversion Rules</h2>
        <p className={cn(TC_DESC, "mt-1")}>Shared defaults for all sections</p>
      </div>

      <div className={cn("grid @[540px]:grid-cols-2 gap-4 pb-4 border-b", TC_DIVIDER)}>
        <div className="flex items-center justify-between gap-4 min-w-0">
          <div>
            <Label className={PORTAL_TEXT}>Module active</Label>
            <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>Disable to block all Trade Center activity</p>
          </div>
          <Switch
            disabled={saving}
            aria-label="is active"
            checked={config.is_active}
            onCheckedChange={(checked) => setConfig({ ...config, is_active: checked })}
            className={tcSwitchClass()}
          />
        </div>
        <div className="flex items-center justify-between gap-4 min-w-0">
          <div>
            <Label className={PORTAL_TEXT}>EC trading enabled</Label>
            <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>Students can convert points to EC</p>
          </div>
          <Switch
            disabled={saving}
            aria-label="trading enabled"
            checked={config.trading_enabled}
            onCheckedChange={(checked) => setConfig({ ...config, trading_enabled: checked })}
            className={tcSwitchClass()}
          />
        </div>
      </div>

      <section>
        <h3 className="font-semibold mb-3">Activity weights</h3>
        <div className="grid gap-3 @[550px]:grid-cols-3">
          {(
            [
              ["Practice Hub", "practice_weight"],
              ["Playground", "playground_weight"],
              ["Lecture reading", "reading_weight"],
            ] as const
          ).map(([label, key]) => (
            <div key={key} className="rounded-xl border border-[var(--border)] p-3 bg-[var(--sidebar-accent)]/15">
              <div className="flex items-center justify-between gap-1 text-xs font-medium">
                <span>{label}</span>
                <output className="rounded-lg px-2 py-1 bg-[var(--cc-accent)]/10 text-[var(--cc-accent-dark)] dark:text-[var(--cc-accent)] tabular-nums font-semibold">
                  {config[key].toFixed(1)}×
                </output>
              </div>
              <Slider.Root
                className="relative flex h-9 w-full items-center touch-none select-none"
                disabled={saving}
                value={[config[key]]}
                min={0.5}
                max={2}
                step={0.1}
                onValueChange={([value]) => setConfig({ ...config, [key]: value })}
              >
                <Slider.Track className="h-1.5 grow rounded-full relative bg-[var(--cc-accent)]/15">
                  <Slider.Range className="absolute rounded-full bg-[var(--cc-accent)] h-full" />
                </Slider.Track>
                <Slider.Thumb
                  aria-label={label + " weight"}
                  aria-valuetext={config[key].toFixed(1) + " times"}
                  className="block size-4 rounded-full border-[3px] border-[var(--cc-accent)] bg-[var(--card)] focus-visible:ring-4 focus-visible:ring-[var(--cc-accent)]/25 outline-none cursor-grab"
                />
              </Slider.Root>
              <div className="flex justify-between text-[11px] text-[var(--cc-text-secondary)]">
                <span>0.5×</span>
                <span>2×</span>
              </div>
            </div>
          ))}
        </div>
      </section>
      <div className={cn("grid grid-cols-1 @[550px]:grid-cols-3 gap-4 pt-4 border-t", TC_DIVIDER)}>
        <div>
          <Label className={PORTAL_TEXT}>Weekly Practice Cap</Label>
          <Input
            aria-label="Weekly Practice Cap"
            disabled={saving}
            type="number"
            value={config.weekly_practice_cap}
            onChange={(e) => setConfig({ ...config, weekly_practice_cap: parseInt(e.target.value, 10) || 0 })}
            min={0}
            className={cn("mt-2", TC_INPUT)}
          />
        </div>
        <div>
          <Label className={PORTAL_TEXT}>Weekly Playground Cap</Label>
          <Input
            aria-label="Weekly Playground Cap"
            disabled={saving}
            type="number"
            value={config.weekly_playground_cap}
            onChange={(e) => setConfig({ ...config, weekly_playground_cap: parseInt(e.target.value, 10) || 0 })}
            min={0}
            className={cn("mt-2", TC_INPUT)}
          />
        </div>
        <div>
          <Label className={PORTAL_TEXT}>Weekly Reading Cap</Label>
          <Input
            aria-label="Weekly Reading Cap"
            disabled={saving}
            type="number"
            value={config.weekly_reading_cap}
            onChange={(e) => setConfig({ ...config, weekly_reading_cap: parseInt(e.target.value, 10) || 0 })}
            min={0}
            className={cn("mt-2", TC_INPUT)}
          />
        </div>
      </div>

      <div className={cn("grid grid-cols-1 @[480px]:grid-cols-2 gap-4 pt-4 border-t", TC_DIVIDER)}>
        <div>
          <Label className={PORTAL_TEXT}>Points per EC</Label>
          <Input
            aria-label="Points per EC"
            disabled={saving}
            type="number"
            value={pointsPerEc}
            onChange={(e) => {
              const ppe = parseInt(e.target.value, 10) || 100
              setConfig({ ...config, ec_conversion_multiplier: 1 / Math.max(1, ppe) })
            }}
            min={1}
            max={1000}
            className={cn("mt-2", TC_INPUT)}
          />
          <p className={cn("text-xs mt-1", PORTAL_TEXT_MUTED)}>
            Multiplier: {config.ec_conversion_multiplier.toFixed(4)} (default 100 pts = 1 EC)
          </p>
        </div>
        <div>
          <Label className={PORTAL_TEXT}>Semester credit cap</Label>
          <Input
            aria-label="Semester credit cap"
            disabled={saving}
            type="number"
            value={config.max_engagement_credits}
            onChange={(e) => setConfig({ ...config, max_engagement_credits: parseInt(e.target.value, 10) || 1 })}
            min={1}
            max={100}
            className={cn("mt-2", TC_INPUT)}
          />
        </div>
        <div>
          <Label className={PORTAL_TEXT}>Weekly reset day</Label>
          <Input
            aria-label="Weekly reset day"
            disabled={saving}
            type="number"
            value={config.weekly_reset_day}
            onChange={(e) => setConfig({ ...config, weekly_reset_day: Number(e.target.value) })}
            min={0}
            max={6}
            className={cn("mt-2", TC_INPUT)}
          />
          <p className={cn("text-xs mt-1", PORTAL_TEXT_MUTED)}>0 = Sunday, 1 = Monday (ISO week uses Monday)</p>
        </div>
      </div>

      <div className={cn("pt-4 border-t space-y-4", TC_DIVIDER)}>
        <div className="flex items-center justify-between">
          <div>
            <Label className={PORTAL_TEXT}>Enable Donations</Label>
            <p className={cn("text-sm", PORTAL_TEXT_MUTED)}>Allow students to donate points to peers</p>
          </div>
          <Switch
            disabled={saving}
            aria-label="donations enabled"
            checked={config.donations_enabled}
            onCheckedChange={(checked) => setConfig({ ...config, donations_enabled: checked })}
            className={tcSwitchClass()}
          />
        </div>

        {config.donations_enabled && (
          <div>
            <Label className={PORTAL_TEXT}>Minimum Donation Points</Label>
            <Input
              aria-label="Minimum Donation Points"
              disabled={saving}
              type="number"
              value={config.min_donation_points}
              onChange={(e) => setConfig({ ...config, min_donation_points: parseInt(e.target.value, 10) || 0 })}
              min={1}
              className={cn("mt-2", TC_INPUT)}
            />
          </div>
        )}
      </div>

      <div className={cn("flex flex-wrap gap-3 pt-4 border-t", TC_DIVIDER)}>
        <Button
          onClick={() => void handleSave()}
          disabled={saving || rules.isFetching}
          className={cn("gap-2 rounded-lg", tcCtaClass())}
        >
          {saving ? (
            <>
              <RefreshCw className="h-4 w-4 animate-spin" /> Saving...
            </>
          ) : (
            <>
              <Save className="h-4 w-4" /> Save Configuration
            </>
          )}
        </Button>
        <Button
          variant="outline"
          disabled={saving || rules.isFetching}
          onClick={() => void fetchConfig()}
          className={cn("gap-2 rounded-lg", tcOutlineClass())}
        >
          <RefreshCw className="h-4 w-4" /> Reset
        </Button>
      </div>
    </div>
  )
}
