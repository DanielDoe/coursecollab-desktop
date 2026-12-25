"use client"

import { studentApiFetch } from "@/lib/auth"
import { appendStudentCatalogScopeToUrl } from "@/lib/student-catalog-scope-client"
import { createContext, useContext, useMemo, type ReactNode } from "react"

// Lives only for this authenticated dashboard. Never cache answers or retake decisions on disk.
function createCache() {
  const entries = new Map<string, {at:number; data:unknown}>()
  const pending = new Map<string, {at:number; result:Promise<Response>}>()
  function fetchCatalog(url:string, force=false) {
    const current = pending.get(url)
    if (!force && current && Date.now()-current.at < 12000) return current.result.then(r=>r.clone())
    const result = studentApiFetch(url,{cache:"no-store",signal:AbortSignal.timeout(15000)})
    const entry = {at:Date.now(),result}
    pending.set(url,entry)
    const clear = () => { if (pending.get(url)===entry) pending.delete(url) }
    result.then(r=>{if (r.ok) setTimeout(clear,1500); else clear()},clear)
    return result.then(r=>r.clone())
  }
  return {
    fetchCatalog,
    warmCatalog(type: string) {
      const id = sessionStorage.getItem("studentDatabaseId")
      if (!id) return
      const url = appendStudentCatalogScopeToUrl("/api/student/quizzes?studentDatabaseId="+encodeURIComponent(id)+"&type="+type)
      if (!pending.has(url)) void fetchCatalog(url).catch(()=>{})
    },
    read<T>(key:string): T | undefined {
      const hit = entries.get(key)
      if (hit && Date.now() - hit.at < 30000) return hit.data as T
      entries.delete(key)
    },
    write<T>(key:string, data:T) {
      if (entries.size >= 10) entries.delete(entries.keys().next().value ?? "")
      entries.set(key,{data,at:Date.now()})
    },
    remove(key:string) { entries.delete(key) },
  }
}
const Cache = createContext<ReturnType<typeof createCache> | null>(null)
export function AssessmentCache({children}:{children:ReactNode}) {
  const cache = useMemo(createCache,[])
  return <Cache.Provider value={cache}>{children}</Cache.Provider>
}
export function useAssessmentCache() { return useContext(Cache) }
