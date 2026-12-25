"use client"
import { facultyReadQuery } from "./faculty-read"
import type { TradeCenterConfigRow } from "@/lib/trade-center-shared"
import type { TradeCenterAnalyticsPayload } from "@/lib/trade-center-analytics-query"
export const tradeRead = <T>(path: string, ttl = 30000) => facultyReadQuery<T>("faculty-trades", path, ttl)
type Student = {
  id: number
  full_name: string
  section: string
  student_number: string
  total_points: number
  engagement_credits: number
  total_trades_count: number
  weeks_with_zero_ec: number
}
type Analytics = Omit<
  TradeCenterAnalyticsPayload,
  "transactions" | "topTraders" | "lowEngagement" | "sessionBreakdown" | "tradesOverTime"
> & {
  topTraders: Student[]
  lowEngagement: Student[]
  transactions: { transaction_type: string; avg_points: number; count: number; total_points: number }[]
  sessionBreakdown: { session: string; avg_ec: number; student_count: number; avg_points: number }[]
  tradesOverTime: { week_start: string; total_points: number; trade_count: number; donation_count: number }[]
}
export const tradeOverview = () => tradeRead<Analytics>("trade-center/analytics", 60000)
export const tradeRules = () => ({
  ...tradeRead<{ config: TradeCenterConfigRow }>("trade-center/config?session=ALL", 60000),
  refetchOnReconnect: false,
})
export const tradeSections = () => tradeRead<{ sessions: { code: string }[] }>("instructor/sessions", 100000)
