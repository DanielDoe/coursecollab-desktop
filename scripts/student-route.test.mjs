import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync, readdirSync } from 'node:fs'
import ts from 'typescript'

const keys = readdirSync('app', { recursive: true })
  .map(f => f.replaceAll('\\', '/'))
  .filter(f => /\/(page|layout)\.tsx$/.test(f)).map(f => '../../app/' + f)
const calls = []
let fail = false
const glob = pattern => Object.fromEntries(keys.filter(k => k.endsWith(pattern.split('*').at(-1)))
  .map(k => [k, async () => { calls.push(k); if (fail) throw Error('offline'); return k }]))
// Replace Vite's build-time glob only. Exercise the actual resolver and loaders.
const source = readFileSync('src/router/page-resolver.ts', 'utf8').replaceAll('import.meta.glob', 'glob')
const code = ts.transpileModule(source, {compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText
const api = {}
const navigator = {connection:{saveData:false}}
new Function('exports','glob','navigator',code)(api,glob,navigator)
const prefix = '../../app/student/dashboard-v2'
const pages = keys.filter(k => k.startsWith(prefix + '/') && k.endsWith('/page.tsx'))
test('resolve all ' + pages.length + ' student pages and layouts', () => {
  assert.ok(pages.length)
  for (const key of pages) {
    const url = key.replace(prefix,'/student/dashboard-v2').replace('/page.tsx','').replace(/\[[^/]+\]/g,'535')
    const page = api.resolvePageModule(url)
    assert.ok(page, url)
    assert.ok(api.resolveLayoutChain(url).includes(prefix + '/layout.tsx'),url)
    if (api.resolveDesktopPathname(url) === url.replace('/student/dashboard-v2','/student/dashboard-v2')) assert.equal(page,key)
  }
})
test('intent and navigation share one import, failures retry and save-data skips warming', async () => {
  const url = '/student/dashboard-v2/settings'
  const key = api.resolvePageModule(url)
  assert.ok(key)
  navigator.connection.saveData = true
  api.prefetchPageModule(url)
  navigator.connection.saveData = false
  api.prefetchPageModule('//example.org')
  assert.equal(calls.length,0)
  fail = true
  api.prefetchPageModule(url+'?section=appearance')
  const pending = api.getPageLoader(key)()
  assert.equal(api.getPageLoader(key)(),pending)
  assert.equal(calls.filter(k => k === key).length,1)
  await assert.rejects(pending,/offline/)
  fail = false
  assert.equal(await api.getPageLoader(key)(),key)
})

test('student reads share requests and isolate accounts, terms and late responses', async () => {
  const student = {id:'a',courseId:1,section:'P01',academicTermId:11,expiresAt:Date.now()+60000}
  const win = Object.assign(new EventTarget(), {localStorage:{getItem:()=>JSON.stringify(student)}})
  const cache = {}
  const code = ts.transpileModule(readFileSync('lib/student-client-cache.ts','utf8'), {
    compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}
  }).outputText
  new Function('exports','window',code)(cache,win)
  let reads = 0
  const get = () => cache.cachedFetchJson('same',async()=>++reads)
  assert.deepEqual(await Promise.all([get(),get()]),[1,1])
  assert.equal(await get(),1)
  for(const change of [{academicTermId:12},{courseId:2},{section:'P02'},{id:'b'},{studentProgramRole:'guest'}]){
    Object.assign(student,change)
    const before = reads
    assert.equal(await get(),before+1)
  }
  for(const event of ['cc-course-switched','cc-session-reset','student-data-refresh']){
    win.dispatchEvent(new Event(event))
    const before = reads
    assert.equal(await get(),before+1)
  }
  let resolve
  const stale = cache.cachedFetchJson('race',()=>new Promise(r=>{resolve=r}))
  cache.primeClientCache('race','current')
  resolve('old')
  await stale
  assert.equal(await cache.cachedFetchJson('race',async()=>'wrong'),'current')
  await assert.rejects(cache.cachedFetchJson('retry',async()=>{throw Error('offline')}),/offline/)
  assert.equal(await cache.cachedFetchJson('retry',async()=>42),42)
  for(let i=0;i<100;i++)cache.primeClientCache('item'+i,i)
  const before = reads
  assert.equal(await get(),before+1)
})

test('desktop sign-in preserves request headers and confines session headers to local API calls', async () => {
  const api = {}
  const sent = []
  const win = {
    location: { href: 'https://desktop.test/auth/welcome', origin: 'https://desktop.test' },
    fetch: async (_, init) => { sent.push(init?.headers); return new Response('{}') },
  }
  const source = readFileSync('lib/desktop-refresh-token.ts','utf8')
  const code = ts.transpileModule(source, {compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText
  new Function('exports','window','require','localStorage',code)(
    api,win,()=>({isDesktopAppShell:()=>true,DESKTOP_CLIENT_HEADER:'x-cc-client'}),{getItem:()=>'synthetic'})
  api.installDesktopRefreshFetchBridge()
  await win.fetch(new Request('https://desktop.test/api/auth/refresh',{headers:{'x-cc-portal':'instructor'}}))
  assert.equal(sent[0].get('x-cc-portal'),'instructor')
  assert.equal(sent[0].get('x-cc-refresh'),'synthetic')
  for (const url of ['https://elsewhere.test/api/file', '//elsewhere.test/api/file','/file?next=/api/file']) {
    await win.fetch(url)
    assert.equal(sent.at(-1),undefined)
  }
})

test('concurrent sessions use the current portal and the selected term, with no signed-out fallback', () => {
  const win = { location: { pathname: '/student/dashboard-v2/notes' } }
  const auth = {
    getStudentData: () => ({databaseId: 14, courseId: 13, section: 'P01',
      enrollments: [{studentRowId:11, academicTermId:2}, {studentRowId:14, academicTermId:3, sessionId:21}]}),
    getInstructorData: () => ({id: 8, selectedCourseId: 13, selectedSessionCode:'P01',
      selectedSessionId:22, selectedAcademicTermId:4}),
    getAdminData: () => ({id: 9}),
  }
  const mod = {}
  const source = ts.transpileModule(readFileSync('lib/data/scope.ts','utf8'), {
    compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS},
  }).outputText
  new Function('exports','require','window',source)(mod,id => id === '@/lib/auth' ? auth : {},win)
  assert.equal(mod.scopeToken(mod.readClientScope()), 'student:14:13:P01:21:3')
  win.location.pathname = '/faculty/dashboard'
  assert.equal(mod.scopeToken(mod.readClientScope()), 'faculty:8:13:P01:22:4')
  auth.getInstructorData = () => null
  assert.equal(mod.readClientScope().role, null)
  win.location.pathname = '/admin/dashboard-v2'
  assert.equal(mod.readClientScope().role, 'admin')
})

test('the desktop loads an expensive entry panel once alongside its route, never on save-data', async () => {
  const renderer = {}
  const imports = []
  const nav = {connection:{saveData:true}}
  new Function('exports','glob','navigator','require',code)(renderer,glob,nav,name=>{imports.push(name);return {}})
  const path = '/student/dashboard-v2/codebench'
  renderer.prefetchPageModule(path)
  await Promise.resolve()
  assert.equal(imports.length,0)
  nav.connection.saveData = false
  renderer.prefetchPageModule(path)
  renderer.prefetchPageModule(path+'?view=editor')
  await new Promise(resolve=>setImmediate(resolve))
  renderer.prefetchPageModule(path)
  await new Promise(resolve=>setImmediate(resolve))
  assert.deepEqual(imports,['@/components/student/dashboard-v2/CodeBenchHubDashboardV2'])
})

function clientModule(path, win, deps = {}) {
  const out = {}
  const js = ts.transpileModule(readFileSync(path, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText
  new Function('exports', 'window', 'require', js)(out, win, key => deps[key])
  return out
}

test('desktop plan reads share only verified tiers and expire on identity or term changes', async () => {
  const session = { databaseId: 1, academicTermId: 4, expiresAt: Date.now() + 60000 }
  const events = {}
  const win = { localStorage: { getItem: () => JSON.stringify(session) }, addEventListener: (id, fn) => { events[id] = fn } }
  let calls = 0
  let tier = 'Explorer'
  const { loadStudentTier } = clientModule('lib/student-tier-client.ts', win, {
    '@/lib/student-client-cache': clientModule('lib/student-client-cache.ts', win),
    '@/lib/auth': { studentApiFetch: async () => {
      calls++
      return { ok: true, json: async () => ({ membership: { tier }, billing: 'private' }) }
    } },
  })
  assert.deepEqual(await Promise.all([loadStudentTier(1), loadStudentTier('1')]), ['Explorer', 'Explorer'])
  assert.equal(await loadStudentTier(1), 'Explorer')
  assert.equal(calls, 1)
  session.academicTermId++
  tier = 'Scholar'
  assert.equal(await loadStudentTier(1), 'Scholar')
  session.databaseId++
  tier = 'Trailblazer'
  assert.equal(await loadStudentTier(2), 'Trailblazer')
  assert.equal(calls, 3)
  events['student-data-refresh']()
  tier = null
  await assert.rejects(loadStudentTier(2))
  tier = 'Explorer'
  assert.equal(await loadStudentTier(2), 'Explorer')
  assert.equal(calls, 5)
})

test('Practice Hub prefetch and navigation share reads only within the same scope', async () => {
  const { QueryClient } = await import('@tanstack/react-query')
  const qc = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } })
  const reads = []
  const { studentPracticeOptions } = clientModule('lib/data/resources/student-practice.ts', {}, {
    '@/lib/student-session-ids': { getStudentCourseIdFromSession: () => 3 },
    '@/lib/auth': {
      getStudentData: () => ({ databaseId: 1, section: 'P01' }),
      studentApiFetch: async url => { reads.push(url); return { ok: true, json: async () => ({}) } },
    },
  })
  for (const academicTermId of [4, 4, 5]) {
    const { topics, config } = studentPracticeOptions({ academicTermId, userId: '1', role: 'student' })
    await Promise.all([qc.prefetchQuery(topics), qc.prefetchQuery(config), qc.fetchQuery(topics), qc.fetchQuery(config)])
  }
  assert.equal(reads.length, 4)
  assert.ok(reads.every(url => url.endsWith('?studentId=1&session=P01&courseId=3')))
  qc.clear()
})
