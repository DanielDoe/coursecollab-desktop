import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import ts from 'typescript'

test('report dialog preserves a draft on failure, rejects duplicate clicks and requires a receipt',async()=>{
  const dom = new JSDOM('<div id="root"></div>', {url:'https://desktop.test/'})
  const {window} = dom
  Object.assign(globalThis,{window,document:window.document,sessionStorage:window.sessionStorage,IS_REACT_ACT_ENVIRONMENT:true})
  sessionStorage.setItem('studentId','fixture')
  const require = createRequire(import.meta.url)
  const {act,createElement:h} = require('react')
  const {createRoot} = require('react-dom/client')
  const {QueryClient,QueryClientProvider} = require('@tanstack/react-query')
  const client = new QueryClient()
  const root = createRoot(document.getElementById('root'))
  let closed=0,submitted=0,reads=0
  const posts=[]
  const mocks={
    '@/lib/auth':{studentApiFetch:async(url,init)=>{
      if (init.method==='POST') {
        assert.equal(url,'/api/student/issues')
        return new Promise(resolve=>posts.push({resolve,body:JSON.parse(init.body)}))
      }
      reads++
      return Response.json(url.includes('question-options')?{questions:[{number:1,label:'Q'}]}:{quizzes:[{id:2,title:'Fixture'}]})
    }},
    '@/lib/data/scope':{scopeToken:()=> 'demo',useClientScope:()=>({})},
    '@/components/ui/dialog':Object.fromEntries(['Dialog','DialogHeader','DialogTitle','DialogContent','DialogDescription'].map(k=>[k,({children})=>h('div',null,children)])),
    '@/components/ui/textarea':{Textarea:'textarea'},
    '@/components/ui/button':{Button:'button'},
    '@/components/ui/label':{Label:'label'},
    'lucide-react':{Loader2:()=>null,Flag:()=>null}
  }
  const mod={}
  const source=ts.transpileModule(readFileSync('components/report-issue-modal.tsx','utf8'),{
    compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
  }).outputText
  new Function('exports','require',source)(mod,k=>mocks[k]??require(k))
  const pause=()=>act(async()=>{await new Promise(r=>setTimeout(r,15))})
  const change=async(selector,value)=>{
    const el=document.querySelector(selector)
    await act(async()=>{
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value)
      el.dispatchEvent(new window.Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}))
    })
    await pause()
  }
  try {
    await act(async()=>root.render(h(QueryClientProvider,{client},h(mod.ReportIssueModal,{
      assessmentType:'homework',onClose:()=>closed++,onSubmitted:()=>submitted++
    }))))
    await pause()
    const submit=document.querySelector('button:last-child')
    assert.equal(submit.disabled,true)
    await change('#quiz','2')
    await change('#question','1')
    await change('#description','Fixture description')
    assert.equal(reads,2)
    assert.equal(submit.disabled,false)
    for(const response of [new Response('',{status:500}),Response.json({}),Response.json({issue:{id:7}})]){
      const before=posts.length
      await act(async()=>{submit.click();submit.click()})
      assert.equal(posts.length,before+1)
      assert.equal(posts.at(-1).body.questionNumber,1)
      assert.equal(posts.at(-1).body.assessmentType,'homework')
      await act(async()=>posts.at(-1).resolve(response))
      if(before<2){
        assert.equal(submitted,0)
        assert.equal(closed,0)
        assert.ok(document.querySelector('[role=alert]'))
        assert.equal(document.querySelector('textarea').value,'Fixture description')
      }
    }
    assert.equal(submitted,1)
    assert.equal(closed,1)
  } finally {
    await act(async()=>root.unmount())
    client.clear()
    window.close()
  }
})
