"use client"

import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { Suspense, useEffect, useState } from "react"
import { ArrowLeft, ArrowUpRight, Files, Search } from "lucide-react"
import { getStudentData, studentApiFetch, getStudentAuthHeaders } from "@/lib/auth"

type Attempt = { attempt_id:number; attempt_number:number; completed_at:string }
type Group = { quiz_title:string; attempts:Attempt[] }
const date = new Intl.DateTimeFormat("en-US",{timeZone:"America/Chicago",month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"})

export default function Reports(){
  return <Suspense fallback={<div role="status" className="h-56 animate-pulse rounded-xl bg-[var(--muted)]" aria-label="Loading reports"/>}><ReportList/></Suspense>
}

function ReportList(){
  const params = useSearchParams()
  const source = params.get("from")
  const result = source && /^\d+$/.test(source) ? "/student/dashboard-v2/quiz-history/"+source+(params.get("origin")==="history"?"?from=history":"") : null
  const [items,setItems]=useState<(Attempt & {title:string})[] | null>(null)
  const [search,setSearch]=useState("")
  const [error,setError]=useState(false)
  const [retry,setRetry]=useState(0)
  useEffect(()=>{
    const controller=new AbortController()
    let active=true
    const timer=setTimeout(()=>controller.abort(),15000)
    async function load(){
      const id=getStudentData()?.databaseId
      if(!id) throw new Error("Missing session")
      const res=await studentApiFetch("/api/student/quiz-history?onlyQuizzes=1&studentId="+encodeURIComponent(id),{headers:getStudentAuthHeaders(),signal:controller.signal,cache:"no-store"})
      if(!res.ok) throw new Error("History unavailable")
      const {quizHistory}:{quizHistory:Group[]}=await res.json()
      const rows=quizHistory.flatMap(q=>q.attempts.filter(a=>a.completed_at).map(a=>({...a,title:q.quiz_title})))
      if(active) setItems(rows.sort((a,b)=>Date.parse(b.completed_at)-Date.parse(a.completed_at)))
    }
    load().catch(()=>{if(active)setError(true)}).finally(()=>clearTimeout(timer))
    return ()=>{active=false;clearTimeout(timer);controller.abort()}
  },[retry])
  const visible=items?.filter(a=>a.title.toLowerCase().includes(search.trim().toLowerCase()))
  return <section className="min-w-0 text-[var(--cc-text)]">
    <div className="mx-auto max-w-5xl space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-sm sm:p-6">
      <Link href={result ?? "/student/dashboard-v2/quiz-history"} className="inline-flex items-center gap-2 text-sm font-medium"><ArrowLeft size={16}/>{result ? "Back to result" : "Back to History"}</Link>
      <header className="flex flex-wrap items-center justify-between gap-5">
        <div><h1 className="sr-only">Quiz reports</h1><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Review your submitted attempts, most recent first.</p></div>
        <label className="flex w-full items-center gap-2 rounded-xl border bg-[var(--card)] px-3 sm:w-64"><Search size={16}/><input aria-label="Search quiz reports" type="search" value={search} onChange={e=>setSearch(e.target.value)} className="h-11 w-full min-w-0 bg-transparent text-sm" placeholder="Search by quiz title"/></label>
      </header>
      {error ? <div role="alert">Couldn’t load your reports. <button className="underline" onClick={()=>{setError(false);setRetry(v=>v+1)}}>Try again</button></div> :
      !visible ? <div role="status" aria-label="Loading reports" className="h-56 animate-pulse rounded-2xl bg-[var(--muted)]"/> :
      !visible.length ? <p>{items?.length?"No quizzes match your search.":"No submitted quizzes yet."}</p> :
      <ul className="space-y-3">{visible.map((a,i)=><li key={a.attempt_id}>
        <Link href={"/student/dashboard-v2/quiz-history/"+a.attempt_id+"?from=reports"} prefetch={false} className={"group flex items-center gap-4 rounded-2xl border p-4 shadow-sm transition-colors hover:border-indigo-400 sm:p-6 "+(i===0?"border-transparent bg-[#191b3b] text-white":"bg-[var(--card)] text-[var(--cc-text)]")}>
          <span className={"grid size-11 shrink-0 place-items-center rounded-xl "+(i===0?"bg-white/10 text-teal-200":"bg-indigo-500/10 text-indigo-600 dark:text-indigo-300")}><Files size={21}/></span>
          <div className="min-w-0 flex-1"><p className={"text-xs font-semibold "+(i===0?"text-teal-200":"text-indigo-700 dark:text-indigo-300")}>{!search && i===0 && "Latest · "}Attempt {a.attempt_number}</p><h2 className="my-1 break-words text-lg font-semibold tracking-tight">{a.title}</h2><time className="text-xs opacity-80" dateTime={a.completed_at}>{date.format(new Date(a.completed_at))}</time></div>
          <span className="hidden text-sm font-medium sm:block">View report</span><ArrowUpRight size={18}/>
        </Link>
      </li>)}</ul>}
    </div>
  </section>
}
