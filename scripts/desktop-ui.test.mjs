import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {JSDOM} from 'jsdom'
import ts from 'typescript'

const dom = new JSDOM('<div id="app"></div>',{pretendToBeVisual:true,url:'https://desktop.invalid/student/dashboard-v2'})
const {window} = dom
for (const name of ['window','document','navigator','location','HTMLElement','Element','Node','NodeFilter','HTMLFormElement','HTMLInputElement','Event','CustomEvent','MutationObserver','getComputedStyle','requestAnimationFrame','cancelAnimationFrame']) {
  Object.defineProperty(globalThis,name,{configurable:true,value:window[name]})
}
globalThis.ResizeObserver = class {observe(){} unobserve(){} disconnect(){}}
globalThis.fetch = async () => { throw Error('Network disabled') }
globalThis.IS_REACT_ACT_ENVIRONMENT = true
const require = createRequire(import.meta.url)
const {act,createElement:h} = require('react')
const root = require('react-dom/client').createRoot(document.querySelector('#app'))
let locked=false, confirmed=false, reads=0, clears=0
window.courseCollabDesktop={isAssessmentLockdownActive:async()=>({active:locked})}
const client={getQueryCache:()=>({findAll:()=>[{isDisabled:()=>false}]}),refetchQueries:async()=>{reads++}}
const mocks={
  'react-router-dom':{useLocation:()=>({key:'one',pathname:location.pathname})},
  '@tanstack/react-query':{useQueryClient:()=>client},
  '@/lib/system-log-client':{},
  '@/lib/student-client-cache':{invalidateClientCache:()=>{clears++}},
  '@/lib/app-toast':{toast:{success(){},error(){}}},
  '@/components/providers/app-confirm-provider':{useAppConfirm:()=>({confirm:async()=>confirmed})},
}
function load(file,extra=""){
  const exports={}
  const code=ts.transpileModule(readFileSync(file,'utf8')+extra,{fileName:file,compilerOptions:{
    jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS
  }}).outputText
  new Function('exports','require',code)(exports,id=>mocks[id]??(extra && /^(?:@\/|\.|next\/)/.test(id) ? {} : require(id)))
  return exports
}
for(const name of ['lib/utils','lib/appearance/semantic-class-maps','lib/appearance/ui-primitives','components/ui/popover']) {
  mocks['@/'+name]=load(name+(name.startsWith('lib')?'.ts':'.tsx'))
}
const {RecoveryProvider,PageTools,usePageRevision,RecoveryPanel}=load('src/router/Recovery.tsx')
function Revision(){return h('output',null,usePageRevision())}
const click=async el=>act(async()=>el.click())
const find=label=>[...document.querySelectorAll('button')].find(b=>b.textContent.startsWith(label))
const open=()=>click(document.querySelector('[aria-label="Refresh and recovery"]'))
const key=async options=>act(async()=>{window.dispatchEvent(new window.KeyboardEvent('keydown',options))})
test('page tools, refresh shortcuts, offline state, lockdown, cancel and confirmed reopen',async()=>{
  await act(async()=>root.render(h(RecoveryProvider,null,h(PageTools),h(Revision))))
  await open()
  await click(find('Refresh data'))
  assert.equal(reads,1)
  assert.equal(clears,1)
  await key({key:'F5'})
  await key({key:'r',metaKey:true})
  await key({key:'r',ctrlKey:true})
  await key({key:'F5',repeat:true})
  assert.equal(reads,4)
  locked=true
  await key({key:'F5'})
  assert.equal(reads,4)
  locked=false
  Object.defineProperty(navigator,'onLine',{value:false,configurable:true})
  await act(async()=>{window.dispatchEvent(new Event('offline'))})
  await open()
  assert.ok(find('Refresh data').disabled)
  await click(find('Reopen page'))
  assert.equal(document.querySelector('output').textContent,'0')
  Object.defineProperty(navigator,'onLine',{value:true})
  await act(async()=>{window.dispatchEvent(new Event('online'))})
  confirmed=true
  await open()
  await click(find('Reopen page'))
  assert.equal(document.querySelector('output').textContent,'1')
  assert.equal(clears,5)
})
test('error panel retries and confirms leaving without discarding work',async()=>{
  let attempts=0, prompts=0
  window.confirm=()=>{prompts++;return false}
  await act(async()=>root.render(h(RecoveryPanel,{retry:()=>attempts++})))
  for(const label of ['Try again','Reload window','Home']) await click(find(label))
  assert.equal(attempts,1)
  assert.equal(prompts,2)
})
test('shared tab selection via mouse and arrow key',async()=>{
  const {Tabs,TabsList,TabsTrigger,TabsContent}=load('components/ui/tabs.tsx')
  const names=['Overview','Activity','Settings']
  await act(async()=>root.render(h(Tabs,{defaultValue:names[0]},
    h(TabsList,null,...names.map(value=>h(TabsTrigger,{value,key:value},value))),
    ...names.map(value=>h(TabsContent,{value,key:value},value)))))
  const active=()=>document.querySelector('[role=tab][aria-selected=true]').textContent
  assert.equal(active(),'Overview')
  await act(async()=>find('Activity').dispatchEvent(new window.MouseEvent('mousedown',{bubbles:true,button:0})))
  assert.equal(active(),'Activity')
  await act(async()=>{
    find('Activity').focus()
    find('Activity').dispatchEvent(new window.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))
    await new Promise(resolve=>setTimeout(resolve,15))
  })
  assert.equal(active(),'Settings')
})
test.after(async()=>{await act(async()=>root.unmount());window.close()})

