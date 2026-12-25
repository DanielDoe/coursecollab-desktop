import Link from "next/link"
import {ArrowUpRight, Users, Layers, MessagesSquare, Gamepad2} from "lucide-react"

const marks={Groups:Users,Projects:Layers,"Forum Hub":MessagesSquare,Playground:Gamepad2}
export function CollaborationHeader({title,detail,section,children}:{title:keyof typeof marks,detail:string,section?:string,children?:React.ReactNode}){
 const Icon=marks[title]
 const next=title==="Groups"?"Projects":title==="Projects"?"Groups":null
 return <header className="flex flex-wrap items-center gap-4 rounded-[22px] bg-[#171b38] p-5 text-white sm:p-6">
 <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-400/20 text-indigo-100 ring-1 ring-inset ring-white/10"><Icon size={25}/></div>
 <div className="min-w-0 flex-1 basis-44">
 {section&&<div className="mb-1 text-xs font-semibold tracking-wider text-teal-200">{section}</div>}
 <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
 <p className="mt-1 text-sm text-slate-300 [overflow-wrap:anywhere]">{detail}</p></div>
 {children}
 {next&&<Link href={"/student/dashboard-v2/"+next.toLowerCase()} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white/10 px-4 text-sm font-medium hover:bg-white/20">{next}<ArrowUpRight size={16}/></Link>}
 </header>
}
