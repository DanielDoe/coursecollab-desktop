import { strict as assert } from 'node:assert'
import { EventEmitter } from 'node:events'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import ts from 'typescript'

const code = ts.transpileModule(readFileSync('electron/window-recovery.ts','utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText
const next = () => new Promise(resolve => setImmediate(resolve))
const start = 'app://coursecollab/faculty/dashboard'
function fixture() {
  const prompts = [], loads = [], api = {}
  const dialog = { showMessageBox: (_, options) => new Promise(resolve =>
    prompts.push({options, answer: response => resolve({ response })})) }
  new Function('exports', 'require', code)(api, () => ({dialog}))
  const contents = Object.assign(new EventEmitter(), {
    isDestroyed: () => false,
    loadURL: async url => { loads.push(url) },
    forcefullyCrashRenderer: () => contents.emit('render-process-gone', {}, {reason:'killed'}),
  })
  const win = Object.assign(new EventEmitter(), {webContents:contents, isDestroyed: () => false})
  const flags = {locked:false, quitting:false}
  const recovery = api.installWindowRecovery(win,start,()=>flags.locked,()=>flags.quitting)
  return {prompts,loads,contents,win,flags,recovery,api}
}
test('crash resumes the last internal route, ignoring subframes and other origins', async () => {
  const {contents,prompts,loads} = fixture()
  const url = start+'/analytics?section=results'
  contents.emit('did-navigate-in-page',{},url,true)
  contents.emit('did-navigate-in-page',{},start,false)
  contents.emit('did-navigate',{},'https://example.org/')
  contents.emit('render-process-gone',{}, {reason:'crashed'})
  assert.equal(prompts.length,1)
  prompts[0].answer(0)
  await next()
  assert.deepEqual(loads,[url])
})
test('failed main navigation offers a safe start, aborts and subframe errors stay quiet', async () => {
  const {contents,prompts,loads} = fixture()
  const fail = (code,main) => contents.emit('did-fail-load',{},code,'',start,main)
  fail(-3,true)
  fail(-1,false)
  assert.equal(prompts.length,0)
  fail(-1,true)
  prompts[0].answer(1)
  await next()
  assert.deepEqual(loads,['app://coursecollab/auth/welcome'])
})
test('a recovered window or cancelled reload keeps drafts intact', async () => {
  const {win,prompts,loads,recovery} = fixture()
  win.emit('unresponsive')
  win.emit('responsive')
  prompts[0].answer(1)
  await next()
  const done = recovery.reload()
  prompts[1].answer(0)
  await done
  assert.deepEqual(loads,[])
})
test('confirmed frozen window reloads once without a second crash dialog', async () => {
  const {win,prompts,loads} = fixture()
  win.emit('unresponsive')
  prompts[0].answer(1)
  await next()
  assert.equal(prompts.length,1)
  assert.deepEqual(loads,[start])
})
test('lockdown restricts recovery to the current route, quitting suppresses prompts', async () => {
  const {flags,prompts,loads,contents,recovery} = fixture()
  flags.locked=true
  await recovery.reload()
  contents.emit('render-process-gone',{}, {reason:'oom'})
  assert.equal(prompts.length,1)
  assert.equal(prompts[0].options.buttons.length,1)
  prompts[0].answer(1)
  await next()
  assert.deepEqual(loads,[start])
  flags.quitting=true
  contents.emit('render-process-gone',{}, {reason:'crashed'})
  assert.equal(prompts.length,1)
})
test('early load rejection offers recovery even without a browser error event',async()=>{
  const {contents,recovery,prompts,loads}=fixture()
  const load=contents.loadURL
  contents.loadURL=async()=>{throw Error('startup failed')}
  recovery.start()
  await next()
  assert.equal(prompts.length,1)
  contents.loadURL=load
  prompts[0].answer(0)
  await next()
  assert.deepEqual(loads,[start])
})
test('a failed navigation event and rejection only prompt once',async()=>{
  const {contents,recovery,prompts}=fixture()
  contents.loadURL=async()=>{
    contents.emit('did-fail-load',{},-1,'',start,true)
    throw Error('unavailable')
  }
  recovery.start()
  await next()
  assert.equal(prompts.length,1)
  contents.loadURL=async()=>{}
  prompts[0].answer(0)
  await next()
  assert.equal(prompts.length,1)
})
test('native history stays internal and blocks shortcuts during lockdown',()=>{
  const {api,win,contents,flags}=fixture()
  const visits=[]
  let url=start
  contents.isCrashed=()=>false
  contents.navigationHistory={
    canGoToOffset:()=>true,getActiveIndex:()=>1,
    getEntryAtIndex:()=>({url}),goToOffset:offset=>visits.push(offset)
  }
  api.navigateWindowHistory(win,-1)
  api.navigateWindowHistory(win,1)
  flags.locked=true
  api.navigateWindowHistory(win,-1)
  flags.locked=false
  url='https://other.example/'
  api.navigateWindowHistory(win,1)
  assert.deepEqual(visits,[-1,1])
})
test('a loaded dashboard restores once, then prompts on a crash loop', () => {
  const {contents, loads, prompts} = fixture()
  const path = start + '/content/lectures'
  contents.emit('did-finish-load')
  contents.emit('did-navigate-in-page', {}, path, true)
  contents.emit('render-process-gone', {}, {reason:'crashed'})
  assert.deepEqual(loads,[path])
  assert.equal(prompts.length,0)
  contents.emit('did-finish-load')
  contents.emit('render-process-gone', {}, {reason:'crashed'})
  assert.equal(prompts.length,1)
  assert.deepEqual(loads,[path])
})
test('auth, locked assessments, ongoing loads and memory exhaustion do not auto-reload', () => {
  for (const mode of ['auth','locked','loading','oom','quitting']) {
    const {contents, flags, loads, prompts} = fixture()
    contents.emit('did-finish-load')
    if (mode === 'auth') contents.emit('did-navigate',{},'app://coursecollab/auth/student')
    if (mode === 'loading') contents.emit('did-start-navigation',{},start,false,true)
    flags.locked = mode === 'locked'
    flags.quitting = mode === 'quitting'
    contents.emit('render-process-gone', {}, {reason:mode === 'oom'?'oom':'crashed'})
    assert.deepEqual(loads,[])
    assert.equal(prompts.length,mode === 'quitting'?0:1)
  }
})