test('form controls and disabled actions respond to input', async()=>{
  const {Button}=load('components/ui/button.tsx')
  const {Input}=load('components/ui/input.tsx')
  const {Checkbox}=load('components/ui/checkbox.tsx')
  const {Switch}=load('components/ui/switch.tsx')
  let value='',calls=0
  await act(async()=>root.render(h('div',null,
    h(Input,{type:'search',onChange:e=>{value=e.target.value}}),
    h(Button,{onClick:()=>calls++},'Refresh'),
    h(Button,{disabled:true,onClick:()=>calls++},'Delete'),
    h(Checkbox,{'aria-label':'Select'}),
    h(Switch,{'aria-label':'Enabled'}))))
  await act(async()=>{
    const el=document.querySelector('input')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'quiz')
    el.dispatchEvent(new Event('input',{bubbles:true}))
  })
  assert.equal(value,'quiz')
  await click(find('Refresh'))
  await click(find('Delete'))
  assert.equal(calls,1)
  for(const role of ['checkbox','switch']){
    const control=document.querySelector('[role='+role+']')
    await click(control)
    assert.equal(control.getAttribute('aria-checked'),'true')
    await click(control)
    assert.equal(control.getAttribute('aria-checked'),'false')
  }
})
test('shared dialog opens, closes, and dismisses on Escape',async()=>{
  const {Dialog,DialogContent,DialogTitle,DialogDescription,DialogTrigger,DialogClose}=load('components/ui/dialog.tsx')
  await act(async()=>root.render(h(Dialog,null,h(DialogTrigger,null,'Details'),
    h(DialogContent,null,h(DialogTitle,null,'Details'),h(DialogDescription,null,'Test record'),h(DialogClose,null,'Cancel')))))
  await click(find('Details'))
  assert.ok(document.querySelector('[role=dialog]'))
  await click(find('Cancel'))
  assert.equal(document.querySelector('[role=dialog]'),null)
  await click(find('Details'))
  await act(async()=>document.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Escape',bubbles:true})))
  assert.equal(document.querySelector('[role=dialog]'),null)
})
test('accordion expands and collapses',async()=>{
  const {Accordion,AccordionItem,AccordionTrigger,AccordionContent}=load('components/ui/accordion.tsx')
  await act(async()=>root.render(h(Accordion,{type:'single',collapsible:true},
    h(AccordionItem,{value:'a'},h(AccordionTrigger,null,'Expand'),h(AccordionContent,null,'Content')))))
  for(const expected of ['true','false']){
    await click(find('Expand'))
    assert.equal(find('Expand').getAttribute('aria-expanded'),expected)
  }
})

test('faculty and student sidebar links receive focus and click and resolve to desktop pages',async t=>{
  const {readdirSync}=require('node:fs')
  const keys=readdirSync('app',{recursive:true}).map(f=>'../../app/'+f.replaceAll('\\','/'))
  const resolver={}
  const source=readFileSync('src/router/page-resolver.ts','utf8').replaceAll('import.meta.glob','glob')
  new Function('exports','glob',ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText)(
    resolver,p=>Object.fromEntries(keys.filter(k=>k.endsWith(p.split('*').at(-1))).map(k=>[k,async()=>k])))
  let focused, clicked
  Object.assign(mocks,{
    'next/link':{default:({prefetch,...props})=>h('a',{...props,onClick:e=>{e.preventDefault();props.onClick(e)}})},
    '@/lib/cora/constants':{CORA_NAV_LABEL:'Cora'},
    '@/lib/appearance/magnific-shell':{magnificSidebarNavIconClass:()=>''},
    '@/lib/auth':{getStudentData:()=>null},
    '@/lib/data/prefetch':{prefetchRouteData(){}},
    '@/lib/data/prepare-student-module':{prepareStudentModule(){}},
    '@/components/cora/CoraLogo':{CoraSidebarMark:()=>null},
    '@/lib/faculty-module-themes':{getFacultyModuleThemeFromPath:()=>({})},
    '@/lib/appearance/semantic-tokens':{semanticCssVar:()=>undefined},
    '@/hooks/data/use-intent-prefetch':{useIntentPrefetch:()=>({onIntentEnter:href=>{focused=href},onIntentLeave(){}})},
    '@/components/ui/tooltip':load('components/ui/tooltip.tsx'),
    './assessment-cache':{useAssessmentCache:()=>null},
  })
  mocks['@tanstack/react-query'].useQueryClient=()=>client
  const faculty=load('lib/instructor-portal-nav-config.ts')
  const instructor=load('components/instructor/dashboard-v2/InstructorSidebarV2.tsx','\nexport { NavLink }')
  const student=load('components/student/dashboard-v2/Sidebar.tsx','\nexport { NavLink, MY_COURSES_LINK }')
  for(const [view,items] of [
    [instructor,[faculty.INSTRUCTOR_DASHBOARD_LINK,...faculty.INSTRUCTOR_NAV_GROUPS.flatMap(g=>g.items)]],
    [student,[student.DASHBOARD_LINK,student.MY_COURSES_LINK,...student.NAV_GROUPS.flatMap(g=>g.items),...student.SUPPORT_GROUP.items,student.SETTINGS_LINK]],
  ]){
    t.diagnostic((view===student?'Student':'Faculty')+' links: '+items.length)
    for(const collapsed of [false,true]){
      const {TooltipProvider}=mocks['@/components/ui/tooltip']
      await act(async()=>root.render(h(TooltipProvider,null,...items.map((item,i)=>h(view.NavLink,{
        item,key:i,isActive:i===0,collapsed,membershipTier:null,onNavigate:()=>{clicked=item.href}
      })))))
      const links=[...document.querySelectorAll('a')]
      assert.equal(links.length,items.length)
      for (const [i,link] of links.entries()){
        focused=clicked=null
        await act(async()=>{link.focus();link.click();link.blur()})
        const {href,label}=items[i]
        assert.equal(link.getAttribute('aria-label'),label)
        assert.equal(link.getAttribute('href'),href)
        assert.equal(focused,href)
        assert.equal(clicked,href)
        assert.ok(resolver.resolvePageModule(link.pathname),href)
      }
    }
  }
})

test('faculty content previous and next controls stop at both ends',async()=>{
  mocks['@/components/ui/button']=load('components/ui/button.tsx')
  const {FacultyContentNavigator}=load('components/instructor/dashboard-v2/FacultyContentNavigator.tsx')
  let index=0
  const render=()=>act(async()=>root.render(h(FacultyContentNavigator,{
    currentIndex:index,total:2,onPrevious:()=>index--,onNext:()=>index++
  })))
  await render()
  assert.equal(find('Previous').disabled,true)
  await click(find('Next'))
  await render()
  assert.equal(index,1)
  assert.equal(find('Next').disabled,true)
  await click(find('Previous'))
  assert.equal(index,0)
})
test('Cora tutoring panel loads on demand and closes by button and Escape',async()=>{
  let calls=0,closed=0
  mocks['@/lib/cora/constants']={CORA_NAME:'Cora'}
  mocks['@/components/ui/button']=load('components/ui/button.tsx')
  Object.defineProperty(mocks,'@/components/codebench/CodebenchAskCoraPanel',{
    get(){calls++;return {CodebenchAskCoraPanel:()=>h('span',null,'Tutor content')}}
  })
  const {CoraAskDrawer}=load('components/cora/CoraAskDrawer.tsx')
  const render=open=>act(async()=>root.render(h(CoraAskDrawer,{
    open,problem:{questionText:'Example',source:'quiz'},studentId:null,onClose:()=>closed++
  })))
  await render(false)
  assert.equal(calls,0)
  await render(true)
  assert.equal(calls,1)
  assert.match(document.body.textContent,/Tutor content/)
  await click(find('Close'))
  await render(false)
  await render(true)
  await key({key:'Escape'})
  assert.equal(closed,2)
  assert.equal(calls,1)
})

test('sidebar arrows move focus without navigation and reduced motion skips the glide',async()=>{
  const {useSidebarMotion}=load('src/router/sidebar-motion.ts')
  const animations=[]
  globalThis.HTMLAnchorElement=window.HTMLAnchorElement
  let reduced=false
  window.matchMedia=()=>({matches:reduced,addEventListener(){},removeEventListener(){}})
  function Sidebar({selected}){
    const props=useSidebarMotion(selected)
    return h('div',props,...['Home','Notes','Grades'].map(name=>h('a',{
      key:name,href:'#'+name,'aria-label':name,'aria-current':name===selected?'page':undefined,
      ref:node=>{if(node){
        node.getClientRects=()=>[{}]
        node.scrollIntoView=()=>{}
        node.animate=(_,opts)=>{animations.push(opts.pseudoElement);return {cancel(){}}}
      }}
    },name)))
  }
  const render=selected=>act(async()=>root.render(h(Sidebar,{selected})))
  await render('Home')
  document.querySelector('a').focus()
  for(const [key,name] of [['ArrowDown','Notes'],['End','Grades'],['ArrowUp','Notes'],['Home','Home'],['g','Grades'],['r','Grades'],['Home','Home'],['n','Notes']]){
    document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown',{key,bubbles:true}))
    assert.equal(document.activeElement.textContent,name)
  }
  assert.equal(location.hash,'')
  await render('Grades')
  reduced=true
  await render('Notes')
  assert.deepEqual(animations,['::before'])
})

test('student inner navigation shares the instructor menu and preserves content across compact and immersive modes', async () => {
  window.matchMedia = () => ({ matches:true, addEventListener(){}, removeEventListener(){}, addListener(){}, removeListener(){} })
  mocks['@/lib/faculty-embed-chrome'] = {facultyEmbedChrome:()=>({p:{}})}
  mocks['@/lib/appearance/portal-nav-classes'] = {}
  mocks['next/link'] = {default:'a'}
  mocks['@/components/instructor/dashboard-v2/FacultyModuleSideMenu'] = load('components/instructor/dashboard-v2/FacultyModuleSideMenu.tsx')
  const {StudentModuleMenu} = load('components/student/dashboard-v2/StudentModuleMenu.tsx')
  const items = Array.from({length:9},(_,i)=>({id:String(i),label:'Tool '+i,icon:()=>null}))
  const selections=[]
  const render = (activeId, immersive=false) => act(async()=>root.render(h(StudentModuleMenu,{
    moduleId:'ai-tutor',title:'Cora tools',items,activeId,immersive,onSelect:id=>selections.push(id)
  },h('textarea',{defaultValue:'Draft'}))))
  await render('0')
  const draft=document.querySelector('textarea')
  draft.value='Unsent text'
  assert.equal(document.querySelectorAll('nav button').length,9)
  assert.equal(document.querySelector('nav [aria-current]').textContent,'Tool 0')
  await click(document.querySelector('nav button[title="Tool 8"]'))
  await render('8')
  const picker=document.querySelector('select')
  assert.equal(picker.value,'8')
  await act(async()=>{picker.value='2';picker.dispatchEvent(new window.Event('change',{bubbles:true}))})
  assert.deepEqual(selections,['8','2'])
  await render('2',true)
  assert.equal(document.querySelector('nav,select'),null)
  assert.equal(document.querySelector('textarea').value,'Unsent text')
})

test('eCourses connects both portals, imports only selected courses, replaces and disconnects',async()=>{
  let refreshes=0
  mocks['@/lib/data/faculty-offerings']={refreshFacultyOfferings:()=>refreshes++}
  mocks['@/components/ui/input']=load('components/ui/input.tsx')
  mocks['@/components/ui/label']={Label:'label'}
  mocks['next/image']={default:()=>null}
  mocks['@/lib/canvas/ecourses-public']={ECOURSES_IMPORT_LIMIT:2}
  const {EcoursesConnectPanel}=load('components/canvas/EcoursesConnectPanel.tsx')
  for (const role of ['instructor','student']) {
    const calls=[]
    const fetchImpl=async (path,init={})=>{
      calls.push([path,init.method??'GET',JSON.parse(init.body||'{}')])
      if(path.endsWith('/courses'))return Response.json({courses:[{canvasCourseId:3,name:'Lab',termName:'Fall',studentCount:1,alreadyLinked:false}]})
      if(path.endsWith('/import'))return Response.json({imported:[{canvasCourseId:3,name:'Lab',studentsAdded:1,announcements:2,syllabus:'added'}]})
      return Response.json({connected:init.method==='POST',canvasUserName:'Fixture'})
    }
    await act(async()=>root.render(h(EcoursesConnectPanel,{role,fetchImpl,key:role})))
    assert.ok(find('Connect eCourses').disabled)
    for (const action of ['Connect eCourses','Replace token']) {
      const field=document.querySelector('input[type=password]')
      await act(async()=>{
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(field,'fixture-only-not-a-real-token')
        field.dispatchEvent(new window.Event('input',{bubbles:true}))
      })
      await click(find(action))
      assert.equal(field.value,'')
    }
    if(role==='instructor'){
      assert.ok(find('Set up selected courses').disabled)
      await click(document.querySelector('input[type=checkbox]'))
      await click(find('Set up selected courses'))
      assert.deepEqual(calls.at(-1),['/api/instructor/canvas/import','POST',{canvasCourseIds:[3]}])
      assert.equal(refreshes,1)
      assert.ok(find('Set up selected courses').disabled)
    } else assert.equal(find('Set up selected courses'),undefined)
    await click(find('Disconnect'))
    assert.deepEqual(calls.at(-1),['/api/'+role+'/canvas/connection','DELETE',{}])
    assert.ok(find('Connect eCourses').disabled)
  }
})

test('Canvas grade controls require a fresh preview, preserve scope and handle failed sends',async()=>{
  const writes=[]
  globalThis.localStorage=window.localStorage
  let reloads=0
  mocks['@/components/instructor/dashboard-v2/InstructorDashboardV2Context']={useInstructorDashboardV2:()=>({courseScopeVersion:1})}
  mocks['@tanstack/react-query'].useQuery=()=>({refetch:()=>reloads++,data:{dest:{sessionId:4,canvasCourseId:7,section:'Lab'},items:[{id:3,title:'Quiz'}]}})
  mocks['@/lib/instructor-api-headers']={
    buildInstructorApiHeaders:()=>({'x-instructor-id':'2','x-course-id':'7','x-academic-term-id':'9','x-session-id':'4'}),
    instructorApiFetch:async(path,init)=>{
      assert.equal(path,'/api/instructor/canvas/assessment-sync')
      const data=JSON.parse(init.body)
      writes.push(data)
      if(data.action==='preview')return Response.json({assignment:'Quiz',version:'v1',count:1,rows:[{name:'Fixture',pct:83,previous:null,status:'new'}]})
      if(data.action==='send')return Response.json({error:'Stale preview'},{status:409})
      return Response.json({message:'Draft created'})
    }
  }
  mocks['@/components/assessment-pill-tabs']=load('components/assessment-pill-tabs.tsx')
  mocks['@/components/ui/select']={Select:({onValueChange})=>h('button',{onClick:()=>onValueChange('3')},'Choose quiz')}
  const {CanvasSync}=load('components/canvas-assessment-sync.tsx')
  await act(async()=>root.render(h(CanvasSync,null,'Export fixture')))
  const tab=async label=>act(async()=>find(label).dispatchEvent(new window.MouseEvent('mousedown',{bubbles:true,button:0})))
  await tab('Settings')
  for(const input of document.querySelectorAll('input[type=checkbox]'))await click(input)
  await tab('CSV export')
  assert.match(document.body.textContent,/Export fixture/)
  await tab('Direct sync')
  await click(document.querySelector('[aria-label="Reload Canvas course"]'))
  assert.equal(reloads,1)
  await click(find('Choose quiz'))
  await click(find('Create if missing'))
  assert.deepEqual(writes[0],{action:'create',session:4,course:7,quiz:3,dates:true,overwrite:false})
  await click(find('Preview grades'))
  assert.ok(find('Send 1'))
  await click(document.querySelector('input[type=checkbox]'))
  assert.equal(find('Send 1'),undefined)
  await click(find('Preview grades'))
  await click(find('Send 1'))
  assert.deepEqual(writes.at(-1),{...writes[0],action:'send',overwrite:true,version:'v1'})
  assert.match(document.body.textContent,/Stale preview/)
  assert.equal(find('Send 1'),undefined)
  await act(async()=>root.render(null))
  delete globalThis.localStorage
})
